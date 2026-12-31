import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBytes, modelFiles } from '../src/core/files';
import { packFiles, unpack } from '../src/core/pack';
import { KIT_IDS } from '../src/world/scatter';
import { PATROL_MODEL_IDS } from '../src/render/patrolModels';

// The host's traffic protection sometimes answers a file with a check only a browser page can pass.
const ok = (b: Uint8Array | string = 'snow') => new Response(b as BodyInit, { status: 200 });
const check = () => new Response('checkpoint', { status: 403, headers: { 'x-vercel-mitigated': 'challenge', 'retry-after': '30' } });
const answers = (...r: (() => Response | Promise<Response>)[]) => {
  const f = vi.fn(async () => (r.length > 1 ? r.shift()! : r[0])());
  vi.stubGlobal('fetch', f);
  return f;
};
const clock = () => {
  const slept: number[] = [];
  return { slept, sleep: async (s: number) => void slept.push(s) };
};
afterEach(() => vi.unstubAllGlobals());

describe('fetching a file', () => {
  it('asks again after a security check, and then no sooner than the server says', async () => {
    const f = answers(check, check, () => ok());
    const c = clock();
    expect(new TextDecoder().decode(await getBytes('/a', c))).toBe('snow');
    expect(f).toHaveBeenCalledTimes(3);
    expect(c.slept[0]).toBeLessThan(5);
    expect(c.slept[1]).toBe(30);
  });

  it('rides out a dropped connection and a server in trouble', async () => {
    const f = answers(() => Promise.reject(new TypeError('offline')), () => new Response('', { status: 503 }), () => ok());
    await getBytes('/a', clock());
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('gives up at once on a file that is not there, and in the end on one that never comes', async () => {
    const gone = answers(() => new Response('', { status: 404 }));
    await expect(getBytes('/a', clock())).rejects.toThrow('404');
    expect(gone).toHaveBeenCalledTimes(1);
    const refused = answers(() => new Response('', { status: 403 }));
    await expect(getBytes('/a', clock())).rejects.toThrow('403');
    expect(refused).toHaveBeenCalledTimes(1);
    const never = answers(check);
    await expect(getBytes('/a', clock())).rejects.toThrow('403');
    expect(never).toHaveBeenCalledTimes(4);
  });

  it('takes a check that will not pass to the page, once it has asked twice', async () => {
    const f = answers(check);
    const challenged = vi.fn(() => true);
    void getBytes('/a', { ...clock(), challenged });
    await vi.waitFor(() => expect(challenged).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 5));
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe('the model pack', () => {
  it('gives back every model the game asks for, byte for byte, from one request', async () => {
    const ids = readdirSync('public/models').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
    for (const id of [...KIT_IDS, ...PATROL_MODEL_IDS]) expect(ids, id).toContain(id);
    const packed = packFiles(ids.map((id) => ({ id, bytes: readFileSync(`public/models/${id}.glb`) })));
    const out = unpack(packed.slice().buffer);
    expect(out.size).toBe(ids.length);
    for (const id of ids) {
      const file = new Uint8Array(readFileSync(`public/models/${id}.glb`));
      const got = new Uint8Array(out.get(id)!);
      expect(got.length === file.length && got.every((b, i) => b === file[i]), id).toBe(true);
    }
    const f = answers(() => ok(packed));
    const files = modelFiles('/', 'assets/models-x.glb');
    await Promise.all(ids.map((id) => files(id)));
    expect(f).toHaveBeenCalledTimes(1);
    await expect(files('rs_yeti')).rejects.toThrow('rs_yeti');
  });
});
