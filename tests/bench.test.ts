import { describe, expect, it } from 'vitest';
import { BENCH_FIRE_AT, BENCH_LEGS, BENCH_SECONDS, benchPose, legAt, quantile, summarise, worstFrames, type FrameSample } from '../src/game/bench';
import { pad, ROUTES } from '../src/world/places';
import { buildColliders } from '../src/world/station';

// The benchmark route (?bench) has to be the same minute on every device, so that a phone's numbers can
// be compared run to run and build to build.
describe('benchmark route', () => {
  it('the legs run back to back over the whole minute, in order', () => {
    expect(BENCH_LEGS[0].from).toBe(0);
    for (let i = 1; i < BENCH_LEGS.length; i++) expect(BENCH_LEGS[i].from).toBe(BENCH_LEGS[i - 1].to);
    expect(BENCH_LEGS[BENCH_LEGS.length - 1].to).toBe(BENCH_SECONDS);
    expect(BENCH_LEGS.map((l) => l.seg)).toEqual(['yard', 'sled', 'heli', 'avalanche']);
    expect(legAt(BENCH_FIRE_AT).seg).toBe('avalanche');
  });

  it('is a function of the clock alone: the same second gives the same pose', () => {
    for (const t of [0, 3.3, 8, 19.7, 30.01, 47.9, 55, 60]) expect(benchPose(t)).toEqual(benchPose(t));
    expect(benchPose(-5)).toEqual(benchPose(0));
    expect(benchPose(99)).toEqual(benchPose(BENCH_SECONDS));
  });

  it('moves smoothly inside each leg (no jumps between frames) at a speed the vehicle can do', () => {
    const top = { yard: 3, sled: 20, heli: 45, avalanche: 0.01 };
    for (const leg of BENCH_LEGS) {
      let prev = benchPose(leg.from);
      expect(prev.speed).toBeLessThanOrEqual(top[leg.seg]);
      for (let t = leg.from + 1 / 60; t < leg.to - 1e-6; t += 1 / 60) {
        const p = benchPose(t);
        expect(p.seg).toBe(leg.seg);
        // a 60 Hz frame covers speed / 60 metres, plus a little where the route turns a corner
        expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThanOrEqual(prev.speed / 60 + 1e-6);
        prev = p;
      }
    }
  });

  it('faces the way it moves', () => {
    for (const t of [2, 12, 25, 40]) {
      const a = benchPose(t);
      const b = benchPose(t + 0.05);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      // forward is (-sin yaw, -cos yaw)
      expect((-Math.sin(a.yaw) * dx - Math.cos(a.yaw) * dz) / d).toBeGreaterThan(0.95);
    }
  });

  it('the walk round the yard is clear of every building', () => {
    const solid = buildColliders();
    const yard = BENCH_LEGS[0];
    for (let t = yard.from; t < yard.to; t += 0.1) {
      const p = benchPose(t);
      expect(solid.resolve(p.x, p.z, 0.6).hit, `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(false);
    }
  });

  it('the sled keeps to Main Street, the Lift Base Plaza and the Tannberg run, clear of every building', () => {
    const solid = buildColliders();
    const plaza = pad('resort');
    const roads = ROUTES.filter((r) => r.id === 'main' || r.id === 'piste');
    const near = (x: number, z: number) =>
      roads.some((r) =>
        r.pts.slice(1).some((b, i) => {
          const a = r.pts[i];
          const ex = b[0] - a[0];
          const ez = b[1] - a[1];
          const k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)));
          return Math.hypot(x - (a[0] + ex * k), z - (a[1] + ez * k)) <= r.width;
        }),
      );
    const sled = BENCH_LEGS[1];
    for (let t = sled.from; t < sled.to; t += 0.25) {
      const p = benchPose(t);
      const at = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
      expect(near(p.x, p.z) || Math.hypot(p.x - plaza.x, p.z - plaza.z) < plaza.r, at).toBe(true);
      expect(solid.resolve(p.x, p.z, 1.2).hit, at).toBe(false);
    }
  });
});

describe('benchmark statistics', () => {
  it('quantiles are nearest-rank on sorted values', () => {
    const v = Float64Array.from({ length: 100 }, (_, i) => i + 1);
    expect(quantile(v, 0.5)).toBe(50);
    expect(quantile(v, 0.95)).toBe(95);
    expect(quantile(v, 0.99)).toBe(99);
    expect(quantile(v, 1)).toBe(100);
    expect(quantile([], 0.5)).toBe(0);
    expect(quantile([7], 0.99)).toBe(7);
  });

  it('summarises a run: frame rate from the total time, missed frames, averages', () => {
    const s: FrameSample[] = [];
    for (let i = 0; i < 90; i++) s.push({ t: i / 60, ms: 16.7, calls: 100, tris: 1000, scale: 1 });
    for (let i = 0; i < 9; i++) s.push({ t: 2 + i / 30, ms: 33.3, calls: 200, tris: 2000, scale: 0.9 });
    s.push({ t: 3, ms: 250, calls: 300, tris: 3000, scale: 0.8 });
    const r = summarise(s);
    expect(r.frames).toBe(100);
    expect(r.fps).toBeCloseTo((1000 * 100) / (90 * 16.7 + 9 * 33.3 + 250), 6);
    expect(r.p50).toBe(16.7);
    expect(r.p95).toBe(33.3);
    expect(r.p99).toBe(33.3);
    expect(r.worst).toBe(250);
    // 16.7 ms is a 60 Hz frame on time; 33.3 is one missed; 250 missed both bars
    expect(r.over60).toBeCloseTo(0.1, 9);
    expect(r.over30).toBeCloseTo(0.01, 9);
    expect(r.calls).toBeCloseTo((90 * 100 + 9 * 200 + 300) / 100, 9);
    expect(r.minScale).toBe(0.8);
    expect(summarise([]).frames).toBe(0);
  });

  it('names the longest frames and the leg they fell in', () => {
    const s: FrameSample[] = [
      { t: 1, ms: 20, calls: 0, tris: 0, scale: 1 },
      { t: 9, ms: 300, calls: 0, tris: 0, scale: 1 },
      { t: 35, ms: 90, calls: 0, tris: 0, scale: 1 },
      { t: 50, ms: 120, calls: 0, tris: 0, scale: 1 },
    ];
    expect(worstFrames(s, 3)).toEqual([
      { t: 9, ms: 300, seg: 'sled' },
      { t: 50, ms: 120, seg: 'avalanche' },
      { t: 35, ms: 90, seg: 'heli' },
    ]);
  });
});
