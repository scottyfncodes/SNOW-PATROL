import { describe, expect, it } from 'vitest';
import { glideSpeed, newGlider } from '../src/actors/glide';
import { deepness, newSki, SKI, sunk, type SkiGear, skinPace, stepSkis, type SkiState } from '../src/actors/ski';
import { TreeGrid } from '../src/world/forest';
import { Colliders } from '../src/world/colliders';
import type { Surface, Terrain } from '../src/world/terrain';

const DT = 1 / 60;
const open = new Colliders();
/** an even pitch falling away along -z (yaw 0 looks straight down it) */
const pitch = (grade: number, surface: Surface = 'packed') => {
  const l = Math.hypot(grade, 1);
  return { height: (_x: number, z: number) => 500 + grade * z, normal: () => ({ x: 0, y: 1 / l, z: -grade / l }), surface: () => surface, inBounds: () => true } as unknown as Terrain;
};
const kmh = (v: number) => v * 3.6;

/** Ski down `t` for `secs` from `v` m/s, with the stick where `stick` puts it. */
function ski(t: Terrain, secs: number, v: number, stick: (at: number) => [steer: number, throttle: number], dt = DT, trees: TreeGrid | null = null) {
  const g = newGlider(0, 0, 0, t);
  g.vz = -v;
  const k = newSki();
  let slip = 0;
  let gees = 0;
  let bump = 0;
  for (let i = 0; i < Math.round(secs / dt); i++) {
    const [steer, throttle] = stick(i * dt);
    stepSkis(g, k, { steer, throttle }, dt, t, open, trees);
    slip = Math.max(slip, g.slip);
    gees = Math.max(gees, Math.abs(k.gees));
    bump = Math.max(bump, g.bump);
  }
  return { g, k: k as SkiState, v: glideSpeed(g), slip, gees, bump };
}

describe('skiing (src/actors/ski.ts)', () => {
  it('is quick off the top, and well over 100 km/h on a steep groomed run', () => {
    const steep = pitch(0.45);
    expect(kmh(ski(steep, 3, 0, () => [0, 1]).v)).toBeGreaterThan(50);
    expect(kmh(ski(steep, 14, 0, () => [0, 1]).v)).toBeGreaterThan(130);
  });

  it('a tuck is where the last of the speed is: it folds in only at speed, stick up and running straight', () => {
    const t = pitch(0.45);
    const tucked = ski(t, 25, 20, () => [0, 1]);
    const standing = ski(t, 25, 20, () => [0, 0]);
    expect(tucked.k.tuck).toBeGreaterThan(0.95);
    expect(standing.k.tuck).toBe(0);
    expect(tucked.v).toBeGreaterThan(standing.v * 1.25);
    expect(ski(t, 1, 3, () => [0, 0.3]).k.tuck).toBe(0);
    expect(ski(t, 2, 20, () => [1, 1]).k.tuck).toBeLessThan(0.2);
  });

  it('carves: the edges hold, the turn costs little speed, and it opens out the faster you go', () => {
    const t = pitch(0.02);
    const turn = (v: number) => {
      const r = ski(t, 0.8, v, () => [1, 0]);
      return { r, keeps: r.v / ski(t, 0.8, v, () => [0, 0]).v, angle: -r.g.yaw };
    };
    const slow = turn(8);
    const fast = turn(28);
    expect(slow.angle).toBeGreaterThan(fast.angle * 1.5);
    expect(fast.keeps).toBeGreaterThan(0.93);
    expect(fast.r.slip).toBeLessThan(4);
    // a real, hard carve, and never more than the snow can push back
    expect(fast.r.gees).toBeGreaterThan(1.5);
    expect(fast.r.gees * 9.81).toBeLessThanOrEqual(SKI.hold.packed * 1.02);
    // ice gives the edges next to nothing
    expect(-ski(pitch(0.02, 'ice'), 0.8, 28, () => [1, 0]).g.yaw).toBeLessThan(fast.angle * 0.4);
  });

  it('linked turns spring you on: changing edge out of a loaded carve is a push, standing on one edge is not', () => {
    const t = pitch(0.1);
    const g = newGlider(0, 0, 0, t);
    g.vz = -16;
    const k = newSki();
    const springs: number[] = [];
    for (let i = 0; i < 60 * 4; i++) {
      stepSkis(g, k, { steer: Math.floor(i / 50) % 2 ? 1 : -1, throttle: 0 }, DT, t, open, null);
      if (k.sprung) springs.push(k.sprung);
    }
    expect(springs.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...springs)).toBeGreaterThan(SKI.spring * 0.5);
    const one = newSki();
    const h = newGlider(0, 0, 0, t);
    h.vz = -16;
    for (let i = 0; i < 60 * 2; i++) {
      stepSkis(h, one, { steer: 1, throttle: 0 }, DT, t, open, null);
      expect(one.sprung).toBe(0);
    }
  });

  it('a hockey stop from 100 km/h takes a few seconds, skis across, even on a steep pitch', () => {
    const t = pitch(0.33);
    const mid = ski(t, 0.6, 28, () => [0, -1]);
    expect(mid.k.skid).toBeGreaterThan(0.8);
    expect(ski(t, 4.5, 28, () => [0, -1]).v).toBeLessThan(1);
  });

  it('rides the same on a slow phone as on a fast one', () => {
    const t = pitch(0.3);
    const weave = (at: number): [number, number] => [Math.sin(at * 2.6), 1];
    const at60 = ski(t, 8, 5, weave);
    for (const fps of [30, 120]) {
      const r = ski(t, 8, 5, weave, 1 / fps);
      expect(Math.abs(r.v - at60.v) / at60.v, `${fps} fps`).toBeLessThan(0.05);
      expect(Math.hypot(r.g.x - at60.g.x, r.g.z - at60.g.z), `${fps} fps`).toBeLessThan(8);
    }
  });

  it('a tree square on is a fall; clipping its edge is not', () => {
    const t = pitch(0.2);
    const tree = (x: number) => new TreeGrid([{ x, z: -30, y: 0, r: 0.5, s: 1, rot: 0, kind: 0 } as unknown as ConstructorParameters<typeof TreeGrid>[0][number]]);
    expect(ski(t, 3, 18, () => [0, 0], DT, tree(0)).bump).toBeGreaterThan(SKI.crash);
    const clip = ski(t, 3, 18, () => [0, 0], DT, tree(0.97));
    expect(clip.bump).toBeGreaterThan(0);
    expect(clip.bump).toBeLessThan(SKI.crash);
  });

  it('skates off on the flat, with no skins on', () => {
    const r = ski(pitch(0), 3, 0, () => [0, 1]);
    expect(r.v).toBeGreaterThan(6);
    expect(r.k.skins).toBe(false);
  });
});

describe('powder skis', () => {
  const wood = { turn: 1, climb: 1, tow: 0 };
  const fat = { ...wood, float: 1 };
  /** seconds to cover `dist` metres down an even pitch, stick forward */
  const time = (grade: number, surface: Surface, dist: number, gear: SkiGear, cm: number) => {
    const s = pitch(grade, surface);
    const g = newGlider(0, 0, 0, s);
    const k = newSki();
    let secs = 0;
    while (-g.z < dist && secs < 120) {
      stepSkis(g, k, { steer: 0, throttle: 1 }, DT, s, open, null, { ...gear, deep: deepness(cm) });
      secs += DT;
    }
    return secs;
  };

  it('ride up on deep snow where narrow ones wade, and the deeper it is the more it matters', () => {
    const gain = [5, 38, 60].map((cm) => time(0, 'powder', 80, wood, cm) / time(0, 'powder', 80, fat, cm));
    expect(gain[1]).toBeGreaterThan(1.2);
    expect(gain[2]).toBeGreaterThan(1.4);
    expect(gain[0]).toBeLessThan(gain[1]);
    expect(gain[1]).toBeLessThan(gain[2]);
    // down a pitch as well, not only on the flat
    expect(time(0.1, 'powder', 150, wood, 60)).toBeGreaterThan(time(0.1, 'powder', 150, fat, 60) * 1.05);
  });

  it('show it: shin deep and slow on narrow skis, on top on wide ones, and up on top at speed on either', () => {
    expect(sunk('powder', 4, { ...wood, deep: deepness(60) })).toBeGreaterThan(0.4);
    expect(sunk('powder', 4, { ...fat, deep: deepness(60) })).toBeLessThan(0.05);
    expect(sunk('packed', 4, { ...wood, deep: deepness(60) })).toBe(0);
  });

  it('give nothing on a groomed run', () => {
    expect(time(0.3, 'packed', 300, fat, 60)).toBeGreaterThanOrEqual(time(0.3, 'packed', 300, wood, 60));
  });
});

describe('climbing skins', () => {
  /** Climb `grade` for `secs` from a standstill, stick up. */
  const up = (grade: number, secs = 6, surface: Surface = 'packed', climb = 1) => {
    const t = pitch(-grade, surface);
    const g = newGlider(0, 0, 0, t);
    const k = newSki();
    for (let i = 0; i < 60 * secs; i++) stepSkis(g, k, { steer: 0, throttle: 1 }, DT, t, open, null, { turn: 1, climb, tow: 0 });
    return { g, k, t, far: -g.z, v: glideSpeed(g) };
  };

  it('go on by themselves when you push uphill, and climb anything up to a wall', () => {
    for (const grade of [0.2, 0.35, 0.5, 0.7, 0.9]) {
      const r = up(grade);
      expect(r.k.skins, `grade ${grade}`).toBe(true);
      expect(r.k.skin).toBe(1);
      expect(r.v).toBeCloseTo(skinPace(grade, 'packed'), 1);
      expect(r.far).toBeGreaterThan(6);
    }
    // slower the steeper it is
    expect(up(0.2).far).toBeGreaterThan(up(0.5).far);
    expect(up(0.5).far).toBeGreaterThan(up(0.9).far);
  });

  it('the mohair pair climbs quicker, and ice slows any pair down', () => {
    expect(up(0.4, 6, 'packed', 1.2).v).toBeCloseTo(up(0.4).v * 1.2, 1);
    expect(up(0.4, 6, 'ice').v).toBeLessThan(up(0.4).v * 0.8);
  });

  it('let go on the hill and you stand there: no sliding back', () => {
    const { g, k, t } = up(0.6);
    for (let i = 0; i < 60; i++) stepSkis(g, k, { steer: 0, throttle: 0 }, DT, t, open, null);
    const z = g.z;
    for (let i = 0; i < 60 * 3; i++) stepSkis(g, k, { steer: 0, throttle: 0 }, DT, t, open, null);
    expect(Math.abs(g.z - z)).toBeLessThan(0.05);
  });

  it('straight up a wall is too much, but a zigzag gets up it', () => {
    expect(up(1.3).far).toBeLessThan(1);
    const t = pitch(-1.3);
    const g = newGlider(0, 0, 0, t);
    const k = newSki();
    g.yaw = 1.1;
    for (let i = 0; i < 60 * 6; i++) stepSkis(g, k, { steer: 0, throttle: 1 }, DT, t, open, null);
    expect(k.skins).toBe(true);
    expect(-g.z).toBeGreaterThan(5);
  });

  it('turn back down and they are off, and the skis run', () => {
    const { g, k, t } = up(0.4);
    let turned = 0;
    for (let i = 0; i < 60 * 6; i++) {
      const round = Math.abs(g.yaw) < 3;
      if (round) turned = i;
      stepSkis(g, k, { steer: round ? 1 : 0, throttle: 1 }, DT, t, open, null);
    }
    expect(turned / 60).toBeLessThan(2.5);
    expect(k.skins).toBe(false);
    expect(k.skin).toBe(0);
    expect(glideSpeed(g)).toBeGreaterThan(8);
  });

  it('stay in the pack at speed, on the flat, on a bump, and when you are not pushing', () => {
    // a fast skier meeting a rise keeps gliding until the hill has slowed them to a climb
    const t = pitch(-0.3);
    const g = newGlider(0, 0, 0, t);
    const k = newSki();
    g.vz = -20;
    while (glideSpeed(g) > skinPace(0.3, 'packed') + 0.5) {
      stepSkis(g, k, { steer: 0, throttle: 1 }, DT, t, open, null);
      expect(k.skins).toBe(false);
    }
    expect(up(0.08).k.skins).toBe(false);
    expect(ski(t, 3, 0, () => [0, 0]).k.skins).toBe(false);
    // half a metre of steep is not a hill
    const bump = { ...pitch(0), normal: (_x: number, z: number) => (z < -4 && z > -4.6 ? { x: 0, y: 0.95, z: 0.3 } : { x: 0, y: 1, z: 0 }) } as unknown as Terrain;
    const b = newSki();
    const h = newGlider(0, 0, 0, bump);
    for (let i = 0; i < 60 * 4; i++) {
      stepSkis(h, b, { steer: 0, throttle: 1 }, DT, bump, open, null);
      expect(b.skins).toBe(false);
    }
  });

  it('climb the same on a slow phone as on a fast one', () => {
    const run = (fps: number) => {
      const t = pitch(-0.5);
      const g = newGlider(0, 0, 0, t);
      const k = newSki();
      for (let i = 0; i < fps * 8; i++) stepSkis(g, k, { steer: 0, throttle: 1 }, 1 / fps, t, open, null);
      return -g.z;
    };
    for (const fps of [20, 30, 120]) expect(Math.abs(run(fps) - run(60)) / run(60), `${fps} fps`).toBeLessThan(0.03);
  });
});
