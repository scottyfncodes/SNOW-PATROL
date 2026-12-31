import { describe, expect, it } from 'vitest';
import { Guests, type GuestWorld } from '../src/actors/guests';
import { lyingOn, shelve } from '../src/game/ops';
import { callId, evacChair, CHAIR_STEPS } from '../src/missions/calls';
import { mission } from '../src/missions/catalog';
import { closedBelow, newControlDay, OVER_RUN, recordNatural, safeToFire, zone, ZONES } from '../src/missions/control';
import { bringForward, crowd, CROWD_MAX, dayStory, fits, hangsOverRun, HOLD_FOR, interrupts, pickCall, tell, windHold, windLoad, type MountainState } from '../src/missions/mountain';
import { CALL_LABEL, dayDone, dayTurn, newDayState, planDay, tickDay, type CallSpec, type CallType, type DayKind } from '../src/missions/patrolDay';
import { loadProfile, newProfile } from '../src/progress/profile';
import { newRun } from '../src/missions/runner';
import { Slide } from '../src/sim/slide';
import { LIFT_SPEED } from '../src/world/lifts';
import { getTerrain } from '../src/world/terrain';
import { conditions, newWeather, turning } from '../src/world/weather';

const open: MountainState = { run: null, lift: null, track: false, grounded: false };
const dayWith = (calls: CallSpec[], kind: DayKind = 'bluebird') => {
  const d = newDayState({ seed: 1, kind, danger: 3, snow: 10, calls, daily: false, date: null }, 0);
  d.phase = 'calls';
  return d;
};
const call = (type: CallType, at: number): CallSpec => ({ type, at, seed: 3 });

describe('the weather turning during a patrol day', () => {
  it('turns some days, never a night, and leaves the calls of a seed as they were', () => {
    let turned = 0;
    for (let s = 0; s < 400; s++) {
      const p = planDay(s, 2);
      if (p.turn) turned++;
      if (p.kind === 'night') expect(p.turn).toBeUndefined();
      expect(p.turn).toEqual(dayTurn(s, p.kind));
    }
    // most days are just what they look like
    expect(turned / 400).toBeGreaterThan(0.25);
    expect(turned / 400).toBeLessThan(0.55);
  });

  it('has each thing happen once in a day', () => {
    for (let s = 0; s < 300; s++)
      for (const r of [0, 1, 2, 4]) {
        const types = planDay(s, r).calls.map((c) => c.type);
        const pool = new Set(Array.from({ length: 60 }, (_, i) => planDay(s + i * 7, r).calls.map((c) => c.type)).flat()).size;
        for (let i = 1; i < types.length; i++) expect(types[i]).not.toBe(types[i - 1]);
        if (pool > types.length + 1) expect(new Set(types).size, types.join()).toBe(types.length);
      }
  });

  it('comes in, grounds the helicopter, holds the chair, and goes again', () => {
    const w = newWeather();
    w.kind = 'bluebird';
    w.turn = { kind: 'storm', from: 750, to: 880 };
    const at = (minute: number) => conditions({ ...w, minute });
    expect(at(700).grounded).toBe(false);
    expect(windHold(at(700))).toBe(false);
    expect(at(810).grounded).toBe(true);
    expect(windHold(at(810))).toBe(true);
    expect(at(810).fog).toBeGreaterThan(1);
    expect(at(900)).toEqual(conditions({ ...w, turn: null, minute: 900 }));
    expect(turning(w.turn, 810)).toBe(1);
  });

  it('lets the helicopter up again when a whiteout blows out', () => {
    const w = { ...newWeather(), kind: 'whiteout' as const, turn: { kind: 'clear' as const, from: 720, to: 1440 } };
    expect(conditions({ ...w, minute: 600 }).grounded).toBe(true);
    expect(conditions({ ...w, minute: 800 }).grounded).toBe(false);
  });
});

describe('calls that fit the mountain', () => {
  it('lets a later call past one the weather will not allow, and keeps both', () => {
    const d = dayWith([call('hoist', 5), call('lostdog', 60)]);
    d.t = 6;
    expect(pickCall(d, { ...open, grounded: true })?.type).toBe('lostdog');
    expect(d.plan.calls[d.next].type).toBe('hoist');
    d.t = 999;
    expect(pickCall(d, open)?.type).toBe('hoist');
  });

  it('turns a hoist nobody can fly into a search for Koda, once it has waited', () => {
    const d = dayWith([call('hoist', 5)]);
    const storm = { ...open, grounded: true };
    d.t = 6;
    expect(pickCall(d, storm)).toBeNull();
    d.t = 5 + HOLD_FOR;
    expect(pickCall(d, storm)?.type).toBe('lostskier');
    expect(dayDone(d)).toBe(true);
  });

  it('never leaves a day hanging, whatever shuts', () => {
    const shut: MountainState[] = [open, { ...open, run: 'snow' }, { ...open, run: 'rope' }, { ...open, lift: 'stopped' }, { ...open, lift: 'wind', grounded: true, track: true, run: 'rope' }];
    for (const m of shut)
      for (let s = 0; s < 40; s++) {
        const d = newDayState(planDay(s, 3), 0);
        d.phase = 'calls';
        const n = d.plan.calls.length;
        let got = 0;
        for (let t = 0; t < 4000 && !dayDone(d); t++) {
          const c = tickDay(d, 1, false, m);
          if (!c) continue;
          got++;
          expect(fits(c.type, m), `${c.type} in ${JSON.stringify(m)}`).toBe(true);
        }
        expect(got).toBe(n);
      }
  });

  it('knows a buried track wants the helicopter, and lets supplies go either way', () => {
    expect(fits('resupply', { ...open, track: true })).toBe(true);
    expect(fits('resupply', { ...open, track: true, grounded: true })).toBe(false);
    const go = mission(callId('resupply', 5, 1)).steps.find((s) => s.kind === 'goto') as { by?: string[] };
    expect(go.by).toEqual(['sled', 'heli']);
  });
});

describe('two calls at once', () => {
  it('only breaks into a job that can wait, for somebody who can not', () => {
    const d = dayWith([call('lostdog', 5), call('toboggan', 30)]);
    d.next = 1;
    d.t = 40;
    expect(interrupts(d, open, 'lostdog', 5)).toBeNull(); // you have only just started
    expect(interrupts(d, open, 'lostskier', 60)).toBeNull(); // never on top of a rescue
    expect(interrupts(d, open, 'lostdog', 60)?.type).toBe('toboggan');
  });

  it('does it once on an ordinary day, and never for another chore', () => {
    const d = dayWith([call('toboggan', 5), call('lostskier', 10), call('resupply', 12)]);
    d.t = 50;
    expect(interrupts(d, open, 'race', 60)?.type).toBe('toboggan');
    d.t = 500;
    expect(interrupts(d, open, 'race', 60)).toBeNull();
    const e = dayWith([call('resupply', 5)]);
    e.t = 50;
    expect(interrupts(e, open, 'race', 60)).toBeNull();
  });

  it('does not end the day while somebody is waiting or a job is half done', () => {
    const d = dayWith([]);
    expect(dayDone(d)).toBe(true);
    d.waiting = [{ ...call('toboggan', 0), waited: 4 }];
    expect(dayDone(d)).toBe(false);
    d.waiting = [];
    d.parked = newRun(callId('race', 4, 1));
    expect(dayDone(d)).toBe(false);
  });

  it('brings a call forward without losing or doubling the others', () => {
    const d = dayWith([call('lostdog', 50), call('closerun', 90), call('race', 130)]);
    d.t = 40;
    bringForward(d, 'closerun', 7);
    expect(d.plan.calls.map((c) => c.type)).toEqual(['closerun', 'lostdog', 'race']);
    for (let i = 1; i < 3; i++) expect(d.plan.calls[i].at).toBeGreaterThan(d.plan.calls[i - 1].at);
  });
});

describe('the snow over the run', () => {
  const t = getTerrain();

  it('comes down across the Tannberg Run from the slopes said to hang over it, and stays on it', () => {
    for (const id of OVER_RUN) {
      const z = zone(id);
      const s = new Slide(t, z.x, z.z, z.r, z.size === 'medium' ? 50 : 34, 5, 0.11, 1600);
      const seen = new Set<Slide['parcels'][number]>();
      while (!s.done) {
        s.step(1 / 30);
        shelve(t, s, seen);
      }
      const { on, shuts } = lyingOn(t, s, true);
      expect(shuts, z.name).toBe(true);
      expect(on.some((q) => q.r.route.id === 'piste'), z.name).toBe(true);
    }
  });

  it('is put back by wind and snow together, and by neither alone', () => {
    const day = newControlDay(3, 2);
    for (const z of day.zones) Object.assign(z, { load: 0.05, done: true });
    expect(windLoad(day, { wind: 1, snow: 0 }, 120)).toEqual([]);
    expect(windLoad(day, { wind: 0.2, snow: 1 }, 120)).toEqual([]);
    expect(hangsOverRun(day)).toBeUndefined();
    let crossed: string[] = [];
    for (let i = 0; i < 100; i++) crossed = crossed.concat(windLoad(day, { wind: 1, snow: 1 }, 1));
    expect(crossed).toContain('Z5');
    expect(new Set(crossed).size).toBe(crossed.length); // said once
    expect(hangsOverRun(day)?.id).toBeDefined();
  });

  it('is safe to shoot behind ropes with nobody under it, and costs nothing if it comes down on its own', () => {
    const day = newControlDay(3, 3);
    day.runsClosed = false;
    day.opened = true;
    expect(safeToFire(day, 0, closedBelow(day)).ok).toBe(false);
    day.roped = true;
    expect(safeToFire(day, 0, closedBelow(day)).ok).toBe(true);
    expect(safeToFire(day, 1, closedBelow(day)).ok).toBe(false);
    const rep = day.rep;
    expect(recordNatural(day, 'Z5')).toBe(0);
    expect(day.rep).toBe(rep);
    expect(ZONES.every((z) => z.below)).toBe(true);
  });
});

describe('the guests', () => {
  const t = getTerrain();
  const w = (o: Partial<GuestWorld> = {}): GuestWorld => ({ run: null, lift: null, target: 18, block: null, you: null, ...o });
  const run = (g: Guests, world: GuestWorld, secs: number) => {
    const ev: string[] = [];
    for (let i = 0; i < secs * 30; i++) {
      if (world.lift !== 'stopped') g.phase = (g.phase + LIFT_SPEED / 30) % 1;
      ev.push(...g.step(1 / 30, world));
    }
    return ev;
  };

  it('come in greater numbers to a mountain that is looked after', () => {
    expect(crowd(90, 'bluebird')).toBeGreaterThan(crowd(40, 'bluebird') + 6);
    expect(crowd(70, 'whiteout')).toBeLessThan(crowd(70, 'powder'));
    expect(crowd(100, 'bluebird')).toBeLessThanOrEqual(CROWD_MAX);
    expect(crowd(0, 'whiteout')).toBeGreaterThan(3);
  });

  it('queue at a shut run, cheer when it opens, and go up', () => {
    const g = new Guests(t, 18);
    g.settle(w({ run: 'route' }));
    expect(g.count('queue')).toBe(18);
    run(g, w({ run: 'route' }), 20);
    expect(g.count('chair', 'ski')).toBe(0);
    expect(run(g, w(), 1)).toEqual(['opened']);
    expect(g.list.some((q) => q.cheer > 0)).toBe(true);
    run(g, w(), 60);
    expect(g.count('chair')).toBeGreaterThan(8);
    run(g, w(), 60);
    expect(g.count('ski')).toBeGreaterThan(0);
  });

  it('stop above a slide lying on the run, and nobody skis into it', () => {
    const g = new Guests(t, 18);
    g.settle(w());
    const shut = w({ run: 'snow', block: 460 });
    run(g, shut, 60);
    for (const q of g.list) if (q.state === 'ski' || q.state === 'held') expect(q.s).toBeLessThan(460);
    expect(g.count('held')).toBeGreaterThan(0);
    run(g, w(), 60);
    expect(g.count('held')).toBe(0);
  });

  it('line the finish for a race, and go back to the queue after it', () => {
    const g = new Guests(t, 18);
    g.settle(w({ run: 'route' }));
    run(g, w({ run: 'race' }), 45);
    expect(g.count('crowd')).toBe(18);
    run(g, w(), 60);
    expect(g.count('crowd')).toBe(0);
  });

  it('sit on the very chairs an evacuation goes to, and are on the ground once lowered', () => {
    for (let seed = 1; seed < 40; seed++)
      for (const s of mission(callId('chairlift', seed, 3)).steps) {
        const f = evacChair((s as { at: { x: number; z: number } }).at);
        expect(f * CHAIR_STEPS).toBeCloseTo(Math.round(f * CHAIR_STEPS), 6);
        expect(f).toBeGreaterThan(0);
        expect(f).toBeLessThan(1);
      }
    const g = new Guests(t, 18);
    g.settle(w({ run: 'route' }));
    g.strand([3, 5]);
    expect(g.count('chair')).toBe(4);
    g.lower(3);
    expect(g.count('chair')).toBe(2);
    expect(g.count('stand')).toBe(2);
  });

  it('are given back when they are dug out', () => {
    const g = new Guests(t, 18);
    g.settle(w());
    g.sweep(g.list.find((q) => q.state === 'ski')!);
    expect(g.count('under')).toBe(1);
    g.release(540, 110);
    expect(g.count('under')).toBe(0);
  });
});

describe('what the day is remembered for', () => {
  it('is told once each, the opening and the last things, and a quiet day is said to be one', () => {
    const d = dayWith([]);
    expect(dayStory(d)).toHaveLength(1);
    for (const l of ['a', 'a', 'b', 'c', 'd', 'e', 'f', 'g']) tell(d, l);
    expect(d.story).toHaveLength(7);
    expect(dayStory(d)).toEqual(['a', 'd', 'e', 'f', 'g']);
  });
});

describe('saves', () => {
  const back = (p: unknown) => loadProfile({ getItem: () => JSON.stringify(p), setItem: () => {}, removeItem: () => {} } as never)!;

  it('loads a patrol day saved before any of this, and plays on', () => {
    const p = JSON.parse(JSON.stringify(newProfile()));
    const d = JSON.parse(JSON.stringify(dayWith([call('lostdog', 5)])));
    for (const k of ['waiting', 'parked', 'story', 'overlaps', 'guests']) delete d[k];
    p.patrolDay = d;
    delete p.yesterday;
    delete p.weather.turn;
    const q = back(p);
    expect(q.patrolDay?.plan.calls).toHaveLength(1);
    expect(q.patrolDay?.waiting).toEqual([]);
    q.patrolDay!.t = 6;
    expect(tickDay(q.patrolDay!, 0.1, false)?.type).toBe('lostdog');
  });

  it('keeps a parked job and a waiting call, and drops ones it can not read', () => {
    const p = newProfile();
    p.patrolDay = dayWith([]);
    p.patrolDay.parked = newRun(callId('race', 4, 1));
    p.patrolDay.waiting = [{ ...call('toboggan', 0), waited: 3 }];
    const good = back(p);
    expect(good.patrolDay?.parked?.id).toBe(callId('race', 4, 1));
    expect(good.patrolDay?.waiting).toHaveLength(1);
    const bad = JSON.parse(JSON.stringify(p));
    bad.patrolDay.parked = { id: 'nonsense', step: 0 };
    bad.patrolDay.waiting = [{ type: 'zeppelin', seed: 1, waited: 0 }, null];
    bad.patrolDay.story = 'once';
    bad.weather.turn = { kind: 'frogs', from: 1, to: 2 };
    bad.yesterday = { guests: 'lots' };
    const q = back(bad);
    expect(q.patrolDay?.parked).toBeNull();
    expect(q.patrolDay?.waiting).toEqual([]);
    expect(q.patrolDay?.story).toEqual([]);
    expect(q.weather.turn).toBeNull();
    expect(q.yesterday).toBeNull();
  });

  it('has words for every call', () => {
    for (const k of Object.keys(CALL_LABEL)) expect(mission(callId(k as CallType, 2, 1)).alert).toBeTruthy();
  });
});
