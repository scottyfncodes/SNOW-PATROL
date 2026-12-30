import { describe, expect, it } from 'vitest';
import { MISSIONS, mission } from '../src/missions/catalog';
import { layForest } from '../src/world/forest';
import { buildColliders } from '../src/world/station';
import { getTerrain } from '../src/world/terrain';

// Koda leads along an authored scent trail and stops at anything solid in the way (a wall, a gate's rope):
// a trail that crosses one leaves him sniffing at it for ever and the mission cannot be finished. Checked
// with every locked thing closed (the backcountry gate, the buildings not bought yet).
describe('scent trails', () => {
  const solid = buildColliders();
  const tracks = [...MISSIONS, mission('intro')!].flatMap((m) => m.steps.filter((s) => s.kind === 'track').map((s) => ({ id: m.id, s: s as { trail: { x: number; z: number }[] } })));

  it('there are authored trails to check', () => {
    expect(tracks.length).toBeGreaterThanOrEqual(3);
  });

  for (const { id, s } of tracks)
    it(`${id}: Koda's trail is clear of every collider`, () => {
      const blocked: string[] = [];
      for (let i = 0; i < s.trail.length - 1; i++) {
        const a = s.trail[i];
        const b = s.trail[i + 1];
        const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
        for (let k = 0; k <= n; k++) {
          const x = a.x + ((b.x - a.x) * k) / n;
          const z = a.z + ((b.z - a.z) * k) / n;
          if (solid.resolve(x, z, 0.4).hit) {
            blocked.push(`${x.toFixed(1)},${z.toFixed(1)}`);
            break;
          }
        }
      }
      expect(blocked).toEqual([]);
    });

  // a spruce on the line stops the one following him just as well (one stood four metres short of Mia)
  for (const density of [1, 0.5])
    it(`no tree stands on a trail (forest density ${density})`, () => {
      const trees = layForest(getTerrain(), density);
      const hit: string[] = [];
      for (const { id, s } of tracks)
        for (let i = 0; i < s.trail.length - 1; i++) {
          const a = s.trail[i];
          const b = s.trail[i + 1];
          const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
          for (const t of trees) {
            const u = Math.max(0, Math.min(1, ((t.x - a.x) * (b.x - a.x) + (t.z - a.z) * (b.z - a.z)) / l2));
            if (Math.hypot(a.x + (b.x - a.x) * u - t.x, a.z + (b.z - a.z) * u - t.z) < t.r + 0.5) hit.push(`${id}: ${t.x.toFixed(1)},${t.z.toFixed(1)}`);
          }
        }
      expect(hit).toEqual([]);
    });
});
