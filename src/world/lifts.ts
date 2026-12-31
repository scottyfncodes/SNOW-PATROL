import type { Vec2 } from '../sim/geom';
import { DOWNHILL_LIFT, LIFT } from './places';
import type { Terrain } from './terrain';

/** The two chairlifts: where they stand, and the cable the chairs (and you) ride along. */
export interface Lift {
  id: 'tannberg' | 'weisskopf';
  from: Vec2;
  to: Vec2;
  /** where the towers stand, 0 bottom .. 1 top: off the runs the line crosses */
  at: number[];
  chairs: number;
  /** seconds the ride takes (fast-forwarded) */
  secs: number;
  /** what the toast says as you sit down */
  toast: string;
  /** where you are set down, facing down the run */
  off: { x: number; z: number; yaw: number };
}

export const LIFTS: Lift[] = [
  { id: 'tannberg', ...LIFT, at: [0, 0.08, 0.19, 0.27, 0.33, 0.535, 0.62, 0.71, 0.785, 0.915, 1], chairs: 22, secs: 9, toast: 'Chairlift to the top station', off: { x: 588, z: -321, yaw: Math.PI * 0.93 } },
  { id: 'weisskopf', ...DOWNHILL_LIFT, at: Array.from({ length: 18 }, (_, i) => i / 17), chairs: 34, secs: 16, toast: 'Weisskopf chair, to the top', off: { x: 186, z: -753, yaw: 2.75 } },
];

export interface CablePoint {
  x: number;
  y: number;
  z: number;
}

export interface Tower extends CablePoint {
  /** metres of steel, snow to cross-arm */
  h: number;
  /** 0 bottom .. 1 top */
  f: number;
}

/** the chairs hang under the cable: this much air under it, everywhere but at the two ends */
const CLEAR = 6;

/**
 * The towers, bottom to top (`y` is where the cable runs). The end ones are low, so you can step on and off;
 * the ones between are as tall as the ground under their spans needs.
 */
export function liftTowers(t: Pick<Terrain, 'height'>, l: Lift): Tower[] {
  const out: Tower[] = l.at.map((f) => {
    const x = l.from[0] + (l.to[0] - l.from[0]) * f;
    const z = l.from[1] + (l.to[1] - l.from[1]) * f;
    const h = f === 0 || f === 1 ? 6 : 10;
    return { x, y: t.height(x, z) + h - 0.2, z, h, f };
  });
  for (let pass = 0; pass < 6; pass++)
    for (let i = 0; i < out.length - 1; i++) {
      let short = 0;
      for (let u = 0.1; u < 0.95; u += 0.1) {
        // (the first and last few metres come down to the platforms)
        if ((i === 0 && u < 0.35) || (i === out.length - 2 && u > 0.65)) continue;
        const c = span(out[i], out[i + 1], u);
        short = Math.max(short, t.height(c.x, c.z) + CLEAR - c.y);
      }
      if (short <= 0) continue;
      for (const w of [out[i], out[i + 1]])
        if (w.f > 0 && w.f < 1 && w.h < 20) {
          const up = Math.min(short, 20 - w.h);
          w.h += up;
          w.y += up;
        }
    }
  return out;
}

function span(a: CablePoint, b: CablePoint, u: number): CablePoint {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - 4 * u * (1 - u) * 0.8, z: a.z + (b.z - a.z) * u };
}

/** The cable at `f` (0 bottom .. 1 top), sagging a little between towers. */
export function cableAt(towers: readonly Tower[], f: number): CablePoint {
  const g = Math.min(1, Math.max(0, f));
  let i = 0;
  while (i < towers.length - 2 && towers[i + 1].f < g) i++;
  const a = towers[i];
  const b = towers[i + 1];
  return span(a, b, (g - a.f) / (b.f - a.f));
}

/** chairs go round at this much of the loop a second */
export const LIFT_SPEED = 0.006;

export interface ChairPlace extends CablePoint {
  /** 0 bottom .. 1 top */
  f: number;
  up: boolean;
  yaw: number;
}

/** Where chair `i` of `n` hangs with the loop at `phase`: up one side of the cable and down the other. */
export function chairAt(towers: readonly Tower[], phase: number, i: number, n: number): ChairPlace {
  const at = (((phase + i / n) % 1) + 1) % 1;
  const up = at < 0.5;
  const f = up ? at * 2 : (1 - at) * 2;
  const a = towers[0];
  const b = towers[towers.length - 1];
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  const p = cableAt(towers, f);
  const side = up ? 1.5 : -1.5;
  return { x: p.x + Math.cos(heading) * side, y: p.y, z: p.z - Math.sin(heading) * side, f, up, yaw: heading + (up ? 0 : Math.PI) };
}
