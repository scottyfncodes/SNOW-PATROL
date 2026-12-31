import * as THREE from 'three';
import { unpack } from './pack';

/**
 * Every file the game fetches for itself comes through here. The host's traffic protection now and then
 * answers a file with a security check (403, `x-vercel-mitigated: challenge`), and a phone on a train
 * drops one in the middle: neither is a reason to play without the sound, or a husky. It asks again,
 * further apart each time and never sooner than the server says. A check only a page can pass is taken to
 * the page (`challenged`): a reload lets the browser answer it, and everything after that is let through.
 */

/** Where the game's sound (audio/), effects (fx/) and ground textures (tex/) are. */
export const FILES = `${import.meta.env?.BASE_URL ?? '/'}${typeof __FILES__ === 'string' ? __FILES__ : ''}`;

const WAITS = [1.5, 4, 10];
/** the longest a server's own "come back in" is waited out (s) */
const LONGEST = 30;

export interface GetOptions {
  /** 0..1 as it comes in */
  progress?: (f: number) => void;
  /** still being asked for a security check on the second try. Return true if the page is dealing with it. */
  challenged?: () => boolean;
  /** (tests) */
  sleep?: (secs: number) => Promise<void>;
}

const sleepFor = (secs: number) => new Promise<void>((r) => setTimeout(r, secs * 1000));
export const isChallenge = (r: Response) => r.headers.get('x-vercel-mitigated') === 'challenge';
/** Worth asking for again: a check, too many at once, or a server in trouble. A file that is not there is not. */
const passing = (r: Response) => isChallenge(r) || r.status === 408 || r.status === 429 || r.status >= 500;

export async function getBytes(url: string, o: GetOptions = {}): Promise<ArrayBuffer> {
  const sleep = o.sleep ?? sleepFor;
  for (let n = 0; ; n++) {
    let wait: number | undefined = WAITS[n];
    let why: unknown;
    try {
      const r = await fetch(url);
      if (r.ok) return await read(r, o.progress);
      why = new Error(`${url}: ${r.status}`);
      if (!passing(r)) wait = undefined;
      else if (n > 0) {
        if (isChallenge(r) && o.challenged?.()) return await new Promise<never>(() => {});
        if (wait !== undefined) wait = Math.max(wait, Math.min(LONGEST, Number(r.headers.get('retry-after')) || 0));
      }
    } catch (e) {
      why = e; // no connection, or it was cut off part way
    }
    if (wait === undefined) throw why;
    await sleep(wait);
  }
}

async function read(r: Response, progress?: (f: number) => void): Promise<ArrayBuffer> {
  const size = Number(r.headers.get('content-length'));
  if (!progress || !size || !r.body) return r.arrayBuffer();
  const out: Uint8Array[] = [];
  let got = 0;
  const reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.push(value);
    got += value.length;
    progress(Math.min(1, got / size));
  }
  const all = new Uint8Array(got);
  let at = 0;
  for (const b of out) {
    all.set(b, at);
    at += b.length;
  }
  return all.buffer;
}

export const getJson = async (url: string) => JSON.parse(new TextDecoder().decode(await getBytes(url)));

/** A texture that fills in when its picture arrives (as three's loader does), asked for as patiently as the rest. */
export function getTexture(url: string, onLoad?: (t: THREE.Texture) => void, onFail?: () => void): THREE.Texture {
  const t = new THREE.Texture();
  void getBytes(url)
    .then((b) => {
      const local = URL.createObjectURL(new Blob([b]));
      return new THREE.ImageLoader().loadAsync(local).finally(() => URL.revokeObjectURL(local));
    })
    .then((img) => {
      t.image = img;
      t.needsUpdate = true;
      onLoad?.(t);
    })
    .catch(() => onFail?.());
  return t;
}

/** Where a model's file comes from, by its id. */
export type ModelFiles = (id: string) => Promise<ArrayBuffer>;

/**
 * The 3D models. A build packs them all in one file named after what is in it (vite.config.ts), so a visit
 * makes one request for them instead of forty-nine and a returning player none. Without a pack (the dev
 * server) each is its own file.
 */
export function modelFiles(base: string, pack: string, o: GetOptions = {}): ModelFiles {
  if (!pack) return (id) => getBytes(`${base}models/${id}.glb`);
  const all = getBytes(base + pack, o).then(unpack);
  return async (id) => {
    const m = (await all).get(id);
    if (!m) throw new Error(`${id} is not in the pack`);
    return m;
  };
}
