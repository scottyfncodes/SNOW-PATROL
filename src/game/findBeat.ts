/**
 * The find: when Koda reaches the end of a scent trail and the one he was tracking is there, the camera
 * drops to his height beside the two of them for a few seconds, from the side Vince is coming from, so
 * the moment registers before the job carries on. Any input hands the camera back.
 *
 * Pure (no three.js), so the framing is unit-tested.
 */

/** seconds the shot holds if nobody touches anything */
export const FIND_SECONDS = 4.2;
/** input in the first moments is the player still steering from the walk in: it does not cut the shot */
export const FIND_GRACE = 0.6;
/** how far the camera stands from the middle of the two, and how high it looks from (m) */
export const FIND_DIST = 4.6;
export const FIND_MAX = 11;
/** half a body's width (m), and how much of the half-screen the two may fill */
const FIND_BODY = 0.5;
export const FIND_FILL = 0.75;
export const FIND_EYE = 0.9;
/** the follow camera pulls in when its boom comes within this of the ground (camera.ts) */
const BOOM_CLEAR = 0.8;
/** the pitches tried, lowest (Koda's eye line) first; higher only when a slope would hide the two */
export const FIND_PITCHES = [0.06, 0.18, 0.32, 0.5];

export interface FindShot {
  /** the point the camera looks at (between Koda and the one he found, at chest height) */
  x: number;
  z: number;
  /** the camera's bearing from that point: it stands at (x + sin yaw * dist, z + cos yaw * dist) */
  yaw: number;
  dist: number;
  pitch: number;
}

/**
 * Frame Koda at (kx, kz) and the one he found at (sx, sz) side by side, the camera square to the line
 * between them on the side the player at (px, pz) is on (so the player walks into the shot, not behind it).
 * With the ground's height, it takes the lowest view the slope leaves open: the player's side if it can,
 * the far side at the same height before looking down from higher.
 */
export function findShot(
  kx: number,
  kz: number,
  sx: number,
  sz: number,
  px: number,
  pz: number,
  ground?: (x: number, z: number) => number,
  /** the screen's horizontal half-angle (rad): about 0.31 on an upright phone */
  half = 0.31,
): FindShot {
  const mx = (kx + sx) / 2;
  const mz = (kz + sz) / 2;
  let dx = sx - kx;
  let dz = sz - kz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-3) {
    // on top of each other: look from the player
    dx = 1;
    dz = 0;
  } else {
    dx /= d;
    dz /= d;
  }
  // square to the line, on the player's side
  let nx = -dz;
  let nz = dx;
  if ((px - mx) * nx + (pz - mz) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  // far enough back that both, and a body's width beyond them, sit inside the middle of the screen
  const dist = Math.min(FIND_MAX, Math.max(FIND_DIST, (d / 2 + FIND_BODY) / Math.tan(half * FIND_FILL)));
  const near = Math.atan2(nx, nz);
  const far = Math.atan2(-nx, -nz);
  if (ground)
    for (const pitch of FIND_PITCHES)
      for (const yaw of [near, far]) if (clear(ground, mx, mz, yaw, pitch, dist)) return { x: mx, z: mz, yaw, dist, pitch };
  return { x: mx, z: mz, yaw: near, dist, pitch: ground ? FIND_PITCHES[FIND_PITCHES.length - 1] : FIND_PITCHES[0] };
}

/** the camera's boom from the point out to (yaw, pitch, dist) stays clear of the ground the whole way */
function clear(ground: (x: number, z: number) => number, x: number, z: number, yaw: number, pitch: number, dist: number): boolean {
  const y = ground(x, z) + FIND_EYE;
  const cp = Math.cos(pitch);
  for (let i = 1; i <= 8; i++) {
    const f = i / 8;
    if (ground(x + Math.sin(yaw) * cp * dist * f, z + Math.cos(yaw) * cp * dist * f) + BOOM_CLEAR > y + Math.sin(pitch) * dist * f) return false;
  }
  return true;
}
