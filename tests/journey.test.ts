import { describe, expect, it } from 'vitest';
import { chatterLine, CHATTER, JOURNEY, LANDMARKS, newJourney, stepJourney, type Beat, type BeatKind, type JourneyInput, type JourneyState } from '../src/game/journey';
import { route, ROUTES } from '../src/world/places';

// Riding the valley through the director: where the moments land on every authored road, and that
// nothing lands while the game is asking something of you.

type Pt = readonly [number, number];
const DT = 1 / 30;
// the sled's measured pace (scripts/sledlab.ts, the autopilot on the real roads): about 64 km/h on the
// roads; the tracks and the piste are taken slower here, which makes their rides longer (the harder case)
const PACE = { road: 17.7, track: 12, piste: 12 } as const;

interface Ride {
  beats: { t: number; beat: Beat }[];
  length: number;
}

/** Ride a polyline end to end at `v` m/s; `busy(t)` says when the game is asking something of you. */
function ride(s: JourneyState, pts: Pt[], v: number, opts: { busy?: (t: number) => boolean; can?: (k: BeatKind) => boolean } = {}): Ride {
  const beats: Ride['beats'] = [];
  let t = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const heading = Math.atan2(-(bx - ax), -(bz - az));
    for (let d = 0; d < len; d += v * DT) {
      const f = d / len;
      const input: JourneyInput = { dt: DT, onSled: true, busy: opts.busy?.(t) ?? false, x: ax + (bx - ax) * f, z: az + (bz - az) * f, heading, speed: v, can: opts.can ?? (() => true) };
      const beat = stepJourney(s, input);
      if (beat) beats.push({ t, beat });
      t += DT;
    }
  }
  return { beats, length: t };
}

/** The longest stretch of the ride with nothing happening: from the start, between moments, to the end. */
function longestQuiet(r: Ride): number {
  const marks = [0, ...r.beats.map((b) => b.t), r.length];
  let worst = 0;
  for (let i = 1; i < marks.length; i++) worst = Math.max(worst, marks[i] - marks[i - 1]);
  return worst;
}

const both = (pts: Pt[]) => [pts, pts.slice().reverse()];
// the long one: from the edge of town out the Tannberg road and all the way up the pass road
const ACROSS: Pt[] = [...route('resort').pts.slice().reverse(), ...route('pass').pts.slice(1)] as Pt[];

describe('the journey director', () => {
  it('on every authored road, both ways, the longest stretch without a moment is 40 s or less', () => {
    let worst = 0;
    let rides = 0;
    for (const r of ROUTES)
      for (const pts of both(r.pts as Pt[]))
        for (let seed = 1; seed <= 60; seed++) {
          const q = longestQuiet(ride(newJourney(seed), pts, PACE[r.kind]));
          worst = Math.max(worst, q);
          rides++;
        }
    for (const pts of both(ACROSS))
      for (let seed = 1; seed <= 60; seed++) worst = Math.max(worst, longestQuiet(ride(newJourney(seed), pts, PACE.road)));
    expect(rides).toBe(ROUTES.length * 2 * 60);
    expect(worst).toBeLessThanOrEqual(JOURNEY.gap[1] + DT);
  });

  it('never crowds: timed moments at least 25 s apart, a landmark at least 15 s after anything', () => {
    for (const pts of both(ACROSS))
      for (let seed = 1; seed <= 60; seed++) {
        const r = ride(newJourney(seed), pts, PACE.road);
        for (let i = 1; i < r.beats.length; i++) {
          const gap = r.beats[i].t - r.beats[i - 1].t;
          expect(gap).toBeGreaterThanOrEqual(r.beats[i].beat.kind === 'landmark' ? JOURNEY.landmarkQuiet - DT : JOURNEY.gap[0] - DT);
        }
        // and a 90 s ride is not a parade: two to four moments
        expect(r.beats.length).toBeGreaterThanOrEqual(2);
        expect(r.beats.length).toBeLessThanOrEqual(4);
      }
  });

  it('nothing lands while a prompt, a call or a warning is up, nor in the breath after it', () => {
    // busy in 6 s windows every 15 s
    const busy = (t: number) => t % 15 < 6;
    for (let seed = 1; seed <= 40; seed++) {
      const r = ride(newJourney(seed), ACROSS, PACE.road, { busy });
      expect(r.beats.length).toBeGreaterThan(0);
      for (const b of r.beats) {
        expect(busy(b.t)).toBe(false);
        // the last busy moment was at least `settle` ago
        expect(b.t % 15).toBeGreaterThanOrEqual(6 + JOURNEY.settle - DT);
      }
    }
  });

  it('never the same kind twice running, and only what the place allows', () => {
    const only: BeatKind[] = ['radio', 'koda', 'raven'];
    for (let seed = 1; seed <= 40; seed++) {
      const s = newJourney(seed);
      const kinds: string[] = [];
      for (let lap = 0; lap < 4; lap++) for (const b of ride(s, ACROSS, PACE.road, { can: (k) => only.includes(k) }).beats) kinds.push(b.beat.kind);
      for (let i = 1; i < kinds.length; i++) if (kinds[i] !== 'landmark') expect(kinds[i]).not.toBe(kinds[i - 1]);
      for (const k of kinds) expect([...only, 'landmark']).toContain(k);
    }
  });

  it('frames each landmark where it is, facing its view, once a ride', () => {
    // up the pass road (toward the bowl): Kessel Bowl opens; down it (bowl behind you) it does not
    const up = ride(newJourney(3), route('pass').pts as Pt[], PACE.road);
    const down = ride(newJourney(3), route('pass').pts.slice().reverse() as Pt[], PACE.road);
    const at = (r: Ride) => r.beats.filter((b) => b.beat.kind === 'landmark').map((b) => (b.beat as { landmark: { id: string } }).landmark.id);
    expect(at(up)).toContain('kessel-bowl');
    expect(at(down)).not.toContain('kessel-bowl');
    // every landmark sits on its road
    for (const l of LANDMARKS) {
      const pts = route(l.route).pts;
      const near = Math.min(...pts.slice(1).map((b, i) => segDist(l.x, l.z, pts[i], b)));
      expect(near, l.id).toBeLessThan(l.r);
    }
  });

  it('every landmark is seen on its own road, even a road ridden from its start (a short one included)', () => {
    const at = (r: Ride) => r.beats.filter((b) => b.beat.kind === 'landmark').map((b) => (b.beat as { landmark: { id: string } }).landmark.id);
    for (const l of LANDMARKS) {
      const r = ROUTES.find((x) => x.id === l.route)!;
      for (let seed = 1; seed <= 20; seed++) {
        const seen = both(r.pts as Pt[]).some((pts) => at(ride(newJourney(seed), pts, PACE[r.kind])).includes(l.id));
        expect(seen, `${l.id} seed ${seed}`).toBe(true);
      }
    }
  });

  it('a stop of a few seconds keeps the ride going; getting off for good starts the next one quiet', () => {
    const s = newJourney(5);
    ride(s, ACROSS.slice(0, 4), PACE.road);
    const quiet = s.quiet;
    const halt = (secs: number) => {
      for (let t = 0; t < secs; t += DT) stepJourney(s, { dt: DT, onSled: true, busy: false, x: 0, z: 0, heading: 0, speed: 0, can: () => true });
    };
    halt(JOURNEY.rideEnds - 1);
    expect(s.quiet).toBe(quiet);
    halt(2);
    expect(s.quiet).toBe(0);
    expect(s.seen).toEqual([]);
    expect(s.due).toBeGreaterThanOrEqual(JOURNEY.first[0]);
    expect(s.due).toBeLessThanOrEqual(JOURNEY.first[1]);
  });
});

describe('chatter on the way', () => {
  const ctx = { mission: null, weather: null, night: false, windy: false, done: [] as string[] };

  it('never talks about a job you have not done yet', () => {
    for (let i = 0; i < 200; i++) {
      const l = chatterLine(ctx, [], i / 200)!;
      expect(l.text).not.toMatch(/Nils|Mia|Weather station is sending/);
    }
    const after = { ...ctx, done: ['intro', 'rounds', 'skier', 'supplies'] };
    const heard = new Set<string>();
    for (let i = 0; i < 400; i++) heard.add(chatterLine(after, [], i / 400)!.text);
    expect([...heard].some((t) => t.includes('Nils'))).toBe(true);
  });

  it('works through the fresh lines before repeating one', () => {
    const heard: string[] = [];
    const fits = CHATTER.filter((l) => !l.when || l.when(ctx)).length;
    for (let i = 0; i < fits; i++) heard.push(chatterLine(ctx, heard, (i * 0.37) % 1)!.text);
    expect(new Set(heard).size).toBe(fits);
  });
});

function segDist(x: number, z: number, a: readonly number[], b: readonly number[]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
}
