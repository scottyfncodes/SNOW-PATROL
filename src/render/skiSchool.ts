import * as THREE from 'three';
import { MIA } from '../missions/catalog';
import { SKI_SCHOOL } from '../world/places';
import type { Terrain } from '../world/terrain';
import { PatrollerMesh, WAVE } from './characterMesh';
import { bakeInPlace, box, cyl, PAL } from './kit';
import { sign } from './stationView';
import { Hare } from './wildlife';

/**
 * The Tannberg ski school, at the top of Main Street: a fence with a banner on it, small skis stood in the snow, the
 * teacher and the class. On the first patrol they are one short, with her beanie on the fence post; from
 * then on Mia is back among them, and they wave when the patrol goes by.
 */

/** what the class needs to know, every frame */
export interface SchoolState {
  /** you, and how fast you are going (m/s) */
  x: number;
  z: number;
  /** the first patrol's step (-1: it is not running) */
  step: number;
  /** Koda has had the scent: Vince has the beanie */
  tracking: boolean;
  /** nobody to be seen: lessons are over for the day (night, or the storm), or you are indoors */
  shut: boolean;
}

export const BEANIE = 0xe0a92a;
export const MIA_JACKET = 0xd8382a;
/** how near you come before they wave, and how long before they would again (s) */
const HAIL = 34;
const HAIL_AGAIN = 14;
/** past this they are too small to make out (m) */
const FAR = 90;

const faceTo = (g: THREE.Object3D, x: number, z: number) => Math.atan2(-(x - g.position.x), -(z - g.position.z));

export class SkiSchool {
  readonly group = new THREE.Group();
  readonly beanie = new THREE.Group();
  readonly teacher: PatrollerMesh;
  private readonly pupils: PatrollerMesh[] = [];
  private readonly mia: PatrollerMesh;
  private readonly people = new THREE.Group();
  private readonly hare = new Hare();
  /** seconds since the hare bolted (0: it is still sitting there) */
  private bolt = 0;
  private hailT = 0;

  /** `model`: the villagers' own (rs_villager); without it they are code-built, like everyone else */
  constructor(private terrain: Terrain, model?: THREE.Object3D) {
    const at = (x: number, z: number) => terrain.height(x, z);
    const X = SKI_SCHOOL.x;
    const Z = SKI_SCHOOL.z;
    // the fence: five posts and two rails along the back of the meeting place, the end post hers
    const still = new THREE.Group();
    const posts = [0, 2.1, 4.2, 6.3, 8.4].map((d) => ({ x: X + d, z: Z - d * 0.12 }));
    posts.forEach((p, i) => {
      still.add(cyl(0.07, 0.08, 1.5, 6, PAL.wood, p.x, at(p.x, p.z) + 0.62, p.z), cyl(0.1, 0.09, 0.07, 6, PAL.roofSnow, p.x, at(p.x, p.z) + 1.4, p.z));
      const q = posts[i + 1];
      if (!q) return;
      for (const h of [0.55, 1.05]) {
        const r = box(2.1, 0.09, 0.05, PAL.logLight, (p.x + q.x) / 2, (at(p.x, p.z) + at(q.x, q.z)) / 2 + h, (p.z + q.z) / 2);
        r.rotation.y = Math.atan2(p.z - q.z, q.x - p.x);
        r.rotation.z = Math.atan2(at(q.x, q.z) - at(p.x, p.z), 2.1);
        still.add(r);
      }
    });
    // the class's skis, stood up in the snow along it, smallest first
    const paints = [PAL.red, 0x2f5f9e, PAL.yellow, 0x3c6b4a, PAL.red, 0x2f5f9e];
    paints.forEach((c, i) => {
      const x = X + 2.6 + i * 0.95;
      const z = Z - 1.0 - i * 0.12;
      const h = 0.95 + i * 0.07;
      for (const s of [-1, 1]) {
        const ski = box(0.08, h, 0.03, c, x + s * 0.06, at(x, z) + h / 2 - 0.12, z);
        ski.rotation.set(-0.14, 0, s * 0.05);
        still.add(ski);
      }
    });
    // the banner, tied along the rails (on poles it hung between the camera and Koda as he set off)
    const [p, q] = [posts[2], posts[4]];
    const cloth = new THREE.Group();
    const face = sign('SKI SCHOOL', 3.9, 0.66, { bg: '#2f5f9e', fg: '#f3efe6' });
    face.position.z = 0.09;
    cloth.add(box(3.9, 0.66, 0.04, 0x2f5f9e, 0, 0, 0.05), face);
    cloth.position.set((p.x + q.x) / 2, (at(p.x, p.z) + at(q.x, q.z)) / 2 + 0.86, (p.z + q.z) / 2);
    cloth.rotation.y = Math.atan2(p.z - q.z, q.x - p.x);
    still.add(cloth);
    bakeInPlace(still, [], true);
    this.group.add(still);

    // the beanie: pulled down over the end post, where nobody could miss it
    const p0 = posts[0];
    this.beanie.add(cyl(0.12, 0.19, 0.2, 9, BEANIE, 0, 0.1, 0), cyl(0.2, 0.2, 0.09, 9, PAL.white, 0, 0.02, 0), cyl(0.075, 0.085, 0.13, 7, PAL.white, 0, 0.26, 0));
    this.beanie.position.set(p0.x, at(p0.x, p0.z) + 1.34, p0.z);
    this.beanie.rotation.set(0.05, 0, 0.14);
    this.beanie.scale.setScalar(1.25);
    bakeInPlace(this.beanie, [], true);
    this.group.add(this.beanie);

    const stand = (m: PatrollerMesh, x: number, z: number) => {
      m.useModel(model);
      m.group.position.set(x, at(x, z), z);
      this.people.add(m.group);
      return m;
    };
    this.teacher = stand(new PatrollerMesh(true, { hair: 0x3a2a24, long: true }), X + 2.1, Z + 1.7);
    this.teacher.setLook(0x2f5f9e, 0xf3efe6, 'hat-bobble', 0x2f5f9e, 0xf3efe6, 0x222222, 0);
    const kid = (hair: number, long: boolean, jacket: number, hat: string, hatHex: number, x: number, z: number) => {
      const m = stand(new PatrollerMesh(true, { hair, long }), x, z);
      m.setLook(jacket, 0xf3efe6, hat, hatHex, 0xf3efe6, 0x222222, 0);
      m.setChild(true);
      m.group.scale.setScalar(0.72);
      return m;
    };
    this.pupils.push(kid(0x2e2320, false, 0x3c6b4a, 'hat-beanie', 0xc07a2e, X + 3.3, Z + 1.1), kid(0xb98a4e, true, 0xc07a2e, 'hat-bobble', 0x3a6288, X + 4.4, Z + 2.2));
    this.mia = kid(0x5a3a26, true, MIA_JACKET, 'hat-beanie', BEANIE, X + 3.0, Z + 3.0);
    this.group.add(this.people);

    const hx = MIA.x + 3.2;
    const hz = MIA.z - 2.6;
    this.hare.group.position.set(hx, at(hx, hz), hz);
    this.hare.group.scale.setScalar(0.78);
    this.group.add(this.hare.group);
  }

  /** The first patrol starts over: everything as it was when the call came in. */
  reset() {
    this.bolt = 0;
    const hx = MIA.x + 3.2;
    const hz = MIA.z - 2.6;
    this.hare.group.position.set(hx, this.terrain.height(hx, hz), hz);
  }

  update(dt: number, s: SchoolState) {
    const lost = s.step >= 0;
    const d = Math.hypot(s.x - SKI_SCHOOL.x, s.z - SKI_SCHOOL.z);
    this.beanie.visible = lost && s.step <= 3 && !s.tracking;
    this.people.visible = d < FAR && !s.shut;
    if (this.people.visible) {
      this.mia.group.visible = !lost;
      this.hailT = Math.max(0, this.hailT - dt);
      const all = [this.teacher, ...this.pupils, ...(lost ? [] : [this.mia])];
      // until she is found it is the teacher who flags you down; afterwards it is everybody
      if (d < HAIL && this.hailT === 0 && (!lost || s.step <= 2)) {
        for (const m of lost ? [this.teacher] : all) m.wave = WAVE;
        this.hailT = lost ? WAVE + 0.5 : HAIL_AGAIN;
      }
      all.forEach((m, i) => {
        // you, when you are near; else the trees she went into, or the teacher
        const g = m.group;
        const want = d < HAIL * 1.6 ? faceTo(g, s.x, s.z) : lost ? faceTo(g, MIA.x, MIA.z) : m === this.teacher ? faceTo(g, SKI_SCHOOL.x + 4.4, SKI_SCHOOL.z + 2) : faceTo(g, this.teacher.group.position.x, this.teacher.group.position.z);
        const a = Math.atan2(Math.sin(want - g.rotation.y), Math.cos(want - g.rotation.y));
        g.rotation.y += a * Math.min(1, dt * (2.2 + i * 0.4));
        m.animate('idle', 0, 0, 0, dt);
      });
    }
    // the hare she followed: sitting there watching the two of them, until a dog turns up
    const h = this.hare.group;
    h.visible = lost && s.step <= 4 && this.bolt < 5;
    if (!h.visible) return;
    if (s.step >= 4 || this.bolt > 0) this.bolt += dt;
    if (this.bolt > 0) {
      const v = 8 * dt;
      h.position.x += v * 0.86;
      h.position.z -= v * 0.5;
      h.position.y = this.terrain.height(h.position.x, h.position.z);
      h.rotation.y = Math.atan2(0.86, -0.5);
    } else h.rotation.y = Math.atan2(MIA.x - h.position.x, MIA.z - h.position.z);
    this.hare.step(dt, this.bolt > 0);
  }
}
