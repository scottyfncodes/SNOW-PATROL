import * as THREE from 'three';
import { Guests } from '../actors/guests';
import { OVER_RUN, zone, type Zone } from '../missions/control';
import { bringForward, crowd, hangsOverRun, overheard, tell, windHold, windLoad, type LiftShut, type MountainState, type RunShut } from '../missions/mountain';
import type { DayState } from '../missions/patrolDay';
import type { Tracks } from '../render/fx';
import { GuestsView } from '../render/guestsView';
import type { WorldView } from '../render/worldView';
import { LIFTS } from '../world/lifts';
import { LIFT } from '../world/places';
import type { Terrain } from '../world/terrain';
import { turning, type Conditions, type WeatherState } from '../world/weather';
import type { Ops } from './ops';

/**
 * The mountain as one place: it watches the weather, the slopes, the lift, the race and the guests, works
 * out what is shut and why, and lets each of them answer to the others. The decisions are pure
 * (missions/mountain.ts, actors/guests.ts); this is where they meet the scene and the radio.
 */

export interface MountainHost {
  terrain: Terrain;
  ops: Ops;
  world: WorldView;
  tracks: Tracks;
  day(): DayState | null;
  weather(): WeatherState;
  cond(): Conditions;
  safety(): number;
  /** you, and whether you are on the snow (not flying over it, or indoors) */
  you(): { x: number; z: number; out: boolean };
  /** the club is on the course */
  racing(): boolean;
  /** a chairlift evacuation is on your sheet, waiting or under way */
  evacuating(): boolean;
  /** the job that is on (its id) */
  storyNight(): boolean;
  eye(): THREE.Camera;
  rank(): number;
  talking(): boolean;
  radio(who: string, text: string, secs?: number): void;
  toast(text: string, kind?: 'good' | 'warn' | '', secs?: number): void;
  bells(dist: number, count: number): void;
  save(): void;
}

const TANNBERG = LIFTS[0];
/** seconds after a rope goes up before Snow safety will think about taking it down */
const ROPE_MIN = 70;
/** and before they put a round in it themselves, once the weather lets them */
const CREW_AFTER = 170;

export class Mountain {
  readonly guests: Guests;
  readonly view: GuestsView;
  private runWas: RunShut = null;
  private liftWas: LiftShut = null;
  private groundedWas = false;
  private stopT = 0;
  private ropeT = 0;
  private openT = 999;
  private guestT = 20;
  private warned = false;
  private rescued = false;
  private debris: { x: number; z: number } | null = null;
  private settledFor = '';

  constructor(private readonly h: MountainHost, model: THREE.Object3D | undefined, low: boolean) {
    this.guests = new Guests(h.terrain, low ? 18 : 26, 7);
    this.view = new GuestsView(h.terrain, h.tracks, this.guests, model, low);
    h.ops.onNatural = (z, roped) => this.natural(z, roped);
    h.ops.onSettled = (ls) => {
      const d = h.day();
      if (!ls.natural || !h.ops.day.opened || (h.ops.day.roped && !ls.buries)) return;
      const name = zone(ls.zoneId).name;
      if (ls.buries) tell(d, `${name} let go on its own and took ${ls.buries === 1 ? 'a guest' : `${ls.buries} guests`} with it.`);
      else h.radio('Snow safety', 'Everybody accounted for. Nobody was under it.', 3.5);
    };
  }

  // ------------------------------------------------------------------ the facts

  /** Why guests are not on the run. */
  get run(): RunShut {
    const o = this.h.ops;
    const d = this.h.day();
    const c = this.h.cond();
    if (this.h.storyNight() || (c.light < 0.25 && d?.plan.kind !== 'night')) return 'night';
    if (o.day.runsClosed && !o.day.opened && (o.routeOn || !!d)) return 'route';
    if (o.clearing?.shut.has('piste')) return 'snow';
    if (o.day.roped) return 'rope';
    if (this.h.racing()) return 'race';
    return null;
  }
  get lift(): LiftShut {
    if (this.stopT > 0 || this.h.evacuating()) return 'stopped';
    return windHold(this.h.cond()) ? 'wind' : null;
  }
  get state(): MountainState {
    return { run: this.run, lift: this.lift, track: !!this.h.ops.clearing?.shut.has('cabintrack'), grounded: this.h.cond().grounded };
  }
  private get target() {
    const c = this.h.cond();
    const n = crowd(this.h.safety(), this.h.day()?.plan.kind ?? null);
    // foul weather sends some of them in for cake
    return Math.min(this.guests.cap, Math.round(n * (1 - 0.45 * Math.min(1, c.snow * c.wind))));
  }

  /** A line for the mission table: how the mountain stands. */
  status(): string {
    const { run, lift, track } = this.state;
    const R: Record<Exclude<RunShut, null>, string> = { route: 'runs closed until you open them', rope: 'run roped off', snow: 'snowcat digging out the run', race: 'club race on the run', night: 'runs closed for the night' };
    const parts = [run ? R[run] : 'runs open'];
    if (lift) parts.push(lift === 'wind' ? 'chair on wind hold' : 'chair stopped');
    if (track) parts.push('Fernhut Track buried');
    if (run !== 'night') parts.push(`${this.guests.here} guests up`);
    const s = parts.join(' · ');
    return s[0].toUpperCase() + s.slice(1);
  }

  // ------------------------------------------------------------------ what happens

  /** Snow has started or a slope has gone: what the lift does about it. */
  private natural(z: Zone, roped: boolean) {
    const d = this.h.day();
    if (roped && OVER_RUN.includes(z.id)) tell(d, `${z.name} came down on an empty run. You had roped it.`);
    // the gully runs out right under the chairs
    if (z.id === 'Z3' && this.h.ops.day.opened) {
      this.h.toast('The chair has stopped', 'warn', 3);
      tell(d, 'The Lift Line Gully ran under the chairs and stopped them.');
      if (d && d.phase === 'calls' && this.h.rank() >= 1) {
        bringForward(d, 'chairlift', Math.floor(d.t * 13) + 5, 5);
        this.stopT = 60;
      } else {
        this.stopT = 45;
        this.h.radio('Lift operations', 'That went right under the line. Holding the chair while we look at the towers.', 4);
      }
    }
  }

  /** The wind has been at the chute over the run: what Snow safety is calling about is really there. */
  slab() {
    const s = this.h.ops.day.zones.find((z) => z.id === 'Z5')!;
    s.load = Math.max(s.load, 0.55);
    s.done = false;
  }

  /** The run is roped (the call is done). */
  rope() {
    this.h.ops.day.roped = true;
    this.ropeT = 0;
  }

  /** The chairs of a rope evacuation, as fractions of the way up: people are on them until they are let down. */
  strand(at: readonly number[]) {
    this.guests.phase = this.stopPhase();
    this.guests.strand(at.map((f) => this.chairAtF(f)));
  }
  lowered(f: number) {
    this.guests.lower(this.chairAtF(f));
  }
  private stopPhase() {
    const n = TANNBERG.chairs;
    return Math.ceil(this.h.world.liftPhase('tannberg') * n - 1e-6) / n;
  }
  private chairAtF(f: number) {
    const n = TANNBERG.chairs;
    return ((Math.round((f / 2 - this.stopPhase()) * n) % n) + n) % n;
  }

  /** Everybody is out: they are standing about on the debris, very pleased with the dog. */
  rescueDone() {
    this.rescued = true;
    if (this.debris) this.guests.release(this.debris.x, this.debris.z);
    tell(this.h.day(), 'Everybody was dug out alive.');
  }

  /** A new morning, a loaded game: the mountain as it would be by now. */
  reset() {
    this.settledFor = '';
    this.stopT = 0;
    this.warned = this.rescued = false;
    this.openT = 999;
  }

  // ------------------------------------------------------------------ the frame

  update(dt: number, minutes: number) {
    const h = this.h;
    const d = h.day();
    const c = h.cond();
    const o = h.ops;
    const calls = d?.phase === 'calls';
    this.stopT = Math.max(0, this.stopT - dt);
    this.openT += dt;

    // the weather coming in, said early enough to do something about it
    const turn = h.weather().turn;
    const minute = h.weather().minute;
    if (turn?.kind === 'storm' && calls && !this.warned && minute > turn.from - 25 && minute < turn.from + 10) {
      this.warned = true;
      h.radio('Weather station', 'Cloud building over the Grauhorn, and it is not stopping. If you have flying to do, do it now.', 5);
    }
    if (calls && o.day.opened) {
      for (const id of windLoad(o.day, c, minutes)) {
        if (o.day.roped) continue;
        tell(d, `The wind loaded the ${zone(id).name} again.`);
        bringForward(d!, 'closerun', Math.floor(d!.t * 7) + 11);
      }
    }

    const run = this.run;
    const lift = this.lift;
    if (calls && c.grounded !== this.groundedWas && turn) {
      if (c.grounded) h.radio('Dispatch', 'Nobody flies in this. It is you, the sled and the dog until it passes.', 4);
      else h.radio('Dispatch', 'Cloud is lifting. The helicopter is yours again.', 3.5);
    }
    this.groundedWas = c.grounded;
    if (lift !== this.liftWas && d) {
      if (lift === 'wind') {
        h.radio('Lift operations', 'Chair is on wind hold. We are bringing everybody down. We will still run you up, patrol.', 4.5);
        tell(d, 'The front came through and the chair stood still.');
      } else if (this.liftWas === 'wind' && lift === null) {
        h.radio('Lift operations', 'Wind has dropped. Chair is turning.', 3);
        tell(d, 'It blew through, and they all came back out.');
      }
    }
    this.liftWas = lift;

    // the ropes come down when there is nothing left above them
    if (o.day.roped) {
      this.ropeT += dt;
      const calm = turning(turn?.kind === 'storm' ? turn : null, minute) < 0.2;
      const over = hangsOverRun(o.day);
      // (they work from the ridge above the chute, with nobody on the run and you out of the way)
      const at = over && zone(over.id);
      const far = at ? Math.hypot(h.you().x - at.x, h.you().z - at.z) > 200 : false;
      const moving = o.slides.some((l) => !l.slide.done);
      if (!over && calm && this.ropeT > ROPE_MIN && !moving && !o.clearing?.shut.has('piste') && !this.guests.between(0, 120)) {
        o.day.roped = false;
        h.radio('Snow safety', 'Nothing left hanging over the run. Ropes are coming down.', 3.5);
        h.save();
      } else if (over && calm && this.ropeT > CREW_AFTER && !moving && !o.burial && far && o.inPath(at!) === 0) {
        h.radio('Snow safety', `Good enough to work in now. We are shooting the ${at!.name} ourselves.`, 4);
        o.crewShot(at!);
        this.ropeT = ROPE_MIN;
      }
    }

    // a first look at the day fills the hill at once; after that everybody comes and goes on their own
    const w = { run, lift, target: this.target, block: o.clearing && o.clearing.shut.has('piste') ? o.clearing.at : null, you: h.you().out ? h.you() : null };
    h.world.stopped = lift === 'stopped' ? 'tannberg' : null;
    this.guests.phase = h.world.liftPhase('tannberg');
    const key = `${h.weather().day}:${d ? d.plan.seed : 'free'}`;
    if (key !== this.settledFor) {
      this.settledFor = key;
      this.guests.settle(w);
      this.runWas = run;
    }
    if (o.debris) this.debris = { x: o.debris.x, z: o.debris.z };
    this.sweep();
    for (const e of this.guests.step(dt, w)) {
      if (e !== 'opened') continue;
      const you = h.you();
      this.openT = 0;
      h.bells(Math.hypot(you.x - LIFT.from[0], you.z - LIFT.from[1]), this.guests.count('queue'));
      if (this.runWas === 'route') h.radio('Tannberg lifts', `Rope is down! ${this.guests.count('queue')} of them in the queue, and I think that cheer was for you.`, 4.5);
      else if (this.runWas === 'snow') h.radio('Tannberg lifts', 'Run is open again. Off they go.', 3);
    }
    this.runWas = run;
    if (d) d.guests = Math.max(d.guests ?? 0, this.guests.here);

    const you = h.you();
    this.view.update(dt, you, you.out, h.eye());
    this.chat(dt, you);
  }

  /** Whoever is skiing where the snow is running goes with it: two at the most, and only once you have opened the runs. */
  private sweep() {
    const o = this.h.ops;
    if (o.burial || !o.day.opened) return;
    for (const ls of o.slides) {
      if (!ls.natural || ls.lain || ls.warn > 0 || ls.slide.done || ls.buries >= 2) continue;
      for (const g of this.guests.list) {
        if ((g.state !== 'ski' && g.state !== 'held') || ls.buries >= 2 || !ls.slide.caught(g.x, g.z, 5)) continue;
        this.guests.sweep(g);
        ls.buries++;
      }
    }
  }

  skiers() {
    return this.guests.list.filter((g) => g.state === 'ski' || g.state === 'held');
  }
  take(near: { x: number; z: number }): boolean {
    const g = this.skiers().sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z))[0];
    if (!g || Math.hypot(g.x - near.x, g.z - near.z) > 90) return false;
    this.guests.sweep(g);
    return true;
  }

  /** Go by the queue and somebody says something, now and then. */
  private chat(dt: number, you: { x: number; z: number; out: boolean }) {
    this.guestT -= dt;
    if (this.guestT > 0 || !you.out || this.h.talking()) return;
    const g = this.guests.list.find((q) => (q.state === 'queue' || q.state === 'crowd' || q.state === 'held' || (q.state === 'stand' && q.t > 2)) && Math.hypot(q.x - you.x, q.z - you.z) < 8);
    if (!g) return;
    this.guestT = 50;
    const d = this.h.day();
    const turn = this.h.weather().turn;
    this.h.radio(g.kid ? 'A small guest' : 'A guest', overheard({ run: this.run, lift: this.lift, kind: d?.plan.kind ?? null, opened: this.openT, stormy: turn?.kind === 'storm' && this.h.weather().minute > turn.to - 20, rescued: this.rescued, count: this.guests.here }, Math.random()), 3.5);
  }
}
