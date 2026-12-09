import * as THREE from 'three';
import { bake, cyl, facet, gem, PAL } from './kit';

// The valley's animals for the rides between jobs (journey.ts decides when): an elk crossing the road,
// a raven sweeping over the sled. Built the way the people and Koda are, from faceted gems and
// cylinders in the kit's colours (through grade(), so they sit in the world's light like everything
// else), and baked so each draws in a handful of calls: a body, and the parts that move.
//
// Both face +z (rotation.y = atan2(vx, vz) points them along their velocity), like the hare.

const leg = (upper: number, lower: number, len: number, hoof: number) => {
  const g = new THREE.Group();
  const top = cyl(upper, upper * 0.75, len * 0.5, 6, facet(PAL.logDark), 0, -len * 0.25, 0);
  const shin = cyl(lower, lower * 0.85, len * 0.5, 6, facet(PAL.logDark), 0, -len * 0.75, 0);
  const foot = cyl(lower * 1.1, lower * 1.2, 0.08, 6, facet(hoof), 0, -len + 0.04, 0);
  g.add(top, shin, foot);
  const pivot = new THREE.Group();
  pivot.add(bake(g, true));
  return pivot;
};

/** An elk: a bull with a full rack, or a cow. Shoulder about 1.45 m (a bull), 2.2 m nose to tail. */
export class Elk {
  readonly group = new THREE.Group();
  private readonly legs: { pivot: THREE.Object3D; front: boolean; side: number }[] = [];
  private readonly body: THREE.Object3D;
  private phase = Math.random() * 6;

  constructor(bull = true) {
    const coat = facet(PAL.log);
    const dark = facet(PAL.logDark);
    const pale = facet(PAL.logLight);
    const horn = facet(PAL.wood);
    const b = new THREE.Group();
    // barrel, the pale rump, the shaggy dark neck and mane, the long head
    const barrel = gem(0.5, coat, 0, 1.15, 0, 1);
    barrel.scale.set(0.72, 0.78, 1.55);
    const rump = gem(0.38, pale, 0, 1.18, -0.62, 1);
    rump.scale.set(0.92, 0.88, 0.62);
    const neck = cyl(0.19, 0.3, 0.8, 7, dark, 0, 1.52, 0.66);
    neck.rotation.x = 0.75;
    const mane = gem(0.28, dark, 0, 1.36, 0.5, 1);
    mane.scale.set(0.9, 1.1, 1.1);
    const head = gem(0.2, dark, 0, 1.86, 1.02, 1);
    head.scale.set(0.78, 0.82, 1.55);
    head.rotation.x = 0.35;
    const nose = gem(0.1, facet(PAL.dark), 0, 1.76, 1.3, 0);
    b.add(barrel, rump, neck, mane, head, nose);
    for (const s of [-1, 1]) {
      const ear = gem(0.07, coat, s * 0.13, 2.02, 0.9, 0);
      ear.scale.set(0.6, 1.4, 0.5);
      ear.rotation.z = -s * 0.6;
      b.add(ear);
      if (bull) {
        // the rack: a main beam sweeping back and out, four tines off its front
        const beam = new THREE.Group();
        beam.position.set(s * 0.1, 2.0, 0.92);
        beam.rotation.set(-0.85, 0, -s * 0.5);
        beam.add(cyl(0.028, 0.045, 1.0, 5, horn, 0, 0.5, 0));
        for (let i = 0; i < 4; i++) {
          const tine = cyl(0.016, 0.026, 0.3 - i * 0.03, 4, horn, 0, 0.22 + i * 0.22, 0.12);
          tine.rotation.x = 0.9;
          beam.add(tine);
        }
        b.add(beam);
      }
    }
    const tail = gem(0.08, pale, 0, 1.3, -0.84, 0);
    b.add(tail);
    this.body = bake(b, true);
    this.group.add(this.body);
    for (const [front, z] of [
      [true, 0.5],
      [false, -0.55],
    ] as const)
      for (const side of [-1, 1]) {
        const p = leg(0.09, 0.05, 1.0, PAL.dark);
        p.position.set(side * 0.21, 1.02, z);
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
