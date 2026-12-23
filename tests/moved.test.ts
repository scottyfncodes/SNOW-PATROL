import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arrival, departure, NEW_HOST, OLD_HOST } from '../src/progress/moved';
import { loadProfile, newProfile, SAVE_KEY, type Store } from '../src/progress/profile';

const mem = (init: Record<string, string> = {}): Store & { data: Map<string, string> } => {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const save = (funds: number, savedAt: number) => JSON.stringify({ ...newProfile(), funds, savedAt, fresh: false });
const REF = `https://${OLD_HOST}/`;
const sent = (store: Store) => new URL(departure(OLD_HOST, '', store, false)!).hash;

describe('the move to the Snow Patrol address', () => {
  it('sends the old address on, keeping the query, and leaves everywhere else alone', () => {
    expect(departure(OLD_HOST, '?bench', mem(), false)).toBe(`https://${NEW_HOST}/?bench`);
    expect(departure(OLD_HOST, '', null, false)).toBe(`https://${NEW_HOST}/`);
    for (const h of [NEW_HOST, 'localhost', 'rockslide-git-x.vercel.app']) expect(departure(h, '', mem(), false)).toBeNull();
    // a home screen copy stays where it is
    expect(departure(OLD_HOST, '', mem(), true)).toBeNull();
  });

  it('carries the save across whole, and leaves the old copy where it was', () => {
    const raw = save(812, 1000);
    const old = mem({ [SAVE_KEY]: raw, 'rockslide.stats': '1', 'pulse:ignore': '1', other: 'x' });
    const here = mem();
    const a = arrival(sent(old), REF, here)!;
    expect(a.welcome).toBe(true);
    expect(a.accept()).toBe(true);
    expect(here.getItem(SAVE_KEY)).toBe(raw);
    expect(here.getItem('rockslide.stats')).toBe('1');
    expect(here.getItem('pulse:ignore')).toBe('1');
    expect(here.getItem('other')).toBeNull();
    expect(old.getItem(SAVE_KEY)).toBe(raw);
  });

  it('never overwrites progress made here: the old link again changes nothing', () => {
    const old = mem({ [SAVE_KEY]: save(812, 1000) });
    const here = mem();
    arrival(sent(old), REF, here)!.accept();
    here.setItem(SAVE_KEY, save(2000, 5000));
    expect(arrival(sent(old), REF, here)).toBeNull();
    expect(loadProfile(here)!.funds).toBe(2000);
  });

  it('asks when a patrol is already here, and remembers the answer', () => {
    const old = mem({ [SAVE_KEY]: save(812, 1000) });
    const here = mem({ [SAVE_KEY]: save(60, 5000) });
    const a = arrival(sent(old), REF, here)!;
    expect(a.welcome).toBe(false);
    expect([a.incoming.funds, a.here!.funds]).toEqual([812, 60]);
    a.decline();
    expect(loadProfile(here)!.funds).toBe(60);
    expect(arrival(sent(old), REF, here)).toBeNull();
  });

  it('asks before taking a save from a link that did not come from the old address', () => {
    const hash = sent(mem({ [SAVE_KEY]: save(812, 1000) }));
    for (const r of ['', 'https://example.com/']) expect(arrival(hash, r, mem())!.welcome).toBe(false);
  });

  it('ignores damage, and a save nobody has played', () => {
    for (const h of ['', '#patrol=', '#patrol=%', '#patrol=null', '#patrol=%7B%7D', `#patrol=${encodeURIComponent(JSON.stringify({ [SAVE_KEY]: '{' }))}`]) expect(arrival(h, REF, mem())).toBeNull();
    expect(arrival(sent(mem({ [SAVE_KEY]: JSON.stringify(newProfile()) })), REF, mem())).toBeNull();
  });

  it('takes the save out of the address before any other script loads', () => {
    const html = new TextDecoder().decode(readFileSync('index.html'));
    expect(html.indexOf('window.__arrived = location.hash')).toBeGreaterThan(0);
    expect(html.indexOf('window.__arrived = location.hash')).toBeLessThan(html.indexOf('p.js'));
  });
});
