import type { Glider } from '../actors/glide';
import type { SkiState } from '../actors/ski';
import { FX_KIND, type Particles } from './fx';

/**
 * Snow off the skis. A carve throws a fan of grains off the outside ski, low and out over the edge and back;
 * a hockey stop throws a wall of it the way you were going; powder boils up round the shins. Most of it is
 * grains (you see the skier through them) with a little fine mist hanging behind. Rates are per second, so a
 * slow phone and a fast one throw the same snow.
 */
export class SkiSpray {
  private grains = 0;
  private mist = 0;

  constructor(private readonly fx: Particles) {}

  step(dt: number, s: Glider, k: SkiState, amount: number) {
    const sp = Math.hypot(s.vx, s.vz);
    if (s.airborne || s.surface === 'ice' || sp < 2) {
      this.grains = this.mist = 0;
      return;
    }
    const soft = s.surface === 'packed' ? 0 : 1;
    const fast = Math.min(1, sp / 16);
    const carve = Math.min(1, Math.abs(k.gees) / 1.5) * fast;
    const skid = Math.min(1, s.slip / 8 + k.skid) * Math.min(1, sp / 6);
    const hard = Math.min(1, carve + skid);
    this.grains += dt * amount * (carve * 150 + skid * 230 + k.skid * fast * 260 + soft * fast * 70 + fast * 12);
    this.mist += dt * amount * (hard * 16 + k.skid * fast * 44 + soft * fast * 12 + (sp > 22 ? 5 : 0));

    const fx = -Math.sin(s.yaw);
    const fz = -Math.cos(s.yaw);
    // the outside of the turn: away from the way it bends; in a stop, the way you were sliding
    const out = -(Math.sign(k.gees) || 1);
    const stop = k.skid > 0.25;
    let ox = -fz * out;
    let oz = fx * out;
    if (stop || s.slip > 3) {
      ox = s.vx / sp;
      oz = s.vz / sp;
    }
    for (; this.grains >= 1; this.grains--) {
      const along = (Math.random() - 0.75) * 1.5;
      const side = 0.12 + Math.random() * 0.22;
      const r = Math.random();
      const throwOut = (1.2 + hard * 5.5) * (0.35 + r * 0.9);
      // (in a stop the skis lie across the slide, so the wall is as wide as they are long, and it flies on
      // ahead while you slow down behind it)
      const wide = k.skid * (Math.random() - 0.5) * 2.2;
      const x = s.x + fx * along * (1 - k.skid) + ox * (side + k.skid * 0.3) - oz * wide;
      const z = s.z + fz * along * (1 - k.skid) + oz * (side + k.skid * 0.3) + ox * wide;
      const carry = 0.3 + 0.25 * r + k.skid * 0.36;
      this.fx.emit(
        x,
        s.y + 0.06 + (s.vy / sp) * along,
        z,
        s.vx * carry + ox * throwOut - oz * wide * 1.3 + (Math.random() - 0.5) * 1.4,
        Math.max(-4, s.vy * 0.4) + 0.7 + hard * (3.4 + k.skid * fast * 2.4) * Math.random() + soft * 1.1,
        s.vz * carry + oz * throwOut + ox * wide * 1.3 + (Math.random() - 0.5) * 1.4,
        { life: 0.42 + Math.random() * 0.4, size: 0.3 + hard * (0.36 + k.skid * 0.4) * Math.random() + soft * 0.12, grow: 1.5, alpha: 0.95, drag: 1.3, rise: -9.5, kind: FX_KIND.grain },
      );
    }
    for (; this.mist >= 1; this.mist--)
{
      // (off the tails in a turn; along the whole length of the skis in a stop, and carried with them)
      const back = 1.2 * (1 - k.skid);
      const ahead = 0.5 + k.skid * 1.3;
      const wide = k.skid * (Math.random() - 0.5) * 2.4;
      const carry = 0.22 + k.skid * 0.52;
      this.fx.emit(s.x - fx * back + ox * ahead - oz * wide, s.y + 0.15, s.z - fz * back + oz * ahead + ox * wide, s.vx * carry + ox * hard * 2.4 + (Math.random() - 0.5), 0.5 + hard * 0.9 + k.skid * 1.6 * Math.random(), s.vz * carry + oz * hard * 2.4 + (Math.random() - 0.5), {
        life: 0.7 + Math.random() * 0.6,
        size: 0.5 + hard * 0.5,
        grow: 2.6,
        alpha: 0.13 + hard * 0.09 + k.skid * 0.15,
        drag: 1.6,
        rise: -0.8,
      });
    }
  }

  /** A landing or a fall: a ring of snow kicked out, 0..1 how hard. */
  burst(s: Glider, hard: number) {
    const n = Math.round(12 + hard * 46);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (1.5 + hard * 4.5) * (0.4 + Math.random());
      this.fx.emit(s.x + Math.cos(a) * 0.4, s.y + 0.08, s.z + Math.sin(a) * 0.4, s.vx * 0.45 + Math.cos(a) * v, 1 + Math.random() * (1.2 + hard * 3.4), s.vz * 0.45 + Math.sin(a) * v, {
        life: 0.5 + Math.random() * 0.5,
        size: 0.4 + Math.random() * 0.5 * hard,
        grow: 1.6,
        alpha: 0.95,
        drag: 1.2,
        rise: -9.5,
        kind: FX_KIND.grain,
      });
    }
    for (let i = 0; i < 3 + hard * 6; i++) this.fx.emit(s.x, s.y + 0.2, s.z, s.vx * 0.3 + (Math.random() - 0.5) * 4, 0.7 + Math.random(), s.vz * 0.3 + (Math.random() - 0.5) * 4, { life: 0.9 + Math.random() * 0.6, size: 0.8, grow: 2.4, alpha: 0.22, drag: 1.8, rise: -0.8 });
  }
}
