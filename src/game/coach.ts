// The first patrol's coaching: one short prompt at a time, beside the control it is about, only while
// it is needed. A prompt shows when its moment comes (the action button is up, the sled is under you)
// and is gone for good the moment the player has done the thing; nothing is ever a wall of text.
// Pure, so tests can walk the whole first patrol through it.

export type Device = 'touch' | 'keys' | 'pad';

/**
 * Where a prompt points: the big action button, the left (stick) or right (look) half, the compass, or
 * the corner buttons beside the action button (Climb and Descend, Jump) without singling the action out.
 */
/** where a prompt points: climb, descend and jump are buttons the HUD finds wherever the layout puts them */
export type Anchor = 'action' | 'stick' | 'look' | 'compass' | 'climb' | 'descend' | 'jump' | 'none';

export interface Prompt<I extends CoachId | FieldId = CoachId | FieldId> {
  id: I;
  text: string;
  anchor: Anchor;
}

export type CoachId = 'move' | 'look' | 'act' | 'mount' | 'ride' | 'follow-road' | 'scent' | 'follow' | 'hold' | 'carry';

/** What the coach needs to see of the game, every frame. */
export interface CoachState {
  device: Device;
  /** the intro's current step kind and id ('' when the intro is not running) */
  step: string;
  stepId?: string;
  /** metres walked since the patrol began; whether the camera has been turned by hand */
  walked: number;
  looked: boolean;
  /** seconds the current step has been up */
  stepT: number;
  /** the id of the job the action button is offering ('pet', 'ride', 'scent', a step's own id), or null */
  action: string | null;
  mode: 'foot' | 'sled' | 'heli' | 'skis';
  /** seconds on the sled, and its speed (m/s) */
  rideT: number;
  speed: number;
  /** Koda has the scent */
  tracking: boolean;
  /** metres to what the step is about */
  toGo?: number;
  /** a hold-to-act job is being held right now */
  holding: boolean;
}

/** Each prompt in each input's words. */
const WORDS: Record<CoachId, Record<Device, string>> = {
  move: { touch: 'Drag on the left side to walk', keys: 'W A S D to walk · Shift to run', pad: 'Left stick to walk' },
  look: { touch: 'Drag on the right side to look around', keys: 'Drag the mouse, or J and L, to look around', pad: 'Right stick to look around' },
  act: { touch: 'Tap the big button', keys: 'Press E', pad: 'Press A' },
  mount: { touch: 'Tap the big button to climb on', keys: 'Press E to climb on', pad: 'Press A to climb on' },
  ride: { touch: 'Push up to go · sideways to steer', keys: 'W to go · A and D to steer', pad: 'Left stick: up to go, sideways to steer' },
  'follow-road': { touch: 'The dotted line and the compass point the way', keys: 'The dotted line and the compass point the way', pad: 'The dotted line and the compass point the way' },
  scent: { touch: 'Get off and give Koda the scent', keys: 'Get off (X) and give Koda the scent', pad: 'Get off (B) and give Koda the scent' },
  follow: { touch: 'Koda has it. Follow his paw prints', keys: 'Koda has it. Follow his paw prints', pad: 'Koda has it. Follow his paw prints' },
  hold: { touch: 'Hold the button until the ring fills', keys: 'Hold E until the ring fills', pad: 'Hold A until the ring fills' },
  carry: { touch: 'Fetch the sled and stop right beside her', keys: 'Fetch the sled and stop right beside her', pad: 'Fetch the sled and stop right beside her' },
};

/** Has the player shown they know this one? Then it never shows again. */
export function learned(id: CoachId, s: CoachState): boolean {
  switch (id) {
    case 'move':
      return s.walked > 4;
    case 'look':
      return s.looked;
    case 'act':
    case 'mount':
      return false; // done when its step moves on
    case 'ride':
      return s.mode === 'sled' && s.speed > 6 && s.rideT > 2.5;
    case 'follow-road':
      return s.step === 'goto' && s.mode === 'sled' && s.stepT > 9;
    case 'follow':
      return s.step === 'track' && s.tracking && s.stepT > 10;
    default:
      return false;
  }
}

/**
 * The prompt for this moment, or null. `seen` is the set of prompts already learned (the game adds to
 * it as `learned` turns true); the coach never brings one of those back.
 */
export function coach(s: CoachState, seen: ReadonlySet<CoachId>): Prompt<CoachId> | null {
  if (!s.step) return null;
  const pick = (id: CoachId, anchor: Anchor): Prompt<CoachId> | null => (seen.has(id) || learned(id, s) ? null : { id, text: WORDS[id][s.device], anchor });
  // Koda trots at your heel, so 'Pet Koda' is up most of the time: it only counts on the step about him
  const job = s.action === 'pet' && s.stepId !== 'pet' ? null : s.action;
  // the first two things anyone needs, before anything is asked of them
  if (s.mode === 'foot' && (s.step === 'interact' || s.step === 'mount')) {
    const m = pick('move', 'stick');
    if (m && !job) return m;
  }
  if (s.step === 'interact' && s.stepId === 'pet' && job === 'pet') return pick('act', 'action');
  if (s.step === 'mount') {
    if (s.mode === 'foot' && job === 'ride') return pick('mount', 'action');
    // walking over to the garage is the moment to learn to look about
    if (s.mode === 'foot' && !job && seen.has('move') && s.stepT > 3) return pick('look', 'look');
  }
  if (s.mode === 'sled' && (s.step === 'goto' || s.step === 'mount')) return pick('ride', 'stick') ?? (s.step === 'goto' ? pick('follow-road', 'compass') : null);
  if (s.step === 'track') {
    if (!s.tracking) return s.mode === 'foot' ? (job === 'scent' ? pick('act', 'action') : null) : s.speed < 2 && (s.toGo ?? 0) < 25 ? pick('scent', 'action') : null;
    return pick('follow', 'none');
  }
  if (s.step === 'interact' && job && job === s.stepId && !s.holding) return pick('hold', 'action');
  if (s.step === 'carry' && s.mode === 'foot') return pick('carry', 'none');
  return null;
}

// ------------------------------------------------------------------ the field lessons

/*
 * After the first patrol: the first flight, the first time on skis and the first avalanche-control job
 * teach themselves the same way, a short prompt at the moment it is needed, beside the control, gone for
 * good once you have done the thing. Learned ones are kept in the save. Skipping the tutorial skips these.
 */

export type FieldId = 'heli-climb' | 'heli-fly' | 'heli-hover' | 'heli-land' | 'ski-skate' | 'ski-carve' | 'ski-stop' | 'ski-jump' | 'ski-skin' | 'ctl-charge' | 'ctl-read' | 'ctl-clear' | 'ctl-fire';

export const FIELD_IDS: readonly FieldId[] = ['heli-climb', 'heli-fly', 'heli-hover', 'heli-land', 'ski-skate', 'ski-carve', 'ski-stop', 'ski-jump', 'ski-skin', 'ctl-charge', 'ctl-read', 'ctl-clear', 'ctl-fire'];

/** What the field lessons need to see, every frame (the counters run from the moment the mode began). */
export interface FieldState {
  device: Device;
  mode: CoachState['mode'];
  /** the current mission step's kind, and how long it has been up ('' with no mission) */
  step: string;
  stepT: number;
  /** what the action button is offering, or null */
  action: string | null;
  /** helicopter: height above the ground (m), metres flown in the air, seconds held in a hover */
  agl: number;
  flown: number;
  hoverT: number;
  /** the hover and landing assist is on */
  assist: boolean;
  /** helicopter: distance to the pad when the step is to land there (Infinity otherwise) */
  padDist: number;
  /** skis: speed (m/s), the stick held back (stopping), metres skied, seconds carving, a hockey stop
   * stop made, jumps popped */
  speed: number;
  braking: boolean;
  skied: number;
  carveT: number;
  /** skis: pointed up a hill, and metres climbed on skins */
  uphill: boolean;
  climbed: number;
  stopped: boolean;
  pops: number;
  /** avalanche control: you choose the slopes; charges set; the fire button's state; fired */
  choose: boolean;
  charges: number;
  fire: 'none' | 'ready' | 'too-close';
  fired: boolean;
}

export const FIELD_WORDS: Record<FieldId, Record<Device, string>> = {
  'heli-climb': { touch: 'Hold Climb to lift off', keys: 'Hold R or Shift to lift off', pad: 'Hold the right trigger to lift off' },
  'heli-fly': { touch: 'The stick flies her: push the way you want to go', keys: 'W A S D to fly · the nose follows', pad: 'Left stick to fly · the nose follows' },
  'heli-hover': {
    touch: 'Let go of the stick and she holds a hover',
    keys: 'Let go of the keys and she holds a hover',
    pad: 'Let go of the stick and she holds a hover',
  },
  'heli-land': { touch: 'Over the pad, hold Descend to set down', keys: 'Over the pad, hold C or Ctrl to set down', pad: 'Over the pad, hold the left trigger to set down' },
  'ski-skate': { touch: 'Push up to skate, then tuck', keys: 'W to skate, then tuck', pad: 'Left stick up to skate, then tuck' },
  'ski-carve': { touch: 'Sideways to carve turns', keys: 'A and D to carve turns', pad: 'Left stick sideways to carve' },
  'ski-stop': { touch: 'Pull back for a hockey stop', keys: 'S for a hockey stop', pad: 'Left stick back for a hockey stop' },
  'ski-jump': { touch: 'Hold Jump, let go to pop', keys: 'Hold Space, let go to pop', pad: 'Hold A, let go to pop' },
  'ski-skin': { touch: 'Keep pushing up: your skins go on', keys: 'Hold W uphill: your skins go on', pad: 'Keep pushing up: your skins go on' },
  'ctl-charge': { touch: 'Walk to each marked slope and set a charge', keys: 'Walk to each marked slope and set a charge', pad: 'Walk to each marked slope and set a charge' },
  'ctl-read': { touch: 'Charge only the slopes you judge loaded', keys: 'Charge only the slopes you judge loaded', pad: 'Charge only the slopes you judge loaded' },
  'ctl-clear': { touch: 'Too close. Get up on the ridge, then fire', keys: 'Too close. Get up on the ridge, then fire', pad: 'Too close. Get up on the ridge, then fire' },
  'ctl-fire': { touch: 'Hold Fire charges', keys: 'Hold E to fire the charges', pad: 'Hold A to fire the charges' },
};

/** Without the assist, a hover is the pilot's own work: say so, and where the help is. */
const HOVER_UNASSISTED: Record<Device, string> = {
  touch: 'Small touches hold a hover · Settings has a hover assist',
  keys: 'Small taps hold a hover · Settings has a hover assist',
  pad: 'Small touches hold a hover · Settings has a hover assist',
};

/** Has the player shown they know this one? Then it never shows again. */
export function fieldLearned(id: FieldId, s: FieldState): boolean {
  switch (id) {
    case 'heli-climb':
      return s.mode === 'heli' && s.agl > 6;
    case 'heli-fly':
      return s.flown > 150;
    case 'heli-hover':
      return s.hoverT > 2;
    case 'heli-land':
      return s.mode === 'heli' && s.agl < 0.6 && s.padDist < 15;
    case 'ski-skate':
      return s.skied > 30;
    case 'ski-carve':
      return s.carveT > 2;
    case 'ski-stop':
      return s.stopped;
    case 'ski-jump':
      return s.pops > 0;
    case 'ski-skin':
      return s.climbed > 8;
    case 'ctl-charge':
    case 'ctl-read':
      return s.charges > 0;
    case 'ctl-clear':
      return s.fire === 'ready' || s.fired;
    case 'ctl-fire':
      return s.fired;
  }
}

/** The field prompt for this moment, or null. `seen` holds the lessons already learned. */
export function fieldCoach(s: FieldState, seen: ReadonlySet<FieldId>): Prompt<FieldId> | null {
  const pick = (id: FieldId, anchor: Anchor): Prompt<FieldId> | null => (seen.has(id) || fieldLearned(id, s) ? null : { id, text: FIELD_WORDS[id][s.device], anchor });
  if (s.mode === 'heli') {
    // on the ground: up first; then flying; then what the job asks (a hover to scan, the pad to land on)
    if (s.agl < 2 && s.padDist === Infinity) return pick('heli-climb', 'climb');
    if (s.agl >= 2) {
      const fly = pick('heli-fly', 'stick');
      if (fly) return fly;
      if (s.step === 'land' && s.padDist < 90) return pick('heli-land', 'descend');
      if ((s.step === 'scan' || s.step === 'hover') && s.stepT > 2) {
        const h = pick('heli-hover', 'none');
        return h && !s.assist ? { ...h, text: HOVER_UNASSISTED[s.device] } : h;
      }
    }
    return null;
  }
  if (s.mode === 'skis') {
    // carve, then stop, then jump, each once the one before it is known; on the flat, skating
    if (s.speed > 5) {
      const carve = pick('ski-carve', 'stick');
      if (carve) return carve;
      if (s.speed > 8 && seen.has('ski-carve')) {
        const stop = pick('ski-stop', 'stick');
        if (stop) return stop;
      }
      if (seen.has('ski-stop')) return pick('ski-jump', 'jump');
      return null;
    }
    // slow because the skier is ploughing to a halt is not stuck: no telling them to skate on
    if (s.uphill && !s.braking) return pick('ski-skin', 'stick');
    if (s.speed < 1.5 && !s.braking) return pick('ski-skate', 'stick');
    return null;
  }
  if (s.mode !== 'foot') return null;
  if (s.step === 'charges' && s.charges === 0) return s.choose ? pick('ctl-read', 'none') : pick('ctl-charge', 'none');
  if (s.fire === 'too-close' && (s.step === 'fire' || s.charges > 0)) return pick('ctl-clear', 'compass');
  if (s.fire === 'ready' && s.action === 'fire') return pick('ctl-fire', 'action');
  return null;
}
