import { describe, expect, it } from 'vitest';
import { FIND_DIST, FIND_EYE, FIND_FILL, FIND_GRACE, FIND_MAX, FIND_PITCHES, FIND_SECONDS, findShot } from '../src/game/findBeat';

// The find shot: Koda and the one he tracked side by side, from the side the player is coming from.
const cameraAt = (s: ReturnType<typeof findShot>) => ({ x: s.x + Math.sin(s.yaw) * s.dist, z: s.z + Math.cos(s.yaw) * s.dist });
/** angle (rad) between the camera's view to the point and to (x, z) */
const off = (s: ReturnType<typeof findShot>, x: number, z: number) => {
  const c = cameraAt(s);
  const a = Math.atan2(s.x - c.x, s.z - c.z);
  const b = Math.atan2(x - c.x, z - c.z);
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
};

describe('the find shot', () => {
  const cases = [
    { k: [0, 0], s: [2, 0], p: [1, 8] },
    { k: [0, 0], s: [2, 0], p: [1, -8] },
    { k: [10, 5], s: [10, 7.5], p: [20, 6] },
    { k: [-3, 4], s: [-5, 6], p: [-12, -3] },
    { k: [0, 0], s: [6, 0], p: [3, 4] },
  ];

  for (const c of cases)
    it(`frames both, from the player's side (Koda ${c.k}, found ${c.s}, player ${c.p})`, () => {
      const s = findShot(c.k[0], c.k[1], c.s[0], c.s[1], c.p[0], c.p[1]);
      const cam = cameraAt(s);
      // the camera stands on the player's side of the line between the two
      const lx = c.s[0] - c.k[0];
      const lz = c.s[1] - c.k[1];
      const side = (x: number, z: number) => Math.sign(lx * (z - c.k[1]) - lz * (x - c.k[0]));
      expect(side(cam.x, cam.z)).toBe(side(c.p[0], c.p[1]));
      // both are well inside an upright phone's view (±0.31 rad across), not at its edges
      // (past the furthest the camera stands back, still on screen)
      const band = s.dist < FIND_MAX ? 0.31 * FIND_FILL : 0.31;
      expect(off(s, c.k[0], c.k[1])).toBeLessThan(band);
      expect(off(s, c.s[0], c.s[1])).toBeLessThan(band);
      expect(s.dist).toBeGreaterThanOrEqual(FIND_DIST);
      expect(s.dist).toBeLessThanOrEqual(FIND_MAX);
    });

  // Found in the browser: with Koda 3.8 m from Mia the pair sat on the edges of an upright phone
  it('stands back far enough for both on an upright phone, closer on a wide screen', () => {
    const phone = findShot(0, 0, 3.8, 0, 2, 6);
    const wide = findShot(0, 0, 3.8, 0, 2, 6, undefined, 0.6);
    for (const x of [0, 3.8]) expect(off(phone, x, 0)).toBeLessThan(0.31 * FIND_FILL);
    expect(wide.dist).toBeLessThan(phone.dist);
    // side by side, the usual find, stays close
    expect(findShot(0, 0, 1, 0, 0, 6).dist).toBe(FIND_DIST);
  });

  it('copes with the two in the same spot', () => {
    const s = findShot(1, 1, 1, 1, 5, 5);
    expect(Number.isFinite(s.yaw)).toBe(true);
  });

  // Found in the browser: Vince came in along the line from Koda to Mia, the shot took the uphill side
  // and its low camera looked into the slope. The shot now takes a side the ground leaves open.
  describe('on a slope', () => {
    // rising steeply to -z (1 m per metre), flat to +z
    const ground = (_x: number, z: number) => (z < 0 ? -z : 0);
    /** the boom from the point to the camera never comes within the follow camera's 0.8 m of the ground */
    const open = (s: ReturnType<typeof findShot>) => {
      for (let i = 1; i <= 20; i++) {
        const f = i / 20;
        const x = s.x + Math.sin(s.yaw) * Math.cos(s.pitch) * s.dist * f;
        const z = s.z + Math.cos(s.yaw) * Math.cos(s.pitch) * s.dist * f;
        if (ground(x, z) + 0.8 > ground(s.x, s.z) + FIND_EYE + Math.sin(s.pitch) * s.dist * f) return false;
      }
      return true;
    };

    it('turns to the open side at Koda height rather than look into the hill', () => {
      // player uphill (-z side): that side is blocked, the far side is flat
      const s = findShot(0, 0.5, 2, 0.5, 1, -6, ground);
      expect(open(s)).toBe(true);
      expect(Math.cos(s.yaw)).toBeGreaterThan(0.9);
      expect(s.pitch).toBe(FIND_PITCHES[0]);
    });

    it("keeps the player's side when it is open", () => {
      const s = findShot(0, 0.5, 2, 0.5, 1, 8, ground);
      expect(open(s)).toBe(true);
      expect(Math.cos(s.yaw)).toBeGreaterThan(0.9);
    });

    it('looks down from higher when both sides are hidden', () => {
      // a gully: walls rising 0.3 m per metre on both sides of the line
      const gully = (_x: number, z: number) => Math.abs(z) * 0.3;
      const s = findShot(0, 0, 2, 0, 1, 6, gully);
      expect(s.pitch).toBeGreaterThan(FIND_PITCHES[0]);
      for (let i = 1; i <= 20; i++) {
        const f = i / 20;
        const z = Math.cos(s.yaw) * Math.cos(s.pitch) * s.dist * f;
        expect(gully(0, z) + 0.8).toBeLessThanOrEqual(FIND_EYE + Math.sin(s.pitch) * s.dist * f + 1e-9);
      }
    });

    it('on flat ground the follow camera has no reason to pull in', () => {
      const s = findShot(0, 0, 2, 0, 1, 6, () => 0);
      expect(s.pitch).toBe(FIND_PITCHES[0]);
      expect(FIND_EYE).toBeGreaterThan(0.8);
    });
  });

  it('is short, and input at the very start does not cut it', () => {
    expect(FIND_SECONDS).toBeLessThan(5);
    expect(FIND_GRACE).toBeGreaterThan(0.3);
    expect(FIND_GRACE).toBeLessThan(1);
  });
});
