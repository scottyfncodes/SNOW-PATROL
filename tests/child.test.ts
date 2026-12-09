import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHILD, PatrollerMesh } from '../src/render/characterMesh';

// Mia is nine: the same rig as the adults with a child's build (setChild). The legs keep the rig's
// lengths, so the gait's IK and pelvis heights are unchanged; the head and arms are set against the
// trunk so each ends up at its intended size.
const worldScale = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
};

describe("a child's build", () => {
  const p = new PatrollerMesh(true);
  const g = p as unknown as { head: THREE.Object3D; chest: THREE.Object3D; L: { shoulder: THREE.Object3D; hip: THREE.Object3D } };

  it('makes the head larger and the trunk and arms smaller than an adult, uniformly (nothing squashed)', () => {
    p.setChild(true);
    const head = worldScale(g.head);
    const arm = worldScale(g.L.shoulder);
    const trunk = worldScale(g.chest);
    expect(head.x).toBeCloseTo(CHILD.head, 6);
    expect(head.y).toBeCloseTo(CHILD.head, 6);
    expect(arm.x).toBeCloseTo(CHILD.arm, 6);
    expect(trunk.x).toBeCloseTo(CHILD.trunk * CHILD.waist, 6);
    // a child's head is large for the body
    expect(head.x / trunk.x).toBeGreaterThan(1.5);
    // the legs are the rig's own
    expect(worldScale(g.L.hip).x).toBeCloseTo(1, 6);
  });

  it('turns back into the adult build', () => {
    p.setChild(true);
    p.setChild(false);
    for (const o of [g.head, g.chest, g.L.shoulder]) expect(worldScale(o).x).toBeCloseTo(1, 6);
  });
});
