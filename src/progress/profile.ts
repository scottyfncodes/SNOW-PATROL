import { DEFAULT_MIX, type Mix } from '../audio/mix';
import { FINALE_ID, knownMission, mission, MISSIONS, WIND_LOADS } from '../missions/catalog';
// the patrol day's radio calls are missions built from their ids: register them before any save loads
import '../missions/calls';
import type { ControlDay } from '../missions/control';
import { CALL_LABEL, newStreak, type DayState, type Streak } from '../missions/patrolDay';
import { FIELD_IDS, type FieldId } from '../game/coach';
import { mulberry32 } from '../sim/noise';
import type { RunBest } from '../actors/runClock';
import type { QualitySetting } from '../render/rig';
import type { MissionRun } from '../missions/runner';
import { newWeather, type WeatherState } from '../world/weather';
import { HQ_SHIFT, SPOTS, UPGRADES, upgradeDef, type UpgradeId } from '../world/station';

/** where the patrol station stood in version-1 saves */
export const OLD_HQ = { x: 0, z: 250 };
import { BADGES, DEFAULT_EQUIP, item, ITEMS, RANKS, rankOf, type Item, type Slot } from './catalog';

/**
 * Everything that persists: progress, money, what you own and wear, what the station has grown
 * into, where you left off. One JSON object in localStorage, written often and on the way out.
 */

export const SAVE_KEY = 'rockslide.patrol.v1';
/**
 * 2: the base area became a planned town (November 2026). The patrol station moved by HQ_SHIFT, so a
 * version-1 save's player, sled and helicopter parked at the old station move with it.
 */
export const SAVE_VERSION = 2;

export type Mode = 'foot' | 'sled' | 'heli' | 'skis';

export interface Settings {
  /** the mixer: master, music and effects sliders (0..1) and mute (audio/mix.ts) */
  volMaster: number;
  volMusic: number;
  volSfx: number;
  muted: boolean;
  /** camera drag sensitivity multiplier */
  look: number;
  invertY: boolean;
  /** 'auto' picks by device; 'low' / 'high' force */
  quality: QualitySetting;
  /** buzz on big moments, where the browser can vibrate */
  vibrate: boolean;
  /** assists, all off unless the player turns them on in the pause menu */
  heliAssist: boolean;
  sledAssist: boolean;
  routeLine: boolean;
}

export interface Profile {
  version: number;
  funds: number;
  rep: number;
  completed: Record<string, number>;
  owned: string[];
  equip: Record<Slot, string>;
  upgrades: UpgradeId[];
  badges: string[];
  weather: WeatherState;
  active: MissionRun | null;
  /** dynamic events waiting on the board */
  events: string[];
  /** seconds until the next event may come in */
  eventClock: number;
  player: { x: number; z: number; yaw: number; mode: Mode };
  sled: { x: number; z: number; yaw: number };
  heli: { x: number; z: number; yaw: number };
  /** pets and treats */
  affection: number;
  /** the slopes the recon flight marked */
  marked: string[];
  /** Kessel Bowl's loaded slopes right now, once it has reloaded after the story's release ([] when not) */
  loaded: string[];
  /** the wind that loaded them, for the briefing */
  loadWind: string;
  /** repeat control work on the bowl: how many, and how many clean reads */
  bowlDays: number;
  cleanReads: number;
  settings: Settings;
  /** tricks on skis: every clean landing's points, and the best single jump */
  trickPoints: number;
  trickBest: number;
  /** best times on the timed runs, by course */
  runs: Record<string, RunBest>;
  /** the race course you set today: where each gate went in, the club's best time down it, and whether you beat it */
  course: { day: number; gates: { x: number; z: number }[]; raced: boolean; best?: number; who?: string; won?: boolean } | null;
  /** Koda's bond (0..100), treats in your pocket, and pets that counted today (and which day) */
  bond: number;
  treats: number;
  pets: { day: number; n: number };
  /** best rescue score and rescues done */
  rescues: number;
  bestRescue: number;
  /** today's avalanche control (the snowpack, what has been shot), kept for the day it belongs to */
  control: (ControlDay & { day: number }) | null;
  /** experience from patrol days, and the resort safety rating (0..100) */
  xp: number;
  safety: number;
  /** the Daily Storm streak and scores */
  storm: Streak;
  /** a patrol day under way (or null: free play) */
  patrolDay: DayState | null;
  /** patrol days finished, and the best day's score */
  days: number;
  bestDay: number;
  /** the last patrol day, for the next morning's briefing (absent before the first) */
  yesterday?: { guests: number } | null;
  played: number;
  /** a new save that has not seen the opening yet */
  fresh: boolean;
  /** the first patrol (a guided rescue): still to come, finished, or skipped. Shown once, ever. */
  tutorial: 'intro' | 'done' | 'skipped';
  /** the field lessons learned (the first flight, skis, avalanche control): each shows until it is */
  lessons: FieldId[];
  savedAt: number;
}

export function newProfile(): Profile {
  return {
    version: SAVE_VERSION,
    funds: 60,
    rep: 0,
    completed: {},
    owned: Object.values(DEFAULT_EQUIP),
    equip: { ...DEFAULT_EQUIP },
    upgrades: [],
    badges: [],
    weather: newWeather(),
    active: null,
    events: [],
    eventClock: 150,
    player: { x: -33.5 + HQ_SHIFT.x, z: 243.2 + HQ_SHIFT.z, yaw: -Math.PI / 2, mode: 'foot' },
    sled: { x: SPOTS.sled.x, z: SPOTS.sled.z, yaw: Math.PI / 2 },
    heli: { x: SPOTS.heli.x, z: SPOTS.heli.z, yaw: Math.PI / 2 },
    affection: 0,
    marked: [],
    loaded: [],
    loadWind: '',
    bowlDays: 0,
    cleanReads: 0,
    settings: { volMaster: DEFAULT_MIX.master, volMusic: DEFAULT_MIX.music, volSfx: DEFAULT_MIX.sfx, muted: false, look: 1, invertY: false, quality: 'auto', vibrate: true, heliAssist: false, sledAssist: false, routeLine: false },
    trickPoints: 0,
    trickBest: 0,
    runs: {},
    course: null,
    bond: 10,
    treats: 0,
    pets: { day: 0, n: 0 },
    rescues: 0,
    bestRescue: 0,
    control: null,
    xp: 0,
    safety: 50,
    storm: newStreak(),
    patrolDay: null,
    days: 0,
    bestDay: 0,
    played: 0,
    fresh: true,
    tutorial: 'intro',
    lessons: [],
    savedAt: 0,
  };
}

/**
 * Settings from any save: the on/off Sound and Music switches of earlier saves become the effects and
 * music sliders (off is 0, on the default), and a slider that is not a number in 0..1 is put back.
 */
export function migrateSettings(raw: unknown, base: Settings): Settings {
  const old = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings> & { sound?: boolean; music?: boolean };
  const s = { ...base, ...old } as Settings & { sound?: boolean; music?: boolean };
  if (old.volSfx === undefined && old.sound === false) s.volSfx = 0;
  if (old.volMusic === undefined && old.music === false) s.volMusic = 0;
  delete s.sound;
  delete s.music;
  for (const k of ['volMaster', 'volMusic', 'volSfx'] as const) {
    const v = Number(s[k]);
    s[k] = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : base[k];
  }
  s.muted = !!s.muted;
  // Graphics was Auto / Light / Full: Light is Battery now (the same look, at 30 frames a second)
  const q = s.quality as string;
  s.quality = q === 'low' ? 'battery' : q === 'high' ? 'full' : (['auto', 'battery', 'balanced', 'full'] as const).find((v) => v === q) ?? 'auto';
  return s;
}

/** The mixer's state from the settings. */
export const mixOf = (s: Settings): Mix => ({ master: s.volMaster, music: s.volMusic, sfx: s.volSfx, muted: s.muted });

/** Fill anything missing from an older or damaged save with defaults. */
export function migrate(raw: unknown): Profile {
  const base = newProfile();
  if (!raw || typeof raw !== 'object') return base;
  const p = { ...base, ...(raw as Partial<Profile>) };
  const from = Number.isFinite(p.version) ? p.version : 1;
  p.equip = { ...base.equip, ...(p.equip ?? {}) };
  p.settings = migrateSettings(p.settings, base.settings);
  // a save from before the first patrol existed has played past it
  const tut = (raw as Partial<Profile>).tutorial;
  p.tutorial = tut === 'intro' || tut === 'done' || tut === 'skipped' ? tut : 'done';
  // the field lessons; a save from before them gets what its history shows it knows
  const les = (raw as Partial<Profile>).lessons as unknown;
  p.lessons = Array.isArray(les) ? FIELD_IDS.filter((id) => les.includes(id)) : knownLessons(p);
  p.weather = { ...base.weather, ...(p.weather ?? {}) };
  p.player = { ...base.player, ...(p.player ?? {}) };
  p.sled = { ...base.sled, ...(p.sled ?? {}) };
  p.heli = { ...base.heli, ...(p.heli ?? {}) };
  p.owned = Array.from(new Set([...(Array.isArray(p.owned) ? p.owned : []), ...Object.values(DEFAULT_EQUIP)])).filter((id) => ITEMS.some((i) => i.id === id));
  for (const k of Object.keys(p.equip) as Slot[]) if (!ITEMS.some((i) => i.id === p.equip[k] && i.slot === k)) p.equip[k] = DEFAULT_EQUIP[k];
  p.upgrades = (Array.isArray(p.upgrades) ? p.upgrades : []).filter((u) => UPGRADES.some((d) => d.id === u));
  p.badges = (Array.isArray(p.badges) ? p.badges : []).filter((b) => BADGES.some((d) => d.id === b));
  p.events = (Array.isArray(p.events) ? p.events : []).filter((e) => MISSIONS.some((m) => m.id === e && m.dynamic));
  const slope = (s: unknown) => typeof s === 'string' && ['A', 'B', 'C', 'D'].includes(s);
  p.marked = (Array.isArray(p.marked) ? p.marked : []).filter(slope);
  p.loaded = (Array.isArray(p.loaded) ? p.loaded : []).filter(slope);
  if (typeof p.loadWind !== 'string') p.loadWind = '';
  if (!Number.isFinite(p.bowlDays)) p.bowlDays = 0;
  if (!Number.isFinite(p.cleanReads)) p.cleanReads = 0;
  if (!Number.isFinite(p.trickPoints)) p.trickPoints = 0;
  if (!Number.isFinite(p.trickBest)) p.trickBest = 0;
  const runs: Record<string, RunBest> = {};
  for (const [id, b] of Object.entries(p.runs && typeof p.runs === 'object' ? p.runs : {})) if (b && Number.isFinite(b.t) && b.t > 0 && Number.isFinite(b.split)) runs[id] = { t: b.t, split: b.split };
  p.runs = runs;
  if (!p.course || typeof p.course !== 'object' || !Number.isFinite(p.course.day) || !Array.isArray(p.course.gates) || !p.course.gates.every((g) => g && Number.isFinite(g.x) && Number.isFinite(g.z))) p.course = null;
  // Koda's bond starts where the affection the old save built up puts it
  if (!Number.isFinite((raw as Partial<Profile>).bond)) p.bond = Math.min(60, 10 + Math.floor((Number.isFinite(p.affection) ? p.affection : 0) / 3));
  p.bond = Math.max(0, Math.min(100, p.bond));
  if (!Number.isFinite(p.treats) || p.treats < 0) p.treats = 0;
  if (!p.pets || !Number.isFinite(p.pets.day) || !Number.isFinite(p.pets.n)) p.pets = { day: 0, n: 0 };
  if (!Number.isFinite(p.rescues)) p.rescues = 0;
  if (!Number.isFinite(p.bestRescue)) p.bestRescue = 0;
  for (const k of ['xp', 'days', 'bestDay'] as const) if (!Number.isFinite(p[k]) || p[k] < 0) p[k] = 0;
  if (!Number.isFinite(p.safety)) p.safety = 50;
  p.safety = Math.max(0, Math.min(100, p.safety));
  const st = p.storm as Partial<Streak> | undefined;
  p.storm = st && typeof st === 'object' && Number.isFinite(st.last) && Number.isFinite(st.streak) ? { ...newStreak(), ...st, scores: st.scores && typeof st.scores === 'object' ? st.scores : {} } : newStreak();
  if (p.patrolDay && (typeof p.patrolDay !== 'object' || !p.patrolDay.plan || !Array.isArray(p.patrolDay.plan.calls))) p.patrolDay = null;
  if (p.patrolDay) {
    // what a day carries since the mountain was joined up; a day saved before that has none of it
    const d = p.patrolDay;
    d.waiting = (Array.isArray(d.waiting) ? d.waiting : []).filter((w) => w && w.type in CALL_LABEL && Number.isFinite(w.seed) && Number.isFinite(w.waited));
    d.story = (Array.isArray(d.story) ? d.story : []).filter((l) => typeof l === 'string');
    if (d.parked && (!knownMission(d.parked.id) || !(d.parked.step >= 0 && d.parked.step < mission(d.parked.id).steps.length))) d.parked = null;
  }
  if (p.yesterday && !Number.isFinite(p.yesterday.guests)) p.yesterday = null;
  const turn = p.weather.turn;
  if (turn && (!p.patrolDay || (turn.kind !== 'storm' && turn.kind !== 'clear') || !Number.isFinite(turn.from) || !Number.isFinite(turn.to))) p.weather.turn = null;
  if (!p.control || typeof p.control !== 'object' || !Array.isArray(p.control.zones) || !Number.isFinite(p.control.day)) p.control = null;
  // bowl calls without a loaded bowl behind them (a damaged save) go
  if (!p.loaded.length) p.events = p.events.filter((e) => !mission(e).bowl);
  if (p.active && !knownMission(p.active.id)) p.active = null;
  if (p.active && (p.active.step < 0 || p.active.step >= mission(p.active.id).steps.length)) p.active = null;
  if (p.active && mission(p.active.id).bowl && !(Array.isArray(p.active.loaded) && p.active.loaded.length)) p.active = null;
  // the long night's storm without the long night (a damaged save): it blows out
  if (p.weather.kind === 'whiteout' && !p.patrolDay && p.active?.id !== FINALE_ID) p.weather.kind = null;
  if (from < 2) {
    // the station moved into town: anything left at (or in) the old station moves with it; out on the
    // mountain it stays where it was
    for (const o of [p.player, p.sled, p.heli]) {
      if (Math.hypot(o.x - OLD_HQ.x, o.z - OLD_HQ.z) < 110) {
        o.x += HQ_SHIFT.x;
        o.z += HQ_SHIFT.z;
      }
    }
  }
  p.version = SAVE_VERSION;
  return p;
}

/**
 * A save from before the field lessons: what its history shows the player already knows. A finished
 * flight means the helicopter, a finished control job the charges, a trick landed the skis.
 */
function knownLessons(p: Profile): FieldId[] {
  const done = (id: string) => (p.completed?.[id] ?? 0) > 0;
  const out: FieldId[] = [];
  if (done('survey') || done('bowl-recon')) out.push('heli-climb', 'heli-fly', 'heli-hover', 'heli-land');
  if ((Number.isFinite(p.trickPoints) ? p.trickPoints : 0) > 0) out.push('ski-skate', 'ski-carve', 'ski-stop', 'ski-jump');
  if (done('release') || done('bowl-control')) out.push('ctl-charge', 'ctl-read', 'ctl-clear', 'ctl-fire');
  return out;
}

export interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** The browser's localStorage, if it works here (private windows and blocked storage throw). */
export function browserStore(): Store | null {
  try {
    const s = window.localStorage;
    s.setItem('__t', '1');
    s.removeItem('__t');
    return s;
  } catch {
    return null;
  }
}

export function loadProfile(store: Store | null): Profile | null {
  if (!store) return null;
  try {
    const s = store.getItem(SAVE_KEY);
    if (!s) return null;
    return migrate(JSON.parse(s));
  } catch {
    return null;
  }
}

export function saveProfile(store: Store | null, p: Profile): boolean {
  if (!store) return false;
  try {
    p.savedAt = Date.now();
    store.setItem(SAVE_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export const rank = (p: Profile) => rankOf(p.rep);

/** The resort safety rating: up with good control work and fast rescues, down with what goes wrong. */
export function adjustSafety(p: Profile, delta: number): number {
  const before = p.safety;
  p.safety = Math.max(0, Math.min(100, Math.round(p.safety + delta)));
  return p.safety - before;
}
export const hasUpgrade = (p: Profile, u: UpgradeId) => p.upgrades.includes(u);
export const done = (p: Profile, id: string) => (p.completed[id] ?? 0) > 0;

/**
 * The step a mission starts on. Morning Rounds opens with "say good morning to Koda", which the first
 * patrol has just taught: after it, the rounds start at the sled.
 */
export const firstStep = (p: Profile, id: string) => (id === 'rounds' && done(p, 'intro') ? 1 : 0);

/** Still learning the ropes: Morning Rounds, the first call, has never been finished. */
export const firstRun = (p: Profile) => !done(p, 'rounds');

/**
 * Whether the route line is drawn: the assist when it is on, and always on the first ride up the pass
 * road (Morning Rounds, before it has ever been finished). The compass points straight at the weather
 * station, and the straight line crosses slopes the sled cannot climb, so the first time the road is shown.
 */
export const routeGuided = (p: Profile) => p.settings.routeLine || p.active?.id === 'intro' || (p.active?.id === 'rounds' && firstRun(p));

/** Missions on the board right now: unlocked story missions not yet done, and waiting events. */
export function available(p: Profile): string[] {
  const story = MISSIONS.filter((m) => !m.dynamic && !done(p, m.id) && m.requires.every((r) => done(p, r))).map((m) => m.id);
  return [...story, ...p.events];
}

export function locked(p: Profile): string[] {
  return MISSIONS.filter((m) => !m.dynamic && !done(p, m.id) && !m.requires.every((r) => done(p, r))).map((m) => m.id);
}

/** Why an item cannot be bought yet, or null. */
export function blockReason(p: Profile, it: Item): string | null {
  if (p.owned.includes(it.id)) return null;
  if (rank(p) < it.rank) return `Needs rank: ${RANKS[it.rank].name}`;
  if (it.needs && !hasUpgrade(p, it.needs)) return `Needs the ${upgradeDef(it.needs).name.toLowerCase()}`;
  if (p.funds < it.cost) return 'Not enough funds';
  return null;
}

export function buy(p: Profile, id: string): boolean {
  const it = item(id);
  if (!it || p.owned.includes(id) || blockReason(p, it)) return false;
  p.funds -= it.cost;
  p.owned.push(id);
  p.equip[it.slot] = id;
  return true;
}

export function equip(p: Profile, id: string): boolean {
  const it = item(id);
  if (!it || !p.owned.includes(id)) return false;
  p.equip[it.slot] = id;
  return true;
}

export function upgradeBlock(p: Profile, id: UpgradeId): string | null {
  const u = upgradeDef(id);
  if (hasUpgrade(p, id)) return 'Built';
  if (rank(p) < u.rank) return `Needs rank: ${RANKS[u.rank].name}`;
  if (p.funds < u.cost) return 'Not enough funds';
  return null;
}

export function build(p: Profile, id: UpgradeId): boolean {
  if (upgradeBlock(p, id)) return false;
  p.funds -= upgradeDef(id).cost;
  p.upgrades.push(id);
  return true;
}

/** How a control job on the bowl went: what was charged, against what was loaded, and how much came down. */
export interface ControlResult {
  charged: string[];
  loaded: string[];
  /** share of the loaded snow that came down, 0..1 */
  share: number;
}

export interface ControlGrade {
  funds: number;
  rep: number;
  /** charges on stable slopes */
  wasted: number;
  /** loaded slopes left uncharged */
  missed: number;
  /** every loaded slope charged and nothing else */
  clean: boolean;
}

export const CONTROL_PAY = { funds: 100, rep: 60, perShare: { funds: 140, rep: 80 }, wasted: 25, clean: { funds: 50, rep: 30 } };

/**
 * Pay for repeat control work: a base for doing the job, most of the rest for the share of the
 * loaded snow brought down, a charge's worth off for each one on a stable slope, and a bonus for a
 * clean read. The most it pays is the mission's listed reward.
 */
export function gradeControl(r: ControlResult): ControlGrade {
  const wasted = r.charged.filter((c) => !r.loaded.includes(c)).length;
  const missed = r.loaded.filter((c) => !r.charged.includes(c)).length;
  const clean = wasted === 0 && missed === 0;
  const share = Math.max(0, Math.min(1, r.share));
  const funds = Math.max(0, CONTROL_PAY.funds + Math.round(CONTROL_PAY.perShare.funds * share) - CONTROL_PAY.wasted * wasted + (clean ? CONTROL_PAY.clean.funds : 0));
  const rep = CONTROL_PAY.rep + Math.round(CONTROL_PAY.perShare.rep * share) + (clean ? CONTROL_PAY.clean.rep : 0);
  return { funds, rep, wasted, missed, clean };
}

/** Pay out a finished mission. Returns the rank before and after (and the grade, for graded work). */
export function complete(p: Profile, id: string, control?: ControlResult): { funds: number; rep: number; rankBefore: number; rankAfter: number; grade?: ControlGrade } {
  const def = mission(id);
  const before = rank(p);
  const grade = def.graded && control ? gradeControl(control) : undefined;
  const pay = grade ? { funds: grade.funds, rep: grade.rep } : def.reward;
  // a radio call counts by its kind (its id is a one-off)
  const key = id.startsWith('call:') ? `call:${id.split(':')[1]}` : id;
  p.completed[key] = (p.completed[key] ?? 0) + 1;
  p.funds += pay.funds;
  p.rep += pay.rep;
  if (def.dynamic) p.events = p.events.filter((e) => e !== id);
  if (def.controls) {
    p.weather.controlled = true;
    p.weather.freshSnow = Math.min(p.weather.freshSnow, 8);
    p.marked = [];
  }
  if (id === 'survey') p.marked = ['A', 'C'];
  if (id === 'bowl-recon') p.marked = [...p.loaded];
  if (def.bowl && def.controls) {
    // the bowl is down: the recon call (if nobody flew it) goes with it
    p.events = p.events.filter((e) => !mission(e).bowl);
    p.loaded = [];
    p.bowlDays += 1;
    if (grade?.clean) p.cleanReads += 1;
  }
  if (id === FINALE_ID) endLongNight(p);
  p.active = null;
  return { funds: pay.funds, rep: pay.rep, rankBefore: before, rankAfter: rank(p), grade };
}

/** When the long night falls: the last chapter is always played after dark. */
export const LONG_NIGHT_FROM = 19 * 60 + 40;

/**
 * The last chapter's weather: the storm of the season, a whiteout, and night. Taking the call brings
 * both on (a patrol day keeps its own weather); the clock is only ever moved forward, into the evening.
 */
export function beginLongNight(p: Profile): void {
  if (p.patrolDay) return;
  p.weather.kind = 'whiteout';
  const m = p.weather.minute % 1440;
  if (m >= 6 * 60 && m < LONG_NIGHT_FROM) p.weather.minute += LONG_NIGHT_FROM - m;
}

/** The storm blows out when Greta is safe. */
export function endLongNight(p: Profile): void {
  if (!p.patrolDay && p.weather.kind === 'whiteout') p.weather.kind = null;
}

/** The season is over once its last chapter is done (the valley stays open: calls, the bowl, patrol days). */
export const seasonDone = (p: Profile) => done(p, FINALE_ID);

/** How far through the season's chapters: done, and of how many. */
export function seasonProgress(p: Profile): { done: number; of: number } {
  const story = MISSIONS.filter((m) => !m.dynamic);
  return { done: story.filter((m) => done(p, m.id)).length, of: story.length };
}

/** The season in numbers, for the card at its end: only what this patrol actually did. */
export function seasonSummary(p: Profile): { label: string; value: string }[] {
  const calls = Object.entries(p.completed).reduce((n, [id, k]) => n + (id.startsWith('call:') || mission(id)?.dynamic ? k : 0), 0);
  const hours = p.played / 3600;
  const out: { label: string; value: string }[] = [
    { label: 'Chapters', value: `${seasonProgress(p).done} of ${seasonProgress(p).of}` },
    { label: 'Rank', value: RANKS[rank(p)].name },
  ];
  if (calls) out.push({ label: 'Calls answered', value: String(calls) });
  if (p.rescues) out.push({ label: 'Dug out alive', value: String(p.rescues) });
  const bowl = (done(p, 'release') ? 1 : 0) + p.bowlDays;
  if (bowl) out.push({ label: 'Kessel Bowl brought down', value: bowl === 1 ? 'once' : `${bowl} times` });
  if (p.days) out.push({ label: 'Patrol days', value: String(p.days) });
  out.push({ label: 'Old badges found', value: `${p.badges.length} of ${BADGES.length}` });
  out.push({ label: 'On the mountain', value: hours >= 1 ? `${hours.toFixed(1)} hours` : `${Math.max(1, Math.round(p.played / 60))} minutes` });
  return out;
}

/** Fresh snow (cm) that loads Kessel Bowl enough for the avalanche service to call it in again. */
export const RELOAD_CM = 25;

/** The wind (and so the loaded slopes) for a reload on `day`. */
export function windLoad(day: number): { wind: string; loaded: string[] } {
  const w = WIND_LOADS[Math.floor(mulberry32(day * 2654435 + 101)() * WIND_LOADS.length)];
  return { wind: w.wind, loaded: [...w.loaded] };
}

/** Bowl work is on the board or under way. */
export const bowlPending = (p: Profile): boolean => p.events.some((e) => mission(e).bowl) || (!!p.active && !!mission(p.active.id).bowl);

/**
 * After the story's release, Kessel Bowl loads up again whenever enough new snow builds up on it
 * (overnight, or through a snowy day). Then the avalanche service puts the recon flight and the
 * control job on the board, with today's wind deciding which slopes are loaded. Returns true when
 * it posts them.
 */
export function checkBowl(p: Profile): boolean {
  if (!done(p, 'release') || p.weather.controlled || p.weather.freshSnow < RELOAD_CM || bowlPending(p)) return false;
  const w = windLoad(p.weather.day);
  p.loaded = w.loaded;
  p.loadWind = w.wind;
  p.marked = [];
  p.events.push('bowl-recon', 'bowl-control');
  return true;
}

/** The next thing to work towards on the patrol: the next rank and how far off it is. */
export function nextGoal(p: Profile): { rank: string; next: string | null; need: number; progress: number } {
  const r = rank(p);
  const cur = RANKS[r];
  const nxt = RANKS[r + 1];
  if (!nxt) return { rank: cur.name, next: null, need: 0, progress: 1 };
  return { rank: cur.name, next: nxt.name, need: nxt.rep - p.rep, progress: (p.rep - cur.rep) / (nxt.rep - cur.rep) };
}

export const BADGE_REWARD = 40;

export function findBadge(p: Profile, id: string): boolean {
  if (p.badges.includes(id)) return false;
  p.badges.push(id);
  p.funds += BADGE_REWARD;
  p.rep += 15;
  return true;
}

/**
 * World events: every few minutes of play, once the first rounds are done, one may come in
 * (not while one is already waiting, and a storm makes them likelier).
 */
export function tickEvents(p: Profile, dt: number, storm: boolean, roll: () => number): string | null {
  // one radio callout waiting at a time (bowl work on the board does not hold them up)
  if (!done(p, 'rounds') || p.events.some((e) => !mission(e).bowl)) return null;
  p.eventClock -= dt * (storm ? 1.6 : 1);
  if (p.eventClock > 0) return null;
  p.eventClock = 200 + roll() * 160;
  const pool = MISSIONS.filter((m) => m.dynamic && !m.bowl && (!p.active || p.active.id !== m.id));
  if (!pool.length) return null;
  const pick = pool[Math.floor(roll() * pool.length)];
  p.events.push(pick.id);
  return pick.id;
}
