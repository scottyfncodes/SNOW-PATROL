import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { gunModel } from '../src/render/opsView';

// The control route's guns stand up: the Avalauncher's legs once leaned outward and stopped short of the barrel.
describe('the guns', () => {
  it("the Avalauncher's tripod spreads at its feet and meets under the barrel", () => {
    const { base, barrel } = gunModel('avalauncher');
    base.updateMatrixWorld(true);
    const legs = base.children.filter((c) => c.name === 'leg') as THREE.Mesh[];
    expect(legs).toHaveLength(3);
    const head = barrel.getWorldPosition(new THREE.Vector3());
    for (const leg of legs) {
      const h = (leg.geometry as THREE.CylinderGeometry).parameters.height / 2;
      const top = leg.localToWorld(new THREE.Vector3(0, h, 0));
      const foot = leg.localToWorld(new THREE.Vector3(0, -h, 0));
      expect(Math.hypot(top.x, top.z)).toBeLessThan(0.12);
      expect(Math.hypot(foot.x, foot.z)).toBeGreaterThan(0.5);
      expect(foot.y).toBeLessThan(0.2);
      expect(head.y - top.y).toBeLessThan(0.3);
    }
  });

  it('both guns still turn on their base and elevate in their turret, and cast shadows', () => {
    for (const kind of ['howitzer', 'avalauncher'] as const) {
      const { base, turret, barrel } = gunModel(kind);
      expect(turret.parent).toBe(base);
      expect(barrel.parent).toBe(turret);
      base.traverse((o) => (o as THREE.Mesh).isMesh && expect(o.castShadow).toBe(true));
    }
  });
});
