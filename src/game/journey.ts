// The rides between jobs: a pacing director that puts one small moment on the way every 25-40 s of
// riding, and never while the game is asking something of you (a coach prompt, a task, a call coming
// in, a warning, danger). The moments themselves (an elk across the road, a raven, Koda howling back at
// the wind, a line of chatter on the radio, a landmark framed as you crest) are the game's to stage;
// this decides only when, and which. Pure and seeded, so tests can ride every route through it.

export type BeatKind = 'elk' | 'raven' | 'hare' | 'spindrift' | 'sluff' | 'koda' | 'radio';

/** The timings, seconds of riding. */
export const JOURNEY = {
  /** the first moment of a ride comes this far in (a ride starts quiet) */
  first: [14, 22] as const,
  /** between moments: never closer than the first, never (while nothing blocks) longer than the second */
  gap: [25, 40] as const,
  /** a landmark is held back if the last moment was this recent */
  landmarkQuiet: 15,
  /** after the game stops asking something of you, a breath before anything else happens */
  settle: 2,
  /** riding, for the director: on the sled and going at least this fast (m/s) */
  minSpeed: 5,
  /** off the sled (or stopped) this long, the ride is over and the next one starts quiet */
  rideEnds: 8,
  /** a landmark this many seconds ahead holds a timed moment back, so it does not crowd it */
  lookAhead: 15,
};

/** A view worth framing on each road: where you are when it opens, and what it is of. */
export interface Landmark {
  id: string;
  route: string;
  name: string;
  line: string;
  /** where on the road it opens, and how near counts */
  x: number;
  z: number;
  r: number;
  /** what to frame */
  look: { x: number; z: number };
}

/**
 * One per road long enough to have a crest (Main Street and the back track are ten seconds and five:
 * the town and the top station are their own landmarks).
 */
export const LANDMARKS: Landmark[] = [
  { id: 'kessel-bowl', route: 'pass', name: 'Kessel Bowl', line: 'The slope the pass road lives under.', x: -158, z: -92, r: 34, look: { x: -120, z: -400 } },
  { id: 'tannberg', route: 'resort', name: 'Tannberg', line: 'The ski mountain. Hollin and the patrol live at its foot.', x: 240, z: 400, r: 34, look: { x: 590, z: -330 } },
  { id: 'kessel-ridge', route: 'bowltrack', name: 'Kessel Ridge', line: 'The start zones, right below the track.', x: -232, z: -464, r: 24, look: { x: -45, z: -418 } },
  { id: 'hornli', route: 'cabintrack', name: 'The Hornli', line: 'Fernhut Cabin sits in its shadow.', x: 748, z: -32, r: 22, look: { x: 860, z: -320 } },
  { id: 'tannberg-run', route: 'piste', name: 'Tannberg Run', line: 'The whole valley below you, Hollin at the bottom.', x: 565, z: -250, r: 36, look: { x: 480, z: 330 } },
  { id: 'mirror-lake', route: 'lake', name: 'Mirror Lake', line: 'Frozen hard since December.', x: -268, z: 452, r: 30, look: { x: -430, z: 470 } },
];

/** What the director needs to know, every frame. */
export interface JourneyInput {
  dt: number;
  /** on the sled, outdoors, nothing open on screen */
  onSled: boolean;
  /** the game is asking something of you, or warning you */
  busy: boolean;
  x: number;
  z: number;
  /** travel direction (the game's yaw: forward is (-sin, -cos)) and speed, m/s */
  heading: number;
  speed: number;
  /** what the place, the weather and the moment allow */
  can: (k: BeatKind) => boolean;
}

export type Beat = { kind: BeatKind } | { kind: 'landmark'; landmark: Landmark };

export interface JourneyState {
  /** seconds ridden since the last moment (or since the ride began) */
  quiet: number;
  /** nothing has happened yet this ride (a landmark need not wait for one to settle) */
  fresh: boolean;
  /** when the next timed moment is due */
  due: number;
  /** seconds since the game last asked something of you */
  calm: number;
  /** seconds off the sled or stopped */
  off: number;
  riding: boolean;
  /** this ride's landmarks already shown */
  seen: string[];
  /** the order the timed moments are drawn in, and the last one */
  deck: BeatKind[];
  last: BeatKind | null;
  seed: number;
}

/** A little seeded generator (mulberry32): the director's choices repeat for a seed. */
export function rand(s: JourneyState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const between = (s: JourneyState, [a, b]: readonly [number, number]) => a + rand(s) * (b - a);

/** The draw: people and Koda twice as often as the rest (they are always there; an elk is a treat). */
const DECK: BeatKind[] = ['radio', 'koda', 'elk', 'radio', 'raven', 'koda', 'hare', 'spindrift', 'sluff'];

function shuffle(s: JourneyState): BeatKind[] {
  const d = DECK.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export function newJourney(seed = 1): JourneyState {
  const s: JourneyState = { quiet: 0, fresh: true, due: 0, calm: 99, off: 99, riding: false, seen: [], deck: [], last: null, seed };
  s.due = between(s, JOURNEY.first);
  return s;
}

/** Ahead of you: within this angle of your heading. */
const ahead = (i: JourneyInput, x: number, z: number, cos: number) => {
  const dx = x - i.x;
  const dz = z - i.z;
  const l = Math.hypot(dx, dz) || 1;
  return (-Math.sin(i.heading) * dx - Math.cos(i.heading) * dz) / l >= cos;
};

/** The landmark you are at, facing its view (within 100° of your heading). */
export function landmarkAt(i: JourneyInput, seen: readonly string[]): Landmark | null {
  for (const l of LANDMARKS) {
    if (seen.includes(l.id)) continue;
    if (Math.hypot(i.x - l.x, i.z - l.z) > l.r) continue;
    if (ahead(i, l.look.x, l.look.z, Math.cos((100 * Math.PI) / 180))) return l;
  }
  return null;
}

/** Seconds to the next landmark straight ahead on the way, if one is close. */
export function landmarkSoon(i: JourneyInput, seen: readonly string[]): number | null {
  let best: number | null = null;
  for (const l of LANDMARKS) {
    if (seen.includes(l.id)) continue;
    const d = Math.hypot(i.x - l.x, i.z - l.z) - l.r;
    if (d <= 0 || !ahead(i, l.x, l.z, 0.8)) continue;
    const eta = d / Math.max(i.speed, 1);
    if (eta <= JOURNEY.lookAhead && (best === null || eta < best)) best = eta;
  }
  return best;
}

/** Advance a frame; returns the moment to stage now, if any. */
export function stepJourney(s: JourneyState, i: JourneyInput): Beat | null {
  const moving = i.onSled && i.speed >= JOURNEY.minSpeed;
  if (!moving) {
    s.off += i.dt;
    if (s.off >= JOURNEY.rideEnds && s.riding) {
      // the ride is over: the next starts quiet, its landmarks fresh
      s.riding = false;
      s.quiet = 0;
      s.fresh = true;
      s.seen = [];
      s.due = between(s, JOURNEY.first);
    }
    return null;
  }
  s.off = 0;
  s.riding = true;
  s.quiet += i.dt;
  s.calm = i.busy ? 0 : s.calm + i.dt;
  if (i.busy || s.calm < JOURNEY.settle) return null;

  // a landmark opens where it is, as long as the last moment was not just now
  const lm = landmarkAt(i, s.seen);
  if (lm && (s.fresh || s.quiet >= JOURNEY.landmarkQuiet)) {
    s.seen.push(lm.id);
    s.quiet = 0;
    s.fresh = false;
    s.due = between(s, JOURNEY.gap);
    return { kind: 'landmark', landmark: lm };
  }
  if (s.quiet < s.due) return null;
  // a landmark just ahead takes this slot, if it arrives in time
  const soon = landmarkSoon(i, s.seen);
  if (soon !== null && s.quiet + soon <= JOURNEY.gap[1] && (s.fresh || s.quiet >= JOURNEY.landmarkQuiet)) return null;
  const kind = draw(s, i);
  if (!kind) return null;
  s.quiet = 0;
  s.fresh = false;
  s.due = between(s, JOURNEY.gap);
  return { kind };
}

/** The next moment the place allows, never the same kind twice running. */
function draw(s: JourneyState, i: JourneyInput): BeatKind | null {
  for (let tries = 0; tries < 2; tries++) {
    if (!s.deck.length) s.deck = shuffle(s);
    const at = s.deck.findIndex((k) => k !== s.last && i.can(k));
    if (at >= 0) {
      const [k] = s.deck.splice(at, 1);
      s.last = k;
      return k;
    }
    // nothing left in this deck fits here: deal a fresh one
    s.deck = [];
  }
  // a stretch where nothing fits (rare: the radio is busy and Koda is not aboard) waits a frame
  return null;
}

/** What a line of chatter can be about. */
export interface ChatterContext {
  /** the job you are on, if any */
  mission: string | null;
  weather: 'powder' | 'windslab' | 'bluebird' | 'whiteout' | 'night' | null;
  night: boolean;
  windy: boolean;
  /** jobs finished (a line about Nils waits until you have brought him in) */
  done: readonly string[];
}

type Line = { who: string; text: string; when?: (c: ChatterContext) => boolean };

/** Short, in the people you already know; never news, never a new job. */
export const CHATTER: Line[] = [
  { who: 'Dispatch', text: 'Kessel Patrol, radio check. Loud and clear, Vince.' },
  { who: 'Dispatch', text: 'Snowplough is on the valley road. Give him room.', when: (c) => !c.night },
  { who: 'Dispatch', text: 'Lodge says the coffee is on. Just so you know.', when: (c) => !c.night },
  { who: 'Dispatch', text: 'Lift ops are asking after Koda again. He has fans.' },
  { who: 'Dispatch', text: 'It is getting dark early. Keep your lights on out there.', when: (c) => c.night },
  { who: 'Dispatch', text: 'Visibility is poor up high. Take the road, not the shortcuts.', when: (c) => c.weather === 'whiteout' },
  { who: 'Dispatch', text: 'Blue sky all the way up. Enjoy it while it lasts.', when: (c) => c.weather === 'bluebird' },
  { who: 'Snow safety', text: 'Wind is moving snow on the ridges. Stay off the loaded side.', when: (c) => c.windy || c.weather === 'windslab' },
  { who: 'Snow safety', text: 'Good powder up top this morning. Not that you have time to ski it.', when: (c) => c.weather === 'powder' && !c.night },
  { who: 'Snow safety', text: 'Watch the cornices on the Kessel side. They have grown.', when: (c) => c.mission === 'release' || c.mission === 'bowl-recon' || c.mission === 'bowl-control' || c.mission === 'survey' },
  { who: 'Top station', text: 'Quiet up here. Two snowboarders and a very cold lift attendant.', when: (c) => !c.night },
  { who: 'Top station', text: 'Chair twelve is squeaking again. Someone tell maintenance.', when: (c) => !c.night },
  { who: 'Greta', text: 'Kettle is warm whenever you pass, Vince. Koda gets a sausage.', when: (c) => c.done.includes('supplies') && c.mission !== 'pepper' },
  { who: 'Greta', text: "Porch is cleared for you, Vince. Kettle's on.", when: (c) => c.mission === 'supplies' },
  { who: 'Tannberg ski patrol', text: 'Nils is fine, by the way. Ankle in a cast, telling everyone about the dog.', when: (c) => c.done.includes('skier') },
  { who: 'Dispatch', text: 'Mia drew you a picture, Vince. Koda is the size of a bus in it.', when: (c) => c.done.includes('intro') },
  { who: 'Dispatch', text: 'Weather station is sending again. Thanks to you two.', when: (c) => c.done.includes('rounds') },
  // the season has somewhere to go: the storm everyone is waiting for, and after it the quiet
  { who: 'Avalanche service', text: 'The long-range models agree for once. Something big is coming before the season is out.', when: (c) => c.done.includes('survey') && !c.done.includes('longnight') },
  { who: 'Greta', text: 'I am baking for the big storm, whenever it comes. Nobody goes hungry in my valley.', when: (c) => c.done.includes('supplies') && !c.done.includes('longnight') },
  { who: 'Greta', text: 'Kettle is on, you two. It is always on for you.', when: (c) => c.done.includes('longnight') },
];

/** A line that fits now, not one heard lately. */
export function chatterLine(c: ChatterContext, heard: readonly string[], r: number): Line | null {
  // the long night: Greta is the one out in it, so nothing is heard from her until she is found
  const fits = CHATTER.filter((l) => (l.when ? l.when(c) : true) && !(c.mission === 'longnight' && l.who === 'Greta'));
  const fresh = fits.filter((l) => !heard.includes(l.text));
  const pool = fresh.length ? fresh : fits;
  return pool.length ? pool[Math.floor(r * pool.length) % pool.length] : null;
}
