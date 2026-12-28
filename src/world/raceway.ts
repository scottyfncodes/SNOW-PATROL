import { pathPointAt, type Polyline, type Vec2, makePolyline } from '../sim/geom';
import { route } from './places';

/**
 * The race furniture of the Weisskopf Downhill, worked out from its line: gates to ski through, safety
 * nets on the outside of the fast bends, and on both runs the start and finish the clock runs between.
 */

const LINES = new Map<string, Polyline>();
export function runLine(id: string): Polyline {
  let l = LINES.get(id);
  if (!l) LINES.set(id, (l = makePolyline(route(id).pts)));
  return l;
}

/** The timed runs: metres along the line where the clock starts, splits and stops. */
export interface Course {
  id: string;
  name: string;
  start: number;
  split: number;
  finish: number;
}
export const COURSES: Course[] = [
  { id: 'downhill', name: 'Weisskopf Downhill', start: 18, split: 470, finish: runLine('downhill').length - 85 },
  { id: 'piste', name: 'Tannberg Run', start: 24, split: 300, finish: runLine('piste').length - 24 },
];

export interface GatePost {
  x: number;
  z: number;
  /** the way the run goes there */
  tx: number;
  tz: number;
  red: boolean;
  half: number;
}
/** Panel gates down the downhill, red and blue in turn, wide enough to take at any speed. */
export function gates(): GatePost[] {
  const l = runLine('downhill');
  const c = COURSES[0];
  const out: GatePost[] = [];
  const n = 13;
  for (let i = 1; i < n; i++) {
    const p = pathPointAt(l, c.start + ((c.finish - c.start) * i) / n);
    out.push({ ...p, red: i % 2 === 1, half: 6.5 });
  }
  return out;
}

export interface NetPanel {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}
/** Safety netting along the outside of the downhill's bends, just behind the snow bank. */
export function nets(): NetPanel[] {
  const l = runLine('downhill');
  const off = route('downhill').width + 5.5;
  const out: NetPanel[] = [];
  const step = 8;
  const heading = (s: number) => {
    const p = pathPointAt(l, s);
    return Math.atan2(p.tx, p.tz);
  };
  for (let s = 60; s < l.length - 70; s += step) {
    let d = heading(s + 32) - heading(s - 32);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 0.42) continue;
    // turning left (towards +heading) leaves the outside on the right, and the other way about
    const side = d > 0 ? -1 : 1;
    const at = (q: number) => {
      const p = pathPointAt(l, q);
      return { x: p.x + p.tz * side * off, z: p.z - p.tx * side * off };
    };
    const a = at(s);
    const b = at(s + step);
    out.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z });
  }
  // and round the outside of the Fernhut Track's hairpin, above the drop beside the Tannberg Run
  const bend: Vec2[] = [[629, 119], [619, 126.5], [608, 123], [597, 119.5], [586, 116]];
  for (let i = 1; i < bend.length; i++) out.push({ ax: bend[i - 1][0], az: bend[i - 1][1], bx: bend[i][0], bz: bend[i][1] });
  return out;
}
