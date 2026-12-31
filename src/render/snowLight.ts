import { getTexture } from '../core/files';
import * as THREE from 'three';
import { SNOW_LIGHT } from './fieldGuide';

/**
 * What the light does to snow, wherever snow lies: the ground, the boughs, the tops of rocks, the far
 * range. One set of uniforms, painted by the rig each frame, so all of it is the same snow.
 */
export const snowUniforms = {
  /** fresh snow: brightens and smooths the ground, fills in tracks */
  fresh: { value: 0.5 },
  sparkle: { value: 1 },
  /** Field Guide Alpine: what the sun's light (lit) and the sky's (shade) do to snow, set by the rig */
  lit: { value: new THREE.Vector3(...SNOW_LIGHT.day.lit) },
  shade: { value: new THREE.Vector3(...SNOW_LIGHT.day.shade) },
  /** the prevailing wind on the ground (xz, unit): drifts and sastrugi lie across it */
  wind: { value: new THREE.Vector2(0.8, 0.6) },
};

/**
 * The same light on snow in the air (spray, a landing, the avalanche's cloud, chimney smoke): the side of
 * each puff the sun is on, and its blue underside. Screen colours, set by the rig: at night a powder cloud
 * is moonlit, not a lamp.
 */
export const airLight = {
  lit: { value: new THREE.Color().setRGB(1, 0.985, 0.95) },
  shade: { value: new THREE.Color().setRGB(0.68, 0.77, 0.93) },
};

let detail: { rock: THREE.Texture; snowN: THREE.Texture } | null = null;
/**
 * Scanned detail for the ground (Poly Haven, CC0; public/tex, see CREDITS.md): a granite cliff's colour
 * and relief for exposed rock, and wind-packed snow's relief for the snowfields. Loaded once, only in a
 * browser; without them the ground falls back to its procedural relief.
 */
export function detailTextures(): { rock: THREE.Texture; snowN: THREE.Texture } | null {
  if (detail || typeof document === 'undefined') return detail;
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const load = (f: string) => {
    const t = getTexture(`${base}tex/${f}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  // the rock in one texture: its relief in red and green, its grain (the scan's brightness) in blue
  detail = { rock: load('rock_detail.jpg'), snowN: load('snow_normal.jpg') };
  return detail;
}
