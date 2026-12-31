import type { ModelFiles } from '../core/files';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KIT_IDS, type KitId, type Placed } from '../world/scatter';
import { cameraFade } from './materials';
import { NOISE_GLSL } from './shaderChunks';
import { detailTextures, snowUniforms } from './snowLight';
import { cyl, box, PAL } from './kit';

/**
 * The Kessel kit in the game: GLBs built by GITCRAFT's MeshCraft (Blender) from
 * art/3d/scripts/kessel_kit.py, validated, engine-checked and handed off through ForgeCraft's
 * asset library into public/models/.
 *
 * Each GLB carries the Rockslide palette in its vertex colours (COLOR_0), so one material shades
 * them all with the game's own light and toon banding. Static pieces are merged per world tile
 * (one draw call per tile, culled per tile); lanterns keep their node tree to play the swing clip.
 */

export interface KitAsset {
  /** merged, non-indexed geometry: position, normal, color (rgb, linear) */
  geometry: THREE.BufferGeometry;
  /** the original scene, for assets that animate */
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}
export type Kit = Partial<Record<KitId, KitAsset>>;

/** Flatten a loaded glTF scene into one geometry with an rgb colour attribute. */
export function flattenScene(scene: THREE.Object3D): THREE.BufferGeometry {
  scene.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count;
    // read through the accessors: glTF attributes may be interleaved or normalised integers
    const sp = g.attributes.position;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = sp.getX(i);
      pos[i * 3 + 1] = sp.getY(i);
      pos[i * 3 + 2] = sp.getZ(i);
    }
    const src = g.attributes.color as THREE.BufferAttribute | undefined;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      if (src) {
        col[i * 3] = src.getX(i);
        col[i * 3 + 1] = src.getY(i);
        col[i * 3 + 2] = src.getZ(i);
      } else col.fill(0.8, i * 3, i * 3 + 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeVertexNormals();
    parts.push(out);
  });
  return mergeColored(parts);
}

function mergeColored(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0;
  for (const p of parts) count += p.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    col.set(p.attributes.color.array as Float32Array, o * 3);
    o += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/**
 * Load every kit GLB. A missing or broken file is reported and skipped: the valley still plays,
 * it just has fewer rocks in it.
 */
export async function loadKit(files: ModelFiles, onProgress?: (f: number) => void): Promise<Kit> {
  const loader = new GLTFLoader();
  const kit: Kit = {};
  let n = 0;
  await Promise.all(
    KIT_IDS.map(async (id) => {
      try {
        const gltf = await loader.parseAsync(await files(id), '');
        kit[id] = { geometry: flattenScene(gltf.scene), scene: gltf.scene, clips: gltf.animations };
      } catch (e) {
        console.warn(`SNOW PATROL: kit asset ${id} did not load`, e);
      }
      onProgress?.(++n / KIT_IDS.length);
    }),
  );
  return kit;
}

/**
 * Vertex-coloured, with the cliffs' own scanned granite on the rock faces, snow lying on whatever faces
 * the sky and banked up round the foot of each piece (aFoot: height above the ground it stands on), so a
 * boulder sits in the snowfield instead of on it.
 */
export function createKitMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
  const tex = detailTextures();
  m.onBeforeCompile = (shader) => {
    cameraFade(shader);
    shader.uniforms.uSnowLit = snowUniforms.lit;
    shader.uniforms.uSnowShade = snowUniforms.shade;
    if (tex) {
      shader.uniforms.uRock = { value: tex.rock };
      shader.defines = { ...(shader.defines ?? {}), USE_DETAIL: '' };
    }
    // rocks only dissolve when the camera is practically inside them (trees fade much earlier)
    shader.uniforms.uNearFade = KIT_NEAR_FADE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFoot;\nvarying float vFoot;\nvarying vec3 vKitWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec4 kw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          kw = instanceMatrix * kw;
        #endif
        vKitWP = (modelMatrix * kw).xyz;
        vFoot = aFoot;
      }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}\nvarying vec3 vKitWP;\nvarying float vFoot;\nuniform vec3 uSnowLit;\nuniform vec3 uSnowShade;\nuniform sampler2D uRock;\nfloat gKitSnow;\nvec3 gKitRelief;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float bright = dot(diffuseColor.rgb, vec3(0.333));
          float rocky = 1.0 - smoothstep(0.5, 0.7, bright);
          // which way this face looks, in the world (the pieces are cut stone: one normal a facet)
          vec3 fN = normalize(cross(dFdx(vKitWP), dFdy(vKitWP)));
          if (!gl_FrontFacing) fN = -fN;
          float grain = eNoise3(vKitWP * 2.3);
          gKitRelief = vec3(0.0);
          #ifdef USE_DETAIL
            vec3 an = pow(abs(fN) + 1e-3, vec3(4.0));
            an /= an.x + an.y + an.z;
            vec3 tx = texture2D(uRock, vKitWP.zy * 0.17).rgb;
            vec3 tz = texture2D(uRock, vKitWP.xy * 0.17).rgb;
            vec3 ty = texture2D(uRock, vKitWP.xz * 0.17).rgb;
            grain = tx.b * an.x + ty.b * an.y + tz.b * an.z;
            gKitRelief = (vec3(0.0, tx.g - 0.5, tx.r - 0.5) * an.x + vec3(tz.r - 0.5, tz.g - 0.5, 0.0) * an.z + vec3(ty.r - 0.5, 0.0, ty.g - 0.5) * an.y) * 1.9;
          #endif
          // Colorado granite: the model's storybook pink settles to a cold grey with a little iron in it
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 granite = (0.12 + lum * 0.62) * mix(vec3(0.95, 0.98, 1.07), vec3(1.12, 0.97, 0.84), smoothstep(0.35, 0.75, eNoise3(vKitWP * 0.21))) * (0.5 + grain * 1.05);
          diffuseColor.rgb = mix(diffuseColor.rgb, granite, rocky * 0.88);
          // snow: on the ledges and tops, its edge broken by the grain, and drifted up round the foot
          float lie = fN.y + (grain - 0.5) * 0.8 + (eNoise3(vKitWP * 1.7) - 0.5) * 0.45;
          float drift = 1.0 - smoothstep(0.1, 0.75, vFoot + (grain - 0.5) * 0.7 - max(fN.y, 0.0) * 0.4);
          gKitSnow = max(smoothstep(0.52, 0.74, lie), drift);
          gKitSnow = max(gKitSnow, 1.0 - rocky);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.957, 0.985), gKitSnow);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          // the drift is round, whatever the stone under it
          nw = normalize(mix(nw + gKitRelief * (1.0 - gKitSnow), vec3(nw.x * 0.55, 1.0, nw.z * 0.55), gKitSnow * 0.55));
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 lit = reflectedLight.directDiffuse * uSnowLit + reflectedLight.indirectDiffuse * uSnowShade;
          outgoingLight = mix(outgoingLight, lit, gKitSnow);
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'kessel-kit-v3';
  return m;
}

const TILE = 500;
const KIT_NEAR_FADE = { value: [1.5, 4] };

/** A lantern post from the station kit with a MeshCraft lantern hanging off its arm. */
function lanternPost(asset: KitAsset, glass: THREE.Material[], mixers: THREE.AnimationMixer[], hang: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.07, 0.09, hang + 0.55, 6, PAL.logDark, 0, (hang + 0.55) / 2, 0), box(0.62, 0.08, 0.08, PAL.logDark, 0.27, hang + 0.5, 0), box(0.12, 0.08, 0.12, PAL.roofSnow, 0, hang + 0.6, 0));
  const lamp = asset.scene.clone(true);
  lamp.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const name = (Array.isArray(m.material) ? m.material[0] : m.material).name.toLowerCase();
    // the glass and the flame glow at dusk; each lantern gets its own copy so the glow can change
    if (name.includes('glass') || name.includes('flame')) {
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.emissive = mat.color.clone();
      mat.emissiveIntensity = 0.2;
      m.material = mat;
      glass.push(mat);
    }
  });
  lamp.position.set(0.5, hang + 0.46, 0);
  g.add(lamp);
  const clip = asset.clips.find((c) => c.name === 'swing') ?? asset.clips[0];
  if (clip) {
    const mixer = new THREE.AnimationMixer(lamp);
    const act = mixer.clipAction(clip);
    act.time = Math.random() * clip.duration;
    act.play();
    mixers.push(mixer);
  }
  return g;
}

/** How much of each model (fraction of its height) follows the ground. */
const SKIRT = 0.38;
function drape(g: THREE.BufferGeometry, local: THREE.BufferGeometry, p: Placed, ground: (x: number, z: number) => number) {
  if (!local.boundingBox) local.computeBoundingBox();
  const h = Math.max(0.3, local.boundingBox!.max.y) * SKIRT;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const lp = local.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const ly = lp.getY(i);
    if (ly > h) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // a little below the surface so the seam never shows
    const want = ground(x, z) - 0.15 + ly * p.scale;
    const k = 1 - smooth(ly / h);
    pos.setY(i, pos.getY(i) + (want - pos.getY(i)) * k);
  }
  g.computeVertexNormals();
}
/**
 * Weather a stone: each face split in four, the new corners swelled out and knocked about, so a boulder
 * of thirty flat planes reads as broken granite. The same corner always moves the same way (it is keyed
 * on where it is), so no seam opens; the shape stays inside what you bump into to within a hand's width.
 */
export function weather(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = src.attributes.position as THREE.BufferAttribute;
  const col = src.attributes.color as THREE.BufferAttribute;
  const key = (x: number, y: number, z: number) => `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`;
  const hash = (x: number, y: number, z: number) => {
    const s = Math.sin(Math.round(x * 200) * 12.9898 + Math.round(y * 200) * 78.233 + Math.round(z * 200) * 37.719) * 43758.5453;
    return s - Math.floor(s);
  };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  // each corner's direction out of the stone, shared by every face that meets there
  const out = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    for (const v of [a, b, c]) {
      const k = key(v.x, v.y, v.z);
      const o = out.get(k);
      if (o) o.add(n);
      else out.set(k, n.clone());
    }
  }
  for (const n of out.values()) n.normalize();
  const P: number[] = [];
  const C: number[] = [];
  const mid = (p: THREE.Vector3, q: THREE.Vector3) => {
    const m = p.clone().add(q).multiplyScalar(0.5);
    const n = out.get(key(p.x, p.y, p.z))!.clone().add(out.get(key(q.x, q.y, q.z))!).normalize();
    // the foot stays where it is: it is buried, and draped to the ground
    const lift = Math.min(1, m.y * 2);
    return m.addScaledVector(n, p.distanceTo(q) * (hash(m.x, m.y, m.z) * 0.2 - 0.02) * lift);
  };
  for (let i = 0; i < pos.count; i += 3) {
    const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, i + k));
    const m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])];
    for (const p of [v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]]) {
      P.push(p.x, p.y, p.z);
      C.push(col.getX(i), col.getY(i), col.getZ(i));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
const smooth = (t: number) => t * t * (3 - 2 * t);

export class KitView {
  readonly group = new THREE.Group();
  readonly material = createKitMaterial();
  private glass: THREE.Material[] = [];
  private mixers: THREE.AnimationMixer[] = [];
  /** how many pieces made it into the world (QA) */
  readonly placed: number;
  readonly drawCalls: number;

  /**
   * `ground` drapes each piece's base onto the terrain: vertices in the bottom part of the model
   * follow the slope under them, blending back to the rigid shape higher up, so a tor on a steep
   * face is neither buried uphill nor floating downhill.
   */
  constructor(kit: Kit, list: readonly Placed[], ground?: (x: number, z: number) => number, castShadows = true, weathered = /^rs_(crag|boulder)/) {
    const tiles = new Map<string, THREE.BufferGeometry[]>();
    const stone = new Map<string, THREE.BufferGeometry>();
    const shape = (kind: string, g: THREE.BufferGeometry) => {
      if (!weathered.test(kind)) return g;
      if (!stone.has(kind)) stone.set(kind, weather(g));
      return stone.get(kind)!;
    };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    let placed = 0;
    for (const p of list) {
      const a = kit[p.kind];
      if (!a) continue;
      placed++;
      if (p.kind === 'rs_lantern') {
        const post = lanternPost(a, this.glass, this.mixers, p.hang ?? 2.35);
        post.position.set(p.x, p.y, p.z);
        post.rotation.y = p.rot;
        this.group.add(post);
        continue;
      }
      q.setFromAxisAngle(up, p.rot);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
      const local = shape(p.kind, a.geometry);
      const g = local.clone().applyMatrix4(m);
      if (ground) drape(g, local, p, ground);
      const pos = g.attributes.position;
      const foot = new Float32Array(pos.count);
      // the patrol's own kit (toboggans, caches) is dug out and brushed off: no drift on it
      const wild = p.kind.startsWith('rs_crag') || p.kind.startsWith('rs_boulder') || p.kind === 'rs_stump' || p.kind === 'rs_deadfall';
      for (let i = 0; i < pos.count; i++) foot[i] = wild ? (pos.getY(i) - (ground ? ground(pos.getX(i), pos.getZ(i)) : p.y)) / Math.min(1.6, Math.max(0.35, p.scale * 0.55)) : 9;
      g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 1));
      const key = `${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`;
      const l = tiles.get(key) ?? [];
      l.push(g);
      tiles.set(key, l);
    }
    for (const parts of tiles.values()) {
      const merged = mergeColored(parts);
      const foot = new Float32Array(merged.attributes.position.count);
      let at = 0;
      for (const g of parts) {
        foot.set(g.attributes.aFoot.array as Float32Array, at);
        at += g.attributes.aFoot.count;
      }
      merged.setAttribute('aFoot', new THREE.BufferAttribute(foot, 1));
      const mesh = new THREE.Mesh(merged, this.material);
      // a tile is 500 m across, so casting puts all of it in the shadow pass: desktop only
      mesh.castShadow = castShadows;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      for (const g of parts) g.dispose();
    }
    this.placed = placed;
    this.drawCalls = tiles.size;
  }

  update(dt: number, night: number) {
    for (const mx of this.mixers) mx.update(dt);
    const glow = 0.25 + night * 2.6;
    for (const g of this.glass) (g as THREE.MeshStandardMaterial).emissiveIntensity = glow;
  }
}
