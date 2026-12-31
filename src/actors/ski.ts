import type { Colliders } from '../world/colliders';
import type { Tree, TreeGrid } from '../world/forest';
import type { Surface, Terrain } from '../world/terrain';
import type { Glider } from './glide';

/**
 * Skiing, from what a ski really does. (The sled has its own model, stepGlider in glide.ts; both move the
 * same Glider, so landings, tricks, spray and sound read one state.)
 *
 * - Gravity along the slope is the engine, air and snow the brakes. A **tuck** (stick forward, running
 *   straight) halves the air's share: that is where the last 40 km/h are.
 * - Steering rolls the skis onto their **edges**. The turn is as tight as the snow can push back: about 2.4 g
 *   on a groomed run, less in powder, almost nothing on ice. So a turn opens out as you go faster, and at
 *   walking pace the skis simply pivot.
 * - The edges only push sideways, across the ski. Held in a clean arc that costs next to nothing; ask for
 *   more than the snow will hold and the skis wash out sideways and scrub speed, as they do.
 * - A held carve **loads** the ski. Change edge out of it and it springs you into the next turn: linked turns
 *   in rhythm are faster than standing on one edge.
 * - Stick back is a **hockey stop**: skis across, snow flying. A little is a check of speed.
 * - Knees keep the skis on the snow over small rolls; a real lip or a crest at speed still throws you.
 * - **Deep snow** swallows a narrow ski: until it is moving fast enough to plane, it pushes a trench. The
 *   more new snow, the deeper. A wide ski (`float`) rides up on it from the first push, and pays for it on
 *   the groomed runs and the ice, where all that width is slow to roll onto an edge.
 * - Point them **uphill** and keep pushing, and once the hill has eaten your speed the climbing **skins** go on
 *   by themselves: they grip instead of sliding back, slower the steeper it is. Point back down and they rip off.
 */
export const SKI = {
  /** gravity along the slope, over life size: the same feel of falling through a third-person camera */
  g: 11.6,
  /** gravity in the air (real: tricks need the time) */
  airG: 9.81,
  /** air drag (1/m): standing tall, and in a full tuck. On the steep runs: about 120 and 165 km/h flat out */
  drag: { stand: 0.0042, tuck: 0.0022 },
  /** glide friction, as a share of g, and what deep snow adds that goes away as the skis plane up */
  friction: { packed: 0.022, powder: 0.05, crust: 0.035, ice: 0.006 } satisfies Record<Surface, number>,
  sink: { packed: 0, powder: 0.075, crust: 0.015, ice: 0 } satisfies Record<Surface, number>,
  /** sideways hold of a full edge (m/s²) */
  hold: { packed: 24, powder: 16, crust: 18, ice: 3.5 } satisfies Record<Surface, number>,
  /** how quickly the edges take up a slip (1/s) */
  bite: { packed: 13, powder: 6.5, crust: 10, ice: 1.4 } satisfies Record<Surface, number>,
  /** the tightest pivot, going slowly (rad/s) */
  pivot: 2.7,
  /** how fast the skis roll onto an edge, off it, and across to the other (1/s) */
  edgeIn: 9,
  edgeOut: 13,
  /** skating off on the flat: push (m/s²), and the speed it fades out at */
  skate: 7.5,
  skateTop: 9.5,
  /** the grade bare skis cannot skate up at all */
  skateRise: 0.3,
  /**
   * climbing skins. `on`/`off`: the grade ahead (rise per metre) they go on at and come off below, held for
   * `onSecs`/`offSecs` so a bump is not a hill; `fit`: seconds to put them on; `rip`: to pull them off;
   * `speed`: on an easy grade (m/s), falling away to nothing straight up a grade of `wall` (zigzag up that)
   */
  skins: { on: 0.14, off: 0.05, onSecs: 0.2, offSecs: 0.45, fit: 0.6, rip: 0.3, speed: 4.9, wall: 1.2, push: 5.5, turn: 1.9 },
  /** what the snow leaves of a skinning pace: skins float on powder where boots sink, and slip on ice */
  skinSnow: { packed: 1, powder: 0.94, crust: 1, ice: 0.7 } satisfies Record<Surface, number>,
  /** the hockey stop (m/s²) */
  stop: { packed: 12.5, powder: 10, crust: 11, ice: 2.6 } satisfies Record<Surface, number>,
  /** the tuck folds in over about this many seconds, above this speed (m/s), with the stick this far forward */
  tuckIn: 0.45,
  tuckFrom: 9,
  tuckStick: 0.55,
  /** the spring out of a loaded carve: seconds to load, the push (m/s) of a full one, and the speed it is gone by */
  loadSecs: 0.75,
  spring: 2.4,
  springTop: 42,
  /** knees: they keep the skis down until the snow falls away faster than this (x g), by more than this (m) */
  stick: 3,
  travel: 0.9,
  /** seconds after a landing before a crest can throw you again */
  settle: 0.2,
  /** hitting a tree or a wall head on faster than this (m/s) is a fall */
  crash: 8.5,
  /** a rescue toboggan behind you holds you back this much (1/m) */
  tow: 0.012,
};

/** The skier's own part of the state, beside the Glider the world sees. */
export interface SkiState {
  /** -1..1: how far over on their edges the skis are (right +) */
  edge: number;
  /** 0..1 */
  tuck: number;
  /** 0..1: how far the skis are thrown across the way you are going (a hockey stop, or washing out) */
  skid: number;
  /** which way they are thrown (-1 / 1) */
  skidSide: number;
  /** sideways pull right now, in g, signed (right turn +) */
  gees: number;
  /** 0..1: a carve loading up */
  load: number;
  /** the side the load is on */
  loadSide: number;
  /** the spring out of a carve this step (m/s, 0 on every other) */
  sprung: number;
  /** 0..1: pushing off on the flat (skating) */
  skate: number;
  /** speed along the snow, up and down included (m/s) */
  speed: number;
  /** climbing skins are on the skis, or going on */
  skins: boolean;
  /** 0..1: how far on they are */
  skin: number;
  /** seconds the hill has been asking for the other thing (on, or off) */
  skinT: number;
  /** the grade ahead, rise per metre, eased over the snow's facets (+ uphill) */
  rise: number;
}
export const newSki = (): SkiState => ({ edge: 0, tuck: 0, skid: 0, skidSide: 1, gees: 0, load: 0, loadSide: 0, sprung: 0, skate: 0, speed: 0, skins: false, skin: 0, skinT: 0, rise: 0 });

/** How fast skins climb a grade (rise per metre), m/s. */
export const skinPace = (rise: number, surf: Surface): number => SKI.skins.speed * SKI.skinSnow[surf] * Math.max(0, 1 - Math.pow(Math.max(0, rise) / SKI.skins.wall, 1.5));

export interface SkiInput {
  /** -1 left .. 1 right */
  steer: number;
  /** -1 stop .. 1 tuck */
  throttle: number;
}
export interface SkiGear {
  /** race skis: how much quicker they turn (1: the old pair) */
  turn: number;
  /** climbing skins: how much quicker they climb (1: the old nylon pair) */
  climb: number;
  /** something in tow: its extra drag (1/m) */
  tow: number;
  /** wide skis: how much of the deep snow they ride over instead of through (0: none, 1: all of it) */
  float?: number;
  /** how deep the new snow lies off the runs (1: a settled day; see `deepness`) */
  deep?: number;
}
const PLAIN: SkiGear = { turn: 1, climb: 1, tow: 0 };

/** How much more there is to wade through than on a settled day, from the new snow lying (cm). */
export const deepness = (cm: number) => 1 + clamp((cm - 15) / 30, 0, 1.4);
/** what wide skis leave of a turn's quickness where there is nothing to float on */
const WIDE_EDGE: Record<Surface, number> = { packed: 0.95, powder: 1, crust: 0.97, ice: 0.85 };
/** a narrow ski's trench: the most a skating push loses in it, and a climb on skins */
const WADE = { skate: 0.45, climb: 0.3 };
/** 0..1: how badly you are wading: deep snow under skis too narrow for it */
const wading = (surf: Surface, gear: SkiGear) => (surf === 'powder' ? clamp((0.12 + 0.52 * ((gear.deep ?? 1) - 1)) * (1 - (gear.float ?? 0)), 0, 1) : 0);

/** 0..1: how far down in the snow the skis are running right now: deep until they are quick enough to plane. */
export const sunk = (surf: Surface, speed: number, gear: SkiGear) => wading(surf, gear) * (1 - clamp(speed / 12, 0, 1));

/** the simulation's own step: a slow phone and a fast one ski the same mountain */
const H = 1 / 120;
const LOOK = [0.08, 0.16, 0.26];
const _trees: Tree[] = [];
const _n = { x: 0, y: 1, z: 0 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (rate: number, h: number) => 1 - Math.exp(-rate * h);

/** Advance the skier by `dt`, in even small steps. */
export function stepSkis(g: Glider, k: SkiState, inp: SkiInput, dt: number, t: Terrain, solid: Colliders, trees: TreeGrid | null, gear: SkiGear = PLAIN): void {
  g.bump = g.landed = g.flew = g.into = 0;
  g.held = false;
  k.sprung = 0;
  const n = Math.max(1, Math.round(dt / H));
  for (let i = 0; i < n; i++) sub(g, k, inp, dt / n, t, solid, trees, gear);
}

function sub(g: Glider, k: SkiState, inp: SkiInput, h: number, t: Terrain, solid: Colliders, trees: TreeGrid | null, gear: SkiGear) {
  const surf = (g.surface = t.surface(g.x, g.z));
  const steer = clamp(inp.steer, -1, 1);
  const thr = clamp(inp.throttle, -1, 1);
  const speed = Math.hypot(g.vx, g.vz);
  g.steer = steer;

  // rolling onto an edge takes a moment; coming off it, or across to the other, less
  const off = Math.abs(steer) < Math.abs(k.edge) || steer * k.edge < 0;
  k.edge += (steer - k.edge) * ease(off ? SKI.edgeOut : SKI.edgeIn, h);

  if (g.airborne) {
    g.air += h;
    // a little turn in the air, and a little drift with it
    g.yaw -= steer * 0.45 * h;
    k.tuck += (0 - k.tuck) * ease(3, h);
    k.skid += (0 - k.skid) * ease(8, h);
    k.load = Math.max(0, k.load - h * 2);
    k.gees += (0 - k.gees) * ease(6, h);
    k.skate = 0;
    g.slip = 0;
    g.lean *= 1 - ease(3, h);
    const a = SKI.drag.stand * 0.6 * speed * h;
    g.vx *= 1 - a;
    g.vz *= 1 - a;
  } else {
    skinsFor(g, k, thr, surf, h, t, gear);
    if (k.skins) climb(g, k, thr, surf, h, gear);
    else onSnow(g, k, steer, thr, surf, speed, h, t, gear);
  }
  k.skin = clamp(k.skin + (k.skins ? h / SKI.skins.fit : -h / SKI.skins.rip), 0, 1);
  move(g, k, h, t, solid, trees);
}

/** Do you want the skins on? Pushing up a real hill that has slowed you to a climber's pace: on. Over the top, or turned back down: off. */
function skinsFor(g: Glider, k: SkiState, thr: number, surf: Surface, h: number, t: Terrain, gear: SkiGear) {
  const S = SKI.skins;
  const n = t.normal(g.x, g.z, _n);
  const fx = -Math.sin(g.yaw);
  const fz = -Math.cos(g.yaw);
  k.rise += (-(n.x * fx + n.z * fz) / n.y - k.rise) * ease(9, h);
  if (!k.skins) {
    const want = thr > 0.3 && k.rise > S.on && g.vx * fx + g.vz * fz < Math.max(1, skinPace(k.rise, surf) * gear.climb);
    k.skinT = want ? k.skinT + h : 0;
    if (k.skinT > S.onSecs) {
      k.skins = true;
      k.skinT = 0;
    }
  } else {
    // (turned right round to point downhill, they are off at once)
    k.skinT = k.rise < S.off ? k.skinT + h * (k.rise < -0.05 ? 5 : 1) : 0;
    if (k.skinT > S.offSecs) {
      k.skins = false;
      k.skinT = 0;
    }
  }
}

/** On skins: the skis only go forwards. A steady climb, stepping round to turn, and standing still where you stop. */
function climb(g: Glider, k: SkiState, thr: number, surf: Surface, h: number, gear: SkiGear) {
  const S = SKI.skins;
  g.yaw -= k.edge * S.turn * gear.turn * (1 - 0.35 * clamp(k.rise, 0, 1)) * h;
  const fx = -Math.sin(g.yaw);
  const fz = -Math.cos(g.yaw);
  let fwd = g.vx * fx + g.vz * fz;
  let lat = g.vx * -fz + g.vz * fx;
  // half pace while they go on; a toboggan behind you is heavy
  const want = skinPace(k.rise, surf) * gear.climb * (1 - WADE.climb * wading(surf, gear)) * Math.max(0, thr) * (0.45 + 0.55 * k.skin) * (gear.tow > 0 ? 0.75 : 1);
  fwd += clamp(want - fwd, -SKI.g * h, S.push * h);
  lat *= 1 - ease(9, h);
  g.vx = fx * fwd - fz * lat;
  g.vz = fz * fwd + fx * lat;
  g.slip = Math.abs(lat);
  g.lean *= 1 - ease(8, h);
  g.power += (Math.max(0, thr) - g.power) * ease(6, h);
  k.tuck = Math.max(0, k.tuck - h / 0.22);
  k.skid *= 1 - ease(8, h);
  k.gees *= 1 - ease(8, h);
  k.load = k.skate = 0;
}

function onSnow(g: Glider, k: SkiState, steer: number, thr: number, surf: Surface, speed: number, h: number, t: Terrain, gear: SkiGear) {
  const n = t.normal(g.x, g.z, _n);
  const float = gear.float ?? 0;
  // a wide ski has something to push against in powder; on the hard stuff it is slow onto its edge
  const hold = SKI.hold[surf] * (surf === 'powder' ? 1 + 0.35 * float : 1 - (1 - WIDE_EDGE[surf]) * float);
  const wade = wading(surf, gear);

  // ---- the turn: a pivot when slow, then as tight as the edges can hold at this speed
  const back = g.vx * -Math.sin(g.yaw) + g.vz * -Math.cos(g.yaw) < -0.5 ? -1 : 1;
  const stopping = thr < 0 ? -thr : 0;
  const grip = (hold * (1 - 0.35 * stopping)) / Math.max(speed, 0.1);
  const authority = Math.min(1, 0.35 + speed / 5);
  const rate = clamp(k.edge * SKI.pivot * authority, -grip, grip) * gear.turn * (1 - (1 - WIDE_EDGE[surf]) * float) * back;
  g.yaw -= rate * h;
  const fx = -Math.sin(g.yaw);
  const fz = -Math.cos(g.yaw);

  // ---- gravity along the slope (as it shows on the map)
  let ax = SKI.g * n.x * n.y;
  let az = SKI.g * n.z * n.y;

  // ---- on the flat, or up a rise: skate
  let fwd = g.vx * fx + g.vz * fz;
  k.skate = 0;
  if (thr > 0.05) {
    // bare skis cannot skate up anything steep: that is what the skins are for
    const rise = Math.max(0, -(n.x * fx + n.z * fz) / n.y);
    const push = SKI.skate * (1 - WADE.skate * wade) * thr * clamp(1 - fwd / SKI.skateTop, 0, 1) * clamp(1 - rise / SKI.skateRise, 0, 1);
    ax += fx * push;
    az += fz * push;
    k.skate = clamp((push / SKI.skate) * 1.6, 0, 1);
  }

  // ---- the tuck: forward on the stick, running straight and fast enough for it to matter
  const wantTuck = thr > SKI.tuckStick && speed > SKI.tuckFrom ? clamp(1 - (Math.abs(k.edge) - 0.3) / 0.4, 0, 1) : 0;
  k.tuck += clamp(wantTuck - k.tuck, -h / 0.22, h / SKI.tuckIn);

  g.vx += ax * h;
  g.vz += az * h;

  // ---- the edges push across the ski, only as hard as the snow can push back
  const rx = -fz;
  const rz = fx;
  const lat = g.vx * rx + g.vz * rz;
  fwd = g.vx * fx + g.vz * fz;
  const need = Math.abs(lat) * (1 - Math.exp(-SKI.bite[surf] * (surf === 'powder' ? 1 + 0.6 * float : 1) * h));
  // (standing across a slope the edges hold you there too: more than gravity asks of them)
  const give = Math.min(need, Math.max(hold, 14 * SKI_EDGE_MIN[surf]) * 1.15 * h);
  g.vx -= rx * Math.sign(lat) * give;
  g.vz -= rz * Math.sign(lat) * give;
  g.slip = Math.abs(lat) - give;
  // a carve bends the way you go without eating the speed: give back what bending alone took
  const sp0 = Math.hypot(fwd, lat);
  const sp1 = Math.hypot(g.vx, g.vz);
  if (sp1 > 0.5) {
    const clean = clamp(1 - Math.abs(lat) / (2 + sp0 * 0.16), 0, 1);
    const f = 1 + (sp0 / sp1 - 1) * clean * 0.85;
    g.vx *= f;
    g.vz *= f;
  }

  // ---- drag: the air, the snow, and the stop
  const sp = Math.hypot(g.vx, g.vz);
  const air = SKI.drag.stand + (SKI.drag.tuck - SKI.drag.stand) * k.tuck + gear.tow;
  const plane = 1 - clamp(sp / 16, 0, 1) * 0.72;
  // standing on a hard edge costs a little more than gliding flat
  const deep = surf === 'powder' ? (gear.deep ?? 1) * (1 - 0.85 * float) : 1;
  const snow = (SKI.friction[surf] * (surf === 'powder' ? 1 - 0.3 * float : 1) + SKI.sink[surf] * deep * plane) * 9.81 * (1 + 0.8 * Math.abs(k.edge));
  // the stop bites hardest once the skis are right across
  const wantSkid = stopping > 0.12 && sp > 1.2 ? clamp(stopping * 1.25, 0, 1) : 0;
  if (wantSkid > 0 && k.skid < 0.05) k.skidSide = Math.abs(k.edge) > 0.12 ? Math.sign(k.edge) : k.skidSide;
  k.skid += (wantSkid - k.skid) * ease(wantSkid > k.skid ? 11 : 8, h);
  // (once stopped, the edges keep you there)
  const brake = SKI.stop[surf] * (stopping > 0.3 && sp < 1.6 ? 1 : k.skid) * n.y;
  if (sp > 1e-4) {
    const loss = (air * sp * sp + snow + brake) * h;
    const f = Math.max(0, sp - loss) / sp;
    g.vx *= f;
    g.vz *= f;
  }

  // ---- load and spring: a carve held at speed winds the ski up, changing edge lets it go
  const pull = (rate * sp) / 9.81;
  k.gees += (pull - k.gees) * ease(16, h);
  const side = Math.abs(k.edge) > 0.25 ? Math.sign(k.edge) : 0;
  if (k.load > 0 && side && side !== k.loadSide) {
    if (k.load > 0.35 && sp > 7 && sp < SKI.springTop) {
      const v = SKI.spring * k.load * clamp((SKI.springTop - sp) / 14, 0, 1);
      g.vx += fx * v;
      g.vz += fz * v;
      k.sprung = Math.max(k.sprung, v);
    }
    k.load = 0;
  }
  if (side && Math.abs(pull) > 0.7 && k.skid < 0.3) {
    k.loadSide = side;
    k.load = Math.min(1, k.load + (h / SKI.loadSecs) * clamp(Math.abs(pull) / 1.5, 0, 1));
  } else k.load = Math.max(0, k.load - h * (side ? 0.4 : 1.6));

  // how the body leans: with the pull, not with the thumb
  g.lean += (clamp(k.gees / 1.7, -1, 1) - g.lean) * ease(14, h);
  g.power += ((thr > 0 ? thr : 0) - g.power) * ease(6, h);
}
/** even flat skis hold a little across the slope */
const SKI_EDGE_MIN: Record<Surface, number> = { packed: 1, powder: 0.9, crust: 0.9, ice: 0.15 };

function move(g: Glider, k: SkiState, h: number, t: Terrain, solid: Colliders, trees: TreeGrid | null) {
  const R = 0.5;
  let nx = g.x + g.vx * h;
  let nz = g.z + g.vz * h;
  const hit = (ux: number, uz: number, bounce: number, keep: number) => {
    const into = -(g.vx * ux + g.vz * uz);
    if (into <= 0) return;
    g.bump = Math.max(g.bump, into);
    g.vx += ux * into * bounce;
    g.vz += uz * into * bounce;
    // a glancing touch costs little, a square one nearly everything
    const sp = Math.hypot(g.vx, g.vz) || 1;
    const f = 1 - (1 - keep) * clamp(into / sp, 0, 1);
    g.vx *= f;
    g.vz *= f;
  };
  if (trees)
    for (const tr of trees.near(nx, nz, R, _trees)) {
      const ox = nx - tr.x;
      const oz = nz - tr.z;
      const d = Math.hypot(ox, oz) || 1;
      hit(ox / d, oz / d, 1.25, 0.45);
      nx = tr.x + (ox / d) * (R + tr.r);
      nz = tr.z + (oz / d) * (R + tr.r);
    }
  const r = solid.resolve(nx, nz, R);
  if (r.hit) {
    hit(r.nx, r.nz, 1.2, 0.55);
    nx = r.x;
    nz = r.z;
  }
  if (!t.inBounds(nx, nz, 40)) {
    nx = g.x;
    nz = g.z;
    g.vx *= -0.3;
    g.vz *= -0.3;
  }

  const gy = t.height(nx, nz);
  g.sinceLand += h;
  if (g.airborne) {
    g.vy -= SKI.airG * h;
    let ny = g.y + g.vy * h;
    if (ny <= gy) {
      const n = t.normal(nx, nz, _n);
      const vn = g.vx * n.x + g.vy * n.y + g.vz * n.z;
      // under a tenth of a second is a skip over rough snow, not a jump
      if (g.air >= 0.1) {
        g.flew = g.air;
        // how hard it meets the slope, not how fast it was falling: a steep run-out is a soft landing
        g.landed = Math.max(0, -vn);
        g.into = Math.max(0, -vn);
        g.sinceLand = 0;
        if (vn < 0) {
          g.vx -= n.x * vn;
          g.vz -= n.z * vn;
        }
      }
      ny = gy;
      g.airborne = false;
      g.air = 0;
      // riding on at the slope's own rise (a touch of the ramp just short of a kicker's lip keeps the lip's throw)
      g.vy = (gy - t.height(g.x, g.z)) / h;
    }
    g.y = ny;
  } else {
    const rise = (gy - g.y) / h;
    // the snow's own rise is smoothed a touch: the ground is drawn in facets, and a lip is felt, not a crease
    const sp = Math.hypot(g.vx, g.vz);
    // over the edge of a wall (the back of a kicker): nothing under the skis to follow down
    const edge = sp > 3 && rise < g.vy - 0.7 * sp;
    let vy = edge ? g.vy : g.vy + (rise - g.vy) * ease(40, h);
    let lift = edge;
    if (!lift && sp > 6 && g.sinceLand > SKI.settle) {
      lift = true;
      const ux = g.vx / sp;
      const uz = g.vz / sp;
      for (const tau of LOOK) {
        const arc = gy + vy * tau - 0.5 * SKI.airG * SKI.stick * tau * tau;
        if (t.height(nx + ux * sp * tau, nz + uz * sp * tau) >= arc - SKI.travel * (tau / LOOK[LOOK.length - 1])) {
          lift = false;
          break;
        }
      }
    }
    if (lift) {
      g.airborne = true;
      g.air = 0;
    }
    if (!lift && Math.abs(rise - g.vy) > 6) vy = rise;
    g.vy = vy;
    g.y = edge ? g.y + vy * h : gy;
  }
  g.x = nx;
  g.z = nz;
  k.speed = Math.hypot(g.vx, g.vy, g.vz);
}
