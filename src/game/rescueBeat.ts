/**
 * The one you rescue, from the find to the hand-over: where they are and what they are doing at each beat.
 *
 * - waiting where they were found, turned towards Vince once he is close
 * - kneeling in the snow while he gives first aid
 * - walking to the sled while he helps them on (the hold), not appearing on the seat
 * - on the seat while Vince rides; at the clinic, off the sled and walking in at his side
 * - after the hand-over, the last few steps to the door, then gone
 *
 * Pure (no three.js): the game turns a placement into a mesh pose, so the beats are unit-tested.
 */

export interface Spot {
  x: number;
  z: number;
}

export type PatientPose = 'idle' | 'work' | 'walk' | 'ride';

export type Placement =
  | { at: 'hidden' }
  | { at: 'seat'; pose: 'ride' }
  /** off the sled at the destination, keeping up beside Vince: the game walks them towards (x, z) */
  | { at: 'follow'; x: number; z: number }
  /** standing or walking at (x, z), facing yaw (the character model's yaw: it faces -sin, -cos); null keeps the way they face */
  | { at: 'ground'; x: number; z: number; yaw: number | null; pose: PatientPose; speed: number };

/** how close Vince comes before the one waiting turns to him (m) */
export const TURN_TO = 14;
/** walking pace to the sled and to the door (m/s), and how long the walk into the building takes at most */
export const PATIENT_WALK = 1.3;
export const EXIT_SECONDS = 2.6;
/** The pause after the patient is through the door before the mission card opens, seconds. */
export const CARD_BEAT = 0.4;
/** where they walk beside Vince at the hand-over: to his right and a step behind (m) */
export const FOLLOW_SIDE = 0.9;
export const FOLLOW_BACK = 0.5;
/** how fast they can keep up (m/s): a child's jog */
export const FOLLOW_MAX = 3.2;
/** how far beside the seat they stop before climbing on (m) */
export const BOARD_SIDE = 0.9;

/** the character's yaw that faces from (x, z) towards (tx, tz) */
export function faceYaw(x: number, z: number, tx: number, tz: number): number {
  return Math.atan2(-(tx - x), -(tz - z));
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export interface PatientState {
  /** the step under way: its kind and, for an interaction, its id */
  step: { kind: string; id?: string } | null;
  passenger: boolean;
  /** where they were found */
  found: Spot;
  /** Vince on foot (or on the sled), and the way he faces (character yaw) */
  player: Spot & { yaw?: number };
  /** Vince is riding the sled */
  riding?: boolean;
  /** hurt and not yet splinted: they wait down on one knee, not standing */
  hurt?: boolean;
  /** first aid is done: they wear the patrol blanket */
  warmed?: boolean;
  /** warmed up and coming down with Vince, the way he is going */
  led?: 'foot' | 'skis' | 'sled' | 'heli';
  /** progress of the "help on" hold, 0..1, while it is held */
  boarding: number;
  /** the point beside the sled's seat */
  seatSide: Spot;
  /** the hand-over done: seconds since, the seat they climb off and the door they walk to */
  exit: { t: number; from: Spot; door: Spot } | null;
}

export function placePatient(s: PatientState): Placement {
  if (s.exit) {
    const { from, door } = s.exit;
    const d = Math.hypot(door.x - from.x, door.z - from.z);
    // a walk, quicker if the door is further than a walk reaches in the time (they always get there)
    const speed = Math.max(PATIENT_WALK, d / (EXIT_SECONDS - 0.4));
    const walked = s.exit.t * speed;
    if (s.exit.t >= EXIT_SECONDS || walked >= d) return { at: 'hidden' };
    const k = walked / Math.max(1e-6, d);
    return { at: 'ground', x: from.x + (door.x - from.x) * k, z: from.z + (door.z - from.z) * k, yaw: faceYaw(from.x, from.z, door.x, door.z), pose: 'walk', speed };
  }
  const st = s.step;
  // found, warm, and coming down with you: on your heels, or aboard whatever you came in
  if (s.led && st?.kind === 'goto') {
    if (s.led === 'heli') return { at: 'hidden' };
    if (s.led === 'sled') return { at: 'seat', pose: 'ride' };
    const y = s.player.yaw ?? 0;
    const back = s.led === 'skis' ? 4.5 : FOLLOW_BACK;
    return { at: 'follow', x: s.player.x + Math.cos(y) * FOLLOW_SIDE + Math.sin(y) * back, z: s.player.z - Math.sin(y) * FOLLOW_SIDE + Math.cos(y) * back };
  }
  if (s.passenger) {
    // at the hand-over, off the sled with Vince: a step behind his right shoulder
    if (st?.kind === 'interact' && st.id?.includes('handover') && !s.riding) {
      const y = s.player.yaw ?? 0;
      // (a character with yaw y faces (-sin y, -cos y); its right is (cos y, -sin y))
      return { at: 'follow', x: s.player.x + Math.cos(y) * FOLLOW_SIDE + Math.sin(y) * FOLLOW_BACK, z: s.player.z - Math.sin(y) * FOLLOW_SIDE + Math.cos(y) * FOLLOW_BACK };
    }
    return { at: 'seat', pose: 'ride' };
  }
  if (!st) return { at: 'hidden' };
  if (st.kind === 'carry' && s.boarding > 0) {
    // walk over while Vince helps: the whole hold, eased at both ends, ending beside the seat
    const to = s.seatSide;
    const dx = to.x - s.found.x;
    const dz = to.z - s.found.z;
    const len = Math.hypot(dx, dz);
    const k = len > BOARD_SIDE ? smooth(Math.min(1, s.boarding)) * (1 - BOARD_SIDE / len) : 0;
    const x = s.found.x + dx * k;
    const z = s.found.z + dz * k;
    return { at: 'ground', x, z, yaw: faceYaw(s.found.x, s.found.z, to.x, to.z), pose: k > 0 && s.boarding < 1 ? 'walk' : 'idle', speed: k > 0 ? PATIENT_WALK : 0 };
  }
  if (!['goto', 'interact', 'mount', 'hover', 'track', 'carry'].includes(st.kind)) return { at: 'hidden' };
  // a hand-over without them on the seat (they came down on the toboggan): they are already inside
  if (st.kind === 'interact' && st.id?.includes('handover')) return { at: 'hidden' };
  // waiting where they were found; turned towards Vince once he is near
  const near = Math.hypot(s.player.x - s.found.x, s.player.z - s.found.z) < TURN_TO;
  const yaw = near ? faceYaw(s.found.x, s.found.z, s.player.x, s.player.z) : null;
  return { at: 'ground', x: s.found.x, z: s.found.z, yaw, pose: st.kind === 'interact' || s.hurt ? 'work' : 'idle', speed: 0 };
}

/** The door of a building at (x, z) facing `rot` (its front is local +z), `depth` deep (m). */
export function doorOf(b: { x: number; z: number; rot: number }, depth: number): Spot {
  return { x: b.x + Math.sin(b.rot) * (depth / 2), z: b.z + Math.cos(b.rot) * (depth / 2) };
}

/** The blanket goes on with the first aid and stays on through the walk into the clinic. */
export function wearsBlanket(s: Pick<PatientState, 'warmed' | 'exit'>): boolean {
  return !!s.warmed || !!s.exit;
}
