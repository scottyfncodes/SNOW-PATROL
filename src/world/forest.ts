import { fbm2, mulberry32 } from '../sim/noise';
import { pathDistance, type PathHit, type Vec2 } from '../sim/geom';
import { BEFORE, BOWL, DISTRICTS, DOWNHILL_LIFT, GROVES, JUMPS, LAKE, LIFT, PADS, ROPE_TOW, VILLAGE, WORLD_HALF, type Jump, type Pad } from './places';
import { bowlMask, type Terrain } from './terrain';
import { INTRO, MISSIONS } from '../missions/catalog';
import { ZONES } from '../missions/control';

export interface Tree {
  x: number;
  z: number;
  y: number;
  /** height in metres */
  h: number;
  /** trunk collision radius */
  r: number;
  rot: number;
  /** 0..1 snow load on the boughs */
  snow: number;
}

const _hit: PathHit = { d: 0, t: 0, s: 0, px: 0, pz: 0, tx: 1, tz: 0 };

/** each control zone's start and its fall line (worked out once from the ground) */
let PATHS: { x: number; z: number; r: number; dx: number; dz: number }[] | null = null;
/** In one of the Tannberg avalanche paths: the start zone, and a widening track 200 m down the fall line. */
export function inAvalanchePath(t: Terrain, x: number, z: number): boolean {
  if (!PATHS) {
    PATHS = ZONES.map((q) => {
      const n = t.normal(q.x, q.z);
      const l = Math.hypot(n.x, n.z) || 1;
      return { x: q.x, z: q.z, r: q.r, dx: n.x / l, dz: n.z / l };
    });
  }
  for (const p of PATHS) {
    const ox = x - p.x;
    const oz = z - p.z;
    const along = ox * p.dx + oz * p.dz;
    if (along < -p.r - 6 || along > 200) continue;
    if (Math.abs(-ox * p.dz + oz * p.dx) < p.r + 4 + Math.max(0, along) * 0.12) return true;
  }
  return false;
}

/** Metres from a lift's line. */
function liftDistance(l: { from: Vec2; to: Vec2 }, x: number, z: number): number {
  const [ax, az] = l.from;
  const dx = l.to[0] - ax;
  const dz = l.to[1] - az;
  const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (ax + dx * u), z - (az + dz * u));
}

/**
 * Off everything cut since the forest was planted (the runs, their pads, jumps and the Weisskopf chair)?
 * Trees and rocks are laid out on `t.beforeRuns()`, then felled where this says no.
 */
export function offRuns(t: Terrain, x: number, z: number): boolean {
  if (liftDistance(DOWNHILL_LIFT, x, z) < 10) return false;
  for (const p of PADS) if (Math.hypot(x - p.x, z - p.z) < p.r + 12) return false;
  for (const g of t.routes) {
    if (g.route.kind !== 'piste') continue;
    const w = g.route.width + 8;
    const l = g.line;
    if (x < l.minX - w || x > l.maxX + w || z < l.minZ - w || z > l.maxZ + w) continue;
    pathDistance(l, x, z, _hit);
    if (_hit.d < w) return false;
  }
  return true;
}

/** the scent trails Koda leads along: a spruce on one stops him, or whoever is following him */
const trails = () => [INTRO, ...MISSIONS].flatMap((m) => m.steps.flatMap((s) => (s.kind === 'track' ? [s.trail] : [])));

/** How far a point is from the nearest scent trail (m). */
function trailDistance(lines: { x: number; z: number }[][], x: number, z: number): number {
  let best = Infinity;
  for (const l of lines)
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1];
      const dx = l[i].x - a.x;
      const dz = l[i].z - a.z;
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a.x - dx * u, z - a.z - dz * u));
    }
  return best;
}

/** Is a point clear of anything a tree must not stand on? (`pads`, `jumps`: as the forest was planted, by default as now) */
export function treeFree(t: Terrain, x: number, z: number, pads: readonly Pad[] = PADS, jumps: readonly Jump[] = JUMPS): boolean {
  if (!t.inBounds(x, z, 10)) return false;
  for (const p of pads) if (Math.hypot(x - p.x, z - p.z) < p.r + 12) return false;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 8) return false;
  for (const v of VILLAGE) if (Math.hypot(x - v.x, z - v.z) < 22) return false;
  // the town's districts are open ground, and so is every jump and its landing
  for (const d of DISTRICTS) if (Math.hypot(x - d.x, z - d.z) < d.r + 8) return false;
  for (const j of jumps) if (Math.hypot(x - j.x, z - j.z) < j.len + j.w) return false;
  {
    const a = ROPE_TOW.from, b = ROPE_TOW.to;
    const dx = b.x - a.x, dz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - (a.x + dx * u), z - (a.z + dz * u)) < 8) return false;
  }
  for (const g of t.routes) {
    const l = g.line;
    const w = g.route.width + (g.route.kind === 'piste' ? 8 : 6);
    if (x < l.minX - w || x > l.maxX + w || z < l.minZ - w || z > l.maxZ + w) continue;
    pathDistance(l, x, z, _hit);
    if (_hit.d < w) return false;
  }
  if (liftDistance(LIFT, x, z) < 12) return false;
  // the avalanche path is open ground: that is how you can tell where it runs
  if (bowlMask(x, z) > 0.15 && Math.abs(x - BOWL.cx) < BOWL.halfWidth * 0.9) return false;
  return true;
}

/** The forests: dense stands in the valley and on the lower slopes, thinning out to the tree line. */
export function plantForest(ground: Terrain, density = 1): Tree[] {
  return clearRuns(ground, layForest(ground, density));
}

/** Fell what stands on the runs; what is left stands on the ground as it is now. */
export function clearRuns(ground: Terrain, laid: readonly Tree[]): Tree[] {
  return laid.filter((tr) => offRuns(ground, tr.x, tr.z)).map((tr) => ({ ...tr, y: ground.height(tr.x, tr.z) }));
}

/** The forest as it was first planted, before the runs of today were cut through it (see BEFORE in places.ts). */
export function layForest(ground: Terrain, density = 1): Tree[] {
  const t = ground.beforeRuns();
  const clear = (x: number, z: number) => treeFree(t, x, z, BEFORE.pads, BEFORE.jumps);
  const rng = mulberry32(4242);
  const out: Tree[] = [];
  const step = 10.5 / Math.sqrt(Math.max(0.15, density));
  for (let z = -WORLD_HALF; z < WORLD_HALF; z += step) {
    for (let x = -WORLD_HALF; x < WORLD_HALF; x += step) {
      const px = x + (rng() - 0.5) * step * 0.9;
      const pz = z + (rng() - 0.5) * step * 0.9;
      const y = t.height(px, pz);
      // tree line
      if (y > 420 + fbm2(px / 60, pz / 60, 2, 3) * 40) continue;
      const stand = fbm2(px / 210, pz / 210, 3, 77) + fbm2(px / 50, pz / 50, 2, 8) * 0.35;
      const edge = y > 330 ? (y - 330) / 140 : 0;
      if (stand < -0.08 + edge) {
        // scattered singles in the open
        if (rng() > 0.04) continue;
      }
      if (t.slope(px, pz) > 0.72) continue;
      if (!clear(px, pz)) continue;
      const h = (7 + rng() * 9) * (1 - edge * 0.35);
      out.push({ x: px, z: pz, y, h, r: 0.35 + h * 0.025, rot: rng() * Math.PI * 2, snow: 0.55 + rng() * 0.45 });
    }
  }
  // groves planted on purpose
  for (const g of GROVES) {
    for (let z = g.z - g.r; z < g.z + g.r; z += g.step)
      for (let x = g.x - g.r; x < g.x + g.r; x += g.step) {
        const px = x + (rng() - 0.5) * g.step * 0.8;
        const pz = z + (rng() - 0.5) * g.step * 0.8;
        if (Math.hypot(px - g.x, pz - g.z) > g.r) continue;
        if (g.clear.some((c) => Math.hypot(px - c.x, pz - c.z) < c.r)) continue;
        if (rng() < 0.25 || !clear(px, pz) || t.slope(px, pz) > 0.72) continue;
        if (out.some((o) => Math.abs(o.x - px) < 3 && Math.abs(o.z - pz) < 3)) continue;
        const h = 7 + rng() * 7;
        out.push({ x: px, z: pz, y: t.height(px, pz), h, r: 0.35 + h * 0.025, rot: rng() * Math.PI * 2, snow: 0.7 + rng() * 0.3 });
      }
  }
  const lines = trails();
  // the Tannberg side's avalanche paths are open ground, and so are the scent trails (taken out after
  // planting, so the rest of the forest stands exactly where it did)
  return out.filter((tr) => !inAvalanchePath(t, tr.x, tr.z) && trailDistance(lines, tr.x, tr.z) > tr.r + 1.5);
}

/** A spatial hash of tree trunks, for collisions. */
export class TreeGrid {
  private cells = new Map<number, Tree[]>();
  private readonly size = 16;
  constructor(trees: readonly Tree[]) {
    for (const tr of trees) {
      const k = this.key(Math.floor(tr.x / this.size), Math.floor(tr.z / this.size));
      let c = this.cells.get(k);
      if (!c) this.cells.set(k, (c = []));
      c.push(tr);
    }
  }
  private key(i: number, j: number) {
    return (i + 4096) * 8192 + (j + 4096);
  }
  /** Trees whose trunks are within r of (x, z). */
  near(x: number, z: number, r: number, out: Tree[] = []): Tree[] {
    out.length = 0;
    const i0 = Math.floor((x - r - 1) / this.size), i1 = Math.floor((x + r + 1) / this.size);
    const j0 = Math.floor((z - r - 1) / this.size), j1 = Math.floor((z + r + 1) / this.size);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const c = this.cells.get(this.key(i, j));
        if (!c) continue;
        for (const tr of c) if (Math.hypot(tr.x - x, tr.z - z) < r + tr.r) out.push(tr);
      }
    return out;
  }
}
