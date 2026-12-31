import { pathDistance, pathPointAt, type PathHit } from '../sim/geom';
import { mulberry32 } from '../sim/noise';
import type { LiftShut, RunShut } from '../missions/mountain';
import { chairAt, LIFTS, liftTowers, type Tower } from '../world/lifts';
import { COURSES, runLine } from '../world/raceway';
import type { Terrain } from '../world/terrain';

/**
 * The guests of the Tannberg: they walk up from Main Street, queue, ride the chair, ski the run and go
 * round again. They are what the patrol's work is for, so they answer to it: a shut run fills the queue,
 * an opened one empties it up the hill, a slide stops whoever is above it, a race turns them into a crowd.
 * They run on rails (metres down the run, and how far off its middle), which is all it takes from any
 * distance and costs a phone next to nothing. Pure: the scene is render/guestsView.ts.
 */

export type GuestState = 'away' | 'walk' | 'queue' | 'chair' | 'ski' | 'held' | 'crowd' | 'stand' | 'under';

export interface Guest {
  id: number;
  kid: boolean;
  state: GuestState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** which way they are leaning into a turn (rad) */
  lean: number;
  v: number;
  /** metres down the run, metres off its middle */
  s: number;
  off: number;
  lane: number;
  pace: number;
  /** the chair they are on, and which end of it (-1, 1) */
  chair: number;
  seat: number;
  /** their place in the queue or the crowd */
  slot: number;
  /** seconds in this state */
  t: number;
  /** a cheer still in them (s): they hop */
  cheer: number;
}

export interface GuestWorld {
  run: RunShut;
  lift: LiftShut;
  /** how many ought to be about */
  target: number;
  /** a slide across the run: where, metres down it (null: none) */
  block: number | null;
  /** Koda and you, so nobody skis over you */
  you: { x: number; z: number } | null;
}

const TANNBERG = LIFTS[0];
const FINISH = COURSES.find((c) => c.id === 'piste')!.finish;
/** where the queue starts, just short of the chair, and the way it goes back toward the plaza */
const HEAD = { x: TANNBERG.from[0] + 3.4, z: TANNBERG.from[1] + 3.2 };
/** where they come into sight and go home to */
const TOWN = { x: 463, z: 268 };
/** how close above a slide lying across the run they pull up (m) */
const PULL_UP = 26;
const _hit: PathHit = { d: 0, t: 0, s: 0, px: 0, pz: 0, tx: 1, tz: 0 };

export type GuestEvent = 'opened' | 'first-chair';

export class Guests {
  readonly list: Guest[] = [];
  readonly towers: Tower[];
  /** the chair's loop, 0..1, and whether it is turning */
  phase = 0;
  private arriveT = 0;
  private wasShut = true;
  /** chairs that took someone on their way past the bottom */
  private boarded = new Set<number>();
  private rng: () => number;

  constructor(private readonly t: Terrain, readonly cap: number, seed = 1) {
    this.towers = liftTowers(t, TANNBERG);
    this.rng = mulberry32(seed * 7919 + 3);
    for (let i = 0; i < cap; i++) {
      const kid = i % 6 === 4;
      this.list.push({ id: i, kid, state: 'away', x: TOWN.x, y: 0, z: TOWN.z, yaw: 0, lean: 0, v: 0, s: 0, off: 0, lane: this.rng() * 2 - 1, pace: kid ? 7.5 : 9 + this.rng() * 5.5, chair: -1, seat: 1, slot: 0, t: 0, cheer: 0 });
    }
  }

  count(...st: GuestState[]) {
    let n = 0;
    for (const g of this.list) if (st.includes(g.state)) n++;
    return n;
  }
  /** Everybody about, wherever they are. */
  get here() {
    return this.list.length - this.count('away');
  }

  /** Someone is on this stretch of the run (metres down it). */
  between(s0: number, s1: number) {
    return this.list.some((g) => (g.state === 'ski' || g.state === 'held') && g.s > s0 && g.s < s1);
  }

  /** The mountain as you would find it: a day already going, or a queue at a run not open yet. */
  settle(w: GuestWorld) {
    let q = 0;
    this.boarded.clear();
    for (const g of this.list) {
      g.cheer = 0;
      if (g.id >= w.target) {
        this.go(g, 'away');
        continue;
      }
      if (w.run === null && w.lift === null && g.id % 5 !== 0) {
        if (g.id % 5 <= 2) {
          this.go(g, 'ski');
          g.s = 30 + this.rng() * (FINISH - 60);
          g.v = g.pace;
          this.place(g, 0);
        } else {
          // on a chair somewhere on the way up, two to a chair
          const k = Math.floor(g.id / 2) % Math.floor(TANNBERG.chairs / 2);
          const c = Math.floor(((k + 0.5) / TANNBERG.chairs - this.phase + 1) * TANNBERG.chairs) % TANNBERG.chairs;
          if (this.list.some((o) => o !== g && o.state === 'chair' && o.chair === c && o.seat === (g.id % 2 ? 1 : -1))) {
            this.go(g, 'queue');
            g.slot = q++;
          } else {
            this.go(g, 'chair');
            g.chair = c;
            g.seat = g.id % 2 ? 1 : -1;
          }
        }
      } else {
        this.go(g, 'queue');
        g.slot = q++;
        const p = this.queueSpot(g.slot);
        g.x = p.x;
        g.z = p.z;
      }
    }
    this.wasShut = w.run !== null || w.lift !== null;
  }

  private go(g: Guest, state: GuestState) {
    g.state = state;
    g.t = 0;
    g.lean = 0;
    if (state !== 'ski') g.v = 0;
    if (state !== 'chair') g.chair = -1;
  }

  /** Two abreast, back from the chair toward the plaza, everybody a little out of line. */
  private queueSpot(i: number) {
    const row = Math.floor(i / 2);
    const wob = Math.sin(i * 12.9898) * 0.22;
    return { x: HEAD.x + (i % 2) * 1.15 + wob, z: HEAD.z + row * 1.45 + wob };
  }

  /** Down both sides of the finish, to watch. */
  private crowdSpot(i: number) {
    const side = i % 2 ? 1 : -1;
    const p = pathPointAt(runLine('piste'), FINISH - 26 + Math.floor(i / 2) * 2.3);
    const off = side * (12.6 + (Math.sin(i * 7.7) + 1) * 0.5);
    return { x: p.x - p.tz * off, z: p.z + p.tx * off, yaw: Math.atan2(p.tx, p.tz) + side * 0.55 };
  }

  /** The queue goes wild: the rope is down. */
  cheer(states: GuestState[] = ['queue', 'crowd', 'held']) {
    for (const g of this.list) if (states.includes(g.state)) g.cheer = 1.6 + this.rng() * 1.4;
  }

  /** People sitting on these chairs of the stopped lift (whoever is on it already, then whoever is about). */
  strand(chairs: readonly number[]) {
    for (const g of this.list) if (g.state === 'chair' && !chairs.includes(g.chair)) this.go(g, 'away');
    for (const c of chairs)
      for (const seat of [-1, 1]) {
        if (this.list.some((g) => g.state === 'chair' && g.chair === c && g.seat === seat)) continue;
        const g = this.list.find((q) => q.state === 'away') ?? this.list.find((q) => q.state === 'queue' || q.state === 'walk') ?? this.list.find((q) => q.state === 'ski');
        if (!g) return;
        this.go(g, 'chair');
        g.chair = c;
        g.seat = seat;
      }
  }

  /** Lowered off a chair: they stand about under it a while, then find their own way back to the run. */
  lower(chair: number) {
    let n = 0;
    for (const g of this.list) {
      if (g.state !== 'chair' || g.chair !== chair) continue;
      const c = chairAt(this.towers, this.phase, chair, TANNBERG.chairs);
      this.go(g, 'stand');
      g.x = c.x + 1.6 + n++ * 0.9;
      g.z = c.z + 1.4;
      g.y = this.t.height(g.x, g.z);
      g.yaw = 0.9;
      g.cheer = 2.2;
    }
  }

  /** The snow has them. */
  sweep(g: Guest) {
    this.go(g, 'under');
  }
  /** Dug out: standing on the debris in a blanket, more or less. */
  release(x: number, z: number) {
    for (const g of this.list) {
      if (g.state !== 'under') continue;
      this.go(g, 'stand');
      g.x = x + (g.id % 3) * 1.4 - 1;
      g.z = z + 2 + (g.id % 2);
      g.y = this.t.height(g.x, g.z);
      g.cheer = 1.6;
    }
  }

  step(dt: number, w: GuestWorld): GuestEvent[] {
    const ev: GuestEvent[] = [];
    const n = TANNBERG.chairs;
    const shut = w.run !== null || w.lift !== null;
    if (this.wasShut && !shut) {
      const waiting = this.count('queue', 'crowd', 'held');
      if (waiting >= 3) ev.push('opened');
      this.cheer();
    }
    this.wasShut = shut;

    // people turn up, a pair at a time; when there should be fewer, whoever is at the bottom goes home
    this.arriveT -= dt;
    if (this.arriveT <= 0) {
      this.arriveT = 1.8 + this.rng() * 2.4;
      const here = this.here;
      if (here < w.target && w.run !== 'night') {
        const g = this.list.find((q) => q.state === 'away');
        if (g) {
          this.go(g, 'walk');
          g.x = TOWN.x + this.rng() * 4;
          g.z = TOWN.z + this.rng() * 5;
          g.slot = this.count('queue', 'walk') - 1;
        }
      } else if (here > w.target || w.run === 'night') {
        const g = this.list.filter((q) => q.state === 'queue').pop();
        if (g) {
          this.go(g, 'walk');
          g.slot = -1;
        }
      }
    }

    // who is standing where: the queue closes up from the front
    let q = 0;
    let c = 0;
    const waiting = this.list.filter((g) => g.state === 'queue' || (g.state === 'walk' && g.slot >= 0)).sort((a, b) => a.slot - b.slot || a.id - b.id);
    for (const g of waiting) g.slot = q++;

    // chairs coming round the bottom
    if (!shut)
      for (let i = 0; i < n; i++) {
        const at = (((this.phase + i / n) % 1) + 1) % 1;
        if (at > 0.03) {
          this.boarded.delete(i);
          continue;
        }
        if (at < 0.004 || this.boarded.has(i)) continue;
        const front = waiting.filter((g) => g.state === 'queue' && g.slot < 4).slice(0, 2);
        if (!front.length) continue;
        this.boarded.add(i);
        front.forEach((g, k) => {
          this.go(g, 'chair');
          g.chair = i;
          g.seat = k ? 1 : -1;
          g.cheer = 0;
        });
      }

    for (const g of this.list) {
      g.t += dt;
      g.cheer = Math.max(0, g.cheer - dt);
      switch (g.state) {
        case 'walk':
        case 'queue': {
          if (w.run === 'race' && g.slot >= 0) {
            this.go(g, 'crowd');
            break;
          }
          const p = g.slot < 0 ? TOWN : this.queueSpot(g.slot);
          const left = this.walkTo(g, p.x, p.z, dt, 1.7);
          if (left < 0.15) {
            if (g.slot < 0) this.go(g, 'away');
            else if (g.state === 'walk') this.go(g, 'queue');
            // watching the chairs go up, or whoever is late
            if (g.state === 'queue') g.yaw = turnTo(g.yaw, 0.2 + Math.sin(g.id * 3.1 + g.t * 0.13) * 0.55, dt * 2);
          }
          break;
        }
        case 'crowd': {
          if (w.run !== 'race') {
            this.go(g, 'walk');
            g.slot = 90 + g.id;
            break;
          }
          const p = this.crowdSpot(c++);
          if (this.walkTo(g, p.x, p.z, dt, 2.4) < 0.2) g.yaw = turnTo(g.yaw, p.yaw, dt * 3);
          break;
        }
        case 'chair': {
          const a = chairAt(this.towers, this.phase, g.chair, n);
          const across = g.seat * 0.42;
          g.x = a.x + Math.cos(a.yaw) * across;
          g.z = a.z - Math.sin(a.yaw) * across;
          g.y = a.y;
          g.yaw = a.yaw + Math.PI;
          if (w.lift === 'stopped') break;
          // off at the top if the run is there to ski; if not, they stay on and ride down
          if (a.up && a.f > 0.985 && (w.run === null || w.run === 'race')) {
            this.go(g, 'ski');
            g.s = 4 + (g.seat + 1) * 3;
            g.lane = this.rng() * 2 - 1;
            g.v = 3;
          } else if (!a.up && a.f < 0.02) {
            this.go(g, 'walk');
            g.slot = 90 + g.id;
          }
          break;
        }
        case 'ski':
        case 'held':
          this.ski(g, w, dt);
          break;
        case 'stand':
          if (g.t > 9) {
            pathDistance(runLine('piste'), g.x, g.z, _hit);
            const p = pathPointAt(runLine('piste'), _hit.s);
            if (this.walkTo(g, p.x, p.z, dt, 3.2) < 1) {
              this.go(g, 'ski');
              g.s = _hit.s;
              g.off = 0;
            }
          }
          break;
        default:
          break;
      }
    }
    return ev;
  }

  /** On foot in ski boots (or shuffling along on them). Returns how far is left. */
  private walkTo(g: Guest, x: number, z: number, dt: number, speed: number): number {
    const dx = x - g.x;
    const dz = z - g.z;
    const d = Math.hypot(dx, dz);
    g.v = 0;
    if (d > 0.1) {
      const k = Math.min(d, speed * dt);
      g.x += (dx / d) * k;
      g.z += (dz / d) * k;
      g.v = speed;
      g.yaw = turnTo(g.yaw, Math.atan2(-dx, -dz), dt * 6);
    }
    g.y = this.t.height(g.x, g.z);
    return d;
  }

  private ski(g: Guest, w: GuestWorld, dt: number) {
    const stopAt = w.block !== null && g.s < w.block ? w.block - PULL_UP - (g.id % 5) * 2.6 : Infinity;
    let want = g.pace;
    const room = stopAt - g.s;
    if (room < 40) want = Math.max(0, Math.min(want, room * 0.5));
    // round anybody standing on the run
    let dodge = 0;
    if (w.you) {
      const dx = w.you.x - g.x;
      const dz = w.you.z - g.z;
      const ahead = dx * -Math.sin(g.yaw) + dz * -Math.cos(g.yaw);
      const across = dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw);
      if (ahead > -2 && ahead < 22 && Math.abs(across) < 4) {
        dodge = across > 0 ? -1 : 1;
        want = Math.min(want, 6);
      }
    }
    g.v += (want - g.v) * Math.min(1, dt * (want < g.v ? 1.6 : 0.7));
    if (g.v < 0.4 && room < 6) {
      if (g.state !== 'held') this.go(g, 'held');
      g.yaw = turnTo(g.yaw, this.runYaw(g.s) + Math.PI / 2, dt * 2);
      g.lean = 0;
      g.y = this.t.height(g.x, g.z);
      return;
    }
    if (g.state === 'held') g.state = 'ski';
    g.s += g.v * dt;
    // the crowd at a race stops where the finish area opens out; everyone else skis to the lift
    if (g.s >= FINISH + 8) {
      this.go(g, 'walk');
      g.slot = 90 + g.id;
      return;
    }
    if (dodge) g.lane = Math.max(-1, Math.min(1, g.lane + dodge * dt * 1.6));
    this.place(g, dt);
  }

  private runYaw(s: number) {
    const p = pathPointAt(runLine('piste'), s);
    return Math.atan2(-p.tx, -p.tz);
  }

  /** Where they are on the run: linked turns down their own side of it. */
  private place(g: Guest, dt: number) {
    const p = pathPointAt(runLine('piste'), g.s);
    const wide = g.kid ? 1.6 : 3.4;
    const swing = 11 + (g.id % 4) * 3;
    const off = g.lane * 7.5 + Math.sin(g.s / swing + g.id) * wide;
    const x = p.x - p.tz * off;
    const z = p.z + p.tx * off;
    if (dt > 0) {
      const want = Math.atan2(-(x - g.x), -(z - g.z));
      const before = g.yaw;
      g.yaw = turnTo(g.yaw, want, dt * 7);
      let r = g.yaw - before;
      r = Math.atan2(Math.sin(r), Math.cos(r)) / dt;
      g.lean += (Math.max(-0.5, Math.min(0.5, r * g.v * 0.055)) - g.lean) * Math.min(1, dt * 6);
    } else g.yaw = Math.atan2(-p.tx, -p.tz);
    g.off = off;
    g.x = x;
    g.z = z;
    g.y = this.t.height(x, z);
  }
}

function turnTo(a: number, b: number, k: number) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * Math.min(1, k);
}
