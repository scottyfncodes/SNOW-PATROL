import * as THREE from 'three';
import { NOISE_GLSL } from './shaderChunks';
import type { Terrain } from '../world/terrain';
import { airLight } from './snowLight';

/**
 * Snow in the air and on the ground: falling snow around the camera, one pooled particle system
 * for powder spray, smoke, blasts and the avalanche's powder cloud, and track ribbons pressed
 * into the snow behind the sled and the skis.
 */

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  attribute float aKind;
  attribute float aAge;
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vCell;
  varying float vLit;
  varying float vGrain;
  uniform float uScale;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    // snow and smoke take the light of the hour; fire and flash are their own
    vLit = 1.0 - step(1.5, aKind) * step(aKind, 3.5);
    // a clump of grains: drawn, not from the atlas; the fraction is its seed
    vGrain = aKind > 3.5 ? fract(aKind) + 0.001 : 0.0;
    // which flipbook frame: a quadrant per kind, 4x4 frames each, played once over the particle's life
    float frame = min(15.0, floor(aAge * 16.0));
    vec2 quad = vec2(mod(aKind, 2.0), floor(aKind / 2.0));
    vCell = quad * 4.0 + vec2(mod(frame, 4.0), floor(frame / 4.0));
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.5, -mv.z);
    // snow thrown at the lens: thin it out as it gets close, so it never whites out the view
    vAlpha *= smoothstep(0.7, 3.4, -mv.z);
    gl_Position = projectionMatrix * mv;
    // a puff has depth: it is tested by its near side, so the snow it sits on does not slice it in half
    vec4 nearSide = projectionMatrix * vec4(mv.xy, min(mv.z + aSize * 0.6, -0.3), 1.0);
    gl_Position.z = nearSide.z / nearSide.w * gl_Position.w;
  }
`;
const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  varying vec2 vCell;
  varying float vLit;
  varying float vGrain;
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform sampler2D uAtlas;
  uniform float uUseAtlas;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    if (r > 0.5) discard;
    vec3 col = vColor;
    float a;
    if (vGrain > 0.0) {
      // nine crystals and crumbs, scattered by the seed
      float g = 0.0;
      for (int i = 0; i < 9; i++) {
        vec3 h = fract(sin(vec3(float(i) + 1.0) * vec3(12.9898, 78.233, 37.719) * (vGrain + 0.13)) * 43758.5453);
        vec2 q = d - (h.xy - 0.5) * 0.8;
        float rad = 0.02 + 0.05 * h.z * h.z;
        g += smoothstep(rad, rad * 0.45, length(q));
      }
      a = min(1.0, g) * vAlpha;
    } else if (uUseAtlas > 0.5) {
      vec4 t = texture2D(uAtlas, (vCell + gl_PointCoord) / 8.0);
      col *= t.rgb;
      a = t.a * vAlpha;
    } else {
      a = smoothstep(0.5, 0.15, r) * vAlpha;
    }
    if (a < 0.01) discard;
    // round: sunlit on top, blue underneath
    col *= mix(vec3(1.0), mix(uLit, uShade, smoothstep(0.25, 0.85, gl_PointCoord.y)), vLit);
    float depth = gl_FragCoord.z / gl_FragCoord.w;
    float f = smoothstep(uFogNear, uFogFar, depth);
    gl_FragColor = vec4(mix(col, uFogColor, f), a);
  }
`;

/** Flipbook quadrants in public/fx/kessel-fx.png (art/fx/build_fx.py). */
export const FX_KIND = { puff: 0, powder: 1, blast: 2, fire: 3, /** thrown snow: a clump of crystals, drawn by the shader */ grain: 4 } as const;
export type FxKind = (typeof FX_KIND)[keyof typeof FX_KIND];

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  grow: number;
  alpha: number;
  r: number;
  g: number;
  b: number;
  drag: number;
  rise: number;
  kind: number;
}

type EmitOpts = { life?: number; size?: number; grow?: number; alpha?: number; color?: readonly [number, number, number]; drag?: number; rise?: number; kind?: FxKind };
const NO_OPTS: EmitOpts = {};
const WHITE = [0.97, 0.98, 1] as const;
const SMOKE = [0.78, 0.78, 0.8] as const;
const FLASH_TINT = [1, 0.92, 0.85] as const;
const FIRE = [1, 1, 1] as const;
const CLOUD = [0.95, 0.97, 1] as const;

export class Particles {
  readonly points: THREE.Points;
  private pool: P[] = [];
  private spare: P[] = [];
  private back: P[] = [];
  private oldest = 0;
  private pos: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private color: Float32Array;
  private kind: Float32Array;
  private age: Float32Array;
  private geo: THREE.BufferGeometry;
  private n = 0;
  readonly uniforms: Record<string, THREE.IUniform>;

  constructor(private max = 2400) {
    this.pos = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.color = new Float32Array(max * 3);
    this.kind = new Float32Array(max);
    this.age = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aAge', new THREE.BufferAttribute(this.age, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = {
      uScale: { value: 400 },
      uAtlas: { value: null },
      uUseAtlas: { value: 0 },
      uLit: airLight.lit,
      uShade: airLight.shade,
      uFogColor: { value: new THREE.Color() },
      uFogNear: { value: 100 },
      uFogFar: { value: 1000 },
    };
    const m = new THREE.ShaderMaterial({ vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false });
    this.points = new THREE.Points(this.geo, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  get count() {
    return this.n;
  }

  /** Draw from the FXCraft flipbook atlas (null: back to the plain soft discs). */
  setAtlas(tex: THREE.Texture | null) {
    this.uniforms.uAtlas.value = tex;
    this.uniforms.uUseAtlas.value = tex ? 1 : 0;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, opts: EmitOpts = NO_OPTS) {
    // a fixed pool: when it is full the oldest puff is recycled (no allocation, no array shifting
    // while an avalanche is throwing hundreds a second)
    let p: P;
    if (this.pool.length < this.max) {
      p = this.spare.pop() ?? ({} as P);
      this.pool.push(p);
    } else {
      p = this.pool[this.oldest];
      this.oldest = (this.oldest + 1) % this.pool.length;
    }
    const c = opts.color ?? WHITE;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.max = opts.life ?? 1.2;
    p.size = opts.size ?? 1;
    p.grow = opts.grow ?? 1.5;
    p.alpha = opts.alpha ?? 0.8;
    p.r = c[0];
    p.g = c[1];
    p.b = c[2];
    p.drag = opts.drag ?? 1.5;
    p.rise = opts.rise ?? -4;
    p.kind = opts.kind ?? FX_KIND.puff;
    if (p.kind === FX_KIND.grain) p.kind += Math.random() * 0.98;
  }

  /** A burst of powder (sled spray, a landing, a fall). */
  powder(x: number, y: number, z: number, n: number, spread: number, up: number, vx = 0, vz = 0, size = 1.2, kind: FxKind = FX_KIND.puff) {
    for (let i = 0; i < n; i++)
      this.emit(x, y, z, vx + (Math.random() - 0.5) * spread, up * (0.4 + Math.random()), vz + (Math.random() - 0.5) * spread, { life: 0.7 + Math.random() * 0.6, size: size * (0.6 + Math.random() * 0.8), grow: 1.8, alpha: 0.7, drag: 2.2, rise: -5, kind });
  }

  smoke(x: number, y: number, z: number, wind: number) {
    this.emit(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3, wind * 1.2 + (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3 + wind * 0.4, {
      life: 5 + Math.random() * 2,
      size: 1.4,
      grow: 4,
      alpha: 0.35,
      color: SMOKE,
      drag: 0.2,
      rise: 0.15,
    });
  }

  /** The charge going off: a flash of snow and smoke. */
  blast(x: number, y: number, z: number) {
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 6 + Math.random() * 16;
      this.emit(x, y + 1, z, Math.cos(a) * s * 0.6, 8 + Math.random() * 18, Math.sin(a) * s * 0.6, { life: 1.6 + Math.random() * 1.4, size: 4 + Math.random() * 5, grow: 3, alpha: 0.9, drag: 1.2, rise: -6 });
    }
    // the fireball and its smoke ring from the FXCraft explosion, staggered so no two frames match
    for (let i = 0; i < 9; i++)
      this.emit(x + (Math.random() - 0.5) * 3, y + 1 + Math.random() * 2.5, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5, 3 + Math.random() * 5, (Math.random() - 0.5) * 5, {
        life: 0.7 + Math.random() * 0.8,
        size: 2.2 + Math.random() * 2.2,
        grow: 1.6,
        alpha: 0.9,
        color: FLASH_TINT,
        drag: 2.5,
        rise: 0.4,
        kind: FX_KIND.blast,
      });
  }

  /** The avalanche's powder cloud boiling off the moving snow. */
  cloud(x: number, y: number, z: number, vx: number, vz: number, k: number) {
    this.emit(x + (Math.random() - 0.5) * 3, y + Math.random() * 2, z + (Math.random() - 0.5) * 3, vx * 0.7 + (Math.random() - 0.5) * 3, 2 + Math.random() * 5 * k, vz * 0.7 + (Math.random() - 0.5) * 3, {
      life: 2.5 + Math.random() * 2.5,
      size: 3 + Math.random() * 5 * k,
      grow: 3,
      alpha: 0.38,
      drag: 0.6,
      rise: 0.2,
      color: CLOUD,
    });
  }

  /** A tongue of flame (the hearth): drawn from the fire loop, a plain warm disc without the atlas. */
  flame(x: number, y: number, z: number) {
    const lit = this.uniforms.uUseAtlas.value > 0;
    this.emit(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.5, 0, 0.35 + Math.random() * 0.2, 0, {
      life: 0.7 + Math.random() * 0.3,
      size: 0.55 + Math.random() * 0.2,
      grow: lit ? 0.2 : -0.5,
      alpha: lit ? 0.95 : 0.6,
      color: lit ? FIRE : ([1, 0.62, 0.3] as const),
      drag: 0.5,
      rise: 0.6,
      kind: FX_KIND.fire,
    });
  }

  update(dt: number, fog: THREE.Fog, pixelScale: number) {
    this.uniforms.uScale.value = pixelScale;
    (this.uniforms.uFogColor.value as THREE.Color).copy(fog.color).convertLinearToSRGB();
    this.uniforms.uFogNear.value = fog.near;
    this.uniforms.uFogFar.value = fog.far;
    let j = 0;
    // walk oldest first (the pool is a ring once full) into the other buffer, so survivors stay in
    // age order and the next recycle takes the genuinely oldest puff
    const from = this.pool;
    const into = this.back;
    into.length = 0;
    const len = from.length;
    for (let n = 0; n < len; n++) {
      const p = from[(this.oldest + n) % len];
      p.life += dt;
      if (p.life >= p.max) {
        this.spare.push(p);
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k + p.rise * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      into.push(p);
      j++;
      const f = p.life / p.max;
      const o = (j - 1) * 3;
      this.pos[o] = p.x;
      this.pos[o + 1] = p.y;
      this.pos[o + 2] = p.z;
      this.size[j - 1] = p.size * (1 + f * p.grow);
      this.alpha[j - 1] = p.alpha * (1 - f) * Math.min(1, p.life * 8);
      this.color[o] = p.r;
      this.color[o + 1] = p.g;
      this.color[o + 2] = p.b;
      this.kind[j - 1] = p.kind;
      this.age[j - 1] = f;
    }
    this.back = from;
    this.pool = into;
    this.oldest = 0;
    this.n = j;
    this.geo.setDrawRange(0, this.n);
    for (const k of ['position', 'aSize', 'aAlpha', 'aColor', 'aKind', 'aAge']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}

/**
 * A streamer of blowing snow: a long soft streak across the middle of the sprite with the rest empty, so
 * it lies along the ground instead of being a disc the ground cuts in half.
 */
function wispSprite(): THREE.DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 2 - 1;
      const v = ((y + 0.5) / n) * 2 - 1 - Math.sin(u * 2.6) * 0.05;
      const along = (1 - u * u) ** 2 * (0.72 + 0.28 * Math.sin(u * 9 + 1));
      const o = (y * n + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = 255;
      data[o + 3] = Math.round(255 * along * Math.exp(-((v / 0.1) ** 2)));
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** A 32 px soft disc, made in memory (no image to load). */
function flakeSprite(): THREE.DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = Math.max(0, Math.min(1, (1 - r) / 0.55));
      const o = (y * n + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = 255;
      data[o + 3] = Math.round(a * a * (3 - 2 * a) * 255);
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Falling snow in a box that travels with the camera. */
export class Snowfall {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private readonly box = new THREE.Vector3(70, 40, 70);
  private mat: THREE.PointsMaterial;

  constructor(private count: number) {
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * this.box.x;
      this.pos[i * 3 + 1] = Math.random() * this.box.y;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * this.box.z;
      this.vel[i] = 1.2 + Math.random() * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    // a soft round flake: without a sprite, points draw as hard squares, and the ones that drift
    // past the lens show up as big white tiles
    this.mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: flakeSprite(), alphaTest: 0.02, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true, fog: true });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
  }

  update(dt: number, cam: THREE.Vector3, intensity: number, windX: number, windZ: number) {
    const shown = Math.floor(this.count * Math.min(1, intensity));
    this.points.geometry.setDrawRange(0, shown);
    this.points.visible = shown > 0;
    if (!shown) return;
    this.mat.size = 0.2 + intensity * 0.1;
    const bx = this.box.x;
    const by = this.box.y;
    const bz = this.box.z;
    const t = performance.now() / 1000;
    for (let i = 0; i < shown; i++) {
      const o = i * 3;
      let x = this.pos[o] + (windX * (0.6 + intensity) + Math.sin(t + i) * 0.4) * dt;
      let y = this.pos[o + 1] - this.vel[i] * (1 + intensity * 0.8) * dt;
      let z = this.pos[o + 2] + (windZ * (0.6 + intensity) + Math.cos(t * 0.8 + i) * 0.4) * dt;
      // wrap round the camera
      x = ((((x - cam.x + bx / 2) % bx) + bx) % bx) - bx / 2 + cam.x;
      z = ((((z - cam.z + bz / 2) % bz) + bz) % bz) - bz / 2 + cam.z;
      if (y < cam.y - by / 2) y += by;
      if (y > cam.y + by / 2) y -= by;
      this.pos[o] = x;
      this.pos[o + 1] = y;
      this.pos[o + 2] = z;
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}

const ORDER = [0, 1, 2, 1, 3, 2];

/** Ribbons pressed into the snow. Each source lays down quads; old ones fade and are reused. */
/** the shade in the bottom of a track: cobalt over whatever the snow is */
const TRACK = new THREE.Color(0x6f8cc4);

export class Tracks {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private ages: Float32Array;
  private head = 0;
  private last = new Map<string, { lx: number; lz: number; rx: number; rz: number; y1: number; y2: number; x: number; z: number }>();
  /** the quad each ribbon is still drawing out, so a track always reaches the ski that is cutting it */
  private live = new Map<string, number>();
  /** seconds a track lasts (fresh snow fills them in faster) */
  life = 240;
  private readonly quad = new Float32Array(12);
  /** how deep each quad was pressed (its darkness, 0..1) */
  private depth: Float32Array;

  constructor(private terrain: Terrain, private max = 1600) {
    this.depth = new Float32Array(max);
    this.pos = new Float32Array(max * 6 * 3);
    this.col = new Float32Array(max * 6 * 4);
    this.ages = new Float32Array(max).fill(1e9);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    // a groove is snow in its own shade: it multiplies whatever light the snow has, so a track reads in sun,
    // in shadow and by moonlight alike, and never glows
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false,
      fog: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
      // (the canvas keeps its own alpha: the page must not show through a track)
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcross;\nvarying float vAcross;\nvarying vec2 vTP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = aAcross;\nvTP = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE_GLSL}\nvarying float vAcross;\nvarying vec2 vTP;`).replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        {
          // soft shoulders, the deepest shade in the middle, and the snow's own crumbs breaking it up
          float across = abs(vAcross);
          float groove = 1.0 - smoothstep(0.35, 1.0, across);
          float crumb = eNoise2(vTP * 9.0) * 0.6 + eNoise2(vTP * 26.0) * 0.4;
          groove *= 0.62 + 0.62 * smoothstep(0.2, 0.8, crumb);
          gl_FragColor.rgb = mix(vec3(1.0), gl_FragColor.rgb, clamp(groove * vColor.a, 0.0, 1.0));
        }`,
      );
    };
    mat.customProgramCacheKey = () => 'snow-tracks';
    const across = new Float32Array(max * 6);
    for (let i = 0; i < across.length; i++) across[i] = ORDER[i % 6] % 2 ? 1 : -1;
    geo.setAttribute('aAcross', new THREE.BufferAttribute(across, 1));
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Lay track from `id` at (x, z) heading (fx, fz), `half` the ribbon half width, `offset` sideways, a quad every `gap` metres. */
  add(id: string, x: number, z: number, fx: number, fz: number, half: number, offset = 0, depth = 0.35, gap = 0.6) {
    const rx = -fz;
    const rz = fx;
    const cx = x + rx * offset;
    const cz = z + rz * offset;
    const lx = cx - rx * half;
    const lz = cz - rz * half;
    const qx = cx + rx * half;
    const qz = cz + rz * half;
    const y1 = this.terrain.height(lx, lz) + 0.05;
    const y2 = this.terrain.height(qx, qz) + 0.05;
    const prev = this.last.get(id);
    this.last.set(id, { lx, lz, rx: qx, rz: qz, y1, y2, x: cx, z: cz });
    if (!prev) return;
    const d = Math.hypot(cx - prev.x, cz - prev.z);
    let slot = this.live.get(id);
    this.live.delete(id);
    if (d > 6) return;
    slot ??= this.claim();
    if (d < gap) {
      this.last.set(id, prev);
      this.live.set(id, slot);
    }
    const v = this.quad;
    v[0] = prev.lx;
    v[1] = prev.y1;
    v[2] = prev.lz;
    v[3] = prev.rx;
    v[4] = prev.y2;
    v[5] = prev.rz;
    v[6] = lx;
    v[7] = y1;
    v[8] = lz;
    v[9] = qx;
    v[10] = y2;
    v[11] = qz;
    this.put(slot, depth);
  }

  /**
   * One boot print where a foot came down: `len` heel to toe along (fx, fz), `half` its half width,
   * a touch wider at the ball than the heel. Prints share the ribbons' budget and fade the same way.
   */
  print(x: number, z: number, fx: number, fz: number, len = 0.3, half = 0.065, depth = 0.3) {
    const rx = -fz;
    const rz = fx;
    const hx = x - fx * len * 0.35;
    const hz = z - fz * len * 0.35;
    const tx = x + fx * len * 0.65;
    const tz = z + fz * len * 0.65;
    const v = this.quad;
    // (heel and toe each on their own snow: a ski's print lies along a steep hill)
    const yh = this.terrain.height(hx, hz) + 0.05;
    const yt = this.terrain.height(tx, tz) + 0.05;
    v[0] = hx - rx * half * 0.85;
    v[1] = yh;
    v[2] = hz - rz * half * 0.85;
    v[3] = hx + rx * half * 0.85;
    v[4] = yh;
    v[5] = hz + rz * half * 0.85;
    v[6] = tx - rx * half;
    v[7] = yt;
    v[8] = tz - rz * half;
    v[9] = tx + rx * half;
    v[10] = yt;
    v[11] = tz + rz * half;
    this.put(this.claim(), depth);
  }

  /** the next quad to use: the oldest one */
  private claim() {
    const i = this.head;
    this.head = (this.head + 1) % this.max;
    return i;
  }

  private put(i: number, depth: number) {
    this.depth[i] = depth;
    this.ages[i] = 0;
    const v = this.quad;
    for (let k = 0; k < 6; k++) {
      const s = ORDER[k] * 3;
      const o = (i * 6 + k) * 3;
      this.pos[o] = v[s];
      this.pos[o + 1] = v[s + 1];
      this.pos[o + 2] = v[s + 2];
      const c = (i * 6 + k) * 4;
      this.col[c] = TRACK.r;
      this.col[c + 1] = TRACK.g;
      this.col[c + 2] = TRACK.b;
      this.col[c + 3] = depth;
    }
  }

  /** Smooth snow again (a new patrol). */
  clear() {
    this.last.clear();
    this.live.clear();
    this.ages.fill(1e9);
    this.pos.fill(0);
    this.col.fill(0);
    (this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Stop a ribbon (so the next one does not join it). */
  lift(id: string) {
    this.last.delete(id);
    this.live.delete(id);
  }

  update(dt: number, snowfall: number) {
    const life = this.life / (1 + snowfall * 4);
    for (let i = 0; i < this.max; i++) {
      if (this.ages[i] > 1e8) continue;
      this.ages[i] += dt;
      const a = this.ages[i] > life ? 0 : 1 - this.ages[i] / life;
      for (let k = 0; k < 6; k++) this.col[(i * 6 + k) * 4 + 3] = this.depth[i] * Math.min(1, a * 2);
      if (a <= 0) {
        this.ages[i] = 1e9;
        for (let k = 0; k < 6; k++) this.pos.fill(0, (i * 6 + k) * 3, (i * 6 + k) * 3 + 3);
      }
    }
    (this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }
}

/**
 * Blowing snow: the wind lifting grains off the surface and streaming them past you at boot height,
 * the thing that makes a mountain feel exposed even when you are standing still. Two layers round the
 * camera, both hugging the ground: fast ice grains and slow, soft wisps. Thicker as the wind and the
 * snowfall pick up; a faint drift even on a calm day.
 */
export class GroundDrift {
  readonly group = new THREE.Group();
  private grains: THREE.Points;
  private wisps: THREE.Points;
  private gp: Float32Array;
  private gh: Float32Array;
  private wp: Float32Array;
  private wh: Float32Array;
  private gMat: THREE.PointsMaterial;
  private wMat: THREE.PointsMaterial;
  private t = 0;
  private readonly R = 26;

  constructor(private terrain: Terrain, private nGrains = 600, private nWisps = 60) {
    const mk = (n: number) => {
      const p = new Float32Array(n * 3);
      const h = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        p[i * 3] = (Math.random() - 0.5) * 2 * this.R;
        p[i * 3 + 2] = (Math.random() - 0.5) * 2 * this.R;
        // most of it at boot height, a little lifted higher
        h[i] = -Math.log(1 - Math.random() * 0.98) * 0.35;
      }
      return { p, h };
    };
    const g = mk(nGrains);
    const w = mk(nWisps);
    this.gp = g.p;
    this.gh = g.h;
    this.wp = w.p;
    this.wh = w.h;
    const sprite = flakeSprite();
    this.gMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, map: sprite, transparent: true, opacity: 0.8, depthWrite: false, fog: true });
    this.wMat = new THREE.PointsMaterial({ color: 0xf4f8ff, size: 3.2, map: wispSprite(), transparent: true, opacity: 0.1, depthWrite: false, fog: true });
    const geo = (p: Float32Array) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage));
    this.grains = new THREE.Points(geo(this.gp), this.gMat);
    this.wisps = new THREE.Points(geo(this.wp), this.wMat);
    this.grains.frustumCulled = this.wisps.frustumCulled = false;
    this.group.add(this.grains, this.wisps);
  }

  /** `wind` 0..1 (the weather's), (wx, wz) its direction; `snow` 0..1; `outdoors` 0..1. */
  update(dt: number, cam: THREE.Vector3, wind: number, wx: number, wz: number, snow: number, outdoors: number) {
    this.t += dt;
    const k = Math.min(1, (0.12 + wind * 0.9 + snow * 0.25) * outdoors);
    this.group.visible = k > 0.02;
    if (!this.group.visible) return;
    const l = Math.hypot(wx, wz) || 1;
    const dx = wx / l;
    const dz = wz / l;
    // gusts: the drift surges and eases
    const gust = 0.65 + 0.35 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.23 + 1);
    const speed = (2.5 + wind * 11) * gust;
    const shownG = Math.floor(this.nGrains * k);
    const shownW = Math.floor(this.nWisps * k);
    this.grains.geometry.setDrawRange(0, shownG);
    this.wisps.geometry.setDrawRange(0, shownW);
    this.gMat.opacity = 0.35 + 0.5 * k;
    this.wMat.opacity = 0.1 + 0.3 * k;
    // moonlit after dark, never a glow of its own
    this.wMat.color.copy(airLight.lit.value).convertSRGBToLinear();
    this.gMat.color.copy(this.wMat.color);
    const R = this.R;
    const step = (p: Float32Array, h: Float32Array, n: number, sp: number, lift: number, clear = 0) => {
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        // relative to the camera, so the field travels with you
        let x = p[o] + (dx * sp + Math.sin(this.t * 3 + i) * 0.6) * dt;
        let z = p[o + 2] + (dz * sp + Math.cos(this.t * 2.6 + i * 1.7) * 0.6) * dt;
        if (x > R) x -= 2 * R;
        else if (x < -R) x += 2 * R;
        if (z > R) z -= 2 * R;
        else if (z < -R) z += 2 * R;
        p[o] = x;
        p[o + 2] = z;
        const gx = cam.x + x;
        const gz = cam.z + z;
        p[o + 1] = this.terrain.height(gx, gz) - cam.y + clear + h[i] * lift + Math.sin(this.t * 4 + i) * 0.04;
      }
    };
    step(this.gp, this.gh, shownG, speed, 1 + wind);
    step(this.wp, this.wh, shownW, speed * 0.6, 0.6 + wind * 1.5, 0.22);
    this.group.position.copy(cam);
    (this.grains.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.wisps.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** The vfx.snow flipbook (public/fx/snow_flipbook.png): frame rectangles from its atlas, the loop's rate. */
export interface SnowLoop {
  /** each frame's rectangle in the image, 0..1, top-left origin */
  frames: { x: number; y: number; w: number; h: number }[];
  fps: number;
}

/** Read the flipbook's TexturePacker atlas and its meta (frames in name order, the loop's fps). */
export function snowLoop(atlas: { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>; meta: { size: { w: number; h: number } } }, meta: { fps?: number }): SnowLoop {
  const { w: W, h: H } = atlas.meta.size;
  const frames = Object.keys(atlas.frames)
    .sort()
    .map((k) => {
      const f = atlas.frames[k].frame;
      return { x: f.x / W, y: f.y / H, w: f.w / W, h: f.h / H };
    });
  return { frames, fps: meta.fps && meta.fps > 0 ? meta.fps : 24 };
}

/** How thick the veil is: the snowfall, mostly gone indoors, nothing on a dry day. */
export function veilAmount(snow: number, indoors: number): number {
  const s = Math.max(0, Math.min(1, snow));
  return s < 0.04 ? 0 : s * (1 - Math.max(0, Math.min(1, indoors)) * 0.95);
}

const VEIL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const VEIL_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform vec4 uNear;
  uniform vec4 uFar;
  uniform vec2 uTiles;
  uniform float uAspect;
  uniform vec2 uDrift;
  uniform float uAmount;
  uniform vec3 uTint;
  float layer(vec4 frame, float tiles, vec2 drift) {
    vec2 p = vec2(vUv.x * uAspect, 1.0 - vUv.y) * tiles + drift;
    return texture2D(uMap, frame.xy + fract(p) * frame.zw).a;
  }
  void main() {
    // the loop's flakes are faint on their own: weighted up, the near layer over the far one
    float a = layer(uNear, uTiles.x, uDrift) * 1.25 + layer(uFar, uTiles.y, uDrift * 0.45) * 0.7;
    a = min(1.0, a) * uAmount;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uTint, a);
  }
`;

/**
 * A veil of fine snow right in front of the lens, from the vfx.snow flipbook: two layers of the loop
 * (a near, coarser one and a far, finer one half a loop apart) drifting with the wind, over the 3D flakes.
 * It thickens with the snowfall, is all but gone indoors and is not drawn on a dry day or on Battery.
 */
export class SnowVeil {
  readonly mesh: THREE.Mesh;
  private readonly u: Record<string, THREE.IUniform>;
  private t = 0;
  private dx = 0;

  constructor(private readonly loop: SnowLoop, map: THREE.Texture) {
    this.u = {
      uMap: { value: map },
      uNear: { value: new THREE.Vector4() },
      uFar: { value: new THREE.Vector4() },
      uTiles: { value: new THREE.Vector2(4, 7) },
      uAspect: { value: 1 },
      uDrift: { value: new THREE.Vector2() },
      uAmount: { value: 0 },
      uTint: { value: new THREE.Color(WHITE[0], WHITE[1], WHITE[2]) },
    };
    const m = new THREE.ShaderMaterial({ vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }

  /**
   * `amount` from veilAmount; `wind` across the view, m/s (positive: to the right); the canvas in CSS px;
   * `air` the colour of the air (the fog): the flakes take the light of the hour, bright by day, dim at night.
   */
  update(dt: number, amount: number, wind: number, width: number, height: number, air: THREE.Color) {
    this.mesh.visible = amount > 0.004 && width > 0 && height > 0;
    if (!this.mesh.visible) return;
    this.t += dt;
    this.dx += dt * wind * 0.02;
    const f = this.loop.frames;
    const i = Math.floor(this.t * this.loop.fps) % f.length;
    const a = f[i];
    const b = f[(i + (f.length >> 1)) % f.length];
    (this.u.uNear.value as THREE.Vector4).set(a.x, a.y, a.w, a.h);
    (this.u.uFar.value as THREE.Vector4).set(b.x, b.y, b.w, b.h);
    // one near tile is about 190 CSS px tall, a far one about 110: flakes that read on a phone, never a grid
    (this.u.uTiles.value as THREE.Vector2).set(height / 190, height / 110);
    this.u.uAspect.value = width / height;
    (this.u.uDrift.value as THREE.Vector2).set(-this.dx, 0);
    this.u.uAmount.value = Math.min(1, amount);
    const tint = this.u.uTint.value as THREE.Color;
    tint.setRGB(WHITE[0], WHITE[1], WHITE[2]).lerp(air, 0.3);
    // never brighter than snow; dimmer as the air darkens, so night flakes do not glow
    tint.multiplyScalar(Math.min(1, 0.55 + (0.2126 * air.r + 0.7152 * air.g + 0.0722 * air.b) * 0.8));
  }
}
