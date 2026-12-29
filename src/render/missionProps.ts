import { GRETA, GRETA_SCARF, VAN } from '../missions/catalog';
import * as THREE from 'three';
import { Debris } from '../sim/debris';
import type { Terrain } from '../world/terrain';
import { PatrollerMesh } from './characterMesh';
import { ball, box, cyl, mat, PAL } from './kit';
import { mountAtPivot, paintModel, type PatrolModels } from './patrolModels';

/** A MeshCraft prop, painted with the game's materials in the colours it was modelled in. */
const prop = (src: THREE.Object3D) => paintModel(src, {}, (hex) => mat(hex));

/**
 * Pepper: a small grey cat with a white chin and a tail held high. The MeshCraft tabby
 * (public/models/rs_cat.glb) when it loaded; the code-built cat otherwise.
 */
export function catMesh(model?: THREE.Object3D): THREE.Group {
  if (model) return prop(model);
  const g = new THREE.Group();
  const grey = mat(0x6d7178);
  const body = ball(0.16, grey, 0, 0.18, 0, 10);
  body.scale.set(0.9, 0.85, 1.4);
  const head = ball(0.12, grey, 0, 0.34, -0.2, 10);
  const chin = ball(0.07, 0xf4f2ee, 0, 0.29, -0.28, 8);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), grey);
  earL.position.set(-0.06, 0.46, -0.2);
  const earR = earL.clone();
  earR.position.x = 0.06;
  const eyeL = ball(0.02, 0xc8e05a, -0.045, 0.36, -0.31, 6);
  const eyeR = ball(0.02, 0xc8e05a, 0.045, 0.36, -0.31, 6);
  const tail = cyl(0.025, 0.03, 0.4, 5, grey, 0, 0.36, 0.22);
  tail.rotation.x = -0.4;
  g.add(body, head, chin, earL, earR, eyeL, eyeR, tail);
  for (const [x, z] of [
    [-0.07, -0.12],
    [0.07, -0.12],
    [-0.07, 0.12],
    [0.07, 0.12],
  ])
    g.add(cyl(0.025, 0.025, 0.12, 5, 0xf4f2ee, x, 0.06, z));
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

function vanMesh(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(2.1, 2.0, 4.6, 0xe9e2d0, 0, 1.4, 0.2), box(2.0, 1.3, 1.4, 0xe9e2d0, 0, 1.05, -2.6));
  g.add(box(1.9, 0.7, 0.08, new THREE.MeshLambertMaterial({ color: 0x8fc4dc }), 0, 1.45, -3.32));
  g.add(box(2.12, 0.35, 4.62, 0x2f5f9e, 0, 1.6, 0.2));
  for (const [x, z] of [
    [-1.05, -2.3],
    [1.05, -2.3],
    [-1.05, 1.6],
    [1.05, 1.6],
  ]) {
    const w = cyl(0.42, 0.42, 0.3, 10, 0x1d1f22, x, 0.42, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  // the drift it slid into
  const drift = ball(2.6, PAL.snow, 1.4, 0.2, 0.5, 10);
  drift.scale.set(1, 0.45, 1.6);
  g.add(drift);
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

function fallenTree(): THREE.Group {
  const g = new THREE.Group();
  const trunk = cyl(0.35, 0.5, 14, 8, 0x5e3a22, 0, 0.5, 0);
  trunk.rotation.z = Math.PI / 2;
  g.add(trunk);
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5 - i * 0.2, 2.2, 7), mat(0x2b4a33));
    c.rotation.z = Math.PI / 2;
    c.position.set(-2 - i * 1.5, 0.9, 0);
    g.add(c);
    const s = new THREE.Mesh(new THREE.ConeGeometry(1.2 - i * 0.2, 1.6, 7), mat(PAL.snow));
    s.rotation.z = Math.PI / 2;
    s.position.set(-2 - i * 1.5, 1.4, 0);
    g.add(s);
  }
  // the root plate standing up off the road
  const root = cyl(1.6, 1.6, 0.5, 10, 0x6b4428, 7, 1.2, 0);
  root.rotation.z = Math.PI / 2;
  g.add(root);
  g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  return g;
}

/**
 * The people and things missions are about: Greta at the Kettle, Nils in the trees, Pepper by
 * the boathouse, a van in a drift, a spruce across the road, the pass barrier. Sawn logs tumble
 * away on ROCKSLIDE's debris physics.
 */
export class MissionProps {
  readonly group = new THREE.Group();
  readonly greta: PatrollerMesh;
  readonly nils: PatrollerMesh;
  readonly driver: PatrollerMesh;
  readonly pepper: THREE.Group;
  readonly glove: THREE.Mesh;
  /** Greta's scarf, caught on a fence post by the Kettle's porch (the long night's scent) */
  readonly scarf: THREE.Group;
  readonly van: THREE.Group;
  readonly tree: THREE.Group;
  private gateArm: THREE.Group;
  private gateClosed = false;
  private debris: Debris;
  private logs: THREE.InstancedMesh;
  private logBodies: { b: ReturnType<Debris['add']> }[] = [];

  /**
   * The villagers' model: their own outfit (rs_villager) on the patroller's skeleton, or failing that
   * the patroller model without the patrol's gear. All three change together or none does.
   */
  usePeople(villager: THREE.Object3D | undefined, patroller?: THREE.Object3D): boolean {
    const people = [this.greta, this.nils, this.driver];
    for (const model of [villager, patroller]) {
      if (!model) continue;
      // try one first, so a broken file leaves everyone code-built
      if (!people[0].useModel(model)) continue;
      return people.slice(1).every((p) => p.useModel(model));
    }
    return false;
  }

  constructor(
    private terrain: Terrain,
    models: PatrolModels = {},
  ) {
    const t = terrain;
    // each their own head of hair, and the same weathered dyes as the rest of the valley
    this.greta = new PatrollerMesh(true, { hair: 0x8a4b2c, long: true });
    this.greta.setLook(0x3c6b4a, 0xe8dcc8, 'hat-bobble', 0xe9c46a, 0xf3efe6, 0x222222, 0);
    this.greta.group.position.set(GRETA.x, t.height(GRETA.x, GRETA.z), GRETA.z);
    this.greta.group.rotation.y = Math.PI / 2 + 0.2;
    this.nils = new PatrollerMesh(true, { hair: 0xc09a5e });
    this.nils.setLook(0x3a6288, 0xe0b042, 'hat-helmet', 0x262a30, 0xe0b042, 0x7fb0c4, 0xc23b2c);
    this.driver = new PatrollerMesh(true, { hair: 0x3a2a24 });
    this.driver.setLook(0xc07a2e, 0x4a3a34, 'hat-beanie', 0x4a3a34, 0xe8dcc8, 0x222222, 0);
    this.driver.group.position.set(VAN.x + 5, t.height(VAN.x + 5, VAN.z + 5), VAN.z + 5);
    this.driver.group.rotation.y = 2.4;
    this.pepper = catMesh(models.rs_cat);
    this.glove = box(0.25, 0.12, 0.3, 0xd8382a, 606, t.height(606, -327) + 0.06, -327);
    this.van = models.rs_van ? prop(models.rs_van) : vanMesh();
    this.van.position.set(VAN.x, t.height(VAN.x, VAN.z) - 0.2, VAN.z);
    this.van.rotation.set(0.05, 2.1, 0.12);
    this.tree = models.rs_fallen_tree ? prop(models.rs_fallen_tree) : fallenTree();
    this.tree.position.set(-112, t.height(-112, 30), 30);
    this.tree.rotation.y = 0.6;
    // the pass barrier: a red and white arm on a post
    const gate = new THREE.Group();
    this.gateArm = new THREE.Group();
    this.gateArm.position.y = 1.25;
    if (models.rs_barrier) {
      // the MeshCraft barrier: its arm is a node on the pivot the game swings it about
      const m = prop(models.rs_barrier);
      gate.add(m);
      mountAtPivot(m.getObjectByName('arm')!, this.gateArm);
    } else {
      gate.add(cyl(0.18, 0.22, 1.3, 8, PAL.dark, 0, 0.65, 0));
      for (let i = 0; i < 6; i++) this.gateArm.add(box(1.2, 0.18, 0.12, i % 2 ? PAL.white : PAL.red, 0.6 + i * 1.2, 0, 0));
    }
    gate.add(this.gateArm);
    gate.position.set(-156, t.height(-156, -36), -36);
    gate.rotation.y = -0.85;
    // a post that stands clear of the snow, the scarf over its top and hanging down one side: seen from the street
    this.scarf = new THREE.Group();
    this.scarf.add(box(0.1, 1.2, 0.1, 0x5a4636, 0, 0.6, 0), box(0.34, 0.1, 0.16, 0xe9c46a, 0.06, 1.22, 0), box(0.1, 0.62, 0.16, 0xe9c46a, 0.2, 0.92, 0));
    this.scarf.position.set(GRETA_SCARF.x, t.height(GRETA_SCARF.x, GRETA_SCARF.z), GRETA_SCARF.z);
    this.scarf.rotation.y = 0.5;
    this.scarf.visible = false;
    this.group.add(this.greta.group, this.nils.group, this.driver.group, this.pepper, this.glove, this.scarf, this.van, this.tree, gate);
    this.setGate(false);
    this.debris = new Debris((x, z) => t.height(x, z));
    const lg = new THREE.CylinderGeometry(0.42, 0.42, 1.6, 8);
    lg.rotateZ(Math.PI / 2);
    this.logs = new THREE.InstancedMesh(lg, mat(0x6b4428), 8);
    this.logs.count = 0;
    this.logs.castShadow = true;
    this.logs.frustumCulled = false;
    this.group.add(this.logs);
  }

  setGate(closed: boolean) {
    this.gateClosed = closed;
  }

  /** The tree is cut: the trunk breaks into sections that roll off the road. */
  sawTree() {
    this.tree.visible = false;
    const base = this.tree.position;
    for (let i = 0; i < 6; i++) {
      const off = -5 + i * 2;
      const x = base.x + Math.cos(this.tree.rotation.y) * off;
      const z = base.z - Math.sin(this.tree.rotation.y) * off;
      const b = this.debris.add({
        shape: 'log',
        ref: i,
        pos: [x, this.terrain.height(x, z) + 1.2, z],
        quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.tree.rotation.y),
        vel: new THREE.Vector3(Math.sin(this.tree.rotation.y) * 4 + (Math.random() - 0.5), 3 + Math.random() * 2, Math.cos(this.tree.rotation.y) * 4),
        spin: new THREE.Vector3(Math.random() * 3, 0, Math.random() * 3),
        half: [0.8, 0.42, 0.42],
        mass: 200,
        chain: -1,
        depth: 0,
        hits: false,
      });
      this.logBodies.push({ b });
    }
    this.logs.count = this.logBodies.length;
  }

  resetTree() {
    this.tree.visible = true;
    this.debris.clear();
    this.logBodies = [];
    this.logs.count = 0;
    this.fallV.clear();
  }

  /** logs that hit the snow this frame (for a thud and a burst of snow); cleared every update */
  readonly impacts: { x: number; y: number; z: number; hard: number }[] = [];
  private fallV = new Map<number, number>();

  update(dt: number) {
    this.impacts.length = 0;
    const want = this.gateClosed ? 0 : 1.35;
    this.gateArm.rotation.z += (want - this.gateArm.rotation.z) * Math.min(1, dt * 3);
    if (this.logBodies.length) {
      this.debris.step(dt);
      const m = new THREE.Matrix4();
      this.logBodies.forEach(({ b }, i) => {
        // a log that was falling and is now on the ground: an impact as hard as it came down
        const was = this.fallV.get(b.id) ?? 0;
        if (b.grounded && was < -1.5) this.impacts.push({ x: b.p.x, y: b.p.y, z: b.p.z, hard: Math.min(1, -was / 7) });
        this.fallV.set(b.id, b.grounded ? 0 : b.v.y);
        m.compose(b.p, b.q, new THREE.Vector3(1, 1, 1));
        this.logs.setMatrixAt(i, m);
      });
      this.logs.instanceMatrix.needsUpdate = true;
    }
  }
}

/** A mountain hare in its white winter coat: Koda's favourite distraction. */
export function hareMesh(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0xece8e1 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3a2632 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), fur);
  body.scale.set(1, 0.8, 1.5);
  body.position.y = 0.2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), fur);
  head.position.set(0, 0.32, 0.28);
  g.add(body, head);
  for (const x of [-0.05, 0.05]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.18, 3, 6), fur);
    ear.position.set(x, 0.48, 0.24);
    ear.rotation.x = -0.4;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), dark);
    tip.position.set(x, 0.6, 0.2);
    g.add(ear, tip);
  }
  return g;
}

/** The rescue toboggan (an akja): an orange tub on runners with the patient strapped in. */
export function tobogganMesh(): THREE.Group {
  const g = new THREE.Group();
  const tub = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.3, 2.2), new THREE.MeshLambertMaterial({ color: 0xf07a1a }));
  tub.position.y = 0.2;
  const patient = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.3, 4, 8), new THREE.MeshLambertMaterial({ color: 0x2f7fb8 }));
  patient.rotation.x = Math.PI / 2;
  patient.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe8b796 }));
  head.position.set(0, 0.48, -0.85);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.12), new THREE.MeshLambertMaterial({ color: 0x262a30 }));
  strap.position.set(0, 0.62, 0.1);
  g.add(tub, patient, head, strap);
  return g;
}
