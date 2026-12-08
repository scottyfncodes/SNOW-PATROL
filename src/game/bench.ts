/**
 * The benchmark route (`?bench`): one fixed minute through the heaviest places in the valley, the same
 * on every device, so a frame time measured on a phone can be compared run to run and build to build.
 *
 * The route is driven on rails by the clock (wall seconds since the run began), not by the simulation,
 * so a slow phone sees the same places at the same second as a fast one: it simply draws fewer frames
 * of them. The vehicles, Koda, the camera, the particles, the sound and the avalanche all run as in play.
 *
 * This file is pure (no DOM, no three.js) so the route and the statistics are unit-tested.
 */

export type BenchSeg = 'yard' | 'sled' | 'heli' | 'avalanche';
type Vec2 = readonly [number, number];

export interface BenchPose {
  seg: BenchSeg;
  mode: 'foot' | 'sled' | 'heli';
  x: number;
  z: number;
  /** the game's yaw convention: forward is (-sin yaw, -cos yaw) */
  yaw: number;
  /** ground speed along the route (m/s) */
  speed: number;
  /** the helicopter's height above the highest ground near its track (m) */
  agl: number;
}

export interface BenchLeg {
  seg: BenchSeg;
  mode: BenchPose['mode'];
  /** what the run does there (the start card) */
  name: string;
  /** its row on the results card, short enough for a phone held upright */
  short: string;
  from: number;
  to: number;
  pts: Vec2[];
  /** a walk round a circle instead of a polyline: centre, radius, start angle and turn rate (rad/s) */
  circle?: { x: number; z: number; r: number; a0: number; w: number };
}

/** The route: Patrol HQ's yard on foot; Main Street and the lower Tannberg run on the sled; across the
 * Weisskopf to Kessel Ridge in the helicopter; a real release of Kessel Bowl watched from the ridge. */
export const BENCH_LEGS: readonly BenchLeg[] = [
  { seg: 'yard', mode: 'foot', name: 'Patrol HQ yard on foot', short: 'Yard', from: 0, to: 8, pts: [], circle: { x: 386, z: 304, r: 6, a0: 0, w: 0.4 } },
  { seg: 'sled', mode: 'sled', name: 'Main Street and the run by sled', short: 'Sled', from: 8, to: 30, pts: [[452, 432], [453, 390], [455, 345], [459, 300], [466, 252], [482, 204], [518, 150], [560, 90]] },
  { seg: 'heli', mode: 'heli', name: 'Over the Weisskopf by helicopter', short: 'Helicopter', from: 30, to: 48, pts: [[590, -250], [300, -520], [-60, -540]] },
  { seg: 'avalanche', mode: 'foot', name: 'Kessel Bowl release', short: 'Avalanche', from: 48, to: 60, pts: [[-215, -478], [-215, -478]] },
];

export const BENCH_SECONDS = 60;
/** when the charges go off (seconds into the run) */
export const BENCH_FIRE_AT = 49;
export const BENCH_AGL = 45;

const length = (pts: readonly Vec2[]) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

export const legAt = (t: number): BenchLeg => BENCH_LEGS.find((l) => t < l.to) ?? BENCH_LEGS[BENCH_LEGS.length - 1];

/** Where the route is `t` seconds in (clamped to the run). */
export function benchPose(t: number): BenchPose {
  const tt = Math.max(0, Math.min(BENCH_SECONDS, t));
  const leg = legAt(tt);
  const u = tt - leg.from;
  const base = { seg: leg.seg, mode: leg.mode, agl: BENCH_AGL };
  if (leg.circle) {
    const c = leg.circle;
    const a = c.a0 + c.w * u;
    // moving anticlockwise round the circle (seen from above, x right, z down): the tangent is (-sin a, cos a)
    const tx = -Math.sin(a);
    const tz = Math.cos(a);
    return { ...base, x: c.x + Math.cos(a) * c.r, z: c.z + Math.sin(a) * c.r, yaw: Math.atan2(-tx, -tz), speed: Math.abs(c.w) * c.r };
  }
  const pts = leg.pts;
  const L = length(pts);
  const dur = leg.to - leg.from;
  const speed = L / dur;
  let d = Math.min(L, speed * u);
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const s = Math.hypot(bx - ax, bz - az);
    if (d <= s || i === pts.length - 1) {
      const k = s > 0 ? Math.min(1, d / s) : 0;
      const dx = s > 0 ? (bx - ax) / s : 0;
      const dz = s > 0 ? (bz - az) / s : -1;
      return { ...base, x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(-dx, -dz), speed };
    }
    d -= s;
  }
  return { ...base, x: pts[0][0], z: pts[0][1], yaw: 0, speed: 0 };
}

// ------------------------------------------------------------------ statistics

/** The value at fraction `q` (0..1) of a sorted array (nearest rank). */
export function quantile(sorted: ArrayLike<number>, q: number): number {
  const n = sorted.length;
  if (!n) return 0;
  return sorted[Math.min(n - 1, Math.max(0, Math.ceil(q * n) - 1))];
}

export interface FrameSample {
  /** seconds into the run */
  t: number;
  /** wall-clock time since the previous frame (ms) */
  ms: number;
  calls: number;
  tris: number;
  scale: number;
}

export interface FrameSummary {
  frames: number;
  fps: number;
  p50: number;
  p95: number;
  p99: number;
  worst: number;
  /** share of frames longer than one 60 Hz frame (16.7 ms, plus a little for timer jitter) */
  over60: number;
  /** share of frames longer than two 60 Hz frames (33.3 ms): the hitches you see */
  over30: number;
  calls: number;
  tris: number;
  minScale: number;
}

/** 60 Hz frames land 16.0-17.4 ms apart on a real display; only longer ones are missed frames. */
const MISSED60 = 17.5;
const MISSED30 = 34;

export function summarise(s: readonly FrameSample[]): FrameSummary {
  const n = s.length;
  if (!n) return { frames: 0, fps: 0, p50: 0, p95: 0, p99: 0, worst: 0, over60: 0, over30: 0, calls: 0, tris: 0, minScale: 1 };
  const ms = Float64Array.from(s, (f) => f.ms).sort();
  let total = 0;
  let calls = 0;
  let tris = 0;
  let minScale = 1;
  let o60 = 0;
  let o30 = 0;
  for (const f of s) {
    total += f.ms;
    calls += f.calls;
    tris += f.tris;
    minScale = Math.min(minScale, f.scale);
    if (f.ms > MISSED60) o60++;
    if (f.ms > MISSED30) o30++;
  }
  return {
    frames: n,
    fps: total > 0 ? (1000 * n) / total : 0,
    p50: quantile(ms, 0.5),
    p95: quantile(ms, 0.95),
    p99: quantile(ms, 0.99),
    worst: ms[n - 1],
    over60: o60 / n,
    over30: o30 / n,
    calls: calls / n,
    tris: tris / n,
    minScale,
  };
}

/** The longest frames of the run, longest first, with where they happened. */
export function worstFrames(s: readonly FrameSample[], k = 5): { t: number; ms: number; seg: BenchSeg }[] {
  return [...s]
    .sort((a, b) => b.ms - a.ms)
    .slice(0, k)
    .map((f) => ({ t: f.t, ms: f.ms, seg: legAt(f.t).seg }));
}
