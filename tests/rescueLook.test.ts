import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PatrollerMesh, WAVE } from '../src/render/characterMesh';
import { facet, PAL } from '../src/render/kit';

// The rescued person's two visible beats: the blanket they wear from first aid to the clinic door, and
// the wave goodbye on the way in.
type Rig = { chest: THREE.Object3D; L: { shoulder: THREE.Object3D; elbow: THREE.Object3D }; R: { shoulder: THREE.Object3D; elbow: THREE.Object3D } };
const worldY = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).y;
};
const run = (p: PatrollerMesh, seconds: number) => {
  for (let t = 0, s = 0; t < seconds; t += 1 / 60, s += 1.3 / 60) p.animate('walk', s, 1.3, 0, 1 / 60);
};

describe('the rescue blanket', () => {
  it('is wider than the shoulders and hangs below them, so it reads as a wrap, not the jacket yoke', () => {
    const p = new PatrollerMesh(true);
    const g = p as unknown as Rig;
    p.setBlanket(true);
    const blanket = g.chest.getObjectByName('blanket')!;
    expect(blanket.visible).toBe(true);
    const box = new THREE.Box3().setFromObject(blanket);
    const chest = new THREE.Box3().setFromObject(g.chest.children[0]);
    // past the arms (shoulder pivots at ±0.27, upper arm radius 0.08)
    expect(box.max.x - box.getCenter(new THREE.Vector3()).x).toBeGreaterThan(0.36);
    // down past the elbows' height
    expect(box.min.y).toBeLessThan(chest.min.y + 0.1);
    p.setBlanket(false);
    expect(blanket.visible).toBe(false);
  });

  it('leaves the shared kit materials one-sided (its two-sided wool is its own)', () => {
    new PatrollerMesh(true).setBlanket(true);
    expect(facet(PAL.green).side).toBe(THREE.FrontSide);
    expect(facet(PAL.white).side).toBe(THREE.FrontSide);
  });
});

describe('the goodbye wave', () => {
  it('lifts the right hand above the shoulder while walking, then lets it fall back', () => {
    const p = new PatrollerMesh(true);
    const g = p as unknown as Rig;
    run(p, 1);
    p.wave = WAVE;
    run(p, WAVE / 2);
    expect(worldY(g.R.elbow)).toBeGreaterThan(worldY(g.R.shoulder));
    // the other arm keeps walking
    expect(worldY(g.L.elbow)).toBeLessThan(worldY(g.L.shoulder));
    run(p, WAVE);
    expect(p.wave).toBe(0);
    expect(worldY(g.R.elbow)).toBeLessThan(worldY(g.R.shoulder));
  });
});
