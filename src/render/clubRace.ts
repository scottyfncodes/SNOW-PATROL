import * as THREE from 'three';
import { glideSpeed } from '../actors/glide';
import { CLUB, ClubRace, FORERUNNER, GATE_HALF, type Gate, type Racer } from '../actors/racers';
import { pathDistance } from '../sim/geom';
import type { Colliders } from '../world/colliders';
import { runLine } from '../world/raceway';
import type { Terrain } from '../world/terrain';
import { PatrollerMesh, WAVE } from './characterMesh';
import type { Particles, Tracks } from './fx';
import { box, cyl, PAL } from './kit';
import { BEANIE, MIA_JACKET } from './skiSchool';
import { SkiSpray } from './skiSpray';

/**
 * Race day on the Tannberg: the gates stand where you planted them, for the rest of the day, and the club
 * comes down through them. Mia from the ski school forerunning, then three racers a few seconds apart,
 * pulling up under the finish to watch the next one in.
 */

const BLUE = 0x2f5f9e;

/** One side of a race gate: a panel between two short poles, red or blue. */
export function racePanel(red: boolean): THREE.Group {
  const g = new THREE.Group();
  const col = red ? PAL.red : BLUE;
  g.add(cyl(0.035, 0.035, 2.1, 5, col, -0.42, 0.95, 0), cyl(0.035, 0.035, 2.1, 5, col, 0.42, 0.95, 0), box(0.8, 0.55, 0.03, col, 0, 1.45, 0), box(0.8, 0.1, 0.035, 0xf3efe6, 0, 1.45, 0));
  return g;
}

/** the club's race suits and their skis */
const SUITS: Record<string, { jacket: number; trim: number; hat: number; hair: number; skis: number }> = {
  Oskar: { jacket: PAL.yellow, trim: 0x23313d, hat: 0x23313d, hair: 0x6b4a2c, skis: 0x23313d },
  Frida: { jacket: BLUE, trim: 0xf3efe6, hat: PAL.red, hair: 0xb98a4a, skis: PAL.red },
  Ingrid: { jacket: PAL.green, trim: 0xf2c230, hat: 0xf3efe6, hair: 0x2f2622, skis: 0xf2c230 },
};

interface Figure {
  r: Racer;
  m: PatrollerMesh;
  spray: SkiSpray;
  waved: boolean;
}

export class RaceDay {
  readonly group = new THREE.Group();
  gates: Gate[] = [];
  race: ClubRace | null = null;
  private panels: { g: THREE.Group; i: number; side: number; shake: number }[] = [];
  private figures: Figure[] = [];
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly n = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();

  constructor(private readonly t: Terrain, private readonly fx: Particles, private readonly tracks: Tracks) {}

  /** The gates standing on the run (saved with the day). */
  setGates(gates: readonly Gate[]) {
    for (let i = this.gates.length; i < gates.length; i++) this.plant(gates[i], i);
    if (gates.length < this.gates.length) {
      this.group.clear();
      this.panels = [];
      this.figures = [];
      this.race = null;
      this.gates = [];
      if (gates.length) this.setGates(gates);
      return;
    }
    this.gates = gates.map((g) => ({ x: g.x, z: g.z }));
  }

  private plant(at: Gate, i: number) {
    const h = pathDistance(runLine('piste'), at.x, at.z);
    for (const side of [-1, 1]) {
      const x = at.x + h.tz * GATE_HALF * side;
      const z = at.z - h.tx * GATE_HALF * side;
      const g = racePanel(i % 2 === 0);
      g.position.set(x, this.t.height(x, z), z);
      g.rotation.y = Math.atan2(h.tx, h.tz);
      this.group.add(g);
      // a fresh gate quivers in the snow
      this.panels.push({ g, i, side, shake: 1 });
    }
  }

  /** The club turns up. `mia`: she has been out with the patrol before, and gets to open the course. */
  start(seed: number, model: THREE.Object3D | undefined, mia: boolean, low: boolean) {
    this.clearField();
    const field = [...(mia ? [FORERUNNER] : []), ...(low ? CLUB.slice(1) : CLUB)];
    this.race = new ClubRace(this.t, this.gates, seed, field);
    for (const r of this.race.racers) {
      const suit = SUITS[r.name];
      const m = new PatrollerMesh(true, { hair: suit?.hair ?? 0x5a3a26, long: r.name !== 'Oskar' });
      m.useModel(model);
      if (suit) m.setLook(suit.jacket, suit.trim, 'hat-helmet', suit.hat, suit.trim, 0xf2a33a, suit.skis);
      else m.setLook(MIA_JACKET, 0xf3efe6, 'hat-beanie', BEANIE, 0xf3efe6, 0x222222, BEANIE);
      m.setChild(!!r.kid);
      m.group.scale.setScalar(r.kid ? 0.72 : 1);
      m.setSkis(true);
      this.group.add(m.group);
      this.figures.push({ r, m, spray: new SkiSpray(this.fx), waved: false });
    }
  }

  private clearField() {
    for (const f of this.figures) this.group.remove(f.m.group);
    this.figures = [];
    this.race = null;
  }

  /** One frame: ski them, draw them. `you` is where you are; `amount` scales the snow they throw. */
  update(dt: number, solid: Colliders, you: { x: number; z: number }, onSnow: boolean, amount: number) {
    for (const p of this.panels) {
      p.shake *= Math.exp(-dt * 3.2);
      p.g.rotation.z = p.shake > 0.01 ? Math.sin(p.shake * 40) * p.shake * 0.16 : 0;
    }
    if (!this.race) return [];
    const ev = this.race.step(dt, solid, onSnow ? you : null);
    for (const f of this.figures) this.draw(f, dt, you, amount);
    // home for the coffee once it is all over and you have gone
    if (this.race.done && this.figures.every((f) => Math.hypot(f.r.g.x - you.x, f.r.g.z - you.z) > 170)) this.clearField();
    return ev;
  }

  private draw(f: Figure, dt: number, you: { x: number; z: number }, amount: number) {
    const { r, m } = f;
    const g = r.g;
    const near = Math.hypot(g.x - you.x, g.z - you.z);
    m.group.visible = r.state !== 'wait' || near < 200;
    if (!m.group.visible) return;
    const v = glideSpeed(g);
    const n = this.t.normal(g.x, g.z);
    this.n.set(n.x, n.y, n.z);
    if (v < 0.5) this.n.copy(this.up);
    m.group.position.set(g.x, g.y + 0.03, g.z);
    const parked = r.state === 'down' && v < 0.5;
    // down and stopped: turned to look back up the hill for the next one, or at you
    if (parked) {
      const at = near < 9 ? you : this.gates[this.gates.length - 1];
      let a = Math.atan2(-(at.x - g.x), -(at.z - g.z)) - g.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      g.yaw += a * Math.min(1, dt * 2);
      if (near < 9 && !f.waved) {
        f.waved = true;
        m.wave = WAVE;
      }
    }
    m.group.quaternion.setFromUnitVectors(this.up, this.n).multiply(this.q.setFromAxisAngle(this.up, g.yaw - r.k.skidSide * r.k.skid * 1.4));
    const sk = m.ski;
    sk.air = g.airborne;
    sk.tuck = r.k.tuck;
    sk.skate = r.k.skate;
    sk.stop = r.k.skid * r.k.skidSide;
    sk.turn = r.k.edge;
    m.animate(parked ? 'idle' : 'ski', g.x + g.z, v, g.lean, dt);
    if (r.state === 'wait' || parked) return;
    if (!g.airborne && v > 0.6) {
      const smear = Math.min(1, g.slip * 0.09 + r.k.skid);
      for (const s of [-1, 1]) this.tracks.add(`${r.name}${s}`, g.x, g.z, -Math.sin(g.yaw), -Math.cos(g.yaw), 0.08 + smear * 0.25, 0.17 * s, 0.5, Math.max(0.8, v * 0.06));
    } else for (const s of [-1, 1]) this.tracks.lift(`${r.name}${s}`);
    if (near < 110) f.spray.step(dt, g, r.k, amount * (r.kid ? 0.4 : 0.8));
    // a gate brushed at speed rattles after they have gone
    for (const p of this.panels) if (p.shake < 0.4 && Math.hypot(p.g.position.x - g.x, p.g.position.z - g.z) < 1.7) p.shake = 1;
  }

  /** (QA) who is where. */
  get field() {
    return this.figures.map((f) => ({ name: f.r.name, state: f.r.state, t: f.r.t, x: f.r.g.x, z: f.r.g.z, gates: f.r.took }));
  }
}
