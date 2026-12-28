import { describe, expect, it } from 'vitest';
import { Tracks } from '../src/render/fx';
import { getTerrain } from '../src/world/terrain';

describe('ski tracks', () => {
  const corners = (t: Tracks, quad: number) => {
    const p = t.mesh.geometry.getAttribute('position');
    return [0, 1, 2, 3, 4, 5].map((k) => p.getZ(quad * 6 + k));
  };

  it('reach the ski that is cutting them, between one length of track and the next', () => {
    const t = new Tracks(getTerrain(), 8);
    const at = (z: number) => t.add('ski-l', 330, z, 0, 1, 0.08, 0, 0.8, 1);
    at(100);
    at(100.4);
    expect(Math.max(...corners(t, 0))).toBeCloseTo(100.4, 4);
    at(100.9);
    expect(Math.max(...corners(t, 0))).toBeCloseTo(100.9, 4);
    // one length, still the same quad; the next begins where it ended
    at(101.1);
    at(101.5);
    expect(Math.max(...corners(t, 0))).toBeCloseTo(101.1, 4);
    expect(Math.min(...corners(t, 1))).toBeCloseTo(101.1, 4);
    expect(Math.max(...corners(t, 1))).toBeCloseTo(101.5, 4);
  });

  it('do not join up after a jump', () => {
    const t = new Tracks(getTerrain(), 8);
    t.add('ski-l', 330, 100, 0, 1, 0.08, 0, 0.8, 1);
    t.add('ski-l', 330, 100.5, 0, 1, 0.08, 0, 0.8, 1);
    t.lift('ski-l');
    t.add('ski-l', 330, 104, 0, 1, 0.08, 0, 0.8, 1);
    t.add('ski-l', 330, 104.5, 0, 1, 0.08, 0, 0.8, 1);
    expect(Math.max(...corners(t, 0))).toBeCloseTo(100.5, 4);
    expect(Math.min(...corners(t, 1))).toBeCloseTo(104, 4);
  });
});
