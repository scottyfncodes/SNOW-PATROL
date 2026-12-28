// Ski lab: the real ski model (src/actors/ski.ts) on the real valley at the game's fixed 60 Hz, ridden by a
// simple skier who looks a second and a half down the piste and steers for it.
//
//   npx tsx scripts/skilab.ts
//
// Prints what a rider feels: how soon it is fast, how fast it gets, how long the run lasts, what a carve
// costs, how tight it turns at speed.
import { glideSpeed, newGlider, type Glider } from '../src/actors/glide';
import { newSki, stepSkis } from '../src/actors/ski';
import type { Colliders } from '../src/world/colliders';
import { buildColliders } from '../src/world/station';
import { getTerrain, routeSamples, type Terrain } from '../src/world/terrain';

const t = getTerrain();
const solid = buildColliders();
const DT = 1 / 60;
const line = routeSamples(t, 'piste', 1);
const kmh = (v: number) => (v * 3.6).toFixed(0);

/** Ride the Tannberg run from the top. `weave`: metres of slalom either side of the middle. */
function run(weave: number, throttle: number) {
  const g = newGlider(594, -322, Math.PI, t);
  const sk = newSki();
  let i = 0;
  let top = 0;
  let sum = 0;
  let n = 0;
  let air = 0;
  let t50 = 0;
  let t80 = 0;
  let k = 0;
  let off = 0;
  for (; k < 60 * 180 && i < line.length - 4; k++) {
    while (i < line.length - 1 && Math.hypot(line[i + 1].x - g.x, line[i + 1].z - g.z) <= Math.hypot(line[i].x - g.x, line[i].z - g.z)) i++;
    const v = glideSpeed(g);
    const j = line[Math.min(line.length - 1, i + Math.round(Math.max(8, v * 1.1)))];
    const w = weave * Math.sin(j.s / 14);
    const want = Math.atan2(-(j.x - j.tz * w - g.x), -(j.z + j.tx * w - g.z));
    let d = want - g.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    stepSkis(g, sk, { steer: Math.max(-1, Math.min(1, -d * 2.2)), throttle }, DT, t, solid, null);
    const s = glideSpeed(g);
    top = Math.max(top, s);
    sum += s;
    n++;
    if (g.airborne) air += DT;
    if (Math.hypot(line[i].x - g.x, line[i].z - g.z) > 16) off += DT;
    if (!t50 && s > 50 / 3.6) t50 = k * DT;
    if (!t80 && s > 80 / 3.6) t80 = k * DT;
  }
  return `${(k * DT).toFixed(1)} s, mean ${kmh(sum / n)} km/h, top ${kmh(top)}, 50 km/h at ${t50.toFixed(1)} s, 80 at ${t80.toFixed(1)} s, air ${air.toFixed(1)} s, off piste ${off.toFixed(1)} s`;
}
console.log(`The Tannberg run (${line.length} m, ${(line[0].y - line[line.length - 1].y).toFixed(0)} m down):`);
for (const [name, w, th] of [['straight, stick up', 0, 1], ['straight, hands off', 0, 0], ['weaving 8 m, stick up', 8, 1]] as const) console.log(`  ${name}: ${run(w, th)}`);

// carving on an even 17 degree pitch: what a full turn does to the speed and how tight it is
const tilt = 0.3;
const L = Math.hypot(1, tilt);
const pitch = (surface: string) => ({ height: (_: number, z: number) => -z * tilt, normal: () => ({ x: 0, y: 1 / L, z: tilt / L }), surface: () => surface, inBounds: () => true }) as unknown as Terrain;
const open = { resolve: (x: number, z: number) => ({ hit: false, x, z, nx: 0, nz: 0 }) } as unknown as Colliders;
for (const surface of ['packed', 'powder', 'crust']) {
  const p = pitch(surface);
  let sk = newSki();
  const g: Glider = newGlider(0, 0, Math.PI, p);
  const at: string[] = [];
  for (let k = 0; k <= 60 * 12; k++) {
    if ([2, 4, 8, 12].includes(k / 60)) at.push(`${k / 60} s ${kmh(glideSpeed(g))}`);
    stepSkis(g, sk, { steer: 0, throttle: 1 }, DT, p, open, null);
  }
  sk = newSki();
  const c: Glider = newGlider(0, 0, Math.PI, p);
  c.vz = 60 / 3.6;
  let y0 = c.yaw;
  let minR = Infinity;
  let slip = 0;
  let sp = 0;
  for (let k = 0; k < 60 * 8; k++) {
    y0 = c.yaw;
    const s = Math.sin((k * DT * Math.PI * 2) / 2.4) > 0 ? 1 : -1;
    stepSkis(c, sk, { steer: s, throttle: 1 }, DT, p, open, null);
    minR = Math.min(minR, glideSpeed(c) / Math.max(1e-3, Math.abs(c.yaw - y0) / DT));
    slip = Math.max(slip, c.slip);
    sp = glideSpeed(c);
  }
  console.log(`${surface} 17 deg: straight ${at.join(', ')} km/h; full S-turns from 60 for 8 s: ${kmh(sp)} km/h, tightest ${minR.toFixed(1)} m, slip ${slip.toFixed(1)} m/s`);
}
