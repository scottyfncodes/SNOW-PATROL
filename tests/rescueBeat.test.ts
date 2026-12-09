import { describe, expect, it } from 'vitest';
import { BOARD_SIDE, wearsBlanket, doorOf, EXIT_SECONDS, faceYaw, FOLLOW_SIDE, placePatient, TURN_TO, type PatientState } from '../src/game/rescueBeat';

// The one you rescue, beat by beat. Found in the browser (the tutorial rescue, iPhone viewport): Mia stood
// 4 m from the sled and then appeared on the seat; at the clinic she vanished as Vince got off, so he handed
// over nobody; and she never turned to the patroller walking up to her.
const base: PatientState = {
  step: { kind: 'carry' },
  passenger: false,
  found: { x: 0, z: 0 },
  player: { x: 30, z: 0 },
  boarding: 0,
  seatSide: { x: 4, z: 0 },
  exit: null,
};
/** the way a character with yaw y faces: -sin, -cos */
const facing = (y: number) => ({ x: -Math.sin(y), z: -Math.cos(y) });

describe('the rescued, beat by beat', () => {
  it('waits where found, and turns to Vince only once he is close', () => {
    const far = placePatient({ ...base, step: { kind: 'track' } });
    expect(far).toMatchObject({ at: 'ground', x: 0, z: 0, yaw: null, pose: 'idle' });
    const near = placePatient({ ...base, step: { kind: 'track' }, player: { x: 0, z: TURN_TO - 1 } });
    if (near.at !== 'ground' || near.yaw === null) throw new Error('should face Vince');
    const f = facing(near.yaw);
    expect(f.z).toBeCloseTo(1);
  });

  it('waits down on one knee when hurt, standing once splinted', () => {
    expect(placePatient({ ...base, step: { kind: 'track' }, hurt: true })).toMatchObject({ pose: 'work' });
    expect(placePatient({ ...base, step: { kind: 'carry' }, hurt: false })).toMatchObject({ pose: 'idle' });
  });

  it('kneels while being treated', () => {
    expect(placePatient({ ...base, step: { kind: 'interact', id: 'c-aid' }, player: { x: 1, z: 1 } })).toMatchObject({ pose: 'work' });
  });

  it('walks to the sled over the hold, ending beside the seat rather than on it', () => {
    const start = placePatient({ ...base, boarding: 0.01 });
    const mid = placePatient({ ...base, boarding: 0.5 });
    const end = placePatient({ ...base, boarding: 1 });
    if (start.at !== 'ground' || mid.at !== 'ground' || end.at !== 'ground') throw new Error('on the ground');
    expect(start.x).toBeLessThan(0.1);
    expect(mid.pose).toBe('walk');
    expect(mid.x).toBeGreaterThan(1);
    expect(mid.x).toBeLessThan(3.2);
    expect(end.x).toBeCloseTo(4 - BOARD_SIDE);
    // walking towards the sled, not backwards
    expect(facing(mid.yaw!).x).toBeCloseTo(1);
  });

  it('stays on the seat while Vince rides', () => {
    expect(placePatient({ ...base, passenger: true, step: { kind: 'goto' } })).toEqual({ at: 'seat', pose: 'ride' });
    expect(placePatient({ ...base, passenger: true, riding: true, step: { kind: 'interact', id: 'c-handover' } })).toEqual({ at: 'seat', pose: 'ride' });
  });

  // Found in the browser: the sled parked 13 m from the clinic door, and Mia was still crossing the street
  // when the mission card opened over her
  it("at the clinic, gets off and walks in at Vince's right shoulder", () => {
    // Vince facing -z (yaw 0): his right is +x, behind him is +z
    const f = placePatient({ ...base, passenger: true, riding: false, step: { kind: 'interact', id: 'handover-nils' }, player: { x: 10, z: 10, yaw: 0 } });
    if (f.at !== 'follow') throw new Error('should walk beside Vince');
    expect(f.x).toBeCloseTo(10 + FOLLOW_SIDE);
    expect(f.z).toBeGreaterThan(10);
    // facing +x (yaw -PI/2): right is +z
    const g = placePatient({ ...base, passenger: true, step: { kind: 'interact', id: 'c-handover' }, player: { x: 0, z: 0, yaw: -Math.PI / 2 } });
    if (g.at !== 'follow') throw new Error('should walk beside Vince');
    expect(g.z).toBeCloseTo(FOLLOW_SIDE);
    expect(g.x).toBeLessThan(0);
  });

  it('reaches the door within the beat, however far it is', () => {
    const from = { x: 0, z: 0 };
    const door = { x: 13, z: 0 };
    const late = placePatient({ ...base, exit: { t: EXIT_SECONDS - 0.45, from, door } });
    if (late.at !== 'ground') throw new Error('still walking');
    expect(late.x).toBeGreaterThan(12.5);
    expect(placePatient({ ...base, exit: { t: EXIT_SECONDS - 0.3, from, door } })).toEqual({ at: 'hidden' });
  });

  it('a hand-over without them on the seat (the toboggan) keeps them out of sight, not back where they were found', () => {
    expect(placePatient({ ...base, step: { kind: 'interact', id: 'c-handover' }, player: { x: 0, z: 1 } })).toEqual({ at: 'hidden' });
  });

  it('after the hand-over walks from the sled to the door, then is gone', () => {
    const from = { x: 0, z: 0 };
    const door = { x: -3, z: 0 };
    const a = placePatient({ ...base, exit: { t: 0.5, from, door } });
    if (a.at !== 'ground') throw new Error('walking');
    expect(a.pose).toBe('walk');
    expect(a.x).toBeLessThan(0);
    expect(facing(a.yaw!).x).toBeCloseTo(-1);
    expect(placePatient({ ...base, exit: { t: 3 / 1.3 + 0.01, from, door } })).toEqual({ at: 'hidden' });
    // a long way to the door: gone once the beat is over, not still walking
    expect(placePatient({ ...base, exit: { t: EXIT_SECONDS, from, door: { x: -40, z: 0 } } })).toEqual({ at: 'hidden' });
  });

  it('wears the blanket from the first aid to the clinic door', () => {
    expect(wearsBlanket({ warmed: false, exit: null })).toBe(false);
    expect(wearsBlanket({ warmed: true, exit: null })).toBe(true);
    // the job is done (no step any more) while they walk in: still wrapped up
    expect(wearsBlanket({ warmed: false, exit: { t: 1, from: { x: 0, z: 0 }, door: { x: 1, z: 0 } } })).toBe(true);
  });

  it('finds the door on the side a building faces', () => {
    // the clinic faces west onto Main Street (-PI/2): its door is on its west wall
    const d = doorOf({ x: 478, z: 398, rot: -Math.PI / 2 }, 6);
    expect(d.x).toBeCloseTo(475);
    expect(d.z).toBeCloseTo(398);
    expect(facing(faceYaw(0, 0, 0, 5)).z).toBeCloseTo(1);
  });
});
