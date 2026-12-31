import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Guest, Guests } from '../actors/guests';
import type { Terrain } from '../world/terrain';
import { PatrollerMesh, WAVE, type Pose } from './characterMesh';
import type { Tracks } from './fx';
import { facetBaked, grade, PAL } from './kit';

/**
 * The guests, drawn. From across the valley each is one instance of a figure frozen in its pose (skiing,
 * standing, cheering, on a chair), so the whole crowd is a draw call a pose; the two or three nearest you are swapped
 * for real ones, who look about, carve, and wave as the patrol goes by.
 */

/** Jackets off the storybook's own shelf: the reds are left to the patrol. */
const JACKETS = [0x2f5f9e, PAL.yellow, 0x3c6b4a, 0xc07a2e, 0x7a4a68, 0xf3efe6, 0x4f8f8a, 0x8a5a34];
const HATS = ['hat-beanie', 'hat-bobble', 'hat-helmet'];
/** stands in for the jacket while a figure is baked, to be told apart from everything else on it */
const MARK = 0x12fe34;
/** the seat of a chair, under the cable (game.ts CHAIR_SEAT) */
const SEAT = 2.15;
/** past this nobody can make them out (m) */
const FAR = 620;

export const guestJacket = (id: number) => JACKETS[(id * 5 + Math.floor(id / 8) * 3) % JACKETS.length];
/** Nobody is quite the same size. */
const tall = (g: Guest) => (g.kid ? 0.74 : 0.95 + ((g.id * 7) % 5) * 0.022);

/** A figure in one pose as a single vertex-coloured geometry; `aTint` marks what takes the wearer's jacket colour. */
export function bakeFigure(pose: Pose, speed: number, cheer = 0): THREE.BufferGeometry {
  const m = new PatrollerMesh(true, { hair: 0x4a3324 });
  m.setLook(MARK, 0xf3efe6, 'hat-beanie', 0x2b3a4a, 0xf3efe6, 0xf2a33a, 0x23313d);
  m.setSkis(true);
  m.cheer = cheer;
  for (let i = 0; i < 40; i++) m.animate(pose, i * 0.05, speed, 0, 1 / 30);
  m.group.updateMatrixWorld(true);
  const mark = new THREE.Color(grade(MARK));
  const parts: THREE.BufferGeometry[] = [];
  m.group.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshLambertMaterial;
    const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld);
    const n = g.attributes.position.count;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position);
    const col = new Float32Array(n * 3);
    const tint = new Float32Array(n);
    const own = g.attributes.color;
    const jacket = mat.color.equals(mark);
    for (let i = 0; i < n; i++) {
      col[i * 3] = mat.color.r * (own ? own.getX(i) : 1);
      col[i * 3 + 1] = mat.color.g * (own ? own.getY(i) : 1);
      col[i * 3 + 2] = mat.color.b * (own ? own.getZ(i) : 1);
      tint[i] = jacket ? 1 : 0;
    }
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
    parts.push(out);
  });
  const all = mergeGeometries(parts)!;
  all.computeVertexNormals();
  return all;
}

/** The figures' own material, with each instance's colour going onto the jacket and nothing else. */
function crowdMaterial(): THREE.Material {
  const m = facetBaked().clone();
  const base = facetBaked().onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    base.call(m, shader, r);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTint;')
      .replace('#include <color_vertex>', 'vColor.rgb = mix(color.rgb, instanceColor.rgb, aTint);');
  };
  m.customProgramCacheKey = () => 'guests-v1';
  return m;
}

type Kind = 'ski' | 'stand' | 'sit' | 'cheer';
const KINDS: readonly Kind[] = ['ski', 'stand', 'sit', 'cheer'];
const kindOf = (g: Guest): Kind => (g.state === 'chair' ? 'sit' : g.state === 'ski' ? 'ski' : g.cheer > 0.25 ? 'cheer' : 'stand');

interface Near {
  m: PatrollerMesh;
  g: Guest | null;
  waved: number;
}

export class GuestsView {
  readonly group = new THREE.Group();
  private readonly crowd: Record<Kind, THREE.InstancedMesh>;
  private readonly near: Near[] = [];
  private readonly m4 = new THREE.Matrix4();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly fwd = new THREE.Vector3(0, 0, 1);
  private readonly col = new THREE.Color();

  constructor(private readonly t: Terrain, private readonly tracks: Tracks, private readonly sim: Guests, model: THREE.Object3D | undefined, private readonly low: boolean) {
    const mat = crowdMaterial();
    const make = (pose: Pose, speed: number, cheer = 0) => {
      const i = new THREE.InstancedMesh(bakeFigure(pose, speed, cheer), mat, sim.cap);
      i.count = 0;
      // (a shadow under the chairs is not worth a second drawing of everybody on them)
      i.castShadow = pose !== 'ride';
      // they are all over the hill: the few hundred that are out of view cost less than working it out
      i.frustumCulled = false;
      // (sets up the colour attribute, so the shader is built with it)
      for (let k = 0; k < sim.cap; k++) i.setColorAt(k, this.col.setHex(0xffffff));
      this.group.add(i);
      return i;
    };
    this.crowd = { ski: make('ski', 9), stand: make('idle', 0), sit: make('ride', 0), cheer: make('idle', 0, 1) };
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const m = new PatrollerMesh(true, { hair: [0x5a3a26, 0x2e2320, 0xb98a4e, 0x3a2a24][i], long: i % 2 === 0 });
      m.useModel(model);
      m.group.visible = false;
      this.group.add(m.group);
      this.near.push({ m, g: null, waved: 0 });
    }
  }

  /** Give the real figures to whoever is nearest, and hold on to them until they are well away. */
  private assign(you: { x: number; z: number }) {
    const reach = this.low ? 26 : 38;
    const dist = (g: Guest) => Math.hypot(g.x - you.x, g.z - you.z);
    const seen = (g: Guest) => g.state !== 'away' && g.state !== 'under';
    for (const n of this.near) if (n.g && (!seen(n.g) || dist(n.g) > reach + 8)) this.let(n);
    const free = this.near.filter((n) => !n.g);
    if (!free.length) {
      // somebody right beside you matters more than somebody over there
      const far = this.near.reduce((a, b) => (dist(b.g!) > dist(a.g!) ? b : a));
      const close = this.sim.list.filter((g) => seen(g) && !this.near.some((n) => n.g === g)).sort((a, b) => dist(a) - dist(b))[0];
      if (close && dist(close) < dist(far.g!) - 7) this.let(far);
      else return;
      free.push(far);
    }
    const want = this.sim.list.filter((g) => seen(g) && dist(g) < reach && !this.near.some((n) => n.g === g)).sort((a, b) => dist(a) - dist(b));
    for (const n of free) {
      const g = want.shift();
      if (!g) break;
      n.g = g;
      n.m.setLook(guestJacket(g.id), 0xf3efe6, HATS[g.id % HATS.length], [0x2b3a4a, 0xf3efe6, PAL.yellow, 0x3c6b4a][g.id % 4], 0xf3efe6, 0xf2a33a, 0x23313d);
      n.m.setChild(g.kid);
      n.m.group.scale.setScalar(tall(g));
      n.m.setSkis(true);
      n.m.group.visible = true;
    }
  }
  private let(n: Near) {
    if (n.g) for (const s of [-1, 1]) this.tracks.lift(`guest${n.g.id}${s}`);
    n.g = null;
    n.m.group.visible = false;
  }

  private stand(g: Guest) {
    const sit = g.state === 'chair';
    const hop = g.cheer > 0 ? Math.abs(Math.sin(g.cheer * 7 + g.id)) * 0.26 : 0;
    this.v.set(g.x, g.y - (sit ? SEAT : 0) + 0.03 + hop, g.z);
    if (g.state === 'ski') {
      const n = this.t.normal(g.x, g.z);
      this.q.setFromUnitVectors(this.up, this.n.set(n.x, n.y, n.z));
    } else this.q.identity();
    this.q.multiply(this.q2.setFromAxisAngle(this.up, g.yaw));
  }

  /** One frame. Returns true when one of them has just waved at you. */
  update(dt: number, you: { x: number; z: number }, friendly: boolean, eye: THREE.Camera): boolean {
    const look = eye.getWorldDirection(this.n);
    const [lx, lz] = [look.x, look.z];
    let hello = false;
    this.assign(you);
    const count: Record<Kind, number> = { ski: 0, stand: 0, sit: 0, cheer: 0 };
    for (const g of this.sim.list) {
      if (g.state === 'away' || g.state === 'under') continue;
      if (this.near.some((n) => n.g === g) || Math.hypot(g.x - you.x, g.z - you.z) > FAR) continue;
      // (nobody pays for the ones behind you)
      if ((g.x - eye.position.x) * lx + (g.z - eye.position.z) * lz < -8) continue;
      const k = kindOf(g);
      const mesh = this.crowd[k];
      const i = count[k]++;
      this.stand(g);
      if (k === 'ski') this.q.multiply(this.q2.setFromAxisAngle(this.fwd, g.lean));
      this.m4.compose(this.v, this.q, this.s.setScalar(tall(g)));
      mesh.setMatrixAt(i, this.m4);
      mesh.setColorAt(i, this.col.setHex(grade(guestJacket(g.id))));
    }
    for (const k of KINDS) {
      const mesh = this.crowd[k];
      mesh.count = count[k];
      mesh.visible = count[k] > 0;
      if (!count[k]) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    for (const n of this.near) {
      const g = n.g;
      if (!g) continue;
      n.waved -= dt;
      this.stand(g);
      n.m.group.position.copy(this.v);
      n.m.group.quaternion.copy(this.q);
      const moving = g.v > 0.3;
      n.m.ski.air = false;
      n.m.ski.skate = g.state !== 'ski' && moving ? 0.35 : 0;
      n.m.ski.tuck = 0;
      n.m.cheer = g.state === 'ski' || g.state === 'chair' ? 0 : Math.min(1, g.cheer * 3);
      n.m.animate(g.state === 'chair' ? 'ride' : g.state === 'ski' || moving ? 'ski' : 'idle', g.x + g.z, g.v, g.lean, dt);
      if (g.state === 'ski') for (const s of [-1, 1]) this.tracks.add(`guest${g.id}${s}`, g.x, g.z, -Math.sin(g.yaw), -Math.cos(g.yaw), 0.09 + Math.abs(g.lean) * 0.2, 0.17 * s, 0.5, 0.8);
      if ((friendly && n.waved <= 0 && Math.hypot(g.x - you.x, g.z - you.z) < 11) || (g.cheer > 1 && n.waved < 8)) {
        n.waved = 16;
        n.m.wave = WAVE;
        hello = true;
      }
    }
    return hello;
  }
}
