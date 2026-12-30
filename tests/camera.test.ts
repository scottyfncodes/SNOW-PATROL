import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FollowCamera } from '../src/game/camera';
import type { Terrain } from '../src/world/terrain';

/** A plane rising to the north (towards -z) at `deg` degrees: yaw 0 faces up it, yaw pi down it. */
const hill = (deg: number) => ({ height: (_x: number, z: number) => -z * Math.tan((deg * Math.PI) / 180) }) as unknown as Terrain;

/** Walk or ride along, and say how the camera ends up: its slope down to you, and its distance (m). */
function settle(mode: 'foot' | 'sled', deg: number, yaw: number) {
  const t = hill(deg);
  const eye = new THREE.PerspectiveCamera(60, 390 / 664, 0.1, 900);
  const cam = new FollowCamera(eye, t);
  cam.setMode(mode);
  cam.snapBehind(yaw);
  const at = new THREE.Vector3();
  const v = mode === 'foot' ? 4 : 12;
  for (let i = 0; i < 240; i++) {
    const z = (-Math.cos(yaw) * v * i) / 60;
    at.set(0, t.height(0, z), z);
    if (mode === 'sled') cam.fall = Math.min(0, Math.sin((deg * Math.PI) / 180) * -Math.cos(yaw));
    cam.update(1 / 60, at, yaw, v);
  }
  const look = eye.getWorldDirection(new THREE.Vector3());
  return { dip: Math.asin(-look.y), away: eye.position.distanceTo(at) };
}

describe('the camera on a slope', () => {
  it('climbing, looks up the hill instead of into the snow in front of you', () => {
    for (const mode of ['foot', 'sled'] as const) expect(settle(mode, 25, 0).dip, mode).toBeLessThan(settle(mode, 0, 0).dip - 0.1);
  });

  it('walking down a bank, climbs over it rather than closing in on your back', () => {
    expect(settle('foot', 35, Math.PI).away).toBeGreaterThan(settle('foot', 0, Math.PI).away * 0.85);
  });
});
