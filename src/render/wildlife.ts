import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake, cyl, facet, facetBaked, gem, grade, PAL } from './kit';

// The valley's animals for the rides between jobs (journey.ts decides when): an elk crossing the road,
// a raven sweeping over the sled. The elk are carved in one smooth form like the people and Koda; the raven
// and the hare are small enough for the kit's rounded gems. All in graded colours, so they sit in the
// world's light like everything else, and each draws in a handful of calls: a body, and the parts that move.
//
// Both face +z (rotation.y = atan2(vx, vz) points them along their velocity), like the hare.

/** One ring of a lofted form: its centre, half-width, half-height, and the coat there. */
type Ring = { y: number; z: number; w: number; h: number; coat: THREE.Color };

/**
 * A smooth, tapering form through a run of rings (nose to tail, or hip to hoof), the coat's colours
 * blending from ring to ring: the animals are carved in one piece, like the people and Koda, not
 * assembled from solids with a seam at every join. Rings stand square to the line they follow.
 */
function carve(rings: Ring[], sides: number, x = 0): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(x, r.y, r.z)), false, 'centripetal');
  const n = (rings.length - 1) * 3;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const at = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * (rings.length - 1);
    const k = Math.min(rings.length - 2, Math.floor(f));
    const e = f - k;
    const ease = e * e * (3 - 2 * e);
    const a = rings[k];
    const b = rings[k + 1];
    line.getPoint(i / n, at);
    const dir = line.getTangent(i / n);
    const w = a.w + (b.w - a.w) * ease;
    const h = a.h + (b.h - a.h) * ease;
    c.lerpColors(a.coat, b.coat, ease);
    for (let s = 0; s < sides; s++) {
      const t = (s / sides) * Math.PI * 2;
      const up = Math.cos(t) * h;
      pos.push(at.x + Math.sin(t) * w, at.y + up * dir.z, at.z - up * dir.y);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n; i++)
    for (let s = 0; s < sides; s++) {
      const p = i * sides + s;
      const q = i * sides + ((s + 1) % sides);
      idx.push(p, p + sides, q, q, p + sides, q + sides);
    }
  // both ends closed on their own middle
  for (const end of [0, n]) {
    line.getPoint(end / n, at);
    const m = pos.length / 3;
    pos.push(at.x, at.y, at.z);
    col.push(...col.slice(end * sides * 3, end * sides * 3 + 3));
    for (let s = 0; s < sides; s++) {
      const p = end * sides + s;
      const q = end * sides + ((s + 1) % sides);
      idx.push(...(end ? [m, q, p] : [m, p, q]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A form of one colour, moved into place, ready to merge with the carved ones. */
function part(geo: THREE.BufferGeometry, colour: THREE.Color, m: THREE.Matrix4): THREE.BufferGeometry {
  const g = geo.index ? geo : mergeVertices(geo);
  g.applyMatrix4(m);
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => colour.toArray()).flat(), 3));
  g.deleteAttribute('uv');
  return g;
}
const put = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const coat = (hex: number) => new THREE.Color(grade(hex));

/** An antler: a tube along a curve, thinning to its tip. */
function horn(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number): THREE.BufferGeometry {
  const seg = 10;
  const sides = 6;
  const g = new THREE.TubeGeometry(curve, seg, 1, sides);
  const p = g.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

/** The elk's coat: a tawny barrel, the pale rump, the dark mane and legs. */
const ELK = { body: coat(0x9a7350), back: coat(0x86613f), rump: coat(0xe0c49a), mane: coat(0x4a3022), leg: coat(0x4f3628), nose: coat(0x2a2023), horn: coat(0xcdb488), white: coat(0xf3efe6) };

/** An elk's leg from the hip or shoulder down, about its joint: a muscled thigh, a hock or knee, the cannon, the hoof. */
function elkLeg(front: boolean, side: number): THREE.BufferGeometry {
  const at = (y: number, z: number, w: number, h: number, c: THREE.Color): Ring => ({ y, z, w, h, coat: c });
  const rings = front
    ? [at(0.16, 0.02, 0.05, 0.1, ELK.body), at(0.02, 0.02, 0.1, 0.15, ELK.body), at(-0.22, 0.01, 0.075, 0.095, ELK.leg), at(-0.46, 0.015, 0.048, 0.056, ELK.leg), at(-0.52, 0.02, 0.05, 0.056, ELK.leg), at(-0.62, 0.0, 0.034, 0.038, ELK.leg), at(-0.86, 0.0, 0.032, 0.036, ELK.leg), at(-0.93, 0.02, 0.042, 0.05, ELK.nose), at(-1.0, 0.035, 0.05, 0.062, ELK.nose)]
    : [at(0.18, 0.04, 0.05, 0.13, ELK.body), at(0.02, 0.03, 0.115, 0.2, ELK.body), at(-0.2, 0.02, 0.09, 0.13, ELK.leg), at(-0.4, -0.06, 0.052, 0.066, ELK.leg), at(-0.5, -0.1, 0.048, 0.06, ELK.leg), at(-0.6, -0.085, 0.036, 0.042, ELK.leg), at(-0.86, -0.02, 0.033, 0.037, ELK.leg), at(-0.93, 0.0, 0.042, 0.05, ELK.nose), at(-1.0, 0.02, 0.05, 0.062, ELK.nose)];
  return carve(rings, 9, -side * 0.02);
}

/** An elk: a bull with a full rack, or a cow. Shoulder about 1.45 m (a bull), 2.2 m nose to tail. */
export class Elk {
  readonly group = new THREE.Group();
  private readonly legs: { pivot: THREE.Object3D; front: boolean; side: number }[] = [];
  private readonly body: THREE.Object3D;
  private phase = Math.random() * 6;

  constructor(bull = true) {
    const hide = facetBaked();
    const r = (y: number, z: number, w: number, h: number, c: THREE.Color): Ring => ({ y, z, w, h, coat: c });
    const m = bull ? 1 : 0.82; // the bull carries a heavier mane
    const forms: THREE.BufferGeometry[] = [
      // one form from the rump to the muzzle: haunches, belly, withers, the arched neck, the long head
      carve(
        [
          r(1.2, -0.88, 0.05, 0.07, ELK.rump), r(1.2, -0.82, 0.19, 0.2, ELK.rump), r(1.2, -0.66, 0.275, 0.29, ELK.rump), r(1.2, -0.46, 0.3, 0.32, ELK.body),
          r(1.17, -0.1, 0.31, 0.34, ELK.back), r(1.18, 0.24, 0.3, 0.36, ELK.body), r(1.26, 0.5, 0.25, 0.34 * m, ELK.body), r(1.42, 0.68, 0.18, 0.27 * m, ELK.mane),
          r(1.62, 0.82, 0.14, 0.2 * m, ELK.mane), r(1.82, 0.93, 0.115, 0.145, ELK.mane), r(1.93, 1.04, 0.108, 0.115, ELK.leg), r(1.89, 1.18, 0.085, 0.09, ELK.leg),
          r(1.8, 1.34, 0.06, 0.066, ELK.leg), r(1.745, 1.44, 0.055, 0.058, ELK.nose), r(1.725, 1.475, 0.03, 0.032, ELK.nose),
        ],
        14,
      ),
      // the tail, short and pale
      part(new THREE.IcosahedronGeometry(1, 2), ELK.rump, put(0, 1.24, -0.9, 0.3, 0, 0, 0.05, 0.1, 0.05)),
    ];
    for (const s of [-1, 1]) {
      // eyes with a glint, like the people's: it looks back at you
      forms.push(part(new THREE.IcosahedronGeometry(1, 2), ELK.nose, put(s * 0.09, 1.925, 1.13, 0, 0, 0, 0.018, 0.026, 0.028)));
      forms.push(part(new THREE.IcosahedronGeometry(1, 1), ELK.white, put(s * 0.106, 1.938, 1.137, 0, 0, 0, 0.006)));
      // leaf-shaped ears out to the side, lighter within
      forms.push(part(new THREE.IcosahedronGeometry(1, 2), ELK.leg, put(s * 0.2, 1.985, 0.95, 0.25, 0, s * -1.15, 0.05, 0.135, 0.03)));
      forms.push(part(new THREE.IcosahedronGeometry(1, 2), ELK.rump, put(s * 0.2, 1.98, 0.965, 0.25, 0, s * -1.15, 0.03, 0.095, 0.026)));
      if (bull) {
        // the rack: a main beam sweeping out, back and in again, and five tines off its front
        const beam = new THREE.CatmullRomCurve3([[0.055, 2.0, 1.0], [0.16, 2.16, 0.86], [0.36, 2.4, 0.66], [0.47, 2.68, 0.46], [0.42, 2.93, 0.26]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
        forms.push(part(horn(beam, 0.034, 0.012), ELK.horn, new THREE.Matrix4()));
        for (const [t, len] of [[0.06, 0.27], [0.2, 0.28], [0.42, 0.26], [0.64, 0.24], [0.82, 0.17]]) {
          const o = beam.getPoint(t);
          const tine = new THREE.QuadraticBezierCurve3(o, new THREE.Vector3(o.x + s * 0.03, o.y + len * 0.18, o.z + len * 0.6), new THREE.Vector3(o.x + s * 0.02, o.y + len * 0.8, o.z + len * 0.85));
          forms.push(part(horn(tine, 0.02, 0.005), ELK.horn, new THREE.Matrix4()));
        }
      }
    }
    this.body = new THREE.Mesh(mergeGeometries(forms), hide);
    this.body.castShadow = true;
    this.group.add(this.body);
    for (const [front, z] of [
      [true, 0.42],
      [false, -0.56],
    ] as const)
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(elkLeg(front, side), hide);
        p.castShadow = true;
        p.position.set(side * 0.2, 1.0, z);
        this.group.add(p);
        this.legs.push({ pivot: p, front, side });
      }
    if (!bull) this.group.scale.setScalar(0.9);
  }

  /** A trot (slow) to a gallop (fast): the legs swing in a rotary gallop, the body rocks. */
  step(dt: number, speed: number) {
    const gallop = THREE.MathUtils.smoothstep(speed, 3, 8);
    this.phase += dt * (3 + speed * 0.55);
    const p = this.phase;
    for (const l of this.legs) {
      // a trot pairs the diagonals; a gallop runs the front pair and the back pair a beat apart
      const off = gallop > 0.5 ? (l.front ? 0 : Math.PI) + (l.side > 0 ? 0.5 : 0) : (l.front === l.side > 0 ? 0 : Math.PI);
      l.pivot.rotation.x = Math.sin(p + off) * (0.35 + gallop * 0.35);
    }
    this.body.position.y = Math.abs(Math.sin(p)) * (0.04 + gallop * 0.08);
    this.body.rotation.x = Math.sin(p) * gallop * 0.06;
  }
}

/** A raven: black-brown, wedge tail, wings that flap and then hold a glide. Wingspan about 1.2 m. */
export class Raven {
  readonly group = new THREE.Group();
  private readonly wings: THREE.Object3D[] = [];
  private t = Math.random() * 3;

  constructor() {
    const ink = facet(PAL.dark);
    const b = new THREE.Group();
    const body = gem(0.13, ink, 0, 0, 0, 1);
    body.scale.set(0.75, 0.7, 2);
    const head = gem(0.085, ink, 0, 0.04, 0.27, 1);
    const beak = cyl(0.0, 0.035, 0.12, 4, ink, 0, 0.03, 0.38);
    beak.rotation.x = Math.PI / 2;
    const tail = gem(0.12, ink, 0, 0, -0.33, 0);
    tail.scale.set(1.1, 0.15, 1.2);
    b.add(body, head, beak, tail);
    this.group.add(bake(b, true));
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const feathers = gem(0.3, ink, s * 0.3, 0, -0.02, 0);
      feathers.scale.set(1, 0.08, 0.42);
      w.add(feathers);
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.06, 0.03, 0.04);
      pivot.add(bake(w, true));
      this.group.add(pivot);
      this.wings.push(pivot);
    }
  }

  /** Sitting: the wings folded back along the body. */
  perch() {
    for (const [i, w] of this.wings.entries()) {
      const s = i === 0 ? -1 : 1;
      w.rotation.set(0, s * 1.35, s * -0.12);
      w.scale.set(0.75, 1, 1);
    }
  }

  /** Beats in bursts, then a glide with the wings held a little up. */
  step(dt: number) {
    this.t += dt;
    const burst = (this.t % 2.4) < 1.3;
    const a = burst ? Math.sin(this.t * 11) * 0.75 : 0.12;
    this.wings[0].rotation.z = -a;
    this.wings[1].rotation.z = a;
  }
}

/**
 * A snowshoe hare in its winter white: black ear tips and a dark eye are all that give it away on
 * snow, so it is drawn a little larger than life (about 0.55 m long) and bolts with a bounding gait.
 */
export class Hare {
  readonly group = new THREE.Group();
  private readonly body: THREE.Object3D;
  private t = 0;

  constructor() {
    const fur = facet(PAL.white);
    const ink = facet(PAL.dark);
    const b = new THREE.Group();
    const back = gem(0.2, fur, 0, 0.24, -0.04, 1);
    back.scale.set(0.95, 0.85, 1.45);
    const head = gem(0.12, fur, 0, 0.36, 0.26, 1);
    head.scale.set(0.9, 0.95, 1.15);
    const eye = gem(0.025, ink, 0, 0.39, 0.33, 0);
    eye.scale.set(4.6, 1, 1);
    const tail = gem(0.05, fur, 0, 0.27, -0.33, 0);
    b.add(back, head, eye, tail);
    for (const s of [-1, 1]) {
      const ear = gem(0.05, fur, s * 0.05, 0.55, 0.2, 0);
      ear.scale.set(0.7, 2.6, 0.45);
      ear.rotation.set(-0.45, 0, -s * 0.18);
      const tip = gem(0.035, ink, s * 0.065, 0.66, 0.15, 0);
      tip.scale.set(0.8, 1.3, 0.55);
      // the big hind feet the hare is named for
      const foot = gem(0.07, fur, s * 0.12, 0.05, -0.08, 0);
      foot.scale.set(0.7, 0.45, 1.9);
      b.add(ear, tip, foot);
    }
    this.body = bake(b, true);
    this.group.add(this.body);
    this.group.scale.setScalar(1.25);
  }

  /** Crouched (still) or bounding: returns true on the frame a bound lands, for a puff of snow. */
  step(dt: number, running: boolean): boolean {
    if (!running) {
      this.body.position.y = 0;
      this.body.rotation.x = 0;
      return false;
    }
    const before = this.t % 1;
    this.t += dt * 3.2;
    const u = this.t % 1;
    this.body.position.y = Math.sin(u * Math.PI) * 0.35;
    this.body.rotation.x = Math.cos(u * Math.PI) * -0.35;
    return u < before;
  }
}
