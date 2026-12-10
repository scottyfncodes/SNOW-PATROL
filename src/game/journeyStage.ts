import * as THREE from 'three';
import type { Particles } from '../render/fx';
import { FX_KIND } from '../render/fx';
import { Elk, Hare, Raven } from '../render/wildlife';
import { DISTRICTS, PADS } from '../world/places';
import type { Beat, BeatKind, Landmark } from './journey';

// Staging the moments journey.ts picks for the rides between jobs. Everything here is placed from the
// sled's own frame (ahead of you, to one side, over you) so it happens where you are looking, and is
// over in a few seconds; anything that would not read here (an elk crossing a cliff, a sluff with no
// steep slope in view) says so through `can`, and the director draws something else.

/** What staging needs from the game. */
export interface StageHost {
  scene: THREE.Scene;
  /** The view the moments have to land in. */
  camera: THREE.Camera;
  height(x: number, z: number): number;
  slope(x: number, z: number): number;
  particles: Particles;
  sound: {
    bark(dist: number): void;
    howl(dist: number): void;
    caw(dist: number): void;
    gust(strength: number): void;
    rumble(dist: number): void;
  };
  say: {
    radio(who: string, text: string, secs: number): void;
    place(name: string, line: string, secs: number): void;
    toast(text: string, kind: '', secs: number): void;
    /** take the place caption down */
    hush(): void;
  };
}

/** Where you are, every frame: on the sled. */
export interface Rider {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

/** What the game is like right now, for the choice of what can happen. */
export interface StageContext {
  wind: number;
  /** 0 (day) .. 1 (night) */
  night: number;
  /** a person in trouble is on this job (a rescue): no chatter, no jokes */
  rescue: boolean;
  /** the radio is free */
  radioFree: boolean;
  /** Koda is riding with you */
  kodaAboard: boolean;
  lowTier: boolean;
  reducedMotion: boolean;
  /** a line of chatter that fits, or null */
  chatter: { who: string; text: string } | null;
}

/** What the game should do with the camera and Koda this frame. */
export interface StageOut {
  /** lift the camera's aim toward the skyline, 0 to 1 */
  raise: number;
  /** turn the chase camera this far toward something worth seeing (radians, left +) */
  lean: number;
  /** where Koda looks (world point and how far up), or null */
  gaze: { x: number; z: number; up: number; howl?: boolean } | null;
}

const fwd = (h: number) => ({ x: -Math.sin(h), z: -Math.cos(h) });
const right = (h: number) => ({ x: Math.cos(h), z: -Math.sin(h) });
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Rises in `a` seconds, holds, falls over the last `b` of `d`. */
const envelope = (t: number, d: number, a: number, b: number) => Math.max(0, Math.min(1, t / a, (d - t) / b));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Away from the town and the pads: no elk strolling down Main Street, no hare in the yard. */
function wild(x: number, z: number): boolean {
  for (const d of DISTRICTS) if (Math.hypot(x - d.x, z - d.z) < d.r + 70) return false;
  for (const p of PADS) if (Math.hypot(x - p.x, z - p.z) < p.r + 40) return false;
  return true;
}

type Show =
  | { kind: 'elk'; t: number; herd: { elk: Elk; from: THREE.Vector2; to: THREE.Vector2; delay: number }[]; barked: boolean }
  | { kind: 'raven'; t: number; bird: Raven; side: number; cawed: number; last: THREE.Vector3 }
  | { kind: 'hare'; t: number; hare: Hare; x: number; z: number; vx: number; vz: number; zig: number; going: boolean }
  | { kind: 'spindrift'; t: number; along: { x: number; z: number }; at: { x: number; z: number }; wind: { x: number; z: number } }
  | { kind: 'sluff'; t: number; x: number; z: number; dx: number; dz: number; dist: number }
  | { kind: 'koda'; t: number; howl: boolean; side: number; told: boolean }
  | { kind: 'landmark'; t: number; lm: Landmark; said: boolean };

/** How long each lasts, seconds. */
const LENGTH: Record<Show['kind'], number> = { elk: 7, raven: 4.6, hare: 4, spindrift: 3.4, sluff: 5.5, koda: 3, landmark: 5 };
/**
 * A landmark's caption comes down at this point in its moment, on the moment's own clock, as the camera
 * eases back. The HUD counts its own lines in real seconds (a slow frame rate must not cut reading time),
 * so a caption it timed would leave early on a slow phone while the camera was still on the view. Its own
 * timeout is only a backstop.
 */
const CAPTION = 4.2;

export class JourneyStage {
  private shows: Show[] = [];
  private posed: THREE.Object3D[] = [];
  private sluffAt: { x: number; z: number; dx: number; dz: number; dist: number } | null = null;

  constructor(private readonly host: StageHost) {}

  /** Something is on now. */
  get busy(): boolean {
    return this.shows.length > 0;
  }

  /** Could this happen here and now? (Also finds the sluff's slope, for start.) */
  can(k: BeatKind, r: Rider, c: StageContext): boolean {
    const f = fwd(r.heading);
    switch (k) {
      case 'radio':
        return c.radioFree && !c.rescue && !!c.chatter;
      case 'koda':
        return c.kodaAboard;
      case 'raven':
        return c.night < 0.5;
      case 'hare':
        return c.night < 0.7 && wild(r.x + f.x * 14, r.z + f.z * 14);
      case 'elk': {
        if (c.night > 0.6) return false;
        const d = this.elkDistance(r);
        const cx = r.x + f.x * d;
        const cz = r.z + f.z * d;
        if (!wild(cx, cz)) return false;
        // the ground it crosses: no cliff, no ravine
        const rt = right(r.heading);
        for (let i = -4; i <= 4; i++) if (this.host.slope(cx + rt.x * i * 6, cz + rt.z * i * 6) > 0.75) return false;
        // and in the picture, not over the brow of the hill
        return this.inView(cx, this.host.height(cx, cz) + 1.5, cz);
      }
      case 'spindrift':
        return c.wind > 0.2 || r.y > 250;
      case 'sluff':
        this.sluffAt = c.night < 0.6 ? this.findSluff(r) : null;
        return !!this.sluffAt;
    }
  }

  start(b: Beat, r: Rider, c: StageContext) {
    const h = this.host;
    const f = fwd(r.heading);
    const rt = right(r.heading);
    const side = Math.random() < 0.5 ? -1 : 1;
    switch (b.kind) {
      case 'landmark':
        h.say.place(b.landmark.name, b.landmark.line, CAPTION * 3);
        this.shows.push({ kind: 'landmark', t: 0, lm: b.landmark, said: false });
        return;
      case 'radio':
        if (c.chatter) h.say.radio(c.chatter.who, c.chatter.text, 4.5);
        return;
      case 'koda': {
        const howl = c.wind > 0.35 || c.night > 0.5 || c.rescue || Math.random() < 0.45;
        if (howl) h.sound.howl(2);
        this.shows.push({ kind: 'koda', t: 0, howl, side, told: false });
        return;
      }
      case 'elk': {
        const d = this.elkDistance(r);
        const cx = r.x + f.x * d;
        const cz = r.z + f.z * d;
        // a bull, and on the full tier a cow a few lengths behind him
        const herd: Extract<Show, { kind: 'elk' }>['herd'] = [];
        const n = c.lowTier ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const elk = new Elk(i === 0);
          const back = i * 3.5;
          const from = new THREE.Vector2(cx - rt.x * side * (22 + back) + f.x * i * 2, cz - rt.z * side * (22 + back) + f.z * i * 2);
          const to = new THREE.Vector2(cx + rt.x * side * 34 + f.x * i * 2, cz + rt.z * side * 34 + f.z * i * 2);
          h.scene.add(elk.group);
          herd.push({ elk, from, to, delay: i * 0.45 });
        }
        this.shows.push({ kind: 'elk', t: 0, herd, barked: false });
        this.placeElk(this.shows[this.shows.length - 1] as Extract<Show, { kind: 'elk' }>);
        return;
      }
      case 'raven': {
        const bird = new Raven();
        h.scene.add(bird.group);
        this.shows.push({ kind: 'raven', t: 0, bird, side, cawed: 0, last: new THREE.Vector3(r.x, r.y, r.z) });
        return;
      }
      case 'hare': {
        // it sits tight beside the track ahead, then bolts across in front of you and away
        const hare = new Hare();
        const ahead = THREE.MathUtils.clamp(r.speed * 2.3, 20, 38);
        const x = r.x + f.x * ahead + rt.x * side * 5;
        const z = r.z + f.z * ahead + rt.z * side * 5;
        hare.group.position.set(x, h.height(x, z), z);
        hare.group.rotation.y = Math.atan2(-rt.x * side, -rt.z * side);
        h.scene.add(hare.group);
        this.shows.push({ kind: 'hare', t: 0, hare, x, z, vx: -rt.x * side * 9 + f.x * 3, vz: -rt.z * side * 9 + f.z * 3, zig: 0.45, going: false });
        return;
      }
      case 'spindrift': {
        // the gust comes across the road ahead, from the wind's side
        const wind = { x: 0.97, z: 0.25 };
        const l = Math.hypot(wind.x, wind.z);
        wind.x /= l;
        wind.z /= l;
        h.sound.gust(0.5 + c.wind);
        this.shows.push({ kind: 'spindrift', t: 0, along: f, at: { x: r.x + f.x * 26, z: r.z + f.z * 26 }, wind });
        return;
      }
      case 'sluff': {
        const s = this.sluffAt ?? this.findSluff(r);
        if (!s) return;
        h.sound.rumble(s.dist);
        this.shows.push({ kind: 'sluff', t: 0, ...s });
        return;
      }
    }
  }

  update(dt: number, r: Rider, c: StageContext): StageOut {
    const h = this.host;
    const out: StageOut = { lean: 0, raise: 0, gaze: null };
    const f = fwd(r.heading);
    const rt = right(r.heading);
    for (const s of this.shows) {
      s.t += dt;
      const d = LENGTH[s.kind];
      switch (s.kind) {
        case 'landmark': {
          if (!s.said && s.t >= CAPTION) {
            s.said = true;
            h.say.hush();
          }
          if (c.reducedMotion) break;
          const want = wrap(Math.atan2(-(s.lm.look.x - r.x), -(s.lm.look.z - r.z)) - r.heading);
          const k = smooth(envelope(s.t, d, 1.2, 1.4));
          out.lean = THREE.MathUtils.clamp(want, -0.6, 0.6) * k;
          // lift toward a skyline above you (a peak, a bowl); never toward the sky over a view below you
          const up = Math.atan2(h.height(s.lm.look.x, s.lm.look.z) - r.y, Math.hypot(s.lm.look.x - r.x, s.lm.look.z - r.z));
          out.raise = k * THREE.MathUtils.clamp(up / 0.2, 0, 1);
          out.gaze = { x: s.lm.look.x, z: s.lm.look.z, up: 0.25 };
          break;
        }
        case 'koda': {
          if (s.howl) out.gaze = { x: r.x + f.x * 10, z: r.z + f.z * 10, up: s.t < 2.4 ? 0.9 : 0.2, howl: s.t > 0.15 && s.t < 2.3 };
          else {
            // he stiffens and stares off to one side at something only he can smell, sniffs, and lets it go
            const stare = s.t < 1.8;
            out.gaze = { x: r.x + rt.x * s.side * 10 + f.x * 4, z: r.z + rt.z * s.side * 10 + f.z * 4, up: stare ? 0.15 : -0.25 };
            if (!s.told && s.t > 1.9) {
              s.told = true;
              h.say.toast('Koda points... at nothing at all', '', 2);
            }
          }
          break;
        }
        case 'elk': {
          this.placeElk(s, dt);
          const lead = s.herd[0].elk.group.position;
          if (s.t < 4.5) out.gaze = { x: lead.x, z: lead.z, up: 0.1 };
          if (!s.barked && s.t > 0.9) {
            s.barked = true;
            h.sound.bark(2);
          }
          break;
        }
        case 'raven': {
          // over you, from ahead and to one side, gone behind: drawn in the sled's own frame
          const u = Math.min(1, s.t / d);
          const q = (a: number, b: number, cc: number) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * cc;
          const lx = q(s.side * 17, s.side * 1.5, -s.side * 15);
          const lf = q(36, 5, -24);
          const up = q(12, 5.5, 10);
          const x = r.x + rt.x * lx + f.x * lf;
          const z = r.z + rt.z * lx + f.z * lf;
          const y = Math.max(h.height(x, z) + 2.5, r.y + up);
          const vx = x - s.last.x;
          const vz = z - s.last.z;
          s.bird.group.position.set(x, y, z);
          if (vx * vx + vz * vz > 1e-6) s.bird.group.rotation.y = Math.atan2(vx, vz);
          s.bird.group.rotation.z = Math.sin(s.t * 1.3) * 0.25;
          s.last.set(x, y, z);
          s.bird.step(dt);
          const dist = Math.hypot(x - r.x, y - r.y, z - r.z);
          if ((s.cawed === 0 && u > 0.22) || (s.cawed === 1 && u > 0.5)) {
            s.cawed++;
            h.sound.caw(dist);
          }
          out.gaze = { x, z, up: Math.min(1, Math.atan2(y - r.y, Math.hypot(x - r.x, z - r.z))) };
          break;
        }
        case 'hare': {
          const near = Math.hypot(s.x - r.x, s.z - r.z);
          // sits tight until the sled is about a second off, then goes
          if (!s.going && (s.t > 1.6 || near < Math.max(9, r.speed * 1.1))) {
            s.going = true;
            h.sound.bark(2);
          }
          if (s.going) {
            s.zig -= dt;
            if (s.zig <= 0) {
              // a jink: hares zigzag
              s.zig = 0.3 + Math.random() * 0.3;
              const a = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3);
              const c0 = Math.cos(a);
              const s0 = Math.sin(a);
              [s.vx, s.vz] = [s.vx * c0 - s.vz * s0, s.vx * s0 + s.vz * c0];
            }
            s.x += s.vx * dt;
            s.z += s.vz * dt;
            s.hare.group.rotation.y = Math.atan2(s.vx, s.vz);
          }
          const y = h.height(s.x, s.z);
          s.hare.group.position.set(s.x, y, s.z);
          // each landing kicks up a little snow: on white, that is what you see
          if (s.hare.step(dt, s.going))
            for (let i = 0; i < 4; i++)
              h.particles.emit(s.x, y + 0.1, s.z, (Math.random() - 0.5) * 1.5 - s.vx * 0.1, 0.8 + Math.random(), (Math.random() - 0.5) * 1.5 - s.vz * 0.1, {
                life: 0.9,
                size: 0.7 + Math.random() * 0.5,
                grow: 1.8,
                alpha: 0.5,
                drag: 1.2,
                rise: 0,
                kind: FX_KIND.powder,
              });
          out.gaze = { x: s.x, z: s.z, up: -0.1 };
          break;
        }
        case 'spindrift': {
          // a sheet of snow lifted off the ground, streaming across the road ahead as you drive into it
          const k = envelope(s.t, d, 0.5, 1.2);
          const n = Math.round((c.lowTier ? 26 : 50) * dt * 10 * k);
          for (let i = 0; i < n; i++) {
            const along = (Math.random() - 0.5) * 50;
            const ahead = (Math.random() - 0.2) * 24;
            // across the road: start on the upwind side of it
            const x = s.at.x + s.along.x * ahead - s.wind.x * 14 + -s.wind.z * along;
            const z = s.at.z + s.along.z * ahead - s.wind.z * 14 + s.wind.x * along;
            const v = 9 + Math.random() * 6;
            h.particles.emit(x, h.height(x, z) + 0.2 + Math.random() * 1.2, z, s.wind.x * v, 0.4 + Math.random() * 0.9, s.wind.z * v, {
              life: 1.8 + Math.random() * 1.2,
              size: 2 + Math.random() * 2.5,
              grow: 2.2,
              alpha: 0.32,
              drag: 0.35,
              rise: 0.05,
              kind: FX_KIND.powder,
            });
          }
          break;
        }
        case 'sluff': {
          // the head of the slide runs down the fall line, boiling a cloud behind it
          const run = Math.min(s.t, 3.8);
          const x = s.x + s.dx * run * 9;
          const z = s.z + s.dz * run * 9;
          if (s.t < 4) {
            const n = Math.round((c.lowTier ? 14 : 26) * dt * 10);
            const y = h.height(x, z);
            // far off, a bigger cloud, so it reads as the same size of slide at any distance
            const big = Math.max(1, s.dist / 110);
            for (let i = 0; i < n; i++)
              h.particles.emit(x + (Math.random() - 0.5) * 10, y + Math.random() * 3, z + (Math.random() - 0.5) * 10, s.dx * 7 + (Math.random() - 0.5) * 3, 2 + Math.random() * 4, s.dz * 7 + (Math.random() - 0.5) * 3, {
                life: 3 + Math.random() * 2,
                size: (6 + Math.random() * 7) * big,
                grow: 2.6,
                alpha: 0.55,
                drag: 0.5,
                rise: 0.25,
                kind: FX_KIND.powder,
              });
          }
          if (s.t > 0.6 && s.t < 4.5) out.gaze = { x, z, up: 0.35 };
          break;
        }
      }
    }
    // done ones go
    this.shows = this.shows.filter((s) => {
      if (s.t < LENGTH[s.kind]) return true;
      this.remove(s);
      return false;
    });
    return out;
  }

  /**
   * The game needs you now: what speaks or steers (a landmark's caption and camera, Koda's toast)
   * stops at once; an animal already running finishes its run, as it would.
   */
  hush() {
    const had = this.shows.length;
    this.shows = this.shows.filter((s) => s.kind !== 'landmark' && s.kind !== 'koda');
    if (this.shows.length !== had) this.host.say.hush();
  }

  /** QA and the art bible: the bull, the cow, the hare and the raven in a row across yaw's right, side-on. */
  lineup(x: number, z: number, yaw: number) {
    this.clear();
    const rt = right(yaw);
    const put = (o: THREE.Object3D, along: number, up = 0) => {
      const px = x + rt.x * along;
      const pz = z + rt.z * along;
      o.position.set(px, this.host.height(px, pz) + up, pz);
      o.rotation.y = yaw + Math.PI * 0.6;
      this.host.scene.add(o);
      this.posed.push(o);
    };
    put(new Elk(true).group, -3.4);
    put(new Hare().group, -1.3);
    put(new Elk(false).group, 3.1);
    // ravens ride elk: one perched on the bull's back, wings folded
    const raven = new Raven();
    raven.perch();
    put(raven.group, -3.4, 1.6);
  }

  /** Everything off the stage (a new patrol, leaving the sled for good). */
  clear() {
    if (this.shows.some((s) => s.kind === 'landmark' && !s.said)) this.host.say.hush();
    for (const s of this.shows) this.remove(s);
    this.shows = [];
    for (const o of this.posed) this.host.scene.remove(o);
    this.posed = [];
  }

  private remove(s: Show) {
    if (s.kind === 'elk') for (const e of s.herd) this.host.scene.remove(e.elk.group);
    else if (s.kind === 'raven') this.host.scene.remove(s.bird.group);
    else if (s.kind === 'hare') this.host.scene.remove(s.hare.group);
  }

  /** Far enough ahead that the herd is across before you get there. */
  private elkDistance(r: Rider) {
    return THREE.MathUtils.clamp(r.speed * 3.2, 34, 58);
  }

  private placeElk(s: Extract<Show, { kind: 'elk' }>, dt = 0) {
    const run = 9.5;
    for (const e of s.herd) {
      const len = e.from.distanceTo(e.to);
      const t = Math.max(0, s.t - e.delay);
      const u = Math.min(1, (t * run) / len);
      const x = e.from.x + (e.to.x - e.from.x) * u;
      const z = e.from.y + (e.to.y - e.from.y) * u;
      e.elk.group.position.set(x, this.host.height(x, z), z);
      e.elk.group.rotation.y = Math.atan2(e.to.x - e.from.x, e.to.y - e.from.y);
      e.elk.step(dt, u < 1 ? run : 0);
    }
  }

  /** On screen (clear of the HUD's edges) and not behind a ridge. */
  private inView(x: number, y: number, z: number): boolean {
    const cam = this.host.camera;
    const v = new THREE.Vector3(x, y, z).project(cam);
    if (v.z > 1 || Math.abs(v.x) > 0.82 || v.y < -0.3 || v.y > 0.8) return false;
    const o = cam.getWorldPosition(new THREE.Vector3());
    for (let i = 1; i < 24; i++) {
      const u = i / 24;
      const px = o.x + (x - o.x) * u;
      const pz = o.z + (z - o.z) * u;
      if (this.host.height(px, pz) > o.y + (y - o.y) * u + 1.5) return false;
    }
    return true;
  }

  /** A steep slope above you that the camera can see, 90-340 m off, whose run stays in view. */
  private findSluff(r: Rider): { x: number; z: number; dx: number; dz: number; dist: number } | null {
    let best: { x: number; z: number; dx: number; dz: number; dist: number } | null = null;
    let bestSlope = 0.62;
    const h = this.host;
    for (const dist of [90, 130, 170, 220, 280, 340])
      for (let a = -0.9; a <= 0.91; a += 0.15) {
        const yaw = r.heading + a;
        const x = r.x - Math.sin(yaw) * dist;
        const z = r.z - Math.cos(yaw) * dist;
        const sl = h.slope(x, z);
        const y = h.height(x, z);
        if (sl <= bestSlope || y < r.y + 12) continue;
        // the fall line: downhill from here
        const e = 2;
        const gx = h.height(x + e, z) - h.height(x - e, z);
        const gz = h.height(x, z + e) - h.height(x, z - e);
        const l = Math.hypot(gx, gz) || 1;
        const dx = -gx / l;
        const dz = -gz / l;
        // the head of the slide and where it stops both have to be seen
        const ex = x + dx * 34;
        const ez = z + dz * 34;
        if (!this.inView(x, y + 3, z) || !this.inView(ex, h.height(ex, ez) + 3, ez)) continue;
        bestSlope = sl;
        best = { x, z, dx, dz, dist };
      }
    return best;
  }
}
