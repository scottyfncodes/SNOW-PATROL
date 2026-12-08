import { describe, expect, it } from 'vitest';
import { BLAST, buzz, HitStop, hitStopScale, HIT_FLOOR, HIT_HOLD, HIT_TOTAL, LANDING } from '../src/game/feel';

describe('hit-stop', () => {
  it('nearly freezes the world for the hold, then eases back to full speed', () => {
    expect(hitStopScale(0)).toBe(HIT_FLOOR);
    expect(hitStopScale(HIT_HOLD * 0.9)).toBe(HIT_FLOOR);
    let last = HIT_FLOOR;
    for (let t = HIT_HOLD; t <= HIT_TOTAL; t += 0.02) {
      const k = hitStopScale(t);
      expect(k).toBeGreaterThanOrEqual(last - 1e-9);
      last = k;
    }
    expect(hitStopScale(HIT_TOTAL)).toBe(1);
    expect(hitStopScale(5)).toBe(1);
  });

  it('is a short beat: under half a second of lost world time', () => {
    let world = 0;
    for (let t = 0; t < HIT_TOTAL; t += 1 / 240) world += hitStopScale(t) / 240;
    expect(HIT_TOTAL - world).toBeLessThan(0.3);
    expect(HIT_TOTAL).toBeLessThan(0.6);
  });
});

describe('haptics', () => {
  it('does nothing (and never throws) where the browser cannot vibrate, or when switched off', () => {
    expect(() => buzz(true, [20])).not.toThrow();
    expect(() => buzz(false, [20])).not.toThrow();
  });
});

describe('the hit-stop clock (wall time)', () => {
  /** play a stop at a steady frame rate; how long it lasts on the wall and the slowest frame */
  const play = (fps: number) => {
    const h = new HitStop();
    h.start();
    let wall = 0;
    let slowest = 1;
    while (h.running && wall < 5) {
      slowest = Math.min(slowest, h.step(1 / fps));
      wall += 1 / fps;
    }
    return { wall, slowest };
  };

  it('lasts the same wall time at 60, 30 and 10 fps (a phone dropping frames does not drag it out)', () => {
    for (const fps of [60, 30, 10, 5]) {
      const r = play(fps);
      expect(r.wall).toBeGreaterThanOrEqual(HIT_TOTAL - 1e-9);
      expect(r.wall).toBeLessThan(HIT_TOTAL + 1 / fps + 1e-9);
    }
  });

  it('reaches the floor at any frame rate, even when one frame is longer than the hold', () => {
    for (const fps of [60, 30, 10, 5, 4]) expect(play(fps).slowest).toBe(HIT_FLOOR);
  });

  it('does nothing when no stop is running', () => {
    const h = new HitStop();
    expect(h.running).toBe(false);
    expect(h.step(0.016)).toBe(1);
  });
});

describe('the landing stop', () => {
  it('is short and light next to the blast', () => {
    expect(LANDING.hold + LANDING.ease).toBeLessThan(0.25);
    expect(LANDING.floor).toBeGreaterThan(BLAST.floor);
  });

  it('never cuts the blast short, and the blast replaces a landing', () => {
    const h = new HitStop();
    h.start(BLAST);
    h.step(0.03);
    h.start(LANDING);
    expect(h.shape).toBe(BLAST);
    expect(h.t).toBeCloseTo(0.03, 9);
    const k = new HitStop();
    k.start(LANDING);
    k.step(0.016);
    k.start(BLAST);
    expect(k.shape).toBe(BLAST);
    expect(k.step(0.016)).toBe(HIT_FLOOR);
  });

  it('a second hard landing restarts it', () => {
    const h = new HitStop();
    h.start(LANDING);
    h.step(0.1);
    h.start(LANDING);
    expect(h.t).toBe(0);
    expect(h.step(0.016)).toBe(LANDING.floor);
  });
});
