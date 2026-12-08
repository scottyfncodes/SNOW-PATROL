import { describe, expect, it } from 'vitest';
import { coach, learned, type CoachId, type CoachState } from '../src/game/coach';
import { INTRO, mission, MISSIONS } from '../src/missions/catalog';
import { currentStep, interact, newRun } from '../src/missions/runner';
import { complete, firstStep, migrate, newProfile, routeGuided } from '../src/progress/profile';

const base: CoachState = { device: 'touch', step: 'interact', stepId: 'pet', walked: 0, looked: false, stepT: 0, action: null, mode: 'foot', rideT: 0, speed: 0, tracking: false, holding: false };

/** Run the coach the way the game does: learned prompts go into `seen` and never come back. */
function frame(s: CoachState, seen: Set<CoachId>) {
  for (const id of ['move', 'look', 'ride', 'follow-road', 'follow'] as CoachId[]) if (learned(id, s)) seen.add(id);
  return coach(s, seen);
}

describe('the first patrol', () => {
  it('after it, Morning Rounds starts at the sled (Koda has had his good morning)', () => {
    const p = newProfile();
    expect(firstStep(p, 'rounds')).toBe(0);
    complete(p, 'intro');
    expect(firstStep(p, 'rounds')).toBe(1);
    expect(mission('rounds').steps[1].kind).toBe('mount');
    expect(firstStep(p, 'survey')).toBe(0);
  });

  it('a new patrol starts with it; an existing save has played past it', () => {
    expect(newProfile().tutorial).toBe('intro');
    expect(migrate({ funds: 900, completed: { rounds: 1 } }).tutorial).toBe('done');
    expect(migrate({ tutorial: 'skipped' }).tutorial).toBe('skipped');
  });

  it('is not on the mission table, but the game can run it', () => {
    expect(MISSIONS.some((m) => m.id === 'intro')).toBe(false);
    expect(mission('intro')).toBe(INTRO);
  });

  it('is a rescue with Koda in it: the ride, the scent, first aid, the sled, the clinic', () => {
    const kinds = INTRO.steps.map((s) => s.kind);
    expect(kinds).toEqual(['interact', 'mount', 'goto', 'track', 'interact', 'carry', 'goto', 'interact']);
    expect(INTRO.family).toBe('rescue');
    expect(INTRO.subject?.name).toBe('Mia');
  });

  it('is short: the ride out and the ride to the clinic are each well under half a kilometre', () => {
    const hq = { x: 400, z: 320 };
    const beanie = INTRO.steps[2].kind === 'goto' ? INTRO.steps[2].at : null;
    const clinic = INTRO.steps[6].kind === 'goto' ? INTRO.steps[6].at : null;
    expect(Math.hypot(beanie!.x - hq.x, beanie!.z - hq.z)).toBeLessThan(250);
    expect(Math.hypot(clinic!.x - INTRO.subject!.x, clinic!.z - INTRO.subject!.z)).toBeLessThan(300);
  });

  it('shows the route line', () => {
    const p = newProfile();
    p.active = newRun('intro');
    expect(routeGuided(p)).toBe(true);
  });

  it('the first step is petting Koda, which needs no hold', () => {
    const r = newRun('intro');
    const s = currentStep(r);
    expect(s?.kind === 'interact' && s.hold).toBe(0);
    interact(r, 'pet');
    expect(currentStep(r)?.kind).toBe('mount');
  });
});

describe('the coach', () => {
  it('teaches walking first, and only until you have walked', () => {
    const seen = new Set<CoachId>();
    expect(frame(base, seen)?.id).toBe('move');
    expect(frame({ ...base, walked: 5 }, seen)).toBeNull();
    // walking back to where you started never brings it back
    expect(frame({ ...base, walked: 0 }, seen)?.id).not.toBe('move');
  });

  it('points at the action button when it is up, in the words of the input in use', () => {
    const seen = new Set<CoachId>(['move']);
    const t = frame({ ...base, action: 'pet' }, seen);
    expect(t).toMatchObject({ id: 'act', anchor: 'action', text: 'Tap the big button' });
    expect(frame({ ...base, action: 'pet', device: 'keys' }, seen)?.text).toBe('Press E');
  });

  it('Koda at your heel is not a prompt: only the sled itself brings up "climb on"', () => {
    const seen = new Set<CoachId>(['move', 'act']);
    const s = { ...base, step: 'mount', stepId: undefined, stepT: 1, action: 'pet' };
    expect(frame(s, seen)).toBeNull();
    expect(frame({ ...s, action: 'ride' }, seen)).toMatchObject({ id: 'mount', anchor: 'action' });
    // and 'move' is still taught while he is beside you
    expect(frame({ ...s, stepId: undefined }, new Set<CoachId>())?.id).toBe('move');
  });

  it('teaches looking about on the walk to the garage, once', () => {
    const seen = new Set<CoachId>(['move']);
    const s = { ...base, step: 'mount', stepId: undefined, stepT: 4 };
    expect(frame(s, seen)?.id).toBe('look');
    expect(frame({ ...s, looked: true }, seen)).toBeNull();
    expect(frame({ ...s, looked: false }, seen)).toBeNull();
  });

  it('on the sled: how to ride until you have ridden, then the way', () => {
    const seen = new Set<CoachId>(['move', 'look']);
    const s = { ...base, step: 'goto', stepId: undefined, mode: 'sled' as const };
    expect(frame(s, seen)?.id).toBe('ride');
    expect(frame({ ...s, speed: 9, rideT: 3 }, seen)?.id).toBe('follow-road');
    expect(frame({ ...s, speed: 9, rideT: 3, stepT: 10 }, seen)).toBeNull();
  });

  it('at the beanie: get off and give Koda the scent, then follow him', () => {
    const seen = new Set<CoachId>(['move', 'look', 'ride', 'follow-road']);
    const s = { ...base, step: 'track', stepId: undefined, mode: 'sled' as const };
    expect(frame(s, seen)?.id).toBe('scent');
    expect(frame({ ...s, tracking: true, mode: 'foot' }, seen)?.id).toBe('follow');
  });

  it('first aid: hold the button, and the prompt steps aside while you hold', () => {
    const seen = new Set<CoachId>(['move', 'look', 'act']);
    const s = { ...base, stepId: 'c-aid', action: 'c-aid' };
    expect(frame(s, seen)?.id).toBe('hold');
    expect(frame({ ...s, holding: true }, seen)).toBeNull();
  });

  it('the clock-based lessons only count on their own step', () => {
    const seen = new Set<CoachId>();
    // a long pet step does not teach the road or the trail
    expect(learned('follow-road', { ...base, stepT: 30 })).toBe(false);
    expect(learned('follow', { ...base, step: 'track', stepT: 30, tracking: false })).toBe(false);
    expect(learned('follow', { ...base, step: 'track', stepT: 11, tracking: true })).toBe(true);
    expect(frame({ ...base, step: 'track', stepT: 2, tracking: true }, seen)?.id).toBe('follow');
  });

  it('nothing at all outside the first patrol', () => {
    expect(coach({ ...base, step: '' }, new Set())).toBeNull();
  });
});
