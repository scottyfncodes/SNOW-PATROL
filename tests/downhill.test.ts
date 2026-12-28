import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { glideSpeed, newGlider } from '../src/actors/glide';
import { newRunClock, runTime, stepRunClock, type ClockEvent } from '../src/actors/runClock';
import { newSki, SKI, stepSkis } from '../src/actors/ski';
import { migrate, newProfile } from '../src/progress/profile';
import { Tracks } from '../src/render/fx';
import { pathDistance, pathPointAt } from '../src/sim/geom';
import { layForest, plantForest, TreeGrid } from '../src/world/forest';
import { cableAt, LIFTS, liftTowers } from '../src/world/lifts';
import { route } from '../src/world/places';
import { COURSES, gates, nets, runLine } from '../src/world/raceway';
import { buildColliders } from '../src/world/station';
import { getTerrain, routeSamples } from '../src/world/terrain';

const t = getTerrain();
const solid = buildColliders();
const forest = plantForest(t, 1);
const grid = new TreeGrid(forest);
const DT = 1 / 60;

/** A plain rider: looks a second ahead down the middle of the run and steers for it, stick up. */
function ride(id: string) {
  const line = routeSamples(t, id, 1);
  const c = COURSES.find((k) => k.id === id)!;
  const g = newGlider(line[2].x, line[2].z, Math.atan2(-(line[8].x - line[2].x), -(line[8].z - line[2].z)), t);
  const k = newSki();
  const clock = newRunClock();
  const events: ClockEvent[] = [];
  let i = 0;
  let crashes = 0;
  let top = 0;
  let longest = 0;
  for (let n = 0; n < 60 * 70 && !events.some((e) => e.type === 'finish'); n++) {
    while (i < line.length - 1 && Math.hypot(line[i + 1].x - g.x, line[i + 1].z - g.z) <= Math.hypot(line[i].x - g.x, line[i].z - g.z)) i++;
    const j = line[Math.min(line.length - 1, i + Math.round(Math.max(8, glideSpeed(g) * 1.1)))];
    let d = Math.atan2(-(j.x - g.x), -(j.z - g.z)) - g.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    stepSkis(g, k, { steer: Math.max(-1, Math.min(1, -d * 2.2)), throttle: 1 }, DT, t, solid, grid);
    const ev = stepRunClock(clock, g.x, g.z, k.speed, DT);
    if (ev) events.push({ ...ev });
    if (g.bump > SKI.crash) crashes++;
    top = Math.max(top, glideSpeed(g));
    longest = Math.max(longest, g.air);
  }
  return { events, crashes, top: top * 3.6, longest, c };
}

describe('the Weisskopf Downhill', () => {
  const line = routeSamples(t, 'downhill', 1);

  it('is the longest and steepest run in the valley: a kilometre, and a real drop', () => {
    const tannberg = routeSamples(t, 'piste', 1);
    const drop = (l: typeof line) => l[0].y - l[l.length - 1].y;
    expect(line.length).toBeGreaterThan(900);
    expect(line.length).toBeGreaterThan(tannberg.length * 1.4);
    expect(drop(line)).toBeGreaterThan(drop(tannberg));
  });

  it('has no creases: the pitch changes gradually, and never tips past what can be skied', () => {
    // (from below the start ramp, which drops away off the pad on purpose)
    for (let s = 24; s < line.length - 6; s++) {
      const g0 = (line[s].y - line[s - 6].y) / 6;
      const g1 = (line[s + 6].y - line[s].y) / 6;
      expect(Math.abs(g1 - g0), `at ${s} m`).toBeLessThan(0.45);
      expect(-g1, `at ${s} m`).toBeLessThan(1);
    }
  });

  it('is ridden top to bottom at well over 100 km/h by a plain rider, on the clock, without a crash', () => {
    const r = ride('downhill');
    expect(r.events.map((e) => e.type)).toEqual(['start', 'split', 'finish']);
    expect(r.crashes).toBe(0);
    expect(r.top).toBeGreaterThan(120);
    expect(r.longest).toBeLessThan(2.4);
    expect(r.events[2].t).toBeGreaterThan(18);
    expect(r.events[2].t).toBeLessThan(45);
  });

  it('the Tannberg Run is over 100 km/h too, and timed', () => {
    const r = ride('piste');
    expect(r.events.map((e) => e.type)).toEqual(['start', 'split', 'finish']);
    expect(r.crashes).toBe(0);
    expect(r.top).toBeGreaterThan(100);
  });

  it('leaves room to stop after the finish', () => {
    for (const c of COURSES) expect(runLine(c.id).length - c.finish).toBeGreaterThan(20);
    expect(runLine('downhill').length - COURSES[0].finish).toBeGreaterThan(60);
  });

  it('gates stand on the run and nets beside it, never across a road, a track or a lift tower', () => {
    const w = route('downhill').width;
    for (const g of gates()) {
      expect(pathDistance(runLine('downhill'), g.x, g.z).d).toBeLessThan(0.5);
      expect(g.half).toBeLessThan(w);
    }
    for (const n of nets()) {
      const m = { x: (n.ax + n.bx) / 2, z: (n.az + n.bz) / 2 };
      for (const id of ['downhill', 'piste']) expect(pathDistance(runLine(id), m.x, m.z).d, `net at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`).toBeGreaterThan(route(id).width);
      expect(t.onRoute(m.x, m.z, 0), `net at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`).toBeNull();
    }
  });
});

describe('the mountain around the new run', () => {
  it('only lost the trees that stood on it: every other one is where it always was', () => {
    const before = new Set(layForest(t, 1).map((tr) => `${tr.x.toFixed(3)},${tr.z.toFixed(3)}`));
    expect(forest.length).toBeGreaterThan(before.size * 0.9);
    for (const tr of forest) expect(before.has(`${tr.x.toFixed(3)},${tr.z.toFixed(3)}`)).toBe(true);
  });

  it('no tree stands on either run', () => {
    for (const id of ['downhill', 'piste']) for (const tr of forest) expect(pathDistance(runLine(id), tr.x, tr.z).d).toBeGreaterThan(route(id).width + 4);
  });
});

describe('the chairlifts', () => {
  it('carry the chairs clear of the snow, and stand their towers off the runs', () => {
    for (const l of LIFTS) {
      const towers = liftTowers(t, l);
      for (let f = 0.05; f <= 0.95; f += 0.005) {
        const c = cableAt(towers, f);
        expect(c.y - t.height(c.x, c.z), `${l.id} at ${f.toFixed(2)}`).toBeGreaterThan(3);
      }
      for (const w of towers.slice(1, -1)) for (const id of ['downhill', 'piste']) expect(pathDistance(runLine(id), w.x, w.z).d, `${l.id} tower ${w.f.toFixed(2)}`).toBeGreaterThan(route(id).width - 2);
    }
  });
});

describe('the clock on the runs', () => {
  const c = COURSES[0];
  const l = runLine(c.id);
  /** go from s0 to s1 along the run at v m/s */
  const along = (clock: ReturnType<typeof newRunClock>, s0: number, s1: number, v: number) => {
    const out: ClockEvent[] = [];
    for (let s = s0; s0 < s1 ? s < s1 : s > s1; s += Math.sign(s1 - s0) * v * DT) {
      const p = pathPointAt(l, s);
      const e = stepRunClock(clock, p.x, p.z, v, DT);
      if (e) out.push({ ...e });
    }
    return out;
  };

  it('starts at the start, splits, and stops at the finish with the time and the top speed', () => {
    const ev = along(newRunClock(), 2, l.length - 5, 30);
    expect(ev.map((e) => e.type)).toEqual(['start', 'split', 'finish']);
    expect(ev[2].t).toBeCloseTo((c.finish - c.start) / 30, 0);
    expect(ev[1].t).toBeCloseTo((c.split - c.start) / 30, 0);
    expect(ev[2].top).toBe(30);
  });

  it('does not start for someone joining lower down or climbing up through the start', () => {
    expect(along(newRunClock(), c.start + 60, c.start + 200, 20)).toEqual([]);
    expect(along(newRunClock(), c.start + 30, 4, 5)).toEqual([]);
  });

  it('quietly gives up when you leave the run or stand about', () => {
    const clock = newRunClock();
    along(clock, 2, 120, 20);
    expect(clock.course).toBe(c);
    const p = pathPointAt(l, 120);
    for (let i = 0; i < 60 * 5; i++) expect(stepRunClock(clock, p.x, p.z, 0, DT)).toBeNull();
    expect(clock.course).toBeNull();
  });

  it('writes times the way a scoreboard does', () => {
    expect(runTime(38.418)).toBe('38.42');
    expect(runTime(64.1)).toBe('1:04.10');
  });
});

describe('best times in the save', () => {
  it('an older save loads with none, a good one keeps them, and junk is dropped', () => {
    const old = JSON.parse(JSON.stringify(newProfile()));
    delete old.runs;
    expect(migrate(old).runs).toEqual({});
    const p = JSON.parse(JSON.stringify(newProfile()));
    p.runs = { downhill: { t: 31.2, split: 15.1 }, piste: { t: 'fast', split: 1 }, other: null, minus: { t: -4, split: 1 } };
    expect(migrate(p).runs).toEqual({ downhill: { t: 31.2, split: 15.1 } });
    p.runs = 'broken';
    expect(migrate(p).runs).toEqual({});
  });
});

describe('the tracks in the snow', () => {
  it('face the sky, so they are drawn (they were laid face down, and never seen)', () => {
    const flat = { height: () => 0 } as unknown as ConstructorParameters<typeof Tracks>[0];
    const tr = new Tracks(flat, 20);
    for (let i = 0; i < 6; i++) tr.add('a', i, 0, 1, 0, 0.1);
    const pos = tr.mesh.geometry.getAttribute('position');
    const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(pos, i));
    expect(new THREE.Vector3().crossVectors(b.sub(a), c.sub(a)).y).toBeGreaterThan(0);
  });
});
