import { describe, expect, it } from 'vitest';
import { MISSIONS, mission } from '../src/missions/catalog';
import { buildColliders } from '../src/world/station';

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
});
