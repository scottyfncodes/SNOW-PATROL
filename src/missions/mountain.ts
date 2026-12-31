import type { Conditions } from '../world/weather';
import { loaded, LOADED, OVER_RUN, type ControlDay } from './control';
import type { CallSpec, CallType, DayKind, DayState } from './patrolDay';

/**
 * One mountain. The weather, the snow, the lift, the guests and the radio all read the same few facts:
 * what is shut and why, who is out there, and what is up on the slopes above them. Nothing here is a
 * score or a currency. It decides who turns up, which call makes sense now, and what gets told at the
 * end of the day. Pure.
 */

/** Why the Tannberg Run is shut to guests (null: it is open). */
export type RunShut = 'route' | 'rope' | 'snow' | 'race' | 'night' | null;
/** Why the chair is not taking guests (null: it is running). */
export type LiftShut = 'wind' | 'stopped' | null;

export interface MountainState {
  run: RunShut;
  lift: LiftShut;
  /** the Fernhut Track is under a slide */
  track: boolean;
  /** nobody flies */
  grounded: boolean;
}

/** The chair holds for the wind in a storm. A windy day alone does not stop it. */
export const windHold = (c: Pick<Conditions, 'wind' | 'snow'>) => c.wind > 0.86 && c.snow > 0.5;

const KIND_CROWD: Record<DayKind, number> = { bluebird: 1.2, powder: 1.1, windslab: 0.8, whiteout: 0.45, night: 0.5 };
export const CROWD_MAX = 26;

/**
 * How many guests a day brings: people come back to a mountain they feel looked after on, and more of them
 * when the sun is out. `safety` is the resort rating the patrol's work moves.
 */
export function crowd(safety: number, kind: DayKind | null): number {
  const k = kind ? KIND_CROWD[kind] : 1;
  return Math.max(4, Math.min(CROWD_MAX, Math.round((6 + (Math.max(0, Math.min(100, safety)) / 100) * 18) * k)));
}

/** Someone is hurt, lost or stuck: this does not wait. Everything else on the radio can. */
export const HURT: Record<CallType, boolean> = { toboggan: true, lostskier: true, hoist: true, chairlift: true, night: true, poachers: true, lostdog: false, resupply: false, closerun: false, race: false };

/** Does this call make sense on the mountain as it stands? */
export function fits(type: CallType, m: MountainState): boolean {
  switch (type) {
    case 'hoist':
      return !m.grounded;
    case 'toboggan':
      // nobody is skiing the run to hurt themselves on it
      return m.run === null && m.lift === null;
    case 'race':
      return m.run === null && m.lift === null;
    case 'closerun':
      return m.run === null;
    case 'resupply':
      return !(m.track && m.grounded);
    default:
      return true;
  }
}

/** What a call becomes when the mountain will never let it happen as planned: a hoist nobody can fly is a search on foot. */
export function instead(type: CallType, m: MountainState): CallType {
  if (type === 'hoist' && m.grounded) return 'lostskier';
  if (fits(type, m)) return type;
  return 'lostdog';
}

/** seconds a call that does not fit is held back for the mountain to change */
export const HOLD_FOR = 45;

/**
 * The call to put through now, taken off the day's list: the next one if it fits, else the first later one
 * that does, else (once it has been held long enough) the next one as what it has to become.
 */
export function pickCall(d: DayState, m: MountainState): CallSpec | null {
  const calls = d.plan.calls;
  const c = calls[d.next];
  if (!c || d.t < c.at) return null;
  if (!fits(c.type, m)) {
    const j = calls.findIndex((q, i) => i > d.next && fits(q.type, m));
    if (j > 0) {
      // the two change places, each keeping the other's time
      const q = calls[j];
      calls[d.next] = { ...q, at: c.at };
      calls[j] = { ...c, at: q.at };
    } else if (d.t >= c.at + HOLD_FOR) calls[d.next] = { ...c, type: instead(c.type, m) };
    else return null;
  }
  const out = calls[d.next];
  d.next++;
  // the clock never runs ahead of you: the next call is timed from this one
  const next = calls[d.next];
  if (next) {
    const gap = Math.max(20, next.at - c.at);
    d.t = Math.min(d.t, c.at);
    next.at = d.t + gap;
  }
  return out;
}

/** Something that has just happened up there calls for this now: it goes to the front of the list (or an identical one comes forward). */
export function bringForward(d: DayState, type: CallType, seed: number, inSecs = 6) {
  const calls = d.plan.calls;
  const at = d.t + inSecs;
  const j = calls.findIndex((q, i) => i >= d.next && q.type === type);
  const c = j >= 0 ? calls.splice(j, 1)[0] : { type, seed, at };
  calls.splice(d.next, 0, { ...c, at });
  for (let i = d.next + 1; i < calls.length; i++) if (calls[i].at < at + 40) calls[i].at = at + 40 * (i - d.next);
}

/** How many times a day somebody in trouble may call while you are on a job that can wait. */
export const overlapsFor = (d: DayState) => (d.plan.danger >= 4 || d.plan.turn?.kind === 'storm' ? 2 : 1);

/**
 * Two things at once: you are on a job that can wait and somebody gets hurt. Never on top of a rescue, never
 * in the first moments of a job, and once or twice a day at most.
 */
export function interrupts(d: DayState, m: MountainState, active: CallType, onIt: number): CallSpec | null {
  if (HURT[active] || onIt < 18 || d.parked || (d.overlaps ?? 0) >= overlapsFor(d)) return null;
  const c = d.plan.calls[d.next];
  if (!c || d.t < c.at || !HURT[c.type] || !fits(c.type, m)) return null;
  d.overlaps = (d.overlaps ?? 0) + 1;
  return pickCall(d, m);
}

/**
 * Snow and wind on the open mountain put slopes back that were made safe this morning. Only the lee
 * slopes over the run take it; returns the ones that have just crossed the line. `minutes` are the game's.
 */
export function windLoad(day: ControlDay, c: Pick<Conditions, 'wind' | 'snow'>, minutes: number): string[] {
  const out: string[] = [];
  const k = Math.max(0, c.wind - 0.4) * c.snow * minutes * 0.0115;
  if (k <= 0) return out;
  for (const [id, lee] of [['Z5', 1], ['Z4', 0.7]] as const) {
    const s = day.zones.find((z) => z.id === id);
    if (!s) continue;
    const was = loaded(s);
    s.load = Math.min(0.66, Math.max(s.load, s.load + k * lee));
    if (s.done && s.load >= LOADED) {
      s.done = false;
      s.shots = 0;
      s.result = null;
      s.natural = false;
    }
    if (!was && loaded(s)) out.push(id);
  }
  return out;
}

/** The slope that still hangs over the run, if one does. */
export const hangsOverRun = (day: ControlDay) => day.zones.find((s) => OVER_RUN.includes(s.id) && !s.done && loaded(s));

/** What the day will be remembered for: a line, kept once, oldest first. */
export function tell(d: DayState | null, line: string) {
  if (!d) return;
  d.story ??= [];
  if (!d.story.includes(line)) d.story.push(line);
}

/** The few lines worth keeping for the end-of-day sheet: how it opened, and the last things that happened. */
export function dayStory(d: DayState): string[] {
  const s = d.story ?? [];
  if (!s.length) return ['A quiet one. Nobody needed much, and everybody got home.'];
  return s.length <= 5 ? s : [s[0], ...s.slice(-4)];
}

/** What a guest says as you go by, from what has gone on around them. */
export function overheard(o: { run: RunShut; lift: LiftShut; kind: DayKind | null; opened: number; stormy: boolean; rescued: boolean; count: number }, pick: number): string {
  const L: string[] = [];
  if (o.run === 'route') L.push('Is it opening soon? I can hear the guns from my bed.', 'We were first in the queue at half past six. Worth it.', 'Take your time, patrol. We like it when it stays up there.');
  else if (o.run === 'snow') L.push('That came right across. I skied there an hour ago.', 'Go on, cat! Look at him go.');
  else if (o.run === 'rope') L.push('If you say it is shut, it is shut.', 'Hot chocolate it is, then.');
  else if (o.run === 'race') L.push('Ingrid to win. Ingrid always wins.', 'Which one is Mia? The little one? Oh, good for her!');
  else if (o.lift === 'wind') L.push('You should feel it at the top. I left my hat up there.', 'We will wait it out. The Kettle has cake.');
  else if (o.lift === 'stopped') L.push('My sister is on that chair. She will be fine. She will never stop talking about it.');
  else {
    if (o.opened < 90) L.push('Thank you, patrol! Best snow all winter!', 'First chair! See you up there!');
    if (o.stormy) L.push('And now the sun comes out. Look at that.');
    if (o.rescued) L.push('We saw you bring them down. That was something.');
    if (o.count >= 18) L.push('Busy today! Everybody heard it was good here.', 'My cousin sent me. She says you look after people.');
    if (o.kind === 'powder') L.push('It is over my knees. I am never going home.');
    if (o.kind === 'whiteout') L.push('I followed the poles down. Is it always like this?');
    L.push('Morning, patrol. Hello, Koda!', 'Is that the dog? THE dog?');
  }
  return L[Math.floor(Math.max(0, Math.min(0.999, pick)) * L.length)];
}
