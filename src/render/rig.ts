import * as THREE from 'three';
import type { Conditions } from '../world/weather';
import { shared } from './materials';
import { FOG_GLOW, FOG_SUN, installAtmosphere } from './atmosphere';
import { installFilm } from './film';
import { AIR_LIGHT, NIGHT, SNOW_LIGHT } from './fieldGuide';
import { figureLight, snowBounce } from './kit';
import { airLight, snowUniforms } from './snowLight';
import { DRAW_LAST, rangeUniforms } from './terrainView';

// the high-country air replaces three's fog in every shader (before anything compiles)
installAtmosphere();
// and the film replaces its tone curve
installFilm();

/** The Graphics setting: Auto, or one of the three presets by name. */
export type QualitySetting = 'auto' | Preset;
export type Preset = 'battery' | 'balanced' | 'full';

export interface Quality {
  /** which preset this is (Auto resolves to one of them) */
  preset: Preset;
  tier: 'low' | 'high';
  pixelRatio: number;
  shadowSize: number;
  trees: number;
  snowflakes: number;
  /** particles drawn from the FXCraft flipbook atlas (false: the procedural soft disc, for Battery) */
  fx: boolean;
  /** frames drawn per second at most; 0 is the display's own rate */
  maxFps: number;
}

/**
 * The three presets. Balanced is the phone budget and Full the desktop one, as before; Battery is the old
 * Light (plain particle discs) drawn at 30 frames a second, which is what saves a phone's battery.
 */
export function presetQuality(preset: Preset, dpr = 1): Quality {
  if (preset === 'full') return { preset, tier: 'high', pixelRatio: Math.min(dpr, 2), shadowSize: 2048, trees: 1, snowflakes: 3000, fx: true, maxFps: 0 };
  const low = { tier: 'low' as const, pixelRatio: Math.min(dpr, 1.5), shadowSize: 1024, trees: 0.55, snowflakes: 1400 };
  return preset === 'battery' ? { preset, ...low, fx: false, maxFps: 30 } : { preset, ...low, fx: true, maxFps: 0 };
}

/**
 * The preset a setting starts on. Auto starts a phone or a small screen on Balanced and anything else
 * on Full: the forest's density is fixed when the valley is built, so the start has to come from the
 * device. From then on Auto follows measured frame time (AutoQuality), and Rig.adapt the render scale.
 */
export function detectQuality(setting: QualitySetting = 'auto'): Quality {
  const dpr = window.devicePixelRatio || 1;
  if (setting !== 'auto') return presetQuality(setting, dpr);
  const ua = navigator.userAgent;
  const mobile = /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  return presetQuality(mobile || small ? 'balanced' : 'full', dpr);
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uNight;
  uniform float uCloud;
  uniform float uTime;
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 x) {
    vec2 i = floor(x); vec2 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n2(p); p *= 2.1; a *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
    col = mix(col, uGround, smoothstep(0.0, -0.08, h));
    float s = max(dot(d, uSunDir), 0.0);
    float day = 1.0 - uNight;
    // the warm glow along the horizon on the sun's side: alpine air at golden hour
    vec2 side = normalize(uSunDir.xz);
    float sideGlow = pow(max(dot(normalize(d.xz), side), 0.0), 4.0);
    col += uSunColor * sideGlow * exp(-max(h, 0.0) * 9.0) * 0.16 * day;
    // clouds: fair-weather cumulus drifting with the wind, bright where they face the sun and blue
    // underneath, closing to a lid in bad weather; and thin ice cloud combed out high above them
    if (h > 0.0) {
      vec2 p = d.xz / (h + 0.16);
      vec2 uv = p * 1.7 + vec2(uTime * 0.006, uTime * 0.002);
      float c = fbm(uv);
      float toSun = n2(uv + side * 0.13) * 0.5 + n2((uv + side * 0.13) * 2.1) * 0.25 + 0.09;
      float cover = mix(0.52, 0.22, uCloud);
      float dens = smoothstep(cover, cover + mix(0.1, 0.3, uCloud), c) * smoothstep(0.0, 0.1, h);
      float face = clamp(0.55 + (c - toSun) * 3.2, 0.0, 1.0);
      vec3 lit = mix(vec3(0.96, 0.97, 1.0), uSunColor * 1.05, 0.35 + 0.4 * pow(s, 3.0));
      vec3 shade = mix(uHorizon, uZenith, 0.32) * 0.92;
      // under a lid there is no sunlit side: the cloud keeps the sky's own grey
      vec3 cloudCol = mix(shade, mix(lit, uHorizon * 1.08, uCloud * 0.8), face);
      cloudCol = mix(cloudCol, uHorizon * (0.5 + face * 0.5), uNight * 0.9);
      float cirrus = smoothstep(0.42, 0.95, n2(vec2(p.x * 0.9 + p.y * 0.5, p.y * 3.4 - p.x * 1.6) + uTime * 0.003) * 0.65 + c * 0.45);
      col = mix(col, mix(lit, cloudCol, uNight), cirrus * 0.3 * smoothstep(0.04, 0.3, h) * (1.0 - uCloud));
      col = mix(col, cloudCol, dens * 0.92);
    }
    // the sun (or the moon): a small hard disc in a soft halo, gone behind a lid of cloud
    float clear = 1.0 - uCloud;
    float disc = smoothstep(0.99955, 0.99975, s);
    col = mix(col, mix(vec3(1.0, 0.98, 0.92), vec3(0.86, 0.91, 1.0), uNight), disc * clear);
    col += uSunColor * (pow(s, 420.0) * 0.55 + pow(s, 26.0) * 0.17 + pow(s, 4.0) * 0.05) * mix(1.0, 0.45, uNight) * (0.25 + 0.75 * clear);
    // stars: points, not pixels, a few of them bright
    if (uNight > 0.01 && h > 0.0) {
      vec3 q = d * 150.0;
      float r = hash(floor(q));
      float st = step(0.985, r) * smoothstep(0.42, 0.0, length(fract(q) - 0.5)) * (0.35 + 0.65 * fract(r * 977.0));
      col += vec3(0.85, 0.92, 1.0) * st * uNight * clear * smoothstep(0.02, 0.25, h);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** what the exposure puts open, sunlit snow at (scene brightness before the film's curve) */
const EXPOSURE_KEY = 1.04;
/** how far the camera sees (m): the furthest range and the sky */
const REACH = 7000;

const _sd = new THREE.Vector3();
const _md = new THREE.Vector3();
const _t = new THREE.Vector3();

export class Rig {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly fog: THREE.Fog;
  private sky: THREE.Mesh;
  private skyU: Record<string, THREE.IUniform>;
  quality: Quality;
  private scale = 1;
  /** current render scale: 1 is full resolution; adapt() lowers it toward 0.6 when frames run slow */
  get renderScale() {
    return this.scale;
  }
  private slow = 0;
  private fast = 0;
  readonly sunDir = new THREE.Vector3(0.4, 0.7, 0.3).normalize();
  /** night-ness 0..1, for lamps and windows */
  night = 0;
  readonly fogColor = new THREE.Color();

  constructor(canvas: HTMLCanvasElement, q: Quality) {
    this.quality = q;
    // Multisampling on the desktop tier only: with it on for phones, the ?bench route measured 15-20%
    // slower here and far worse on CI's smaller runner. Turn it on for them only with numbers from a phone.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.tier === 'high', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(q.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // three r18x folds PCFSoft into PCF (and warns when asked for it)
    // far enough to see the range that rings the valley (it stands 2-5 km out)
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.25, REACH);
    this.fog = new THREE.Fog(0xcfe0ee, 300, 1700);
    this.scene.fog = this.fog;

    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    const sc = this.sun.shadow.camera;
    sc.left = -55;
    sc.right = 55;
    sc.top = 55;
    sc.bottom = -55;
    sc.near = 1;
    sc.far = 500;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.4;
    // a soft edge, wider than a texel, so shadows lie on the snow instead of being cut out of it
    this.sun.shadow.radius = q.tier === 'high' ? 2.6 : 1.8;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0x9fbbe6, 0xd2dbe8, 0.85);
    this.scene.add(this.hemi);

    this.skyU = {
      uZenith: { value: new THREE.Color(0x3f7fc6) },
      uHorizon: { value: new THREE.Color(0xcfe3f2) },
      uGround: { value: new THREE.Color(0xdfe7ee) },
      uSunDir: { value: this.sunDir.clone() },
      uSunColor: { value: new THREE.Color(1, 0.9, 0.75) },
      uNight: { value: 0 },
      uCloud: { value: 0 },
      uTime: shared.time,
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(2000, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = DRAW_LAST.sky;
    this.scene.add(this.sky);
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.quality.pixelRatio * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // a phone held upright keeps at least a 40° view across, so you still see around you
    const aspect = w / h;
    // a phone held upright keeps at least a 36 degree view across. (It was 40, which on a 19.5:9 phone
    // opened a 76 degree view top to bottom: the patroller small in a sea of foreground snow and sky.)
    this.baseFov = aspect >= 1 ? 55 : THREE.MathUtils.clamp((2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(18)) / aspect) * 180) / Math.PI, 55, 70);
    this.camera.fov = this.baseFov + this.fovPush;
    this.camera.updateProjectionMatrix();
  }

  /** the view's own field of view, before the speed push */
  baseFov = 55;
  private fovPush = 0;
  /** Widen the view at speed (degrees over the base); only touches the projection when it changes. */
  pushFov(deg: number) {
    if (Math.abs(deg - this.fovPush) < 0.02) return;
    this.fovPush = deg;
    this.camera.fov = this.baseFov + deg;
    this.camera.updateProjectionMatrix();
  }

  /** Keep the shadow map on what matters: the area around the player. */
  focus(target: THREE.Vector3, radius = 55) {
    const sc = this.sun.shadow.camera;
    if (sc.right !== radius) {
      sc.left = -radius;
      sc.right = radius;
      sc.top = radius;
      sc.bottom = -radius;
      sc.updateProjectionMatrix();
    }
    // snap to texels so shadows do not shimmer as you move
    const texel = (radius * 2) / this.quality.shadowSize;
    const x = Math.round(target.x / texel) * texel;
    const z = Math.round(target.z / texel) * texel;
    this.sun.target.position.set(x, target.y, z);
    this.sun.position.set(x + this.sunDir.x * 250, target.y + this.sunDir.y * 250, z + this.sunDir.z * 250);
    this.sky.position.copy(this.camera.position);
  }

  /** How far the camera sees (m): everything, unless it is shut in a room. */
  reach(far = REACH) {
    if (this.camera.far === far) return;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  /** Lower the resolution when frames run long, raise it again when there is headroom. */
  adapt(wallDt: number) {
    // judged against the frame rate this preset aims for, so Battery's 30 frames a second is not "slow"
    const target = this.quality.maxFps || 60;
    if (wallDt > 1.5 / target) {
      this.slow++;
      this.fast = 0;
    } else if (wallDt < 1.07 / target) {
      this.fast++;
      this.slow = 0;
    }
    if (this.slow > 40 && this.scale > 0.6) {
      this.scale = Math.max(0.6, this.scale - 0.1);
      this.slow = 0;
      this.resize();
    } else if (this.fast > 240 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1);
      this.fast = 0;
      this.resize();
    }
  }

  /** Change the live parts of the quality: pixel ratio, shadow map and frame cap. The render scale starts again at 1. */
  setQuality(q: Quality) {
    const shadow = q.shadowSize !== this.quality.shadowSize;
    this.quality = q;
    if (shadow) {
      this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.scale = 1;
    this.slow = this.fast = 0;
    this.resize();
  }

  /** Paint the sky, the light and the air for the time of day and the weather. */
  setConditions(c: Conditions, indoors = 0) {
    const day = c.light;
    const golden = (1 - Math.min(1, Math.abs(c.sunEl) / 0.35)) * day;
    const cloud = c.cloud;
    this.night = 1 - day;
    const lerpC = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    // Colorado high country: thin, dry air at 3,000 m. A deep cobalt zenith over a pale, cool horizon by
    // day; alpenglow at the ends of the day (peach on the horizon, violet overhead); ink-blue nights.
    const zen = lerpC(0x0a1226, 0x1f63b8, day).lerp(new THREE.Color(0x46649f), golden * 0.6);
    const hor = lerpC(0x1c2748, 0xbcd8f0, day).lerp(new THREE.Color(0xf6b98f), golden * 0.72);
    // cloud flattens it toward a cold grey
    const grey = lerpC(0x1e2230, 0xbfc6cf, day);
    zen.lerp(grey, cloud * 0.85);
    hor.lerp(grey.clone().multiplyScalar(1.04), cloud * 0.8);
    (this.skyU.uZenith.value as THREE.Color).copy(zen);
    (this.skyU.uHorizon.value as THREE.Color).copy(hor);
    (this.skyU.uGround.value as THREE.Color).copy(hor).multiplyScalar(0.9);
    this.skyU.uNight.value = this.night;
    this.skyU.uCloud.value = cloud;
    // the sun, handing over to the moon through twilight (so the light never jumps)
    const sunUp = THREE.MathUtils.smoothstep(day, 0.03, 0.3);
    _sd.set(Math.cos(c.sunEl) * Math.sin(c.sunAz), Math.max(0.08, Math.sin(c.sunEl)), Math.cos(c.sunEl) * Math.cos(c.sunAz)).normalize();
    _md.set(-0.3, 0.75, -0.5).normalize();
    this.sunDir.copy(_md).lerp(_sd, sunUp).normalize();
    // a hard, warm sun: at altitude the direct light is strong and the shadows are deep and blue; at
    // night a cold moon bright enough to see the snow by
    const sunCol = lerpC(NIGHT.moon, 0xfff0dc, sunUp).lerp(new THREE.Color(0xffa968), golden * 0.62);
    this.sun.color.copy(sunCol);
    (this.skyU.uSunColor.value as THREE.Color).copy(sunCol);
    // the sky draws the sun where it really is (and the moon once it is down)
    (this.skyU.uSunDir.value as THREE.Vector3).copy(day > 0.05 ? _sd : _md);
    this.sun.intensity = THREE.MathUtils.lerp(NIGHT.moonIntensity, 3.6 * day, sunUp) * (1 - cloud * 0.72) + 0.05;
    // skylight: cold blue from above, snow bouncing a little of it back; kept low so form reads
    this.hemi.color.copy(lerpC(NIGHT.sky, 0xaec8ee, day));
    this.hemi.groundColor.copy(lerpC(NIGHT.ground, 0xd2dbe8, day));
    this.hemi.intensity = THREE.MathUtils.lerp(NIGHT.skyIntensity, 1.02, day) + cloud * 0.6;
    // Field Guide Alpine: snow takes the sun's light cream (peach at golden hour, blue under the
    // moon) and the sky's light cobalt-violet; the people get a cold fill and a sky rim at night
    const tint = (k: 'lit' | 'shade', out: THREE.Vector3) => {
      const n = SNOW_LIGHT.night[k];
      const d = SNOW_LIGHT.day[k];
      const g = SNOW_LIGHT.golden[k];
      out.set(n[0], n[1], n[2]).lerp(_t.set(d[0], d[1], d[2]), day).lerp(_t.set(g[0], g[1], g[2]), golden * 0.85);
      // overcast flattens the split: grey light from everywhere
      return out.lerp(_t.set(1, 1, 1), cloud * 0.6);
    };
    tint('lit', snowUniforms.lit.value);
    tint('shade', snowUniforms.shade.value).multiplyScalar(THREE.MathUtils.lerp(1, SNOW_LIGHT.shadeDepth, 1 - cloud));
    for (const k of ['lit', 'shade'] as const) {
      const [n, d, g] = [AIR_LIGHT.night[k], AIR_LIGHT.day[k], AIR_LIGHT.golden[k]];
      _t.set(n[0], n[1], n[2]).lerp(_md.set(d[0], d[1], d[2]), day).lerp(_md.set(g[0], g[1], g[2]), golden * 0.85);
      airLight[k].value.setRGB(_t.x, _t.y, _t.z);
    }
    const nightK = Math.pow(1 - day, 1.2);
    figureLight.fill.value.set(NIGHT.figureFill[0], NIGHT.figureFill[1], NIGHT.figureFill[2]).multiplyScalar(nightK);
    figureLight.rim.value.set(NIGHT.figureRim[0], NIGHT.figureRim[1], NIGHT.figureRim[2]).multiplyScalar(nightK * (1 - indoors));
    // light thrown back up by the snow onto walls and eaves (kit.ts snowBounce), from the ground light;
    // under a moon it is most of what a timber wall has to be seen by
    const gc = this.hemi.groundColor;
    snowBounce.value.set(gc.r, gc.g, gc.b).multiplyScalar(this.hemi.intensity * THREE.MathUtils.lerp(0.5, 3, this.night) * (1 - indoors));
    rangeUniforms.haze.value = 1 - Math.min(1, c.fog) * 0.4;
    // visibility: long on a clear day, closing right in for snow and storms
    const near = THREE.MathUtils.lerp(260, 15, Math.min(1, c.fog));
    // past 1 (a whiteout) the cloud sits on the snow: under a hundred metres
    const far = c.fog > 1 ? 260 / (1 + (c.fog - 1) * 4) : THREE.MathUtils.lerp(7200, 260, c.fog);
    this.fog.near = near;
    this.fog.far = far * (1 - indoors * 0.2);
    // aerial perspective: the far haze is a cold, slightly lifted blue, greyer in weather
    this.fogColor.copy(hor).lerp(new THREE.Color(0x9fb8d6).lerp(new THREE.Color(0x101830), 1 - day), 0.45).lerp(grey, Math.min(1, c.fog) * 0.7);
    this.fog.color.copy(this.fogColor);
    FOG_SUN[0] = this.sunDir.x;
    FOG_SUN[1] = this.sunDir.y;
    FOG_SUN[2] = this.sunDir.z;
    FOG_SUN[3] = (day > 0.05 ? 1 : 0.15) * (1 - cloud * 0.6) * (1 + golden * 0.8);
    FOG_GLOW[0] = sunCol.r;
    FOG_GLOW[1] = sunCol.g;
    FOG_GLOW[2] = sunCol.b;
    // The camera's exposure follows the light the way a photographer would: metered on open snow, so the
    // low sun of morning and evening glows instead of going murky and noon keeps its form. Night is set
    // by hand (a meter would turn it back into day).
    const metered = (this.sun.intensity * Math.max(0.12, this.sunDir.y) + this.hemi.intensity * 0.72) / Math.PI;
    const dayExposure = THREE.MathUtils.clamp((EXPOSURE_KEY * (1 - golden * 0.16)) / metered, 0.8, 1.45);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.42, dayExposure, THREE.MathUtils.smoothstep(day, 0.05, 0.7));
    shared.wind.value = 0.6 + c.wind * 2.2;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
