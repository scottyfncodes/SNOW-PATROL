import * as THREE from 'three';
import { fbm2, mulberry32, ridged2 } from '../sim/noise';
import { pathDistance, smoothstep, type PathHit } from '../sim/geom';
import { JUMPS, LAKE, PADS, WORLD_HALF } from '../world/places';
import type { Terrain } from '../world/terrain';
import { NOISE_GLSL } from './shaderChunks';
import { rangeAt } from '../world/frontRange';
import { shared } from './materials';
import { RANGE_BANDS } from './fieldGuide';
import { detailTextures, snowUniforms } from './snowLight';

export { snowUniforms };

/**
 * The ground: snow that is a little blue in the shade and warm in the sun, wind-scoured rock on
 * the steeps, packed roads, groomed pistes and the lake's grey ice. Drawn in chunks so the ones
 * behind you are culled; a ring of far peaks closes the valley.
 */

/** `lite` (phones): the same ground with fewer reads: rock projected from two sides, the small relief nearer in. */
export function createSnowMaterial(lite = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const tex = detailTextures();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFresh = snowUniforms.fresh;
    shader.uniforms.uSparkle = snowUniforms.sparkle;
    shader.uniforms.uSnowLit = snowUniforms.lit;
    shader.uniforms.uSnowShade = snowUniforms.shade;
    shader.uniforms.uSnowWind = snowUniforms.wind;
    shader.uniforms.uTime = shared.time;
    if (tex) {
      shader.uniforms.uRock = { value: tex.rock };
      shader.uniforms.uSnowN = { value: tex.snowN };
      shader.defines = { ...(shader.defines ?? {}), USE_DETAIL: '' };
    }
    if (lite) shader.defines = { ...(shader.defines ?? {}), LITE: '' };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\nattribute vec2 aGround;\nattribute vec4 aNz;\nattribute vec2 aNz2;\nattribute vec3 aLane;\nvarying vec3 vLane;\nvarying vec2 vGround;\nvarying vec4 vNz;\nvarying vec2 vNz2;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);
        vGround = aGround;
        // the slow noises, baked per vertex when the ground is built (see groundNoise)
        vNz = aNz;
        vNz2 = aNz2;
        vLane = aLane;
`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${NOISE_GLSL}
        varying vec3 vWP;
        varying vec3 vWN;
        varying vec2 vGround;
        varying vec4 vNz;
        varying vec2 vNz2;
        varying vec3 vLane;
        uniform float uFresh;
        uniform float uSparkle;
        uniform vec3 uSnowLit;
        uniform vec3 uSnowShade;
        uniform vec2 uSnowWind;
        #ifdef USE_DETAIL
          uniform sampler2D uRock;
          uniform sampler2D uSnowN;
        #endif
        vec3 gRockTex;
        float gRock;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wp = vWP.xz;
        float sDist = length(vViewPosition);
        float d1 = vNz.x;
        // Where the rock shows: the per-vertex mask (steepness, scoured crests, streaks down the fall
        // line), then broken up by the rock's own grain at two sizes, so its edge is ribs, chutes and
        // ledges with snow lying in them rather than a soft-edged stain.
        float rockM = vGround.x + vNz.y;
        gRock = 0.0;
        gRockTex = vec3(0.0);
        vec3 rockCol = vec3(0.3);
        if (rockM > 0.14) {
          #ifdef USE_DETAIL
            // projected from the sides (rock faces are steep): one read per axis at 48 m for the shape of the
            // cliff, readable from across the valley, and one at 9 m for the stone itself, near you
            vec3 an = pow(abs(vWN) + 1e-3, vec3(4.0));
            #ifdef LITE
              an.y = 0.0;
            #endif
            an /= an.x + an.y + an.z;
            // the big shapes lie along tilted beds
            vec3 mp = vWP * vec3(0.021, 0.03, 0.021);
            vec3 tx = texture2D(uRock, mp.zy).rgb;
            vec3 tz = texture2D(uRock, mp.xy).rgb;
            #ifdef LITE
              vec3 ty = vec3(0.5);
            #else
              vec3 ty = texture2D(uRock, mp.xz).rgb;
            #endif
            float macro = tx.b * an.x + ty.b * an.y + tz.b * an.z;
            vec2 rx = tx.rg * 2.0 - 1.0;
            vec2 rz = tz.rg * 2.0 - 1.0;
            vec2 ry = ty.rg * 2.0 - 1.0;
            gRockTex = (vec3(0.0, rx.y, rx.x) * an.x + vec3(rz.x, rz.y, 0.0) * an.z + vec3(ry.x, 0.0, ry.y) * an.y) * 1.25;
            float grain = 0.5;
            #ifdef LITE
              float rockNear = 1.0 - smoothstep(50.0, 90.0, sDist);
            #else
              float rockNear = 1.0 - smoothstep(110.0, 190.0, sDist);
            #endif
            if (rockNear > 0.0) {
              tx = texture2D(uRock, vWP.zy * 0.11).rgb;
              tz = texture2D(uRock, vWP.xy * 0.11).rgb;
              #ifndef LITE
                ty = texture2D(uRock, vWP.xz * 0.11).rgb;
              #endif
              grain = mix(0.5, tx.b * an.x + ty.b * an.y + tz.b * an.z, rockNear);
              rx = tx.rg * 2.0 - 1.0;
              rz = tz.rg * 2.0 - 1.0;
              ry = ty.rg * 2.0 - 1.0;
              gRockTex += (vec3(0.0, rx.y, rx.x) * an.x + vec3(rz.x, rz.y, 0.0) * an.z + vec3(ry.x, 0.0, ry.y) * an.y) * 0.75 * rockNear;
              // underfoot, the stone once more at two metres to the tile, on whichever side it faces most
              float foot = 1.0 - smoothstep(7.0, 20.0, sDist);
              if (foot > 0.0) {
                vec3 aw = abs(vWN);
                vec2 fp = aw.y > 0.62 ? vWP.xz : (aw.x > aw.z ? vWP.zy : vWP.xy);
                vec3 f = texture2D(uRock, fp * 0.47).rgb;
                grain = mix(grain, grain * 0.45 + f.b * 0.6, foot);
                gRockTex += vec3(f.r - 0.5, 0.0, f.g - 0.5) * 1.1 * foot;
              }
            }
          #else
            float macro = vNz.w;
            float grain = 0.5;
          #endif
          // beds: tilted, bent bands across the faces; snow lies on the ledge at the top of each
          // (uneven: each bed its own thickness, broken where the grain breaks it, gone in places)
          float bed = vWP.y * 0.105 + vWP.x * 0.03 - vWP.z * 0.018 + vNz2.x * 3.4 + d1 * 1.6 + macro * 0.9;
          bed += 0.35 * sin(bed * 2.3 + 1.0);
          float ledge = fract(bed);
          float shelf = smoothstep(0.55, 0.78, ledge) * (1.0 - smoothstep(0.88, 1.0, ledge)) * smoothstep(0.3, 0.6, vNz.w + (grain - 0.5) * 0.5);
          float edge = rockM + (macro - 0.5) * 1.15 + (grain - 0.5) * 0.45 - shelf * (0.4 - 0.28 * smoothstep(0.75, 0.4, vWN.y));
          gRock = smoothstep(0.42, 0.54, edge);
          gRock *= 1.0 - smoothstep(0.88, 0.97, vWN.y) * 0.5;
          // Colorado granite: cold grey, iron-stained in patches, dark in its cracks and under each bed
          vec3 rockTint = mix(vec3(0.33, 0.335, 0.365), vec3(0.4, 0.33, 0.275), smoothstep(0.42, 0.72, vNz.z) * 0.8);
          rockCol = rockTint * (0.36 + macro * 0.75 + grain * 0.4) * (0.84 + 0.3 * vNz.w);
          rockCol *= 0.78 + 0.3 * smoothstep(0.0, 0.35, ledge);
        }
        // Snow: wind-packed slabs slightly greyer, fresh drifts brighter
        vec3 snowCol = diffuseColor.rgb * (0.97 + 0.05 * d1);
        snowCol *= mix(1.0, 0.94 + 0.06 * vNz2.y, vGround.y);
        // The worked ground: two packed ruts down a road, their edges ragged; the groomer's corduroy on a
        // piste is in the normal, below
        float road = vLane.z;
        if (road > 0.02) {
          float wob = (eNoise2(wp * 0.35) - 0.5) * 0.5;
          float rut = 1.0 - smoothstep(0.28, 0.62, abs(abs(vLane.x + wob) - 1.05));
          float rough = eNoise2(wp * 1.7) * 0.6 + eNoise2(wp * 5.0) * 0.4;
          snowCol *= mix(vec3(1.0), vec3(0.83, 0.82, 0.83), road * rut * (0.55 + 0.45 * rough));
          snowCol *= 1.0 - road * 0.07 * rough;
        }
        diffuseColor.rgb = mix(snowCol, rockCol, gRock);
        `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // The snow's own shape, in metres, lit from its true slope: wind drifts tens of metres long,
          // softer lumps between them, and up close sastrugi, the ridges the wind carves across itself.
          // Only on snow within 420 m (beyond, the relief is under a pixel), sastrugi within 60 m.
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec2 g = vec2(0.0);
          #ifdef LITE
            const float REACH = 240.0;
          #else
            const float REACH = 420.0;
          #endif
          if (sDist < REACH && gRock < 0.99) {
            vec2 p = vWP.xz;
            vec2 w = uSnowWind;
            vec2 across = vec2(-w.y, w.x);
            // warped, slowly, so nothing lines up into a pattern
            float wn = eNoise2(p * 0.013 + 3.1);
            vec2 q = p + vec2(wn, 1.0 - wn) * 38.0;
            vec2 uv = vec2(dot(q, w), dot(q, across));
            float far = 1.0 - smoothstep(REACH * 0.38, REACH, sDist);
            vec3 a = eNoise2D(uv * vec2(0.016, 0.045));
            g += (w * a.y * 0.016 + across * a.z * 0.045) * 2.1 * far;
            vec3 b = vec3(0.5, 0.0, 0.0);
            float mid = 1.0 - smoothstep(REACH * 0.25, REACH * 0.5, sDist);
            if (mid > 0.0) {
              b = eNoise2D(uv * vec2(0.075, 0.13) + 5.2);
              g += (w * b.y * 0.075 + across * b.z * 0.13) * 0.55 * mid;
            }
            float nearK = 1.0 - smoothstep(16.0, 60.0, sDist);
            // worked snow is flat: no sastrugi on a road or a groomed run
            float wild = 1.0 - max(vLane.y, vLane.z) * 0.85;
            if (nearK > 0.0) {
              vec3 c = eNoise2D(uv * vec2(0.16, 0.8) + b.x * 1.4);
              // squared: broad troughs, narrow backs
              g += (w * c.y * 0.16 + across * c.z * 0.8) * 2.0 * c.x * 0.1 * nearK * wild;
            }
            g *= (1.0 - uFresh * 0.4) * mix(1.0, wild, 0.6);
            // corduroy: the groomer's combed ridges, a hand's width apart, running down the piste
            float comb = vLane.y * (1.0 - smoothstep(12.0, 34.0, sDist)) * (1.0 - uFresh * 0.55);
            if (comb > 0.01) {
              vec2 side = vec2(dFdx(vLane.x), dFdy(vLane.x));
              vec2 px = vec2(dFdx(p.x), dFdy(p.x));
              vec2 pz = vec2(dFdx(p.y), dFdy(p.y));
              float det = px.x * pz.y - px.y * pz.x;
              // which way is "across the run", from how the lane coordinate changes over the ground
              vec2 dir = abs(det) > 1e-9 ? vec2(side.x * pz.y - side.y * pz.x, side.y * px.x - side.x * px.y) / det : vec2(1.0, 0.0);
              float aa = 1.0 - smoothstep(0.3, 0.85, fwidth(vLane.x) * 27.0);
              // each pass of the machine is five metres wide, combed its own way, with a low seam between
              float pass = vLane.x / 5.2 + 0.5;
              float seam = fract(pass) - 0.5;
              float row = eNoise2(vec2(floor(pass) * 7.3, 2.0) + p * 0.05);
              g += normalize(dir + 1e-5) * (cos(vLane.x * 27.0 + row * 5.0) * (0.12 + 0.1 * row) * aa - seam * exp(-seam * seam * 420.0) * 5.0) * comb;
            }
            g *= 1.0 - gRock;
          }
          vec3 bump = vec3(g.x, 0.0, g.y);
          nw = normalize(nw - (bump - nw * dot(bump, nw)));
          #ifdef USE_DETAIL
            // the scans' relief: the snow's only up close (it is gone by 70 m), the rock's at every distance
            vec3 pSnow = vec3(0.0);
            float near = 1.0 - smoothstep(18.0, 70.0, sDist);
            if (near > 0.0 && gRock < 0.996) {
              vec2 sn = texture2D(uSnowN, vWP.xz * 0.23).xy * 2.0 - 1.0;
              pSnow = vec3(sn.x, 0.0, sn.y) * 0.3 * near;
            }
            nw = normalize(nw + mix(pSnow, gRockTex, gRock));
          #endif
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.86, 0.95, gRock);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          // Field Guide Alpine: snow is never white. The sun's light on it leans cream (peach at the ends
          // of the day), the sky's light in its shade leans cobalt-violet, so the form of every drift
          // and slope reads as two planes of colour, not one grey
          float snowAmt = 1.0 - gRock;
          vec3 dirL = reflectedLight.directDiffuse + reflectedLight.directSpecular;
          vec3 indL = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular;
          outgoingLight = mix(outgoingLight, dirL * uSnowLit + indL * uSnowShade + totalEmissiveRadiance, snowAmt);
        }
        {
          // glints: single crystals that flash as you move, only where the sun is on the snow
          float dist = length(vViewPosition);
          if (dist < 34.0 && gRock < 0.5) {
            vec2 gp = vWP.xz * 5.0;
            vec2 cell = floor(gp);
            float h = eHash2(cell);
            vec3 v = normalize(vViewPosition);
            float flash = fract(h * 91.7 + dot(v, vec3(3.1, 1.7, 2.3)) * 3.0);
            vec2 at = vec2(fract(h * 17.3), fract(h * 53.9)) * 0.6 + 0.2;
            // never smaller than a pixel, or it would crawl
            float size = max(0.03, 0.75 * length(fwidth(gp)));
            float g = step(0.9, h) * smoothstep(0.8, 1.0, flash) * (1.0 - smoothstep(size * 0.35, size, length(fract(gp) - at)));
            float sunny = smoothstep(0.25, 0.6, dot(reflectedLight.directDiffuse, vec3(0.333)));
            outgoingLight += vec3(1.0, 0.97, 0.9) * g * sunny * uSparkle * smoothstep(34.0, 6.0, dist) * 1.6;
          }
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => (lite ? 'snow-terrain-v10-lite' : 'snow-terrain-v10');
  return m;
}

// high-country snow: near-white with a cold cast in the shade; packed roads and yards a dirty
// cream where machines and boots have worked them; the lake's grey-green ice
const SNOW = new THREE.Color(0.95, 0.965, 0.99);
const SHADE = new THREE.Color(0.84, 0.88, 0.96);
const ROAD = new THREE.Color(0.8, 0.76, 0.72);
const TRACK = new THREE.Color(0.88, 0.86, 0.84);
const PISTE = new THREE.Color(0.985, 0.99, 1.0);
const ICE = new THREE.Color(0.6, 0.74, 0.76);
const YARD = new THREE.Color(0.84, 0.8, 0.76);

/** The snow side of the ground's colour (snow, roads, yards, ice); the rock is the shader's. */
function groundColor(t: Terrain, x: number, z: number, nx: number, ny: number, nz: number, out: THREE.Color): THREE.Color {
  out.copy(SNOW);
  out.lerp(SHADE, Math.max(0, -nz * 0.9 + nx * 0.3) * 0.6);
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < LAKE.r) out.lerp(ICE, smoothstep(LAKE.r, LAKE.r - 14, ld) * (0.75 + fbm2(x / 20, z / 20, 2, 6) * 0.25));
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) out.lerp(YARD, smoothstep(p.r, p.r * 0.6, d) * 0.55);
  }
  const r = t.onRoute(x, z, 1.5);
  if (r) {
    const k = smoothstep(r.route.width + 1.5, r.route.width * 0.4, r.d);
    out.lerp(r.route.kind === 'road' ? ROAD : r.route.kind === 'track' ? TRACK : PISTE, k);
  }
  return out;
}

const n01 = (v: number) => Math.min(1, Math.max(0, 0.5 + v * 0.6));
/**
 * The ground's slow noises, once per vertex at build time (they change over 10 m or more, the grid is
 * 6 m): x large-scale variation, y where snow clings (streaks down the fall line plus a broad breakup,
 * centred on 0), z iron staining, w rock brightness; then the strata's bend and the snow's packing.
 */
export function groundNoise(x: number, z: number, nx: number, nz: number, out: Float32Array, o: number, out2: Float32Array, o2: number) {
  const l = Math.hypot(nx, nz) || 1;
  const fx = nx / l;
  const fz = nz / l;
  const along = x * fx + z * fz;
  const across = -x * fz + z * fx;
  const streak = n01(fbm2(across * 0.09, along * 0.022, 4, 61));
  const broad = n01(fbm2(x * 0.045, z * 0.045, 4, 62));
  out[o] = n01(fbm2(x * 0.05, z * 0.05, 4, 63));
  out[o + 1] = (streak - 0.5) * 0.5 + (broad - 0.5) * 0.35;
  out[o + 2] = n01(fbm2(x * 0.012, z * 0.012, 4, 64));
  out[o + 3] = n01(fbm2(x * 0.07, z * 0.07, 4, 65));
  out2[o2] = n01(fbm2(x * 0.02, z * 0.02, 4, 66));
  out2[o2 + 1] = n01(fbm2(x * 0.03, z * 0.03, 4, 67));
}

/**
 * Where the mountain shows through (x) and where the wind has packed and scoured it (y), 0..1.
 * Rock: the steeps (from about 30 degrees, snow clinging in noise-shaped streaks), the crests the wind
 * strips bare (convex ground stands above its neighbours), and more of it high up. Never on a road,
 * a pad, the piste or the lake.
 */
export function groundMasks(t: Terrain, x: number, z: number, ny: number): [number, number] {
  const slope = Math.acos(Math.min(1, ny));
  const cling = fbm2(x / 30, z / 30, 2, 31) * 0.14;
  let rock = smoothstep(0.5 + cling, 0.72 + cling, slope);
  const h = t.height(x, z);
  const around = (t.height(x + 16, z) + t.height(x - 16, z) + t.height(x, z + 16) + t.height(x, z - 16)) / 4;
  const crest = smoothstep(1.2, 4.5, h - around);
  rock = Math.max(rock, crest * smoothstep(0.12, 0.4, slope) * 0.75);
  rock = Math.min(1, rock * (1 + smoothstep(520, 780, h) * 0.35));
  // windward (west-facing), exposed ground is packed and scoured
  const scour = Math.min(1, crest * 0.8 + smoothstep(0.2, 0.6, slope) * 0.4);
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6) rock = 0;
  for (const p of PADS) if (Math.hypot(x - p.x, z - p.z) < p.r + 4) rock *= 0.15;
  const r = t.onRoute(x, z, 3);
  if (r) rock *= 1 - smoothstep(r.route.width + 3, r.route.width, r.d);
  return [rock, scour];
}

/**
 * The worked ground, per vertex: how far across the lane this is (signed metres, for the ruts and the
 * groomer's comb), how much of it is groomed piste, and how much is road. The distance is filled in
 * well past the lane's edge so it interpolates cleanly over the 6 m grid.
 */
const _lane: PathHit = { d: 0, t: 0, s: 0, px: 0, pz: 0, tx: 1, tz: 0 };
export function groundLane(t: Terrain, x: number, z: number, out: Float32Array, o: number) {
  let best = 1e9;
  out[o] = out[o + 1] = out[o + 2] = 0;
  for (const g of t.routes) {
    const w = g.route.width + 10;
    const l = g.line;
    if (x < l.minX - w || x > l.maxX + w || z < l.minZ - w || z > l.maxZ + w) continue;
    pathDistance(l, x, z, _lane);
    if (_lane.d > w || _lane.d >= best) continue;
    best = _lane.d;
    out[o] = (x - _lane.px) * -_lane.tz + (z - _lane.pz) * _lane.tx;
    const k = smoothstep(g.route.width + 1.5, g.route.width * 0.6, _lane.d);
    out[o + 1] = g.route.kind === 'piste' ? k : 0;
    out[o + 2] = g.route.kind === 'piste' ? 0 : k * (g.route.kind === 'road' ? 1 : 0.7);
  }
}

export function buildTerrain(t: Terrain, lite = false): THREE.Group {
  const group = new THREE.Group();
  const material = createSnowMaterial(lite);
  const n = t.n;
  const chunks = 8;
  const per = (n - 1) / chunks;
  const col = new THREE.Color();
  // normals from the grid
  const normals = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const H = t.heights;
      const l = H[j * n + Math.max(0, i - 1)];
      const r = H[j * n + Math.min(n - 1, i + 1)];
      const u = H[Math.max(0, j - 1) * n + i];
      const d = H[Math.min(n - 1, j + 1) * n + i];
      const nx = l - r;
      const nz = u - d;
      const ny = 4 * t.cell;
      const len = Math.hypot(nx, ny, nz);
      normals.set([nx / len, ny / len, nz / len], (j * n + i) * 3);
    }
  for (let cj = 0; cj < chunks; cj++)
    for (let ci = 0; ci < chunks; ci++) {
      const i0 = Math.round(ci * per);
      const j0 = Math.round(cj * per);
      const i1 = Math.round((ci + 1) * per);
      const j1 = Math.round((cj + 1) * per);
      const w = i1 - i0 + 1;
      const h = j1 - j0 + 1;
      const pos = new Float32Array(w * h * 3);
      const nor = new Float32Array(w * h * 3);
      const cols = new Float32Array(w * h * 3);
      const ground = new Float32Array(w * h * 2);
      const nz4 = new Float32Array(w * h * 4);
      const nz2 = new Float32Array(w * h * 2);
      const lane = new Float32Array(w * h * 3);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const gi = i0 + i;
          const gj = j0 + j;
          const k = (j * w + i) * 3;
          const x = -WORLD_HALF + gi * t.cell;
          const z = -WORLD_HALF + gj * t.cell;
          pos[k] = x;
          pos[k + 1] = t.heights[gj * n + gi];
          pos[k + 2] = z;
          const g = (gj * n + gi) * 3;
          nor[k] = normals[g];
          nor[k + 1] = normals[g + 1];
          nor[k + 2] = normals[g + 2];
          groundColor(t, x, z, nor[k], nor[k + 1], nor[k + 2], col);
          const [rk, sc] = groundMasks(t, x, z, nor[k + 1]);
          ground[(j * w + i) * 2] = rk;
          ground[(j * w + i) * 2 + 1] = sc;
          groundNoise(x, z, nor[k], nor[k + 2], nz4, (j * w + i) * 4, nz2, (j * w + i) * 2);
          groundLane(t, x, z, lane, k);
          cols[k] = col.r;
          cols[k + 1] = col.g;
          cols[k + 2] = col.b;
        }
      const idx: number[] = [];
      for (let j = 0; j < h - 1; j++)
        for (let i = 0; i < w - 1; i++) {
          const a = j * w + i;
          const b = a + 1;
          const c = a + w;
          const d = c + 1;
          // same split as Terrain.height: a-c-b, c-d-b
          idx.push(a, c, b, c, d, b);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.setAttribute('aGround', new THREE.BufferAttribute(ground, 2));
      geo.setAttribute('aNz', new THREE.BufferAttribute(nz4, 4));
      geo.setAttribute('aNz2', new THREE.BufferAttribute(nz2, 2));
      geo.setAttribute('aLane', new THREE.BufferAttribute(lane, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  group.add(buildJumps(t, material));
  group.add(...buildBackdrop(t, lite));
  return group;
}

/**
 * The jumps (kickers in the park, rollers and the cornice on the run): a fine patch of the same snow,
 * shaped by Terrain.height (which carries them), laid a whisker over the coarse terrain so the edges
 * meet it. One mesh for all of them.
 */
function buildJumps(t: Terrain, material: THREE.Material): THREE.Mesh {
  const pos: number[] = [];
  const nor: number[] = [];
  const cols: number[] = [];
  const ground: number[] = [];
  const nz4: number[] = [];
  const nz2: number[] = [];
  const idx: number[] = [];
  const col = new THREE.Color();
  const n = { x: 0, y: 1, z: 0 };
  const a4 = new Float32Array(4);
  const a2 = new Float32Array(2);
  const a3 = new Float32Array(3);
  const lane: number[] = [];
  for (const j of JUMPS) {
    if (j.kind !== 'kicker') continue;
    const fx = -Math.sin(j.yaw);
    const fz = -Math.cos(j.yaw);
    const L = j.len + 4;
    const W = j.w + 7;
    // fine enough along the line for a kicker's curved transition and its lip, coarse across
    const nu = Math.ceil(L / (j.kind === 'kicker' ? 0.6 : 1.2));
    const nv = Math.ceil(W / (j.kind === 'kicker' ? 1.2 : 2.4));
    const base = pos.length / 3;
    for (let b = 0; b <= nv; b++)
      for (let a = 0; a <= nu; a++) {
        const u = -2 - j.len / 2 + (a / nu) * L;
        const v = -W / 2 + (b / nv) * W;
        const x = j.x + fx * u - fz * v;
        const z = j.z + fz * u + fx * v;
        // the edge rows sit exactly on the snow; inside, a whisker over it
        const edge = a === 0 || b === 0 || a === nu || b === nv;
        pos.push(x, t.height(x, z) + (edge ? -0.05 : 0.04), z);
        t.normal(x, z, n);
        nor.push(n.x, n.y, n.z);
        groundColor(t, x, z, n.x, n.y, n.z, col);
        cols.push(col.r, col.g, col.b);
        const [rk, sc] = groundMasks(t, x, z, n.y);
        ground.push(rk * 0, sc);
        groundNoise(x, z, n.x, n.z, a4, 0, a2, 0);
        nz4.push(...a4);
        nz2.push(...a2);
        groundLane(t, x, z, a3, 0);
        lane.push(...a3);
      }
    for (let b = 0; b < nv; b++)
      for (let a = 0; a < nu; a++) {
        const i0 = base + b * (nu + 1) + a;
        const i1 = i0 + 1;
        const i2 = i0 + nu + 1;
        const i3 = i2 + 1;
        // the terrain's winding: a-c-b, c-d-b
        idx.push(i0, i2, i1, i2, i3, i1);
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setAttribute('aGround', new THREE.Float32BufferAttribute(ground, 2));
  geo.setAttribute('aNz', new THREE.Float32BufferAttribute(nz4, 4));
  geo.setAttribute('aNz2', new THREE.Float32BufferAttribute(nz2, 2));
  geo.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'jumps';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/**
 * The range that rings the valley, planned like a field-guide plate: three ridge bands one behind the
 * other, each with a silhouette of its own and its own step of haze, so the eye reads depth in planes.
 * - the foothills: rounded, timbered ridges 0.6 km out, dark spruce broken by glades and slide paths;
 * - the range: serrated granite 1.75 km out, snow held in its bowls and couloirs;
 * - the peaks: a skyline of separate summits 3.3 km out, highest behind Kessel Bowl, palest of all.
 * The bands meet in saddles, so the surface is one closed mesh (one draw call) with no gaps to see
 * through from the helicopter. Erosion detail comes from the GITCRAFT WorldCraft heightfield
 * (src/world/frontRange.ts) on the flanks. Light falls on it in a few soft bands (the screen-print
 * look) and each band is lifted toward the haze by its own amount before the distance fog.
 */
/** distances of the range's rings beyond the valley's edge (m): dense across each crest */
export const RANGE_RINGS = (() => {
  // dense near the valley's edge, where the range eases up out of the valley floor (see buildBackdrop)
  const r = new Set<number>([0, 25, 60, 105, 160, 225, 300, 380]);
  for (const b of RANGE_BANDS) for (let i = 0; i <= 16; i++) r.add(Math.round(b.d + b.w * 1.15 * (i / 8 - 1) * Math.abs(i / 8 - 1) ** 0.35));
  r.add(RANGE_BANDS[2].d + RANGE_BANDS[2].w * 1.25);
  return [...r].filter((v) => v >= 0).sort((a, b) => a - b);
})();

/** bumps along the azimuth, irregularly spaced: azimuth (rad), half-width (rad), height (0..1) */
function bumps(seed: number, gap: [number, number], width: [number, number], low: number): [number, number, number][] {
  const rnd = mulberry32(seed);
  const out: [number, number, number][] = [];
  let a = rnd() * gap[0];
  while (a < Math.PI * 2 - gap[0] * 0.6) {
    out.push([a, width[0] + rnd() * (width[1] - width[0]), low + rnd() * (1 - low)]);
    a += gap[0] + rnd() * (gap[1] - gap[0]);
  }
  return out;
}
/** the far band's summits, the range's teeth and the foothills' rounded tops */
const SUMMITS = bumps(1414, [0.2, 0.46], [0.13, 0.27], 0.35);
const TEETH = bumps(2718, [0.05, 0.16], [0.025, 0.07], 0.2);
const HILLS = bumps(3141, [0.07, 0.22], [0.06, 0.16], 0.3);
/** the tallest of `set` at azimuth `a`, each shaped p^`sharp` (pointed > 1, rounded < 1) */
function skyline(set: [number, number, number][], a: number, sharp: number): number {
  let v = 0;
  for (const [sa, sw, sh] of set) {
    let da = Math.abs(a - sa);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da >= sw) continue;
    const p = 1 - da / sw;
    v = Math.max(v, sh * (sharp < 1 ? Math.sqrt(1 - (1 - p) * (1 - p)) : p ** sharp));
  }
  return v;
}

/** crest height of each band above the valley's foot, along the azimuth `a` */
export function crestHeights(a: number): [number, number, number] {
  const cx = Math.cos(a);
  const cz = Math.sin(a);
  // the north (behind Kessel Bowl, -z) carries the big peaks; the south opens to lower ridges
  const north = smoothstep(0.25, -0.85, cz);
  const [b1, b2, b3] = RANGE_BANDS;
  // foothills: long, rounded crests
  // a run of separate, rounded hills, no two alike
  const f = 0.4 * n01(fbm2(cx * 1.7 + 9, cz * 1.7, 2, 71)) + 0.6 * skyline(HILLS, a, 0.5);
  const h1 = b1.crest[0] + (b1.crest[1] - b1.crest[0]) * f + b1.north * north;
  // the range: a serrated line, sharp teeth on a slow swell
  const swell = n01(fbm2(cx * 2.1, cz * 2.1 + 5, 2, 72));
  const teeth = 0.55 * skyline(TEETH, a, 1.3) + 0.45 * ridged2(cx * 5 + 3, cz * 5, 2, 73);
  const h2 = b2.crest[0] + (b2.crest[1] - b2.crest[0]) * (0.4 * swell + 0.6 * teeth) + b2.north * north;
  // the peaks: separate pyramids on a high shoulder
  const pk = skyline(SUMMITS, a, 1.08);
  const shoulder = n01(fbm2(cx * 3 + 11, cz * 3, 3, 74));
  const h3 = b3.crest[0] + (b3.crest[1] - b3.crest[0]) * (0.15 * shoulder + 0.85 * pk) + b3.north * north + (ridged2(cx * 7, cz * 7 + 7, 2, 75) - 0.45) * 130;
  return [h1, h2, h3];
}

/** the band profiles across a crest: pointed and concave on the flanks (0..1) */
const profile = (t: number, sharp: number) => {
  const p = Math.max(0, 1 - Math.abs(t));
  return sharp > 0 ? p ** (1 + sharp) : p * p * (3 - 2 * p);
};
/** smooth maximum, so the saddles between bands have no crease */
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};

function buildBackdrop(t: Terrain, lite: boolean): THREE.Object3D[] {
  const seg = 640;
  const rings = RANGE_RINGS.length;
  const nv = rings * (seg + 1);
  const pos = new Float32Array(nv * 3);
  const haze = new Float32Array(nv);
  const bandOf = new Uint8Array(nv);
  const baseOf = new Float32Array(nv);
  const riseOf = new Float32Array(nv);
  const base0 = (i: number) => baseOf[i];
  const idx: number[] = [];
  const crests = Array.from({ length: seg + 1 }, (_, s) => crestHeights((s / seg) * Math.PI * 2));
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      // the first ring follows the square edge of the valley exactly, the rest spread out round it
      const edge = (WORLD_HALF - 2) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const R = RANGE_RINGS[r];
      const rad = edge + R;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const foot = t.height(Math.cos(a) * edge, Math.sin(a) * edge);
      const base = foot * 0.55 + 60;
      // the valley's own slopes run out into the foothills
      let y = foot + (base + 80 - foot) * smoothstep(0, 420, R);
      let best = 0;
      let bestY = -1e9;
      RANGE_BANDS.forEach((b, i) => {
        // the crest line wanders in and out, so no band is a circle
        const dd = b.d + fbm2(Math.cos(a) * 3 + i * 7, Math.sin(a) * 3, 2, 76 + i) * b.w * 0.35;
        const ww = b.w * (0.8 + 0.4 * n01(fbm2(Math.cos(a) * 2.5, Math.sin(a) * 2.5 + i * 3, 2, 79 + i)));
        const yb = base + crests[s][i] * profile((R - dd) / ww, i === 0 ? 0 : i === 1 ? 0.3 : 0.16);
        if (yb > bestY) {
          bestY = yb;
          best = i;
        }
        y = smax(y, yb, i === 0 ? 120 : 160);
      });
      // erosion on the flanks: gullies and spurs from the WorldCraft heightfield, low-passed to what the
      // mesh can carry (anything finer than the rings draws as vertical streaks)
      const flank = smoothstep(base + 40, base + 260, y);
      const hu = 0.5 + x / 10400;
      const hv = 0.5 + z / 10400;
      const e = 0.008;
      const hf = (rangeAt(hu, hv) * 2 + rangeAt(hu + e, hv) + rangeAt(hu - e, hv) + rangeAt(hu, hv + e) + rangeAt(hu, hv - e)) / 6;
      y += (hf - 0.45) * 90 * flank;
      // Spurs and couloirs: a real summit is a knot of ridges, not a cone. Ridged noise, bent so no two
      // ribs run parallel, cut into the flanks of the range and the peaks and left off the round foothills.
      if (best > 0) {
        const tall = crests[s][best];
        const up = Math.min(1, Math.max(0, (bestY - base) / tall));
        const wx = x + fbm2(x / 700, z / 700, 2, 81) * 260;
        const wz = z + fbm2(x / 700, z / 700, 2, 82) * 260;
        const rib = ridged2(wx / 620, wz / 620, 3, 83) - 0.52;
        y += rib * tall * (best === 1 ? 0.3 : 0.36) * smoothstep(0.08, 0.45, up) * (1 - 0.45 * up);
      }
      // Ease up out of the valley: the bands' smooth maximum and the flank erosion lifted the first rings
      // about 100 m within 60 m of the valley's edge, a vertical grey curtain under the foothills seen from
      // the valley floor. The surface now leaves the valley at the valley's own grade and steepens over
      // the first 360 m, so that strip reads as snowy, timbered slope running up into the foothills.
      y = foot + (y - foot) * smoothstep(0, 360, R) ** 0.8;
      if (r === 0) y = foot - 1;
      const o = (r * (seg + 1) + s) * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
      const v = r * (seg + 1) + s;
      bandOf[v] = R < RANGE_BANDS[0].d * 0.5 ? 0 : best;
      haze[v] = RANGE_BANDS[bandOf[v]].haze;
      baseOf[v] = base;
      // how far up its own band this point stands (0 at the foot, 1 at the crest): haze pools low
      riseOf[v] = Math.min(1, Math.max(0, (y - base) / Math.max(60, crests[s][bandOf[v]])));
    }
  }
  for (let r = 0; r < rings - 1; r++)
    for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s;
      const b = a + 1;
      const cc = a + seg + 1;
      const d = cc + 1;
      idx.push(a, b, cc, b, d, cc);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  const cols = new Float32Array(pos.length);
  const rise = new Float32Array(nv);
  const rockOf = new Float32Array(nv);
  const timberOf = new Float32Array(nv);
  const c = new THREE.Color();
  const SNOW = new THREE.Color(0.93, 0.95, 0.98);
  // Engelmann spruce seen from kilometres away: a dark blue-green, never black. (Character Evolution: a
  // touch bluer and lighter, frosted, so a far forest reads as winter woods behind the snow instead of
  // a muddy smear on a phone)
  const TIMBER = new THREE.Color(0.06, 0.1, 0.105);
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const ny = nor.getY(i);
    const slope = Math.acos(Math.min(1, Math.max(-1, ny)));
    const n2 = fbm2(x / 140, z / 140, 2, 43);
    const band = bandOf[i];
    // Snow lies below a band's own steepness limit: the far peaks are mostly white, the range is
    // granite with snow in its bowls, the foothills carry snow wherever the trees open. Where the rock
    // shows is kept apart (aRock) so the shader can break its edge up with the stone's own grain.
    const lim = [0.86, 0.6, 0.7][band];
    rockOf[i] = 1 - smoothstep(lim + 0.2 + n2 * 0.1, lim - 0.22 + n2 * 0.1, slope);
    c.copy(SNOW);
    // timber: the foothills are dark forest in big patches broken by snowy glades; on the range only
    // its lowest slopes; the peaks none
    const patches = smoothstep(-0.45, -0.05, fbm2(x / 420, z / 420, 3, 49) + n2 * 0.25);
    const low = smoothstep(base0(i) + 260, base0(i) + 60, y);
    const timber = band === 0 ? patches * (0.75 + 0.25 * low) : band === 1 ? patches * low * 0.8 : 0;
    const wooded = timber * smoothstep(0.95, 0.5, slope);
    c.lerp(TIMBER, wooded * 0.9);
    timberOf[i] = band === 0 ? wooded : 0;
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
    rise[i] = riseOf[i];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aHaze', new THREE.BufferAttribute(haze, 1));
  geo.setAttribute('aRise', new THREE.BufferAttribute(rise, 1));
  geo.setAttribute('aRock', new THREE.BufferAttribute(rockOf, 1));
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, createRangeMaterial());
  m.name = 'range';
  m.renderOrder = DRAW_LAST.range;
  return [m, farForest(geo, timberOf, lite)];
}

/** how much the bands are lifted into the haze (1 on a clear day; set with the weather) */
export const rangeUniforms = { haze: { value: 1 } };

/**
 * What is drawn after the valley (renderOrder), so that a pixel something nearer already covers is thrown away
 * before its shader runs: the far trees, the range they stand on, then the sky, which most of a frame hides.
 */
export const DRAW_LAST = { farForest: 1, range: 2, sky: 3 };

/**
 * The far forest's spruce, one unit tall: tiers of snow with dark tips (three, or two for phones). Only the
 * side that faces the valley (+z) is made: each tier is two faces folded forward, one to the sun and one
 * away from it. A tree a kilometre off is some ten pixels tall, and nobody ever sees its back.
 */
function farSpruce(lite: boolean): THREE.BufferGeometry {
  const SNOW = [0.84, 0.89, 0.95];
  const BOUGH = [0.05, 0.095, 0.09];
  const pos: number[] = [];
  const col: number[] = [];
  const tiers = lite ? [[0, 0.62, 0.21], [0.38, 1, 0.14]] : [[0, 0.5, 0.21], [0.27, 0.76, 0.155], [0.55, 1, 0.1]];
  for (const [y0, y1, r] of tiers) {
    const fold = [0, y0, r * 0.8];
    pos.push(0, y1, 0, -r, y0, 0, ...fold, 0, y1, 0, ...fold, r, y0, 0);
    for (let face = 0; face < 2; face++) col.push(...SNOW, ...BOUGH, ...BOUGH);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** how many stands of far trees the horizon is cut into, so only the ones in view are drawn */
export const FAR_SECTORS = 16;

/**
 * The forest on the foothills, as trees: small spruces of the valley's own shape standing on the timbered
 * slopes that face it, so a far hillside breaks into the same silhouettes as the forest at your feet
 * instead of into grain. The ground under them (createRangeMaterial) carries the stand's shade. One draw
 * call a sector; `lite` (phones) plants well under half as many.
 */
function farForest(range: THREE.BufferGeometry, timber: Float32Array, lite: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = 'far-forest';
  const pos = range.getAttribute('position');
  const idx = range.getIndex()!;
  const rnd = mulberry32(8080);
  const spots: THREE.Matrix4[][] = Array.from({ length: FAR_SECTORS }, () => []);
  const [a, b, c, n, at] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  /** ground to a tree where the forest is thickest (m2) */
  const each = lite ? 1200 : 450;
  for (let f = 0; f < idx.count; f += 3) {
    const [i, j, k] = [idx.getX(f), idx.getX(f + 1), idx.getX(f + 2)];
    const most = Math.max(timber[i], timber[j], timber[k]);
    if (most < 0.12) continue;
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, j);
    c.fromBufferAttribute(pos, k);
    n.crossVectors(b.clone().sub(a), at.copy(c).sub(a));
    const area = Math.abs(n.y) / 2;
    if (n.y < 0) n.negate();
    // the far side of a hill is never seen from the valley
    if (n.x * a.x + n.z * a.z > 0.12 * n.length() * Math.hypot(a.x, a.z)) continue;
    for (let left = area / each; left > 0; left--) {
      if (rnd() > left) break;
      let u = rnd();
      let v = rnd();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const w = 1 - u - v;
      const thick = timber[i] * w + timber[j] * u + timber[k] * v;
      if (rnd() > smoothstep(0.08, 0.5, thick)) continue;
      at.set(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v - 0.6, a.z * w + b.z * u + c.z * v);
      const h = 13 + rnd() * 9;
      size.set(h * (0.9 + rnd() * 0.3), h, h);
      // its face to the middle of the valley, a little either way so a stand is not a row of copies
      turn.setFromAxisAngle(UP, Math.atan2(-at.x, -at.z) + (rnd() - 0.5) * 0.9);
      const sector = Math.floor((Math.atan2(at.z, at.x) / (Math.PI * 2) + 0.5) * FAR_SECTORS) % FAR_SECTORS;
      spots[sector].push(new THREE.Matrix4().compose(at, turn, size));
    }
  }
  const crown = farSpruce(lite);
  const wood = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const list of spots) {
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(crown, wood, list.length);
    list.forEach((x, i) => m.setMatrixAt(i, x));
    m.computeBoundingSphere();
    m.renderOrder = DRAW_LAST.farForest;
    group.add(m);
  }
  return group;
}

/**
 * The range's material: Lambert with the light falling into soft bands (sunlit, turning, shade), the
 * screen-print look of a field-guide plate, and each band lifted toward the haze colour by its step.
 */
export function createRangeMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tex = detailTextures();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRangeHaze = rangeUniforms.haze;
    shader.uniforms.uSnowLit = snowUniforms.lit;
    shader.uniforms.uSnowShade = snowUniforms.shade;
    if (tex) {
      shader.uniforms.uRock = { value: tex.rock };
      shader.defines = { ...(shader.defines ?? {}), USE_DETAIL: '' };
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHaze;\nattribute float aRise;\nattribute float aRock;\nvarying float vHaze;\nvarying float vRise;\nvarying float vRock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaze = aHaze;\nvRise = aRise;\nvRock = aRock;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}\nvarying float vHaze;\nvarying float vRise;\nvarying float vRock;\nuniform float uRangeHaze;\nuniform vec3 uSnowLit;\nuniform vec3 uSnowShade;\nuniform sampler2D uRock;\nvec3 gRelief;\nfloat gStone;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        gRelief = vec3(0.0);
        gStone = 0.0;
        #ifdef USE_FOG
        {
          vec3 wp = vFogWorld;
          float macro = 0.5, fine = 0.5;
          #ifdef USE_DETAIL
            // The granite scan again, a kilometre and a couple of hundred metres to the tile: buttresses,
            // chutes and snowfields, projected from above and tipped by height so it never smears down a face
            vec3 a = texture2D(uRock, wp.xz * 0.00105 + wp.y * vec2(0.0004, 0.0003)).rgb;
            vec3 b = texture2D(uRock, wp.zx * 0.0047 + wp.y * vec2(0.0021, 0.0016)).rgb;
            macro = a.b;
            fine = b.b;
            gRelief = vec3(a.r - 0.5, 0.0, a.g - 0.5) * 1.5 + vec3(b.g - 0.5, 0.0, b.r - 0.5) * 1.3;
          #endif
          float cover = 1.0 - smoothstep(0.1, 0.92, dot(diffuseColor.rgb, vec3(0.333)));
          // the floor of the far forest: the shade under the stands the trees (farForest) grow in, deepest
          // where they stand thickest, opening softly into the glades
          float dark = 0.0;
          if (cover > 0.01) dark = smoothstep(0.12, 0.8, cover + (eNoise2(wp.xz * 0.012) - 0.5) * 0.3) * 0.68;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), step(0.001, cover));
          gStone = smoothstep(0.4, 0.58, vRock + (macro - 0.5) * 1.1 + (fine - 0.5) * 0.7) * (1.0 - dark);
          vec3 stone = mix(vec3(0.27, 0.285, 0.33), vec3(0.36, 0.31, 0.28), smoothstep(0.4, 0.7, macro)) * (0.55 + fine * 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, stone, gStone);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.22, 0.22), dark);
          gRelief *= 1.0 - dark * 0.8;
        }
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          nw = normalize(nw + gRelief * mix(0.45, 1.0, gStone));
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`,
      )
      .replace(
        '#include <lights_lambert_pars_fragment>',
        THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
          'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
          // a hint of the plate's stepped light, over true light
          `float nl = dot( geometryNormal, directLight.direction );
          float steps = smoothstep( -0.02, 0.1, nl ) * 0.42 + smoothstep( 0.32, 0.44, nl ) * 0.36 + smoothstep( 0.62, 0.74, nl ) * 0.22;
          float dotNL = mix( saturate( nl ), steps, 0.35 );`,
        ),
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          // the same light on far snow as on the snow at your feet: cream in the sun, cobalt in the shade
          vec3 lit = reflectedLight.directDiffuse * uSnowLit + reflectedLight.indirectDiffuse * uSnowShade;
          outgoingLight = mix( lit, outgoingLight, gStone );
        }
        #include <opaque_fragment>`,
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
          // each band one step further into the haze, and the haze lying thicker at its foot
          float hz = vHaze + ( 1.0 - vRise ) * ( 1.0 - vRise ) * ( 0.04 + vHaze * 0.6 );
          gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, clamp( hz * uRangeHaze, 0.0, 0.92 ) );
        #endif
        #include <fog_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'range-bands-v9';
  return m;
}
