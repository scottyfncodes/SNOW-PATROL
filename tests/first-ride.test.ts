import { describe, expect, it } from 'vitest';
import { forwardSpeed, newGlider, SLED, sledThrottle, stepGlider } from '../src/actors/glide';
import { newWalker, stepWalker } from '../src/actors/walker';
import { INTRO, MIA, MIA_BEANIE } from '../src/missions/catalog';
import { navTarget, newRun } from '../src/missions/runner';
import { SKI_SCHOOL, VILLAGE } from '../src/world/places';
import { climbs, RoadNet, trimWay, wayTo } from '../src/world/routing';
import { buildColliders, GARAGE, SPOTS } from '../src/world/station';
import { getTerrain } from '../src/world/terrain';

// The first ride of the game, driven the way someone new to it drives: by the dotted line, a little off
// it, late, letting go now and then. The line used to go straight up the bank behind the station: fine at
// full throttle, but a sled that lost its run there stopped, facing blank snow.
const terrain = getTerrain();
const solid = buildColliders();
const net = new RoadNet();
const ground = (x: number, z: number) => terrain.height(x, z);
type P = { x: number; z: number };

function ride(seed: number, from: P & { yaw: number }, to: P, radius: number, dt: number): number {
  let q = (seed * 7919) % 2147483647;
  const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
  const g = newGlider(from.x, from.z, from.yaw, terrain);
  let way = wayTo(net, { x: g.x, z: g.z }, to, ground);
  let planned = { x: g.x, z: g.z };
  let next = 0;
  let sx = 0;
  let sy = 0;
  let back = 0;
  let stood = 0;
  const lift = 1 + rnd() * 6;
  for (let t = 0; t < 75; t += dt) {
    if (Math.hypot(to.x - g.x, to.z - g.z) < radius) return t;
    if (t >= next) {
      next = t + 0.18 + rnd() * 0.12;
      if (Math.hypot(planned.x - g.x, planned.z - g.z) > 40) {
        way = wayTo(net, { x: g.x, z: g.z }, to, ground);
        planned = { x: g.x, z: g.z };
      }
      const sp = forwardSpeed(g);
      // eyes on the dots a little way on from where the line comes nearest
      const look = Math.max(9, sp * 1.1);
      const near = trimWay(way, g, look)[1];
      const ahead = trimWay(way, g, look + Math.min(20, Math.hypot(near.x - g.x, near.z - g.z)));
      // (in the garage: out of the door first)
      const inside = Math.abs(g.x - GARAGE.x) < GARAGE.w / 2 && Math.abs(g.z - GARAGE.z) < GARAGE.d / 2;
      const aim = inside ? way.pts[1] : ahead[ahead.length - 1];
      const want = Math.atan2(-(aim.x - g.x), -(aim.z - g.z)) + (rnd() - 0.5) * 0.25;
      const e = Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw));
      // against a wall: back off it, as anyone would
      stood = Math.abs(sp) < 0.4 ? stood + 0.24 : 0;
      if (stood > 1.4) back = t + 1.3;
      sx = t < back ? 0 : Math.max(-1, Math.min(1, -e * 1.7));
      sy = t < back ? -0.9 : t > lift && t < lift + 0.6 ? 0 : sp > 6 && Math.abs(e) > 0.9 ? -0.6 : Math.abs(e) > 0.6 ? 0.4 : 0.9;
    }
    stepGlider(g, SLED, sx, sledThrottle(sx, sy, forwardSpeed(g)), dt, terrain, solid, null, 1, false);
  }
  return Infinity;
}

const worst = (from: P & { yaw: number }, to: P, radius: number) => Math.max(...[1 / 60, 1 / 30, 1 / 20].flatMap((dt) => Array.from({ length: 12 }, (_, k) => ride(k + 1, from, to, radius, dt))));

describe('the first ride', () => {
  const out = { x: SPOTS.sled.x, z: SPOTS.sled.z, yaw: Math.PI / 2 };
  const clinic = (INTRO.steps[6] as { at: P }).at;

  it('gets from the garage to the ski school by the dotted line, however clumsily it is driven', () => {
    expect(worst(out, MIA_BEANIE, 14)).toBeLessThan(60);
  });

  it('gets the sled down to Mia, and Mia to the clinic', () => {
    expect(worst({ x: SKI_SCHOOL.x + 2, z: SKI_SCHOOL.z + 5, yaw: 0 }, MIA, 8)).toBeLessThan(45);
    expect(worst({ ...MIA, yaw: -Math.PI / 2 }, clinic, 12)).toBeLessThan(60);
  });

  it('goes up Main Street, not up the bank behind the station', () => {
    expect(climbs(GARAGE, MIA_BEANIE, ground)).toBe(true);
    const w = wayTo(net, SPOTS.sled, MIA_BEANIE, ground);
    expect(w.roads).toBe(true);
    for (let i = 1; i < w.pts.length; i++) expect(climbs(w.pts[i - 1], w.pts[i], ground)).toBe(false);
    // and comes out of the garage by its door, clear of the corner
    expect(w.pts[1].x).toBeLessThan(GARAGE.x - GARAGE.w / 2 - 2);
    expect(Math.abs(w.pts[1].z - GARAGE.z)).toBeLessThan(2);
  });

  it('takes nobody through a house', () => {
    for (const w of [wayTo(net, SPOTS.sled, MIA_BEANIE, ground), wayTo(net, MIA, clinic, ground)])
      for (let i = 1; i < w.pts.length - 1; i++) {
        const [a, b] = [w.pts[i - 1], w.pts[i]];
        for (let u = 0; u <= 1; u += 0.05) for (const v of VILLAGE) expect(Math.hypot(a.x + (b.x - a.x) * u - v.x, a.z + (b.z - a.z) * u - v.z), v.kind).toBeGreaterThan(5);
      }
  });

  it('the walk back for the sled is short, and the compass points at the sled, then at Mia', () => {
    const w = newWalker(MIA.x, MIA.z, 0, terrain);
    let t = 0;
    for (; t < 60 && Math.hypot(w.x - MIA_BEANIE.x, w.z - MIA_BEANIE.z) > 5; t += 1 / 30) {
      const d = Math.hypot(MIA_BEANIE.x - w.x, MIA_BEANIE.z - w.z);
      stepWalker(w, (MIA_BEANIE.x - w.x) / d, (MIA_BEANIE.z - w.z) / d, 1 / 30, terrain, solid, null);
    }
    expect(t).toBeLessThan(26);
    const r = { ...newRun('intro'), step: 5 };
    expect(navTarget(r, { ...MIA, sled: MIA_BEANIE })).toBe('sled');
    expect(navTarget(r, { ...MIA, sled: { x: MIA.x + 4, z: MIA.z } })).toMatchObject({ label: 'Mia' });
    expect(navTarget(r, MIA_BEANIE)).toMatchObject({ label: 'Mia' });
  });
});
