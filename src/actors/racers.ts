import { makePolyline, pathDistance, pathPointAt, type PathHit, type Polyline, type Vec2 } from '../sim/geom';
import { mulberry32 } from '../sim/noise';
import type { Colliders } from '../world/colliders';
import { COURSES, runLine } from '../world/raceway';
import type { Terrain } from '../world/terrain';
import { glideSpeed, newGlider, type Glider } from './glide';
import { newSki, stepSkis, type SkiInput, type SkiState } from './ski';

/**
 * The Tannberg race club, skiing the course you set. They are on the same skis and the same snow as you
 * (stepSkis), each looking a second down the hill and steering for the next gate, so a gate planted wide
 * makes them work for it and a straight course is a fast one. Pure: the scene is render/clubRace.ts.
 */

export interface Gate {
  x: number;
  z: number;
}

/** half the width of a race gate (m): the panels stand this far either side of where you planted it */
export const GATE_HALF = 3.4;

export interface RacerSpec {
  name: string;
  /** the pace they are happy at (m/s) */
  pace: number;
  /** Mia, forerunning: nine, and in no hurry */
  kid?: boolean;
}
/** Ingrid is the one to beat. */
export const CLUB: RacerSpec[] = [
  { name: 'Oskar', pace: 19.4 },
  { name: 'Frida', pace: 20.6 },
  { name: 'Ingrid', pace: 21.4 },
];
export const FORERUNNER: RacerSpec = { name: 'Mia', pace: 13.5, kid: true };

export interface Racer extends RacerSpec {
  g: Glider;
  k: SkiState;
  inp: SkiInput;
  state: 'wait' | 'run' | 'down';
  /** seconds before they go */
  gap: number;
  t: number;
  /** gates taken cleanly */
  took: number;
  next: number;
  /** where they pull up below the finish */
  park: { x: number; z: number };
}

const COURSE = COURSES.find((c) => c.id === 'piste')!;
/** how far down the hill they look (seconds) */
const LOOK = 0.6;

const _hit: PathHit = { d: 0, t: 0, s: 0, px: 0, pz: 0, tx: 1, tz: 0 };

export class ClubRace {
  readonly racers: Racer[];
  /** the way down: the run to the first gate, through each of them, and over the finish */
  readonly line: Polyline;

  constructor(private readonly t: Terrain, readonly gates: readonly Gate[], seed: number, field: readonly RacerSpec[]) {
    const run = runLine('piste');
    const s0 = this.along(gates[0]);
    const pts: Vec2[] = [];
    for (let s = COURSE.start - 12; s < s0 - 32; s += 14) {
      const p = pathPointAt(run, s);
      pts.push([p.x, p.z]);
    }
    for (const g of gates) pts.push([g.x, g.z]);
    for (const s of [COURSE.finish - 12, COURSE.finish, COURSE.finish + 10]) {
      const p = pathPointAt(run, s);
      pts.push([p.x, p.z]);
    }
    this.line = makePolyline(pts);
    const end = pathPointAt(run, COURSE.finish + 16);
    const rng = mulberry32(seed * 31 + 11);
    let at = 3;
    this.racers = field.map((f, i) => {
      const a = pathPointAt(run, COURSE.start - 9);
      const g = newGlider(a.x, a.z, Math.atan2(-a.tx, -a.tz), t);
      const side = i % 2 ? 1 : -1;
      const out = 8.5 + Math.floor(i / 2) * 2.4;
      const r: Racer = { ...f, pace: f.pace * (0.97 + rng() * 0.06), g, k: newSki(), inp: { steer: 0, throttle: 0 }, state: 'wait', gap: at, t: 0, took: 0, next: 0, park: { x: end.x + end.tz * side * out, z: end.z - end.tx * side * out } };
      at += f.kid ? 13 : 9;
      return r;
    });
  }

  /** metres down the run */
  along(p: { x: number; z: number }): number {
    pathDistance(runLine('piste'), p.x, p.z, _hit);
    return _hit.s;
  }

  get done() {
    return this.racers.every((r) => r.state === 'down' && glideSpeed(r.g) < 0.5);
  }

  /** The quickest down so far (the forerunner does not count: she is only opening the course). */
  leader(): Racer | null {
    let best: Racer | null = null;
    for (const r of this.racers) if (r.state === 'down' && !r.kid && (!best || r.t < best.t)) best = r;
    return best;
  }

  /** One frame. `you`: where you are, so nobody skis over you. Returns whoever set off or crossed the line. */
  step(dt: number, solid: Colliders, you: { x: number; z: number } | null): { type: 'off' | 'down'; r: Racer }[] {
    const ev: { type: 'off' | 'down'; r: Racer }[] = [];
    for (const r of this.racers) {
      if (r.state === 'wait') {
        r.gap -= dt;
        if (r.gap > 0) continue;
        r.state = 'run';
        ev.push({ type: 'off', r });
      }
      const v = glideSpeed(r.g);
      if (r.state === 'down' && v < 0.4) {
        r.g.vx = r.g.vz = 0;
        r.inp.steer = r.inp.throttle = 0;
        r.k.skid *= 1 - Math.min(1, dt * 4);
        r.g.lean *= 1 - Math.min(1, dt * 4);
        continue;
      }
      this.steer(r, v, you);
      const s0 = this.along(r.g);
      stepSkis(r.g, r.k, r.inp, dt, this.t, solid, null);
      const s1 = this.along(r.g);
      if (r.state !== 'run') continue;
      if (s1 >= COURSE.start) r.t += dt;
      const g = this.gates[r.next];
      if (g && s1 >= this.along(g)) {
        if (Math.hypot(r.g.x - g.x, r.g.z - g.z) < GATE_HALF + 0.8) r.took++;
        r.next++;
      }
      if (s0 < COURSE.finish && s1 >= COURSE.finish) {
        r.state = 'down';
        ev.push({ type: 'down', r });
      }
    }
    return ev;
  }

  private steer(r: Racer, v: number, you: { x: number; z: number } | null) {
    const g = r.g;
    let tx = r.park.x;
    let tz = r.park.z;
    if (r.state === 'run') {
      pathDistance(this.line, g.x, g.z, _hit);
      const p = pathPointAt(this.line, Math.min(this.line.length, _hit.s + Math.max(7, v * LOOK)));
      tx = p.x;
      tz = p.z;
      // somebody on the course: round them, on whichever side there is room
      if (you) {
        const fx = -Math.sin(g.yaw);
        const fz = -Math.cos(g.yaw);
        const ahead = (you.x - g.x) * fx + (you.z - g.z) * fz;
        const across = (you.x - g.x) * -fz + (you.z - g.z) * fx;
        if (ahead > 0 && ahead < 14 + v && Math.abs(across) < 2.6) {
          const side = across > 0 ? -1 : 1;
          tx += -fz * side * 5;
          tz += fx * side * 5;
        }
      }
    }
    let d = Math.atan2(-(tx - g.x), -(tz - g.z)) - g.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    r.inp.steer = Math.max(-1, Math.min(1, -d * 3));
    if (r.state === 'down') {
      // over the line: off to the side and a hockey stop
      const left = Math.hypot(tx - g.x, tz - g.z);
      r.inp.throttle = left < 3 + (v * v) / 22 ? -1 : v < 4 ? 0.6 : 0;
      return;
    }
    // ease off when the turn is more than the pace allows
    const want = r.pace * (1 - 0.3 * Math.min(1, Math.abs(d) * 1.2));
    r.inp.throttle = v < want ? 1 : v > want + 3 ? -0.45 : 0;
  }
}
