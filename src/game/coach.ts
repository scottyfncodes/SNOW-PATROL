// The first patrol's coaching: one short prompt at a time, beside the control it is about, only while
// it is needed. A prompt shows when its moment comes (the action button is up, the sled is under you)
// and is gone for good the moment the player has done the thing; nothing is ever a wall of text.
// Pure, so tests can walk the whole first patrol through it.

export type Device = 'touch' | 'keys' | 'pad';

/** Where a prompt points: the big action button, the left (stick) or right (look) half, the compass. */
export type Anchor = 'action' | 'stick' | 'look' | 'compass' | 'none';

export interface Prompt {
  id: CoachId;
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
export function coach(s: CoachState, seen: ReadonlySet<CoachId>): Prompt | null {
  if (!s.step) return null;
  const pick = (id: CoachId, anchor: Anchor): Prompt | null => (seen.has(id) || learned(id, s) ? null : { id, text: WORDS[id][s.device], anchor });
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
    if (!s.tracking) return s.mode === 'foot' ? (job === 'scent' ? pick('act', 'action') : null) : s.speed < 2 ? pick('scent', 'action') : null;
    return pick('follow', 'none');
  }
  if (s.step === 'interact' && job && job === s.stepId && !s.holding) return pick('hold', 'action');
  if (s.step === 'carry' && s.mode === 'foot') return pick('carry', 'none');
  return null;
}
