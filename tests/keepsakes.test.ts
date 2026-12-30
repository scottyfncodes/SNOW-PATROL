import { describe, expect, it } from 'vitest';
import { mission } from '../src/missions/catalog';
import { CARDS_MAX, KEEPSAKES, newOnWall, wallOf } from '../src/progress/keepsakes';

describe('the wall by the lodge door', () => {
  it('is bare on the first morning, and every thing on it is from a job that exists', () => {
    expect(wallOf({})).toEqual({ things: [], cards: 0 });
    for (const k of KEEPSAKES) expect(mission(k.mission), k.mission).toBeTruthy();
    expect(new Set(KEEPSAKES.map((k) => k.id)).size).toBe(KEEPSAKES.length);
  });

  it('is read from the jobs already in the save, so an old patrol finds its wall full', () => {
    const all = Object.fromEntries(KEEPSAKES.map((k) => [k.mission, 1]));
    expect(wallOf(all).things).toHaveLength(KEEPSAKES.length);
    expect(wallOf({ intro: 1, rounds: 3 }).things).toEqual(['drawing']);
  });

  it('pins up a postcard for each call answered, until it is full', () => {
    expect(wallOf({ 'call:skier:1': 1, 'call:sled:2': 1 }).cards).toBe(2);
    expect(wallOf({ 'call:skier:1': 40 }).cards).toBe(CARDS_MAX);
  });

  it('knows what is new since you last looked: once, and never after a reload', () => {
    const before = wallOf({ intro: 1 });
    const now = wallOf({ intro: 1, skier: 1 });
    expect(newOnWall(before, now)).toBe('glove');
    expect(newOnWall(now, now)).toBeNull();
  });
});
