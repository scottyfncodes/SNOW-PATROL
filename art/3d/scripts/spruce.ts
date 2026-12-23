/**
 * The Kessel spruce, bough by bough: an Engelmann spruce after a storm. Every tier is a whorl of
 * separate drooping boughs, each a folded leaf with the snow lying along its spine and the needles
 * showing at its edges and tip, so a tree reads as branches carrying snow from the door of the lodge
 * and as a ragged, dark-and-white spire from across the valley.
 *
 *   npx tsx art/3d/scripts/spruce.ts        writes public/models/rs_spruce_{a,b}{,_far}.glb
 *
 * Same contract as before (src/render/forestView.ts modelConifer): 1 unit tall, nodes spruce_crown and
 * spruce_trunk, COLOR_0 in linear rgb. Plain glTF written here, no Blender needed.
 */
import { writeFileSync } from 'node:fs';
import { mulberry32 } from '../../../src/sim/noise';

type V = [number, number, number];
const DARK: V = [0.055, 0.13, 0.125];
const MID: V = [0.12, 0.25, 0.225];
const TIP: V = [0.2, 0.36, 0.3];
const SNOW: V = [0.95, 0.965, 0.99];
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

class Mesh {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  tri(a: V, b: V, c: V, ca: V, cb: V, cc: V) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.nor.push(n[0] / l, n[1] / l, n[2] / l);
    this.col.push(...ca, ...cb, ...cc);
  }
}

const at = (ang: number, r: number, y: number): V => [Math.cos(ang) * r, y, Math.sin(ang) * r];

/** `boughs`: how many in each whorl, from the skirt up. */
function near(seed: number, boughs: number[], slender: number): Mesh {
  const rng = mulberry32(seed);
  const m = new Mesh();
  const T = boughs.length;
  for (let t = 0; t < T; t++) {
    const f = t / (T - 1);
    // the outline: broad skirt, a slight belly, a thin leader
    const r = (0.245 * (1 - f) ** 0.86 + 0.022) * slender * (0.93 + rng() * 0.14);
    const y = 0.13 + f * 0.8;
    const rise = 0.115 * (1 - f * 0.45);
    const phase = rng() * Math.PI * 2;
    const n = boughs[t];
    const half = (Math.PI / n) * 1.22;
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.3;
      const len = r * (0.82 + rng() * 0.36);
      const load = rng();
      // heavier snow hangs the bough lower
      const droop = (0.055 + load * 0.03) * (1 - f * 0.55);
      const inner = at(a, 0.004, y + rise);
      const spine = at(a, len * 0.56, y + rise * 0.42 - droop * 0.1);
      const tip = at(a, len, y - droop);
      const side = 0.5 + rng() * 0.12;
      const l = at(a - half, len * side, y - droop * 0.5 + rise * 0.02);
      const q = at(a + half, len * side, y - droop * 0.5 + rise * 0.02);
      const green = mix(DARK, MID, 0.25 + f * 0.55 + rng() * 0.2);
      const edge = mix(green, TIP, 0.35 + rng() * 0.3);
      const snow = mix(SNOW, [0.8, 0.86, 0.95], rng() * 0.35);
      // the snow lies along the spine; on a loaded bough it spills over one shoulder
      const cl = load > 0.72 ? mix(edge, SNOW, 0.82) : green;
      const cq = load < 0.16 ? mix(edge, SNOW, 0.82) : green;
      m.tri(inner, spine, l, snow, snow, cl);
      m.tri(inner, q, spine, snow, cq, snow);
      m.tri(spine, tip, l, snow, edge, cl);
      m.tri(spine, q, tip, snow, cq, edge);
    }
  }
  // the leader: a white-capped spike
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = ((i + 1) / 4) * Math.PI * 2;
    m.tri([0, 1.04, 0], at(b, 0.02, 0.93), at(a, 0.02, 0.93), SNOW, mix(MID, SNOW, 0.75), mix(MID, SNOW, 0.75));
  }
  return m;
}

/** Seen from 100 m and more: five starred tiers, snow on the crown points and notches, needles at the tips. */
function far(seed: number, points: number[], slender: number): Mesh {
  const rng = mulberry32(seed);
  const m = new Mesh();
  const T = points.length;
  points.forEach((p, t) => {
    const f = t / (T - 1);
    const r = (0.235 * (1 - f) ** 0.86 + 0.034) * slender * (0.95 + rng() * 0.1);
    const y = 0.1 + f * 0.68;
    const h = 0.29 - f * 0.03;
    const phase = rng() * Math.PI * 2;
    const n = p * 2;
    const rim: V[] = [];
    const c: V[] = [];
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * Math.PI * 2;
      const out = i % 2 === 0;
      rim.push(at(a, out ? r : r * 0.56, out ? y - 0.02 : y + h * 0.24));
      c.push(out ? mix(DARK, MID, 0.4 + f * 0.4) : mix(MID, SNOW, 0.5));
    }
    const apex = mix(MID, SNOW, 0.86);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.tri([0, y + h, 0], rim[j], rim[i], apex, c[j], c[i]);
    }
  });
  return m;
}

function trunk(): Mesh {
  const m = new Mesh();
  const bark: V = [0.11, 0.075, 0.055];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b = ((i + 1) / 5) * Math.PI * 2;
    m.tri(at(a, 0.026, 0), at(a, 0.012, 0.42), at(b, 0.026, 0), bark, bark, bark);
    m.tri(at(b, 0.026, 0), at(a, 0.012, 0.42), at(b, 0.012, 0.42), bark, bark, bark);
  }
  return m;
}

function glb(nodes: [string, Mesh][]): Uint8Array {
  const chunks: Float32Array[] = [];
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  let off = 0;
  const add = (data: number[], bounds: boolean) => {
    const arr = new Float32Array(data);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    arr.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3], v);
      max[i % 3] = Math.max(max[i % 3], v);
    });
    bufferViews.push({ buffer: 0, byteOffset: off, byteLength: arr.byteLength, target: 34962 });
    accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: arr.length / 3, type: 'VEC3', ...(bounds ? { min, max } : {}) });
    chunks.push(arr);
    off += arr.byteLength;
    return accessors.length - 1;
  };
  const meshes = nodes.map(([name, m]) => ({ name, primitives: [{ attributes: { POSITION: add(m.pos, true), NORMAL: add(m.nor, false), COLOR_0: add(m.col, false) }, material: 0 }] }));
  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'SNOW PATROL art/3d/scripts/spruce.ts' },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes: nodes.map(([name], i) => ({ name, mesh: i })),
    meshes,
    materials: [{ name: 'RS_Spruce', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } }],
    accessors,
    bufferViews,
    buffers: [{ byteLength: off }],
  });
  const text = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4, ' '));
  const out = new Uint8Array(12 + 8 + text.length + 8 + off);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, out.length, true);
  v.setUint32(12, text.length, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20);
  let o = 20 + text.length;
  v.setUint32(o, off, true);
  v.setUint32(o + 4, 0x004e4942, true);
  o += 8;
  for (const c of chunks) {
    out.set(new Uint8Array(c.buffer), o);
    o += c.byteLength;
  }
  return out;
}

const save = (id: string, crown: Mesh) => {
  const b = glb([['spruce_crown', crown], ['spruce_trunk', trunk()]]);
  writeFileSync(new URL(`../../../public/models/${id}.glb`, import.meta.url), b);
  console.log(id, crown.pos.length / 9, 'crown triangles,', b.length, 'bytes');
};
save('rs_spruce_a', near(11, [8, 8, 7, 7, 6, 6, 5, 4], 1));
save('rs_spruce_b', near(47, [7, 7, 7, 6, 6, 5, 4, 4], 0.86));
save('rs_spruce_a_far', far(11, [5, 4, 4, 3, 3], 1));
save('rs_spruce_b_far', far(47, [4, 4, 4, 3, 3], 0.86));
