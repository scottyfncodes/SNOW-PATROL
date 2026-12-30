import * as THREE from 'three';
import type { Terrain } from '../world/terrain';

export type CamMode = 'foot' | 'sled' | 'skis' | 'heli' | 'indoor' | 'watch';

/**
 * `ahead`: how far past the character the camera aims, as a share of its distance. Aiming past
 * you rather than at you puts you in the lower third and shows the ground you are heading into.
 * `portrait`: how much further back the camera sits on a tall, narrow phone screen.
 */
// Character Evolution, the phone camera: on a phone held upright the view is taller (see rig.ts), so the
// camera no longer needs to back so far away to see round you. It sits closer (portrait 0.3 -> 0.1 on
// foot), aims less far past you (`aheadPortrait`), and so frames you a little above the lower third,
// about a fifth of the screen tall, with Koda at your heel and the ground ahead still in view.
export const PROFILE: Record<CamMode, { dist: number; pitch: number; lift: number; follow: number; ahead: number; portrait: number; aheadPortrait?: number }> = {
  foot: { dist: 5.6, pitch: 0.3, lift: 1.5, follow: 0.6, ahead: 0.32, portrait: 0.1, aheadPortrait: 0.24 },
  sled: { dist: 8.6, pitch: 0.26, lift: 1.6, follow: 3.2, ahead: 0.5, portrait: 0.16, aheadPortrait: 0.42 },
  skis: { dist: 6.6, pitch: 0.2, lift: 1.25, follow: 5, ahead: 0.3, portrait: 0.1, aheadPortrait: 0.36 },
  heli: { dist: 19, pitch: 0.36, lift: 2.5, follow: 1.4, ahead: 0.4, portrait: 0.4 },
  indoor: { dist: 9.5, pitch: 0.95, lift: 0.8, follow: 0, ahead: 0, portrait: 0.15 },
  watch: { dist: 115, pitch: 0.2, lift: 4, follow: 0, ahead: 0, portrait: 0.35 },
};

/**
 * The third-person camera: orbits the character, follows vehicles from behind, keeps above the
 * snow and pulls in rather than looking through a hillside. Drag to look; let go and it settles
 * back behind you when you are moving.
 */
export class FollowCamera {
  yaw = 0;
  pitch = 0.3;
  dist = 6.2;
  mode: CamMode = 'foot';
  private target = new THREE.Vector3();
  private idle = 10;
  private recover = 0;
  private shake = 0;
  private readonly tmp = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private ahead = 0;
  /** 0 on a landscape screen, 1 on a tall phone held upright */
  portrait = 0;
  /** the weather's wind 0..1: a little buffet on an exposed mountain */
  wind = 0;
  /** the player asked for reduced motion: no handheld breathing or wind buffet, a quarter of the shake */
  reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** how strong a shake can get (1, or 0.25 with reduced motion) */
  get shakeScale() {
    return this.reduced ? 0.25 : 1;
  }
  private clock = 0;
  /** QA: a fixed distance (null: the profile's own) */
  hold: number | null = null;

  constructor(private cam: THREE.PerspectiveCamera, private terrain: Terrain) {}

  setMode(m: CamMode) {
    if (m === this.mode) return;
    const was = this.mode;
    this.mode = m;
    if (m === 'indoor') this.pitch = PROFILE.indoor.pitch;
    if (m === 'heli') this.pitch = Math.max(this.pitch, 0.3);
    // out of the lodge (or off the avalanche view): ease back to an over-the-shoulder view instead
    // of staying on the steep indoor angle until you happen to walk somewhere
    if (was === 'indoor' || was === 'watch') this.recover = 1.4;
  }

  kick(amount: number) {
    this.shake = Math.max(this.shake, amount * this.shakeScale);
  }

  /** Turn by a look drag (pixels). */
  look(dx: number, dy: number, sens: number, invert: boolean) {
    if (dx === 0 && dy === 0) return;
    this.idle = 0;
    this.yaw -= dx * 0.0062 * sens;
    const min = this.mode === 'indoor' ? 0.55 : -0.15;
    const max = this.mode === 'indoor' ? 1.25 : 1.2;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0045 * sens * (invert ? -1 : 1), min, max);
  }

  /**
   * Follow `pos`. `heading`: the way the character or vehicle faces; `speed` m/s.
   */
  /**
   * Turn the following camera this far from straight behind (radians, left +): a view on the way that
   * is worth a glance (journey.ts). Follows only while nobody is steering the camera by hand.
   */
  lean = 0;
  /** Lift the aim toward the skyline (0 to 1) with the lean: a landmark is up there, not on the road. */
  raise = 0;
  private raised = 0;
  /** on skis: how steeply the slope falls away the way you face (sine, 0 on the flat), and the lean of the turn (-1..1) */
  fall = 0;
  bank = 0;
  /** up on a chairlift: beside the cable, the hill going by below and the line ahead */
  aloft = false;
  private tilt = 0;
  /** on foot, with a bank behind you: how far the camera has climbed to see over it; climbing one, how far it has
   * come down to look up it (radians, negative) */
  private over = 0;
  private roll = 0;

  update(dt: number, pos: THREE.Vector3, heading: number, speed: number) {
    const p = PROFILE[this.mode];
    this.idle += dt;
    // looking down a run: the camera tips with most of the slope, so it stays over the snow behind you and
    // sees where you are going
    this.tilt += (Math.asin(THREE.MathUtils.clamp(this.fall, -0.6, 0.8)) * 0.8 - this.tilt) * Math.min(1, dt * 3);
    const level = p.pitch + this.tilt;
    // settle behind the heading when moving and not being steered by hand
    if (this.aloft) {
      if (this.idle > 1.6) {
        let d = heading + 0.42 - this.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.yaw += d * Math.min(1, dt * 2.5);
        this.pitch += (0.06 - this.pitch) * Math.min(1, dt * 2.5);
      }
    } else if (p.follow > 0 && this.idle > 1.6 && speed > 1.2) {
      let d = heading + this.lean - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const k = Math.min(1, dt * p.follow * Math.min(1, speed / 8));
      this.yaw += d * k;
      this.pitch += (level - this.pitch) * k * 0.5;
    }
    if (this.recover > 0) {
      this.recover -= dt;
      if (this.idle > 0.3) this.pitch += (level - this.pitch) * Math.min(1, dt * 3.5);
    }
    // vehicles and a running patroller pull the camera back a little: more ground ahead at speed
    const pull = this.mode === 'sled' ? Math.min(0.25, speed / 120) : this.mode === 'foot' ? Math.min(0.14, Math.max(0, speed - 2.2) * 0.04) : this.mode === 'skis' ? -0.2 * THREE.MathUtils.smoothstep(speed, 9, 32) : 0;
    const wantDist = p.dist * (1 + p.portrait * this.portrait) * (1 + pull);
    // out gently as you speed up, back in a little quicker when you stop
    this.dist += (wantDist - this.dist) * Math.min(1, dt * (this.mode !== 'foot' ? 3 : wantDist > this.dist ? 1.6 : 2.6));
    if (this.hold !== null) this.dist = this.hold;
    // target: smoothed, a little ahead of fast vehicles
    const lead = this.mode === 'sled' || this.mode === 'skis' ? Math.min(3, speed * 0.12) : 0;
    this.tmp.set(pos.x - Math.sin(heading) * lead, pos.y + p.lift, pos.z - Math.cos(heading) * lead);
    if (this.target.lengthSq() === 0 || this.target.distanceToSquared(this.tmp) > 400) this.target.copy(this.tmp);
    this.target.lerp(this.tmp, this.aloft ? 1 : Math.min(1, dt * (this.mode === 'heli' ? 6 : 12)));
    // pull in rather than sit inside a slope
    let dist = this.dist;
    // walking down a bank, climb over the snow behind you first: closing in on the back of a coat hides
    // the dog you are following
    let need = 0;
    if (this.mode === 'foot') {
      for (let i = 2; i <= 6; i++) {
        const r = (Math.cos(this.pitch) * dist * i) / 6;
        const bank = this.terrain.height(this.target.x + Math.sin(this.yaw) * r, this.target.z + Math.cos(this.yaw) * r) + 1 - this.target.y;
        need = Math.max(need, Math.atan2(bank, r) - this.pitch);
      }
      if (need === 0) {
        const up = this.terrain.height(this.target.x - Math.sin(this.yaw) * 6, this.target.z - Math.cos(this.yaw) * 6) - this.terrain.height(this.target.x, this.target.z);
        need = -Math.min(0.34, Math.max(0, Math.atan2(up, 6)) * 0.75);
      }
    }
    this.over += (Math.min(0.6, need) - this.over) * Math.min(1, dt * (need > this.over && need > 0 ? 5 : 1.6));
    const cp = Math.cos(this.pitch + this.over);
    const sp = Math.sin(this.pitch + this.over);
    for (let i = 0; i < 6; i++) {
      const f = (i + 1) / 6;
      const x = this.target.x + Math.sin(this.yaw) * cp * dist * f;
      const z = this.target.z + Math.cos(this.yaw) * cp * dist * f;
      const y = this.target.y + sp * dist * f;
      if (this.mode !== 'indoor' && this.terrain.height(x, z) + 0.8 > y) {
        dist = Math.max(2.5, dist * f * 0.95);
        break;
      }
    }
    const cx = this.target.x + Math.sin(this.yaw) * cp * dist;
    const cz = this.target.z + Math.cos(this.yaw) * cp * dist;
    let cy = this.target.y + sp * dist;
    cy = Math.max(cy, this.terrain.height(cx, cz) + 1.0);
    this.cam.position.set(cx, cy, cz);
    // a held camera: on foot it breathes, slow and barely there, more when you stand still, and the
    // wind nudges it on an exposed day. Never enough to fight the controls.
    this.clock += dt;
    if (this.mode === 'foot' && !this.reduced) {
      const t = this.clock;
      const still = 1 - Math.min(1, speed / 3);
      const a = 0.035 * (0.4 + 0.6 * still) + this.wind * 0.03;
      this.cam.position.x += (Math.sin(t * 0.37) + Math.sin(t * 0.91 + 1.3) * 0.5) * a;
      this.cam.position.y += (Math.sin(t * 0.53 + 0.7) + Math.sin(t * 1.37) * 0.3) * a * 0.8;
      this.cam.position.z += Math.sin(t * 0.29 + 2.1) * a * 0.6;
      if (this.wind > 0.5) {
        const b = (this.wind - 0.5) * 0.05;
        this.cam.position.x += Math.sin(t * 7.3) * Math.sin(t * 2.1) * b;
        this.cam.position.y += Math.sin(t * 6.1 + 1) * Math.sin(t * 1.7) * b * 0.6;
      }
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.5);
      const s = this.shake * 0.4;
      this.cam.position.x += (Math.random() - 0.5) * s;
      this.cam.position.y += (Math.random() - 0.5) * s;
    }
    // aim a little past the character, along the way the camera looks
    const ahead = p.aheadPortrait !== undefined ? THREE.MathUtils.lerp(p.ahead, p.aheadPortrait, this.portrait) : p.ahead * (1 + this.portrait * 0.25);
    this.ahead += (ahead - this.ahead) * Math.min(1, dt * 4);
    const reach = this.ahead * dist;
    this.aim.set(this.target.x - Math.sin(this.yaw) * reach, this.target.y, this.target.z - Math.cos(this.yaw) * reach);
    // over a crest the ground ahead falls away: never aim below the character's own feet
    this.aim.y = this.aloft ? this.target.y : Math.max(this.target.y - p.lift, Math.min(this.target.y, this.terrain.height(this.aim.x, this.aim.z) + p.lift));
    this.raised += (this.raise - this.raised) * Math.min(1, dt * 2.5);
    this.aim.y += this.raised * dist * 0.3;
    this.cam.lookAt(this.aim);
    // leaning into the turn with you, a few degrees
    this.roll += ((this.reduced ? 0 : this.bank * 0.085 * Math.min(1, speed / 14)) - this.roll) * Math.min(1, dt * 5);
    if (Math.abs(this.roll) > 1e-4) this.cam.rotateZ(-this.roll);
  }

  /** The camera's ground-plane forward, for camera-relative movement. */
  forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  snapBehind(heading: number) {
    this.yaw = heading;
    this.idle = 10;
    this.target.set(0, 0, 0);
  }
}
