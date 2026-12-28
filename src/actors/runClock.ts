import { pathDistance, type PathHit } from '../sim/geom';
import { route } from '../world/places';
import { COURSES, runLine, type Course } from '../world/raceway';

/**
 * The clock on the two runs. Ski across the start and it runs; a split halfway against your best, and a time
 * at the bottom. Leave the run, turn back or stand about and it quietly stops: nothing to fail.
 */
export interface RunBest {
  t: number;
  split: number;
}
export interface RunClock {
  course: Course | null;
  t: number;
  split: number;
  top: number;
  /** metres along each course last step (to see a line being crossed) */
  last: Record<string, number>;
  off: number;
}
export type ClockEvent = { type: 'start' | 'split' | 'finish'; course: Course; t: number; split: number; top: number };

export const newRunClock = (): RunClock => ({ course: null, t: 0, split: 0, top: 0, last: {}, off: 0 });

/** seconds off the run, or standing still, before the clock gives up on you */
const PATIENCE = 4;
const _hit: PathHit = { d: 0, t: 0, s: 0, px: 0, pz: 0, tx: 1, tz: 0 };

/** One step on skis at (x, z), `speed` m/s along the snow. */
export function stepRunClock(c: RunClock, x: number, z: number, speed: number, dt: number): ClockEvent | null {
  let ev: ClockEvent | null = null;
  const say = (type: ClockEvent['type']) => (ev = { type, course: c.course!, t: c.t, split: c.split, top: c.top });
  if (c.course) {
    c.t += dt;
    c.top = Math.max(c.top, speed);
  }
  for (const k of COURSES) {
    if (c.course && c.course !== k) continue;
    const w = route(k.id).width;
    pathDistance(runLine(k.id), x, z, _hit);
    const on = _hit.d < w + 5;
    const s = _hit.s;
    const was = c.last[k.id] ?? Infinity;
    c.last[k.id] = on ? s : Infinity;
    if (!c.course) {
      // over the start line, going down it
      if (on && was < k.start && s >= k.start && s < k.start + 12) {
        c.course = k;
        c.t = c.split = c.top = c.off = 0;
        say('start');
        return ev;
      }
      continue;
    }
    c.off = on && speed > 1 ? 0 : c.off + dt;
    if (c.off > PATIENCE) {
      c.course = null;
      return null;
    }
    if (!on) continue;
    if (!c.split && s >= k.split) {
      c.split = c.t;
      say('split');
    }
    if (c.split && s >= k.finish) {
      say('finish');
      c.course = null;
    }
  }
  return ev;
}

/** 38.42, or 1:04.10 over the minute */
export function runTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = (t - m * 60).toFixed(2);
  return m ? `${m}:${s.padStart(5, '0')}` : s;
}
