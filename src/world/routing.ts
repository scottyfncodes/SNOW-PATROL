import { makePolyline, pathPointAt } from '../sim/geom';
import { ROUTES, VILLAGE, type Route } from './places';
import { GARAGE, LODGE } from './station';

/**
 * The route line's way-finding: the valley's roads and tracks as a graph (the ones lined with snow
 * poles), and the way along them from where you are to where the job is. Join the nearest road, follow
 * the network, leave it nearest the target; if the roads would be a long way round (or you are close),
 * go straight. It leaves a building by its door, and never points straight up a bank the sled cannot
 * climb when a road goes round. Pure and deterministic, so it is tested on its own.
 */

export interface Pt {
  x: number;
  z: number;
}

interface Node extends Pt {
  edges: { to: number; d: number }[];
}

/** spacing of graph nodes along each road (m) */
const STEP = 20;
/** nodes of different roads this close are a junction */
const JOIN = 9;

/**
 * Ways driven every day that are no road on the map, so they have no poles: out of the vehicle yard to
 * Main Street, on from the top of it across the plaza, and from the wood in the hollow round the back of
 * the village to the gap beside the bar. The last point of each joins the nearest road.
 */
const YARD_WAY: Pt[] = [{ x: 396, z: 276 }, { x: 394, z: 288 }, { x: 401, z: 302 }, { x: 412, z: 317 }, { x: 434, z: 325 }, { x: 455, z: 332 }];
const DRIVES: Pt[][] = [
  YARD_WAY,
  [{ x: 474, z: 236 }, { x: 467, z: 250 }],
  [{ x: 542, z: 284 }, { x: 524, z: 294 }, { x: 495, z: 299 }, { x: 491, z: 318 }, { x: 458, z: 319 }],
];

/** The rooms you can be in, and the ground just outside each one's door. */
const ROOMS = [
  { ...LODGE, out: { x: LODGE.x + LODGE.w / 2 + 3, z: LODGE.z } },
  { ...GARAGE, out: YARD_WAY[0] },
];
const roomAt = (p: Pt) => ROOMS.find((r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2);

export class RoadNet {
  readonly nodes: Node[] = [];

  constructor(routes: readonly Route[] = ROUTES) {
    const link = (a: number, b: number) => {
      const d = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z);
      this.nodes[a].edges.push({ to: b, d });
      this.nodes[b].edges.push({ to: a, d });
    };
    const owner: number[] = [];
    routes.forEach((r, ri) => {
      const line = makePolyline(r.pts);
      const n = Math.max(1, Math.ceil(line.length / STEP));
      let prev = -1;
      for (let k = 0; k <= n; k++) {
        const p = pathPointAt(line, (k / n) * line.length);
        const i = this.nodes.push({ x: p.x, z: p.z, edges: [] }) - 1;
        owner.push(ri);
        if (prev >= 0) link(prev, i);
        prev = i;
      }
    });
    // junctions: where one road meets another (a shared end, or an end on the other's side)
    for (let a = 0; a < this.nodes.length; a++) {
      for (let b = a + 1; b < this.nodes.length; b++) {
        if (owner[a] === owner[b]) continue;
        if (Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z) < JOIN) link(a, b);
      }
    }
    for (const way of DRIVES) {
      const road = this.nearest(way[way.length - 1]).i;
      let prev = -1;
      for (const p of way) {
        const i = this.nodes.push({ ...p, edges: [] }) - 1;
        if (prev >= 0) link(prev, i);
        prev = i;
      }
      link(prev, road);
    }
  }

  /** The road nearest a point: with `open`, the nearest it can be reached from (or none: d is Infinity). */
  nearest(p: Pt, open?: (n: Pt) => boolean): { i: number; d: number } {
    let i = 0;
    let d = Infinity;
    for (let k = 0; k < this.nodes.length; k++) {
      const dk = Math.hypot(this.nodes[k].x - p.x, this.nodes[k].z - p.z);
      if (dk < d && (!open || open(this.nodes[k]))) {
        d = dk;
        i = k;
      }
    }
    return { i, d };
  }

  /** Shortest way along the roads between two nodes (Dijkstra; a couple of hundred nodes). */
  path(from: number, to: number): { pts: Pt[]; length: number } | null {
    const n = this.nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    dist[from] = 0;
    for (;;) {
      let u = -1;
      let best = Infinity;
      for (let k = 0; k < n; k++) if (!done[k] && dist[k] < best) ((best = dist[k]), (u = k));
      if (u < 0) return null;
      if (u === to) break;
      done[u] = 1;
      for (const e of this.nodes[u].edges) {
        const nd = dist[u] + e.d;
        if (nd < dist[e.to]) {
          dist[e.to] = nd;
          prev[e.to] = u;
        }
      }
    }
    const pts: Pt[] = [];
    for (let k = to; k >= 0; k = prev[k]) pts.push({ x: this.nodes[k].x, z: this.nodes[k].z });
    pts.reverse();
    return { pts, length: dist[to] };
  }
}

export interface Way {
  pts: Pt[];
  length: number;
  /** follows roads (false: straight there) */
  roads: boolean;
}

const lengthOf = (pts: Pt[]) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

/** steeper than this over a dozen metres (rise per metre, about 22 degrees) a loaded sled loses its run */
const TOO_STEEP = 0.4;

/** The straight line from `a` to `b` goes up a bank the sled may not make. */
export function climbs(a: Pt, b: Pt, ground: (x: number, z: number) => number): boolean {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const at = (s: number) => ground(a.x + ((b.x - a.x) * s) / d, a.z + ((b.z - a.z) * s) / d);
  for (let s = 0; s + 12 <= d; s += 4) if (at(s + 12) - at(s) > 12 * TOO_STEEP) return true;
  return false;
}

/** how wide a berth a sled gives the middle of a house (m) */
const HOUSE = 8.5;

/** The straight line from `a` to `b` runs into somebody's house, or cuts the corner of one of ours. */
function throughTown(a: Pt, b: Pt): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
  for (const r of ROOMS)
    for (let i = 0; i <= n; i++) if (Math.abs(a.x + ((b.x - a.x) * i) / n - r.x) < r.w / 2 + 3.5 && Math.abs(a.z + ((b.z - a.z) * i) / n - r.z) < r.d / 2 + 3.5) return true;
  const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
  return VILLAGE.some((v) => {
    const u = ((v.x - a.x) * (b.x - a.x) + (v.z - a.z) * (b.z - a.z)) / l2;
    // (a building at either end is where you are going, not in the way)
    if (u < 0.08 || u > 0.92) return false;
    return Math.hypot(a.x + (b.x - a.x) * u - v.x, a.z + (b.z - a.z) * u - v.z) < HOUSE;
  });
}

/**
 * The way from `a` to `b`: along the roads when that is the sensible way, else straight. From inside a
 * building it leaves by the door, and into one it arrives by it. Given the ground's height (on a sled or
 * skis: on foot you can go up anything), a straight line up a steep bank or through a house is no way if
 * the roads go round it.
 */
export function wayTo(net: RoadNet, a: Pt, b: Pt, ground?: (x: number, z: number) => number): Way {
  const from = roomAt(a);
  const to = roomAt(b);
  if (from !== to) {
    const w = outdoors(net, from ? from.out : a, to ? to.out : b, ground);
    const pts = [...(from ? [a] : []), ...w.pts, ...(to ? [b] : [])];
    return { pts, length: lengthOf(pts), roads: w.roads };
  }
  return outdoors(net, a, b, ground);
}

function outdoors(net: RoadNet, a: Pt, b: Pt, ground?: (x: number, z: number) => number): Way {
  const straight = Math.hypot(b.x - a.x, b.z - a.z);
  const direct: Way = { pts: [a, b], length: straight, roads: false };
  // can a sled go straight from one to the other? (short hops are always tried)
  const open = (p: Pt, q: Pt) => !ground || Math.hypot(q.x - p.x, q.z - p.z) < 12 || !(climbs(p, q, ground) || throughTown(p, q));
  const barred = !open(a, b);
  if (straight < 90 && !barred) return direct;
  const s = net.nearest(a, (n) => open(a, n));
  const e = net.nearest(b, (n) => open(n, b));
  // roads only help if both ends are near one, and the trip along them is not a long way round
  if (s.d > straight * 0.45 || e.d > straight * 0.45 || s.i === e.i) return direct;
  const p = net.path(s.i, e.i);
  if (!p) return direct;
  // join and leave the road where it makes the trip shortest (not always at the nearest node)
  const road = p.pts;
  const tail: number[] = new Array(road.length).fill(0);
  for (let i = road.length - 2; i >= 0; i--) tail[i] = tail[i + 1] + Math.hypot(road[i + 1].x - road[i].x, road[i + 1].z - road[i].z);
  let first = 0;
  for (let k = 1; k < Math.min(road.length, 6); k++) if (open(a, road[k]) && Math.hypot(road[k].x - a.x, road[k].z - a.z) + tail[k] < Math.hypot(road[first].x - a.x, road[first].z - a.z) + tail[first] - 0.5) first = k;
  let last = road.length - 1;
  for (let k = road.length - 2; k > Math.max(first, road.length - 7); k--) if (open(road[k], b) && tail[first] - tail[k] + Math.hypot(road[k].x - b.x, road[k].z - b.z) < tail[first] - tail[last] + Math.hypot(road[last].x - b.x, road[last].z - b.z) - 0.5) last = k;
  const pts = [a, ...road.slice(first, last + 1), b];
  const length = lengthOf(pts);
  if (length > straight * (barred ? 4 : 2.2)) return direct;
  return { pts, length, roads: true };
}

/** The next `ahead` metres of a way, starting from the point on it nearest `from`. */
export function trimWay(way: Way, from: Pt, ahead: number): Pt[] {
  const pts = way.pts;
  if (pts.length < 2) return pts;
  // nearest segment to where you are now
  let seg = 0;
  let best = Infinity;
  let cut: Pt = pts[0];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((from.x - a.x) * dx + (from.z - a.z) * dz) / l2));
    const c = { x: a.x + dx * u, z: a.z + dz * u };
    const d = Math.hypot(c.x - from.x, c.z - from.z);
    if (d < best) {
      best = d;
      seg = i;
      cut = c;
    }
  }
  const out: Pt[] = [from];
  if (best > 1) out.push(cut);
  let left = ahead - (best > 1 ? best : 0);
  let at = cut;
  for (let i = seg + 1; i < pts.length && left > 0; i++) {
    const d = Math.hypot(pts[i].x - at.x, pts[i].z - at.z);
    if (d >= left) {
      const f = left / d;
      out.push({ x: at.x + (pts[i].x - at.x) * f, z: at.z + (pts[i].z - at.z) * f });
      return out;
    }
    out.push(pts[i]);
    left -= d;
    at = pts[i];
  }
  return out;
}
