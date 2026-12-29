import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PATROL_MODEL_IDS } from '../src/render/patrolModels';
import { SledMesh } from '../src/render/sledMesh';
import { HeliMesh } from '../src/render/heliMesh';
import { modelConifer } from '../src/render/forestView';
import { coniferGeometry } from '../src/render/conifer';

// The patrol's MeshCraft models (art/3d/scripts/patrol_models.py), loaded with the game's own three.js,
// stand in for the code-built sled, helicopter and conifer without moving, floating or sinking.

function load(id: string): Promise<THREE.Group> {
  const buf = readFileSync(`public/models/${id}.glb`);
  const ab = buf.slice().buffer as ArrayBuffer;
  return new Promise((ok, fail) => new GLTFLoader().parse(ab, '', (g) => ok(g.scene), fail));
}

const tris = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((m) => {
    const g = (m as THREE.Mesh).isMesh ? (m as THREE.Mesh).geometry : null;
    if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return n;
};

/** Bounds of the solid shape only (no lights, glows or the transparent rotor disc). */
function shapeBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible || (m.material as THREE.Material).type === 'MeshBasicMaterial') return;
    b.union(new THREE.Box3().setFromObject(m));
  });
  return b;
}

describe('the patrol models (GITCRAFT MeshCraft)', () => {
  it('ships every model, each loading in the game three.js within a phone budget', async () => {
    const budget = { rs_sled: 4000 /* Art Direction A: suspension, bogie wheels, screen frame, dry bags (was 2500) */, rs_heli: 3500, rs_spruce_a: 220, rs_spruce_b: 220 /* Visual Evolution: every bough its own shape under its own snow (was 77); the full tree is only drawn within about 105 m, where it was 150, which pays for most of it */, rs_spruce_a_far: 50, rs_spruce_b_far: 50 /* a 36 to 38-triangle crown, which is all the game draws, and the trunk the loader asks for (was 40) */, rs_patroller: 17000 /* Character Evolution: the redesigned Vince, lofted parka, boots and gloves, a larger face, his long hair as a model, four hats and two sets of skis in the file; one hat and one set show at a time (people.test.ts holds what is drawn), and the fixed colours draw in one material, so the figure draws a third of the calls it did (was 6200) */, rs_villager: 15500 /* carved as Vince is, minus the pack: lofted cardigan with a Fair Isle yoke, long hair and four hats in the file, one shown at a time (was 5000) */, rs_koda: 4600 /* Character Evolution: Koda as one lofted barrel with the husky coat painted on, a plume tail, cupped ears; the fixed colours in one material, so he draws 3 calls where he drew 9 (was 4400; Art Direction 2.0 Phase B: rounded, smooth-shaded figures, were 3400, 3400, 1950) */, rs_chalet: 2700, rs_chalet_wide: 3500, rs_chalet_small: 1800, rs_chapel: 1800, rs_cabin: 2800, rs_boathouse: 2000, rs_barrier_hut: 700 /* Phase C: woodpiles, icicles, framed openings (were 2200, 2600, 1400, 1800, 2000, 1100, 400) */, rs_garage: 4400 /* Phase B: the working operations garage (was 1400) */, rs_hangar: 4000 /* Phase C: the hangar in the station livery (was 2000) */, rs_equipment: 2000 /* Phase C (was 800) */, rs_doghouse: 700 /* Phase C (was 400) */, rs_mast: 1200 /* Phase C (was 1000) */, rs_cat: 700, rs_van: 1000, rs_fallen_tree: 700, rs_barrier: 500, rs_lift_tower: 700, rs_lift_tower_end: 700, rs_chair: 250, rs_lodge: 12000 /* Art Direction A: fieldstone socle, a real snow load with icicles, the yard-side detail (was 7500) */, rs_lodge_wing: 4200, rs_lodge_furniture: 3400, rs_snow_fence: 250, rs_exploder: 900, rs_repeater: 1200, rs_warning_sign: 300, rs_snowcat: 2200, rs_headframe: 1500, rs_mine_cabin: 1150, rs_weather_mast: 1250 /* every eye set and gear piece included; what is drawn at once is held to the code-built Koda in people.test.ts */ };
    for (const id of PATROL_MODEL_IDS) {
      const scene = await load(id);
      expect(tris(scene), `${id} triangles`).toBeGreaterThan(0);
      expect(tris(scene), `${id} triangles`).toBeLessThan(budget[id]);
    }
  });

  it('the sled model fits where the code-built sled was, and its skis still steer', async () => {
    const code = new SledMesh();
    const model = new SledMesh();
    expect(model.useModel(await load('rs_sled'))).toBe(true);
    const a = shapeBounds(code.group);
    const b = shapeBounds(model.group);
    // same width, same height, same ground contact and nose (the code's lugs ran 0.8 m past the track)
    expect(Math.abs(a.min.x - b.min.x)).toBeLessThan(0.05);
    expect(Math.abs(a.max.x - b.max.x)).toBeLessThan(0.05);
    expect(Math.abs(a.max.y - b.max.y)).toBeLessThan(0.1);
    expect(Math.abs(a.min.y - b.min.y)).toBeLessThan(0.04);
    expect(Math.abs(a.min.z - b.min.z)).toBeLessThan(0.1);
    expect(b.min.y).toBeGreaterThan(-0.03);
    // the skis sit on their steering pivots: turning them swings the ski about its own spindle
    model.sync(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.016);
    const ski = model.group.getObjectByName('sled_ski_L')!;
    const p = new THREE.Vector3();
    ski.getWorldPosition(p);
    expect(p.distanceTo(new THREE.Vector3(-0.55, 0.04, -1.0))).toBeLessThan(0.01);
  });

  it('the helicopter model fits where the code-built one was, rotors on their hubs', async () => {
    const code = new HeliMesh();
    const model = new HeliMesh();
    expect(model.useModel(await load('rs_heli'))).toBe(true);
    const a = shapeBounds(code.group);
    const b = shapeBounds(model.group);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(Math.abs(a.min[k] - b.min[k]), `min ${k}`).toBeLessThan(0.35);
      expect(Math.abs(a.max[k] - b.max[k]), `max ${k}`).toBeLessThan(0.35);
    }
    // the skids touch the same ground
    expect(Math.abs(a.min.y - b.min.y)).toBeLessThan(0.03);
    const p = new THREE.Vector3();
    model.group.getObjectByName('heli_rotor')!.getWorldPosition(p);
    expect(p.distanceTo(new THREE.Vector3(0, 2.45, -0.2))).toBeLessThan(0.01);
    model.group.getObjectByName('heli_tail_rotor')!.getWorldPosition(p);
    expect(p.distanceTo(new THREE.Vector3(-0.25, 1.75, 6.55))).toBeLessThan(0.01);
  });

  it('the spruce is the same 1-unit tree as the procedural conifer, with its snow painted on', async () => {
    const proc = coniferGeometry(11, 6, 1, 8, 1);
    for (const id of ['rs_spruce_a', 'rs_spruce_b'] as const) {
      const v = modelConifer(await load(id))!;
      expect(v, id).not.toBeNull();
      v.crown.computeBoundingBox();
      proc.crown.computeBoundingBox();
      const a = proc.crown.boundingBox!;
      const b = v.crown.boundingBox!;
      expect(Math.abs(a.max.y - b.max.y), `${id} height`).toBeLessThan(0.03);
      expect(Math.abs(a.min.y - b.min.y), `${id} skirt`).toBeLessThan(0.08);
      expect(b.max.x - b.min.x, `${id} width`).toBeGreaterThan(0.3);
      expect(b.max.x - b.min.x, `${id} width`).toBeLessThan(0.55);
      // trunk from the ground up, as before
      v.trunk.computeBoundingBox();
      expect(Math.abs(v.trunk.boundingBox!.min.y)).toBeLessThan(0.01);
      // snow-loaded (caps, notches and crown points are snow) with the spruce still showing at the tips
      const c = v.crown.getAttribute('color');
      let snow = 0;
      let green = 0;
      for (let i = 0; i < c.count; i++) {
        if (c.getX(i) > 0.6) snow++;
        if (c.getY(i) < 0.4) green++;
      }
      expect(snow / c.count).toBeGreaterThan(0.5);
      expect(green / c.count).toBeGreaterThan(0.2);
    }
  });

  it('keeps the code-built versions when a model is missing or broken', async () => {
    const sled = new SledMesh();
    const before = tris(sled.group);
    expect(sled.useModel(undefined)).toBe(false);
    // a model without its ski nodes is refused, and nothing changes
    const broken = await load('rs_sled');
    broken.getObjectByName('sled_ski_L')!.name = 'something_else';
    expect(sled.useModel(broken)).toBe(false);
    expect(tris(sled.group)).toBe(before);
    expect(sled.modelled).toBe(false);
    const heli = new HeliMesh();
    expect(heli.useModel(undefined)).toBe(false);
    expect(modelConifer(undefined)).toBeNull();
  });
});
