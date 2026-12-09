import { describe, expect, it } from 'vitest';
import { CARRY, forwardSpeed, glideSpeed, newGlider, SKIS, SLED, sledThrottle, stepGlider, type GlideProfile, type Glider } from '../src/actors/glide';
import type { Colliders } from '../src/world/colliders';
import type { Terrain } from '../src/world/terrain';

// Sled handling, measured on a flat packed field with the real model at 60 Hz (Phase 3, Stage 3).
// Before: the turn came on in full on the first frame (a key tap snapped the sled round), the sled turned
// the same 15 m circle at 80 km/h as at 40 (about 3.3 g), and a thumb pushed hard sideways on the stick
// took the throttle off, so a tight turn coasted to a stop.
const flat = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), surface: () => 'packed', inBounds: () => true } as unknown as Terrain;
const open = { resolve: (x: number, z: number) => ({ hit: false, x, z, nx: 0, nz: 0 }) } as unknown as Colliders;
const DT = 1 / 60;

/** a glider rolling forward (towards -z) at `kmh` */
const rolling = (kmh: number): Glider => {
  const g = newGlider(0, 0, 0, flat);
  g.vz = -kmh / 3.6;
  return g;
};
/** steer and throttle for `frames`; the yaw rate (rad/s) of each frame */
const drive = (g: Glider, p: GlideProfile, steer: number, throttle: number, frames: number) => {
  const rates: number[] = [];
  for (let i = 0; i < frames; i++) {
    const y = g.yaw;
    stepGlider(g, p, steer, throttle, DT, flat, open, null);
    rates.push((y - g.yaw) / DT);
  }
  return rates;
};
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

describe('sled handling', () => {
  it('the turn builds over about a tenth of a second instead of snapping in', () => {
    const r = drive(rolling(40), SLED, 1, 1, 40);
    const steady = mean(r.slice(25, 40));
    expect(r[0]).toBeLessThan(steady * 0.3);
    // 90% of the turn within 0.3 s: weight, not lag
    expect(r.findIndex((v) => v >= steady * 0.9)).toBeLessThan(0.3 / DT);
  });

  it('lets go and counter-steers quicker than it turns in', () => {
    const g = rolling(40);
    drive(g, SLED, 1, 1, 40);
    const out = drive(g, SLED, 0, 1, 30);
    const back = out.findIndex((v) => Math.abs(v) < out[0] * 0.1);
    const g2 = rolling(40);
    const into = drive(g2, SLED, 1, 1, 30);
    const steady = mean(drive(g2, SLED, 1, 1, 15));
    const reach = into.findIndex((v) => v >= steady * 0.9);
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThan(reach);
  });

  it('the faster, the wider: no tighter than the snow can hold at speed, as agile as before slowly', () => {
    const lat = SLED.handling!.latMax;
    // every frame of a full turn from 80 km/h: speed x turn rate never above the cap
    const g = rolling(80);
    let tightest = Infinity;
    for (let i = 0; i < 90; i++) {
      const y = g.yaw;
      stepGlider(g, SLED, 1, 1, DT, flat, open, null);
      const rate = (y - g.yaw) / DT;
      const v = glideSpeed(g);
      expect(v * rate).toBeLessThanOrEqual(lat * 1.03);
      if (v > 21 && rate > 0.5) tightest = Math.min(tightest, v / rate);
    }
    // above 75 km/h, no circle tighter than 17 m (it was 15 m at 80 km/h)
    expect(tightest).toBeGreaterThan(17);
    expect(tightest).toBeLessThan(Infinity);
    // 20 km/h: the cap does not come into it: the full turn rate, as before (1.72 rad/s)
    expect(mean(drive(rolling(20), SLED, 1, 0, 40).slice(25))).toBeGreaterThan(1.6);
  });

  it('a hard sideways push keeps the sled moving through the turn', () => {
    const g = rolling(60);
    for (let i = 0; i < 400; i++) stepGlider(g, SLED, 1, sledThrottle(1, 0, forwardSpeed(g)), DT, flat, open, null);
    // it used to coast to a stop (0 km/h after 6.7 s)
    expect(glideSpeed(g) * 3.6).toBeGreaterThan(25);
  });

  it('only once moving, and pulling back still brakes', () => {
    expect(sledThrottle(1, 0, 0)).toBe(0);
    expect(sledThrottle(1, 0, CARRY.from + 1)).toBeCloseTo(CARRY.share);
    expect(sledThrottle(1, -1, 20)).toBe(-1);
    expect(sledThrottle(0.2, 1, 20)).toBe(1);
  });

  it('leaves the skis as they were: their turn is immediate', () => {
    const g = newGlider(0, 0, 0, flat);
    g.vz = -8;
    const r = drive(g, SKIS, 1, 0, 10);
    expect(r[0]).toBeGreaterThan(mean(r.slice(5)) * 0.9);
  });
});
