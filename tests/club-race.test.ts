import { describe, expect, it } from 'vitest';
import { glideSpeed } from '../src/actors/glide';
import { CLUB, ClubRace, FORERUNNER, type Gate } from '../src/actors/racers';
import { buildCall } from '../src/missions/calls';
import { migrate, newProfile } from '../src/progress/profile';
import { mulberry32 } from '../src/sim/noise';
import { buildColliders } from '../src/world/station';
import { getTerrain } from '../src/world/terrain';

const t = getTerrain();
const solid = buildColliders();
const DT = 1 / 60;

/** A course as a person sets it: each gate somewhere inside the ring it was asked for in. */
const course = (seed: number, rank: number): Gate[] => {
  const rng = mulberry32(seed);
  return buildCall('race', seed, rank).steps.map((s) => {
    if (s.kind !== 'interact' || s.at === 'dog') throw new Error('a race call is gates');
    return { x: s.at.x + (rng() - 0.5) * 5, z: s.at.z + (rng() - 0.5) * 5 };
  });
};
const run = (r: ClubRace, you: Gate | null = null) => {
  let secs = 0;
  while (!r.done && secs < 120) {
    r.step(DT, solid, you);
    secs += DT;
  }
  return secs;
};

describe('the race club on the course you set', () => {
  it('everyone gets down through every gate, whatever course you set, and pulls up below the finish', () => {
    for (const rank of [0, 1, 2])
      for (let seed = 1; seed <= 12; seed++) {
        const gates = course(seed, rank);
        const race = new ClubRace(t, gates, seed, [FORERUNNER, ...CLUB]);
        expect(run(race)).toBeLessThan(90);
        for (const r of race.racers) {
          expect(r.state, `${r.name} ${rank}/${seed}`).toBe('down');
          expect(r.took, `${r.name} ${rank}/${seed}`).toBe(gates.length);
          expect(glideSpeed(r.g)).toBeLessThan(0.5);
        }
        // Mia opens the course; she does not win it
        expect(race.leader()!.kid).toBeFalsy();
      }
  });

  it('goes round you if you stand on the course', () => {
    const gates = course(3, 1);
    const you = { x: (gates[1].x + gates[2].x) / 2, z: (gates[1].z + gates[2].z) / 2 };
    const race = new ClubRace(t, gates, 3, CLUB);
    let near = Infinity;
    for (let i = 0; i < 90 * 60 && !race.done; i++) {
      race.step(DT, solid, you);
      for (const r of race.racers) near = Math.min(near, Math.hypot(r.g.x - you.x, r.g.z - you.z));
    }
    expect(race.done).toBe(true);
    expect(near).toBeGreaterThan(0.8);
  });

  it('the course is saved with the day; an old or damaged save simply has none', () => {
    const p = newProfile();
    p.course = { day: 3, gates: [{ x: 1, z: 2 }], raced: true, best: 25, who: 'Ingrid' };
    expect(migrate(JSON.parse(JSON.stringify(p))).course).toEqual(p.course);
    const old = JSON.parse(JSON.stringify(p));
    delete old.course;
    expect(migrate(old).course ?? null).toBeNull();
    expect(migrate({ ...JSON.parse(JSON.stringify(p)), course: { day: 1, gates: [null] } }).course).toBeNull();
  });
});
