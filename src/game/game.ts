import * as THREE from 'three';
import { ContactShadows } from '../render/contactShadow';
import { AudioEngine } from '../audio/audio';
import { Input } from '../core/input';
import { BUZZ, buzz, HitStop, LANDING } from './feel';
import { FIND_EYE, FIND_GRACE, FIND_SECONDS, findShot, type FindShot } from './findBeat';
import { chatterLine, LANDMARKS, newJourney, stepJourney, type BeatKind, type JourneyState } from './journey';
import { JourneyStage, type Rider, type StageContext } from './journeyStage';
import { CARD_BEAT, doorOf, EXIT_SECONDS, faceYaw, FOLLOW_MAX, placePatient, wearsBlanket, type Spot } from './rescueBeat';
import { BENCH_FIRE_AT, BENCH_LEGS, BENCH_SECONDS, benchPose, summarise, worstFrames, type BenchSeg, type FrameSample } from './bench';
import { coach, FIELD_IDS, fieldCoach, fieldLearned, learned, type CoachId, type CoachState, type FieldId, type FieldState, type Prompt } from './coach';
import type { GameSnapshot } from './snapshot';
import { TitleScreen } from '../ui/title';
import { RoadNet, trimWay, wayTo, type Way } from '../world/routing';
import { cleanLanding, forwardSpeed, glideSpeed, newGlider, skiSteer, skiThrottle, SLED, sledThrottle, stepGlider, type Glider } from '../actors/glide';
import { HELI, heliAgl, newHeli, stepHeli, type Heli } from '../actors/heli';
import { newTricks, stepTricks, TRICK, type TrickState } from '../actors/tricks';
import { crouchOf, newJump, stepJump, type JumpState } from '../actors/jump';
import { addBond, BOND, SKILLS, TREAT_COST } from '../actors/bond';
import { hareMesh, tobogganMesh } from '../render/missionProps';
import { CHARGE_LABEL, GUNS, hanging, heavyLeft, LOAD_LABEL, loaded as zoneLoaded, METHOD_LABEL, openRuns, shotRead, ZONES, type Zone } from '../missions/control';
import { Ops, type OpsHost } from './ops';
import { CALL_LABEL, dateLabel, dateSeed, dayDone, finishStorm, KIND_BRIEF, KIND_LABEL, newDayState, planDay, report as dayReport, shareText, stormPlan, tickDay, turnBrief, type CallSpec, type CallType, type DayPlan, type DayState } from '../missions/patrolDay';
import { callId, callPoints, callStars, evacChair, parseCall } from '../missions/calls';

/** a spot on the Tannberg run partway down (the toboggan stage) */
const buildTowStart = (t: { height(x: number, z: number): number }) => {
  void t;
  return { x: 540, z: -40 };
};
import { newControlDay, zone as controlZone } from '../missions/control';
import { adjustSafety } from '../progress/profile';
import { RANK_UNLOCKS } from '../progress/catalog';
import { newHusky, pet, startTrack, stepHusky, type Husky, type Scent } from '../actors/husky';
import { newWalker, stepWalker, type Walker } from '../actors/walker';
import { Snowpack, simulateRelease, STORY_LOADED } from '../missions/avalanche';
import { FAMILY_LABEL, FINALE_ID, isControl, mission, MISSIONS, slopeList, type MissionDef, type Target, type Vehicle } from '../missions/catalog';
import { bearing, newScan, SCAN_CEILING, SCAN_CONE, SCAN_RANGE } from '../missions/recon';
import { COURSES, runLine } from '../world/raceway';
import { pathPointAt } from '../sim/geom';
import { Elk } from '../render/wildlife';
import { RaceDay } from '../render/clubRace';
import { GATE_HALF } from '../actors/racers';
import { currentStep, fire, fireState, heatSearch, interact, interactables, navTarget, newRun, stepContacts, tickRun, type MissionRun, type RunEvent } from '../missions/runner';
import { BADGES, item, RANKS, type Group } from '../progress/catalog';
import { KEEPSAKES, newOnWall, wallOf, type Wall } from '../progress/keepsakes';
import { available, beginLongNight, browserStore, build, buy, checkBowl, complete, seasonSummary, CONTROL_PAY, done, equip, findBadge, firstRun, firstStep, hasUpgrade, loadProfile, newProfile, rank, routeGuided, saveProfile, tickEvents, mixOf, type Profile, type Settings, type Store } from '../progress/profile';
import { PatrollerMesh, WAVE, type Pose } from '../render/characterMesh';
import { ForestView } from '../render/forestView';
import { FX_KIND, GroundDrift, Particles, Snowfall, SnowVeil, snowLoop, Tracks, veilAmount } from '../render/fx';

/** Vince's hair: honey blonde */
const VINCE_HAIR = 0xe6c27a;
import { HeliMesh } from '../render/heliMesh';
import { HuskyMesh } from '../render/huskyMesh';
import { shared } from '../render/materials';
import { AvalancheView, Markers } from '../render/markers';
import { catMesh, MissionProps } from '../render/missionProps';
import { detectQuality, presetQuality, Rig } from '../render/rig';
import { getJson, getTexture } from '../core/files';
import { SkiSpray } from '../render/skiSpray';
import { crowd, dayStory, HURT, interrupts, tell } from '../missions/mountain';
import { Mountain } from './mountain';
import { deepness, newSki, SKI, stepSkis, sunk, type SkiGear, type SkiState } from '../actors/ski';
import { AutoQuality, skipFrame } from '../render/autoQuality';
import { BEANIE, MIA_JACKET, SkiSchool } from '../render/skiSchool';
import { SledMesh } from '../render/sledMesh';
import { StationView } from '../render/stationView';
import { findPanes, Lamplight } from '../render/lamplight';
import { buildTerrain, snowUniforms } from '../render/terrainView';
import { drawTopo, placeLabels, topoJob, type MapBox, type MapLabel } from '../render/topoMap';
import { buildOps, opsObstacles } from '../render/opsView';
import { cableAt, LIFTS, liftTowers, type Lift, type Tower } from '../world/lifts';
import { newRunClock, runTime, stepRunClock, type ClockEvent } from '../actors/runClock';
import { BUNKER, districtAt, LZS, PEAKS, ROPE_TOW, VILLAGE } from '../world/places';
import { GRETA } from '../missions/catalog';

/** Pepper's windowsill at the Kettle, once she is home */
/** the bunker's door (west face), the rescue drill field south of it, and Greta on the Kettle's porch */
/** a chair's seat hangs this far under the cable, and you sit this much lower than you stand (m) */
const CHAIR_SEAT = 2.15;
const BUNKER_DOOR = { x: BUNKER.x - 5, z: BUNKER.z };
const DRILL = { x: 412, z: 384 };
const GRETA_AT = GRETA;

const CLINIC = VILLAGE.find((v) => v.kind === 'clinic')!;
/** the first-aid step of a job (-1 if it has none) */
const aidIndex = (id: string) => mission(id).steps.findIndex((k) => k.kind === 'interact' && k.action === 'First aid');

const KETTLE_SILL = (() => {
  const k = VILLAGE.find((v) => v.kind === 'lodge')!;
  return { x: k.x - 3.7, z: k.z - 2.5 };
})();
import { WorldView } from '../render/worldView';
import { KitView, type Kit } from '../render/kitView';
import { OPS_IDS, PROP_IDS, type PatrolModels } from '../render/patrolModels';
import { StatsOverlay, statsWanted } from '../ui/stats';
import { kitObstacles, scatterKit, type Placed } from '../world/scatter';
import { Hud } from '../ui/hud';
import { Panels } from '../ui/panels';
import type { Colliders } from '../world/colliders';
import { clearRuns, layForest, TreeGrid, type Tree } from '../world/forest';
import { CHARGE_SPOTS, elevation } from '../world/places';
import { buildColliders, HQ, inGarage, inLodge, LODGE, SPOTS, UPGRADES, type UpgradeId } from '../world/station';
import { getTerrain, SURFACE_LABEL, type Terrain } from '../world/terrain';
import { avalancheDanger, clock, conditions, DANGER_LABEL, newWeather, nextDay, SKY_LABEL, tickWeather, type Conditions } from '../world/weather';
import { FollowCamera, PROFILE } from './camera';

type Mode = 'foot' | 'sled' | 'heli' | 'skis';

interface Act {
  id: string;
  /** what the work is on: Vince turns to it while he holds */
  at?: { x: number; z: number };
  label: string;
  hold: number;
  red?: boolean;
  enabled?: boolean;
  run: () => void;
  /** working pose and sound while holding */
  work?: 'saw' | 'dig' | 'fix';
  /** a nice-to-have (petting Koda in free play): the small paper action button, not the big one */
  quiet?: boolean;
}

const storage = (): Store | null => browserStore();

const UP = new THREE.Vector3(0, 1, 0);
/** the opening view: Vince and Koda by the fire, where to look and from where (x, z in the world, y above the floor) */
const HEARTHSIDE = {
  vince: { x: LODGE.x - 4.75, z: LODGE.z + 1.75 },
  koda: { x: LODGE.x - 4.9, z: LODGE.z + 2.9 },
  at: { x: LODGE.x - 4.8, y: 0.62, z: LODGE.z + 2.35 },
  eye: { x: LODGE.x - 1.3, y: 0.95, z: LODGE.z + 4.4 },
};
/** from there to past the furthest corner of the lodge (m) */
const SNUG_REACH = 20;
/** what Vince says as Koda takes the scent */
/** what the club's coffee comes to */
const COFFEE = { funds: 40, rep: 20 };
/** how big each warm thing glows to the thermal scanner (m): an elk is a furnace, a small dog is not */
const HEAT_SIZE: Record<string, number> = { person: 3.4, elk: 5.6, dog: 2.2 };
/** what a parked job sounds like in the day's story, and what its people say about being left, and found again */
const JOB_WORDS: Record<CallType, string> = {
  toboggan: 'the skier with the bad knee',
  lostskier: 'the missing skier',
  hoist: 'the climber on the ledge',
  chairlift: 'the people on the chair',
  night: 'the night search',
  poachers: 'the skiers past the ropes',
  lostdog: 'the lost dog',
  resupply: 'the hut supplies',
  closerun: 'the ropes on the run',
  race: 'the race course',
};
const WHILE_AWAY: Partial<Record<CallType, string>> = { lostdog: 'The dog has a warm porch to sit on.', resupply: 'The hut can live without its flour for an hour.', closerun: 'The ropes can wait, if the slope will.', race: 'The club will not start without you.' };
const KEPT: Partial<Record<CallType, string>> = {
  lostdog: 'Still looking for my dog, if you two have a minute now.',
  resupply: 'We heard. Do not hurry on account of a sack of flour.',
  closerun: 'Good work down there. That run still wants its ropes.',
  race: 'We saw you go. The gates are just as you left them.',
};
const FIND_LINE: Record<string, string> = { intro: 'Koda, find Mia. Find her!', pepper: 'Koda, find Pepper. Gently.', [FINALE_ID]: 'Koda, find Greta. Find her!' };

export class Game {
  private rig!: Rig;
  private terrain!: Terrain;
  private trees!: Tree[];
  private grid!: TreeGrid;
  private solid!: Colliders;
  private station!: StationView;
  private world!: WorldView;
  private kitView!: KitView;
  private scattered!: Placed[];
  private markers!: Markers;
  private avView!: AvalancheView;
  private props!: MissionProps;
  private particles!: Particles;
  private snowfall!: Snowfall;
  /** fine snow in front of the lens (the vfx.snow flipbook); null until it loads, and on Battery */
  private veil: SnowVeil | null = null;
  private tracks!: Tracks;
  private drift!: GroundDrift;
  private spinT = 0;
  /** Vince: twenty, the patrol's newest hand, long blonde hair with a bit of a curl */
  private player = new PatrollerMesh(false, { hair: VINCE_HAIR, long: true });
  private dogMesh = new HuskyMesh();
  private sledMesh = new SledMesh();
  private heliMesh = new HeliMesh();
  private pepperHeld!: THREE.Group;
  private walker!: Walker;
  private sled!: Glider;
  private skis!: Glider;
  private readonly skiIn = { steer: 0, throttle: 0 };
  /** the skier's own part of it: edges, tuck, the hockey stop */
  private ski: SkiState = newSki();
  /** 0..1: how far down in deep snow the skis are running, eased */
  private skiSunk = 0;
  private readonly skiGear: SkiGear = { turn: 1, climb: 0, tow: 0 };
  private spray!: SkiSpray;
  /** the way up off the snow, as the skier stands to it (eased) */
  private readonly snowUp = new THREE.Vector3(0, 1, 0);
  private heli!: Heli;
  private dog!: Husky;
  private mode: Mode = 'foot';
  private lamps!: Lamplight;
  private lampAt = new THREE.Vector3();
  private pack!: Snowpack;
  private input!: Input;
  private hud!: Hud;
  private panels!: Panels;
  private audio: AudioEngine;
  private cam!: FollowCamera;
  private p!: Profile;
  private store: Store | null = storage();
  private topo!: HTMLCanvasElement;
  /** when the valley was last drawn behind an open panel */
  private lastBehind = 0;
  /** the sharp copy of the map is drawn */
  private sharpMap = false;
  /** what a render costs on the main thread (ms, smoothed) */
  private renderMs = 8;
  private readonly footPos = new THREE.Vector3();
  private state: 'title' | 'play' = 'title';
  private last = performance.now();
  private time = 0;
  private holdId = '';
  private holdT = 0;
  private saveT = 0;
  private watching = 0;
  /** QA: the last hit-stop, frame by frame: the frame's wall seconds and the world seconds it advanced */
  private feelTrace: { wall: number; world: number }[] = [];
  private feelTail = 0;
  /** the find (Koda reaching the one he tracked): the shot and how long it has held; null otherwise */
  private find: { t: number; shot: FindShot; who: { x: number; z: number }; held: boolean } | null = null;
  /** a held view in the lodge (Koda on the first morning; something new on the wall): any move ends it */
  private look: { t: number; secs: number; at: { x: number; y: number; z: number }; eye: { x: number; y: number; z: number }; /** you came in with the stick pushed: only a fresh push ends it */ held?: boolean; /** the roof stays on */ snug?: boolean } | null = null;
  /** seconds until the season's first call comes in (0: it is not waiting) */
  private callIn = 0;
  /** what the wall by the lodge door had on it when you last looked */
  private wall: Wall = { things: [], cards: 0 };
  private school!: SkiSchool;
  /** what everyone who is not Vince is made from (undefined: they are code-built) */
  private personModel: THREE.Object3D | undefined;
  private raceDay!: RaceDay;
  /** the runs, the lift, the guests and the weather, answering to each other */
  private mountain!: Mountain;
  /** the course's gates you have been through on this run */
  private gatesHit = new Set<number>();
  /** the rides between jobs: when a small moment happens (journey.ts), and staging it */
  private journey: JourneyState = newJourney((Math.random() * 2 ** 31) | 0);
  private moments!: JourneyStage;
  /** every moment staged this session, with the time and whether the game was asking something then (QA) */
  private journeyLog: { t: number; kind: string; busy: boolean; x: number; z: number }[] = [];
  /** small talk heard lately, so it does not come round again soon */
  private heard: string[] = [];
  /** where Koda is looking for the journey's moment, if he is */
  private kodaGaze: { x: number; z: number; up: number; howl?: boolean } | null = null;
  /** the one you brought in, walking from the sled into the clinic after the hand-over */
  private patientExit: { t: number; from: Spot; door: Spot; mesh: PatrollerMesh } | null = null;
  private patientStride = 0;
  /** where the one you brought in is, once off the sled at the clinic */
  private patientPos: Spot | null = null;
  /** where the action being held is (Vince faces it while he works) */
  private workAt: { x: number; z: number } | null = null;
  /** something that waits a moment of play (the debrief, while the one you brought in walks inside) */
  /** Something to run once the patient is through the door (the mission card), on the world's clock:
   * `t` counts only after the walk-in has finished; `cap` ends the wait regardless. */
  private later: { t: number; cap: number; run: () => void } | null = null;
  /** the ?bench run: null in play */
  private bench: { t0: number; seg: BenchSeg | null; fired: boolean; done: boolean; interrupted: boolean; samples: FrameSample[] } | null = null;
  /** the hit-stop on the biggest moments (the blast), on wall time */
  private hitStop = new HitStop();
  private watchSkip = false;
  /** the action button as last shown (for the read-only snapshot) */
  private lastAct: GameSnapshot['action'] = null;
  /** the id of the job behind the action button (the coach needs to know which one is up) */
  private lastActId: string | null = null;
  /** sled climb assist: how long it has been holding you, and when it last said so */
  private heldT = 0;
  private heldHintAt = -99;
  /** route line: the planned way and where it was planned from */
  private readonly roads = new RoadNet();
  private way: Way | null = null;
  private wayFrom = { x: 0, z: 0, tx: 1e9, tz: 1e9 };
  private cond!: Conditions;
  private indoors = 0;
  private seat = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private tmp3 = new THREE.Vector3();
  private smokeT = 0;
  private rng = Math.random;
  private alertShown: string | null = null;
  private fps = 60;
  private kitLoaded: string[] = [];
  /** which code-built meshes the MeshCraft models replaced (QA) */
  private modelled = { sled: false, heli: false, forest: false, patroller: false, koda: false, villagers: false, buildings: false, yard: false, props: false, lift: false, outfits: false, lodge: false, ops: false, weather: false };
  /** wall-clock frame time: holds on buttons follow your thumb, not the simulation */
  private realDt = 0;
  /** Auto's judge of the live quality (null when a preset is chosen by name) */
  private auto: AutoQuality | null = null;
  /** the ?stats performance readout (off unless asked for) */
  private stats: StatsOverlay | null = null;
  private forest!: ForestView;
  /** tricks and the style meter on skis */
  private tricks: TrickState = newTricks();
  /** the jump on skis: the crouch while JUMP is held, the pop when it lets go */
  private jump: JumpState = newJump();
  /** where a pop off the flat left the snow (height), to tell a hop from a real jump at the landing */
  private hopFrom: number | null = null;
  /** seconds left of the legs snapping straight after a pop (the pose) */
  private extendT = 0;
  /** riding the chairlift or the rope tow: along a line, then off at the top on skis */
  private ride: { lift: Lift | null; towers: Tower[]; t: number; dur: number } | null = null;
  /** the clock on the timed runs */
  private readonly runClock = newRunClock();
  /** the ground's last vertical speed under you, for the shake on rough snow */
  private lastVy = 0;
  private fov = 0;
  private miniT = 0;
  private lastDistrict = '';
  /** the radio call waiting for an answer (patrol day) and the burials count when a rescue step began */
  private callWaiting: string | null = null;
  private rescueBase = -1;
  /** a toboggan in tow: dumped recently (seconds of recovery) and when the last dump was */
  private towT = 0;
  private toboggan: THREE.Group | null = null;
  /** the guest a call is about (code-built, like Nils), and a lost dog */
  private caller: PatrollerMesh | null = null;
  private pup: THREE.Group | null = null;
  /** avalanche control, slides, rescue (phase 2) */
  private ops!: Ops;
  /** slow motion left (real seconds): a near miss */
  private slowT = 0;
  /** Koda leaping out of the sled or the helicopter: from, to, time */
  private dogLeap: { fx: number; fy: number; fz: number; t: number } | null = null;
  /** Koda running over to check on you after a wipeout (seconds left) */
  private kodaCheckT = 0;
  /** when you were last at Patrol HQ (seconds of play), for Koda's greeting */
  private awayFromHq = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private ui: HTMLElement,
    audio: AudioEngine = new AudioEngine(),
  ) {
    this.audio = audio;
  }

  /**
   * Build the valley. It runs in stages and `pause` between them hands the main thread back to the
   * browser, so the title card on top stays responsive (taps, its animation) while the world goes up.
   */
  async build(progress: (f: number, t: string) => void, kit: Kit = {}, models: PatrolModels = {}, pause: () => Promise<void> = async () => {}) {
    const canvas = this.canvas;
    const ui = this.ui;
    this.p = loadProfile(this.store) ?? newProfile();
    this.fieldSeen = new Set(this.p.lessons);
    if (statsWanted()) this.stats = new StatsOverlay(document.body);
    this.rig = new Rig(canvas, detectQuality(this.p.settings.quality));
    this.auto = this.p.settings.quality === 'auto' ? new AutoQuality(this.rig.quality.preset) : null;
    progress(0.15, 'Raising the mountains');
    await pause();
    this.terrain = getTerrain();
    this.solid = buildColliders();
    await pause();
    progress(0.35, 'Planting the forest');
    const laid = layForest(this.terrain, this.rig.quality.trees);
    this.trees = clearRuns(this.terrain, laid);
    await pause();
    // the Kessel kit (MeshCraft): tors on the steeps, boulders, deadwood and the patrol's own gear
    const scattered = (this.scattered = scatterKit(this.terrain, laid, this.rig.quality.trees));
    // collisions use the same trees and rocks you see
    this.grid = new TreeGrid([...this.trees, ...kitObstacles(scattered.filter((p) => kit[p.kind])), ...opsObstacles(this.terrain)]);
    progress(0.5, 'Drawing the map');
    await pause();
    this.topo = drawTopo(this.terrain, 640);
    await pause();
    const scene = this.rig.scene;
    const phone = this.rig.quality.tier === 'low';
    scene.add(buildTerrain(this.terrain, phone));
    await pause();
    // the working mountain: snow fences, exploders, signs, the old snowcat, the mine
    scene.add(buildOps(this.terrain, models));
    this.modelled.ops = OPS_IDS.every((id) => models[id]);
    await pause();
    const forest = (this.forest = new ForestView(this.trees, models, phone ? 75 : 105));
    scene.add(forest.group);
    // the patrol's vehicles from MeshCraft; the code-built ones stay if a model did not load
    this.modelled = { ...this.modelled, sled: this.sledMesh.useModel(models.rs_sled), heli: this.heliMesh.useModel(models.rs_heli), forest: forest.modelled };
    // the patroller and Koda: skinned models on skeletons of the code's own joints
    this.modelled.patroller = this.player.useModel(models.rs_patroller);
    this.modelled.koda = this.dogMesh.useModel(models.rs_koda);
    await pause();
    this.kitLoaded = Object.keys(kit).sort();
    this.kitView = new KitView(kit, scattered, (x, z) => this.terrain.height(x, z), !phone, phone ? /^rs_boulder/ : /^rs_(crag|boulder)/);
    scene.add(this.kitView.group);
    progress(0.7, 'Lighting the stove');
    await pause();
    this.station = new StationView(this.terrain, this.topo, models);
    await pause();
    this.modelled.yard = this.station.modelled;
    this.modelled.lodge = this.station.lodgeModelled;
    this.world = new WorldView(this.terrain, models);
    this.modelled.buildings = this.world.modelled;
    this.modelled.weather = this.world.weatherModelled;
    await pause();
    this.markers = new Markers(this.terrain);
    this.avView = new AvalancheView();
    this.props = new MissionProps(this.terrain, models);
    this.pepperHeld = catMesh(models.rs_cat);
    this.modelled.villagers = this.props.usePeople(models.rs_villager, models.rs_patroller);
    this.modelled.outfits = !!models.rs_villager && this.modelled.villagers;
    this.personModel = this.modelled.villagers ? (models.rs_villager ?? models.rs_patroller) : undefined;
    this.school = new SkiSchool(this.terrain, this.personModel);
    this.modelled.props = PROP_IDS.every((id) => models[id]);
    this.modelled.lift = this.world.liftModelled;
    this.particles = new Particles(this.rig.quality.tier === 'low' ? 1600 : 2600);
    this.spray = new SkiSpray(this.particles);
    this.moments = new JourneyStage({
      scene: this.rig.scene,
      camera: this.rig.camera,
      height: (x, z) => this.terrain.height(x, z),
      slope: (x, z) => this.terrain.slope(x, z),
      particles: this.particles,
      sound: {
        bark: (d) => this.audio.bark(d),
        howl: (d) => this.audio.howl(d),
        caw: (d) => this.audio.caw(d),
        gust: (k) => this.audio.gust(k),
        rumble: (d) => this.audio.rumble(d),
      },
      say: {
        radio: (who, text, secs) => this.hud.radio(who, text, secs, true),
        place: (name, line, secs) => this.hud.place(name, line, secs),
        toast: (text, kind, secs) => this.hud.toast(text, kind, secs),
        hush: () => this.hud.placeOff(),
      },
    });
    this.loadFxAtlas();
    this.loadSnowVeil();
    this.snowfall = new Snowfall(this.rig.quality.snowflakes);
    this.drift = new GroundDrift(this.terrain, this.rig.quality.tier === 'low' ? 380 : 700, this.rig.quality.tier === 'low' ? 36 : 64);
    this.tracks = new Tracks(this.terrain, this.rig.quality.tier === 'low' ? 1400 : 2600);
    this.raceDay = new RaceDay(this.terrain, this.particles, this.tracks);
    this.rig.scene.add(this.raceDay.group);
    scene.add(this.station.group, this.world.group, this.markers.group, this.avView.group, this.props.group, this.school.group, this.particles.points, this.snowfall.points, this.tracks.mesh, this.drift.group);
    scene.add(this.player.group, this.dogMesh.group, this.sledMesh.group, this.heliMesh.group, this.contact.group);
    // warm light thrown on the snow by the lit windows (one draw call) and Vince's headlamp
    this.lamps = new Lamplight((x, z) => this.terrain.height(x, z));
    this.lamps.setWindows(findPanes([this.station.group, this.world.group], [this.station.windowMaterial, this.world.windowMaterial]));
    scene.add(this.lamps.group);
    progress(0.85, 'Waking Koda');
    await pause();
    this.pack = new Snowpack(this.terrain);
    const pl = this.p.player;
    this.walker = newWalker(pl.x, pl.z, pl.yaw, this.terrain);
    this.sled = newGlider(this.p.sled.x, this.p.sled.z, this.p.sled.yaw, this.terrain);
    this.skis = newGlider(pl.x, pl.z, pl.yaw, this.terrain);
    this.heli = newHeli(this.p.heli.x, this.p.heli.z, this.p.heli.yaw, this.terrain);
    this.dog = newHusky(pl.x + 1.5, pl.z + 1, this.terrain);
    this.ops = new Ops(this.opsHost(), this.rig.quality.tier === 'low');
    this.restoreControl();
    this.mountain = new Mountain(
      {
        terrain: this.terrain,
        ops: this.ops,
        world: this.world,
        tracks: this.tracks,
        day: () => this.p.patrolDay,
        weather: () => this.p.weather,
        cond: () => this.cond,
        safety: () => this.p.safety,
        you: () => ({ ...this.pos2(), out: this.mode !== 'heli' && !this.indoorsNow() && !this.ops.buried }),
        racing: () => !!this.raceDay.race && !this.raceDay.race.done,
        evacuating: () => this.evacuating(),
        storyNight: () => this.p.active?.id === FINALE_ID,
        eye: () => this.rig.camera,
        rank: () => (this.p.patrolDay?.plan.daily ? 2 : rank(this.p)),
        talking: () => this.hud.talking,
        radio: (w, t, secs) => this.hud.radio(w, t, secs),
        toast: (t, k = '', secs = 2.4) => this.hud.toast(t, k, secs),
        bells: (d, n) => this.audio.cowbells(d, n),
        save: () => this.save(),
      },
      this.personModel,
      this.rig.quality.tier === 'low',
    );
    this.rig.scene.add(this.mountain.view.group);
    this.ops.onRescued = (sc) => {
      this.mountain.rescueDone();
      this.p.rescues++;
      if (this.p.patrolDay) this.p.patrolDay.rescues++;
      this.p.bestRescue = Math.max(this.p.bestRescue, sc.total);
      this.save();
      this.input.release();
      const body = this.panels.sheet('Rescue complete', 'min(460px, 100%)');
      body.innerHTML = `<div class="stars" aria-label="${sc.stars} of 3 stars">${'★'.repeat(sc.stars)}${'☆'.repeat(3 - sc.stars)}</div><table class="score"><tr><td>Time</td><td>${sc.time}</td></tr><tr><td>Survival</td><td>${sc.survival}</td></tr><tr><td>Technique</td><td>${sc.technique}</td></tr><tr><th>Total</th><th>${sc.total}</th></tr></table><p class="aside">Koda's bond: ${this.p.bond}/100. Best rescue: ${this.p.bestRescue}.</p><button class="btn red" data-a="ok">Back to work</button>`;
      (body.querySelector('[data-a=ok]') as HTMLElement).onclick = () => this.panels.close();
    };
    this.cam = new FollowCamera(this.rig.camera, this.terrain);
    this.input = new Input(canvas);
    this.hud = new Hud(ui, this.input);
    this.panels = new Panels(ui, this.topo.toDataURL('image/png'));
    setTimeout(() => this.drawSharpMap(), 2000);
    this.cond = conditions(this.p.weather);
    this.bindHud();
    this.applyProfile();
    window.addEventListener('resize', () => this.rig.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.save();
        this.audio.suspend();
      } else this.audio.resume();
    });
    window.addEventListener('pagehide', () => this.save());
    // a touch wakes sound the phone put to sleep (a call, the lock screen, another app)
    // (iOS only counts the end of a touch, or a key, as a gesture that may start sound)
    for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, () => this.audio.ready && this.audio.unlock(), { capture: true, passive: true });
    // the interface's own sounds: a tick for a button on a card, a two-step for a toggle, a set-down as a
    // card closes, a detent as a slider moves. HUD buttons in play make their own sounds (a mount, a bark).
    window.addEventListener(
      'click',
      (e) => {
        const b = (e.target as Element)?.closest?.('button');
        if (!b || b.closest('.hud') || b.disabled) return;
        this.audio.ui(b.closest('.seg') ? 'toggle' : 'tap');
      },
      { capture: true },
    );
    this.panels.sound = (k) => this.audio.ui(k);
    let lastDetent = 0;
    this.panels.onSlide = (s) => {
      this.audio.setMix(mixOf(s));
      const now = performance.now();
      if (now - lastDetent > 45) {
        lastDetent = now;
        this.audio.ui('slide');
      }
    };
    // the voiced lines speak as their subtitles go up, and the subtitle waits for the voice
    // a voiced line plays its recording; any other line gets the handset's click and a murmur of chatter
    this.hud.onLine = (who, text) => {
      if (!this.audio.say(text, (secs) => this.hud.holdRadio(secs + 0.4))) this.audio.chatter(text, who === 'Vince');
    };
    // iOS reports the new size a beat after it turns
    window.addEventListener('orientationchange', () => setTimeout(() => this.rig.resize(), 250));
    window.visualViewport?.addEventListener('resize', () => this.rig.resize());
  }

  // ------------------------------------------------------------------ setup

  private bindHud() {
    this.hud.chips.map.onclick = () => this.openMap();
    this.hud.chips.koda.onclick = () => this.kodaCommand();
    this.hud.chips.bark.onclick = () => this.bark();
    this.hud.chips.skis.onclick = () => this.skisOrCharge();
    this.hud.chips.off.onclick = () => this.dismount();
    this.hud.pause.onclick = () => this.openPause();
  }

  /** Make the world match the save: buildings, gear, paint, mission state. */
  private applyProfile() {
    const p = this.p;
    this.station.setUpgrades(p.upgrades);
    this.station.setBadges(p.badges);
    this.wall = wallOf(p.completed);
    this.station.keepsakes.set(this.wall);
    for (const u of UPGRADES) this.solid.setEnabled(u.id, p.upgrades.includes(u.id));
    const e = p.equip;
    const jacket = item(e.jacket);
    const hat = item(e.hat);
    this.player.setLook(jacket.color!, jacket.color2!, e.hat, hat.color!, hat.color2!, item(e.goggles).color!, item(e.skis).color!);
    this.player.setWide(!!item(e.skis).float);
    const sp = item(e.sledPaint);
    this.sledMesh.setPaint(sp.color!, sp.color2!);
    const hp = item(e.heliPaint);
    this.heliMesh.setPaint(hp.color!, hp.color2!);
    const har = item(e.harness);
    const ban = item(e.bandana);
    this.dogMesh.setGear(item(e.collar).color!, har.color !== undefined ? { main: har.color, second: har.color2!, pack: e.harness === 'harness-pack' } : null, ban.color ?? null);
    this.world.setStationWorking(done(p, 'rounds') || (p.active?.id === 'rounds' && p.active.step > 3));
    this.props.tree.visible = p.events.includes('tree') || p.active?.id === 'tree';
    this.props.van.visible = p.events.includes('drift') || p.active?.id === 'drift';
    this.props.driver.group.visible = this.props.van.visible;
    if (done(p, 'release')) this.pack.reset(this.bowlLoaded());
    if (this.ops) this.applyGear();
    this.syncMissionVisuals();
  }

  /** Greta back on the Kettle's porch, as the valley finds her every other day. */
  private gretaHome() {
    const g = this.props.greta;
    g.setBlanket(false);
    g.group.visible = true;
    g.group.position.set(GRETA.x, this.terrain.height(GRETA.x, GRETA.z), GRETA.z);
    g.group.rotation.set(0, Math.PI / 2 + 0.2, 0);
  }

  private syncMissionVisuals() {
    const r = this.p.active;
    const id = r?.id;
    const step = r?.step ?? -1;
    // the barrier
    this.props.setGate(isControl(id) && step >= 1 && step <= 6);
    // Nils (placed each frame by placePatient while his job is on)
    if (id !== 'skier' && this.patientExit?.mesh !== this.props.nils) this.props.nils.group.visible = false;
    this.props.glove.visible = id === 'skier' && step <= 1;
    // Greta (placed each frame by placePatient through the long night): home on the Kettle's porch otherwise
    if (id !== FINALE_ID && this.patientExit?.mesh !== this.props.greta) this.gretaHome();
    this.props.scarf.visible = id === FINALE_ID && step <= 2 && !r!.tracking;
    // Pepper
    const pepper = mission('pepper').subject!;
    if (id === 'pepper' && r!.carrying) {
      this.props.pepper.visible = false;
      this.player.hold(this.pepperHeld);
    } else {
      this.player.hold(null);
      this.props.pepper.visible = id === 'pepper' || done(this.p, 'pepper');
      if (done(this.p, 'pepper') && id !== 'pepper') {
        // home on the Kettle's windowsill
        this.props.pepper.position.set(KETTLE_SILL.x, this.terrain.height(KETTLE_SILL.x, KETTLE_SILL.z) + 1.1, KETTLE_SILL.z);
      } else this.props.pepper.position.set(pepper.x, this.terrain.height(pepper.x, pepper.z) + 0.05, pepper.z);
    }
    // the crate
    this.sledMesh.crate.visible = !!r?.cargo;
    this.station.crate.visible = !(id === 'supplies' && (r!.cargo || step > 0)) && !done(this.p, 'supplies');
    // tracking
    if (r && currentStep(r)?.kind === 'track' && r.tracking && this.dog.mode !== 'track') {
      const s = currentStep(r)!;
      if (s.kind === 'track') startTrack(this.dog, s.trail);
    }
  }

  /**
   * Where the browser can compile shaders in parallel (KHR_parallel_shader_compile), compile every one the
   * valley uses while the title is up, so neither the first frame nor the first step into the lodge
   * stalls on it. Without it an "async" compile would block just the same, so the first frames behind the
   * title compile them instead, as before.
   */
  async warm() {
    const r = this.rig.renderer;
    if (!r.extensions.has('KHR_parallel_shader_compile')) return;
    try {
      await r.compileAsync(this.rig.scene, this.rig.camera);
    } catch {
      /* fall back to compiling on the first frames */
    }
  }

  /** Start the frame loop on the title card: `title` is one already showing (put up before the build). */
  start(title?: TitleScreen) {
    this.adoptTitle(title ?? new TitleScreen(this.ui, this.p, import.meta.env.BASE_URL));
    const loop = () => {
      requestAnimationFrame(loop);
      // Battery draws at most 30 frames a second: the display's frames in between are skipped
      if (skipFrame(performance.now() - this.last, this.rig.quality.maxFps)) return;
      this.frame();
    };
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------------ title

  private showTitle() {
    this.adoptTitle(new TitleScreen(this.ui, this.p, import.meta.env.BASE_URL));
  }

  private adoptTitle(t: TitleScreen) {
    this.state = 'title';
    this.hud.show(false);
    t.onSettings = () => {
      this.audio.ui('open');
      this.panels.settings(this.p.settings, (s) => this.applySettings(s), () => this.panels.close());
    };
    t.onGo = (fresh: boolean) => {
      this.audio.unlock();
      this.applySettings(this.p.settings);
      if (fresh) this.resetProfile();
      t.remove();
      this.beginPlay();
    };
  }

  private resetProfile() {
    const settings = this.p.settings;
    this.p = newProfile();
    this.p.settings = settings;
    this.fieldSeen = new Set();
    this.fieldUp = null;
    const pl = this.p.player;
    this.walker = newWalker(pl.x, pl.z, pl.yaw, this.terrain);
    this.sled = newGlider(this.p.sled.x, this.p.sled.z, this.p.sled.yaw, this.terrain);
    this.heli = newHeli(this.p.heli.x, this.p.heli.z, this.p.heli.yaw, this.terrain);
    this.dog = newHusky(pl.x + 1.5, pl.z + 1, this.terrain);
    this.skis = newGlider(pl.x, pl.z, pl.yaw, this.terrain);
    this.pack.reset();
    this.props.resetTree();
    this.mode = 'foot';
    // nothing from the last patrol carries over: the avalanche camera, a half-held job, an
    // unanswered call, queued radio, Koda's scent trail, pins and old tracks in the snow
    this.watching = 0;
    this.watchSkip = false;
    this.find = null;
    this.look = null;
    this.callIn = 0;
    this.hud.quiet(false);
    this.school.reset();
    this.moments.clear();
    this.journey = newJourney((Math.random() * 2 ** 31) | 0);
    this.kodaGaze = null;
    this.cam.lean = 0;
    this.cam.raise = 0;
    this.cam.hold = null;
    this.holdId = '';
    this.holdT = 0;
    this.alertShown = null;
    this.patientExit = null;
    this.patientPos = null;
    this.later = null;
    this.hud.reset();
    this.markers.setPaws([], 0);
    this.markers.setPins([]);
    this.markers.setBeacon(null);
    this.tracks.clear();
    this.player.hold(null);
    this.cam.setMode('foot');
    this.cam.snapBehind(pl.yaw);
    this.applyProfile();
  }

  private beginPlay() {
    this.state = 'play';
    this.hud.show(true);
    const p = this.p;
    // restore the vehicle you were in
    const m = p.player.mode;
    this.mode = 'foot';
    if (m === 'sled') this.mountSled(true);
    else if (m === 'heli') {
      this.mountHeli(true);
      this.heli.running = true;
      this.heli.rotor = 1;
    } else if (m === 'skis') this.toggleSkis(true);
    this.cam.snapBehind(this.headingNow());
    // a mission caught mid-avalanche finishes off-screen
    if (p.active && currentStep(p.active)?.kind === 'watch') {
      const sp = simulateRelease(this.terrain, p.active.charges.length ? p.active.charges : [...STORY_LOADED], 120, this.bowlLoaded());
      this.pack = sp;
    }
    const k = HEARTHSIDE.vince;
    const byTheFire = p.active?.id === 'intro' && p.active.step === 0 && this.mode === 'foot' && Math.hypot(this.walker.x - k.x, this.walker.z - k.z) < 1;
    if (p.tutorial === 'intro' && (p.fresh || byTheFire)) {
      // the first patrol: no menus; the coach teaches the controls as they are needed. Left still standing by
      // the fire, it opens on Koda again (having walked off, you carry on from where you were)
      p.fresh = false;
      this.startIntro();
    } else if (p.fresh) {
      p.fresh = false;
      this.hud.radio('Dispatch', 'Morning, Kessel Patrol. Forty centimetres up high overnight. There is a call on your mission table.', 6);
      this.hud.radio('Dispatch', 'Koda is already at the door.', 3.5);
    } else this.hud.radio('Dispatch', `Welcome back. ${p.active ? `Still on ${mission(p.active.id).title}.` : 'Nothing urgent.'}`, 4);
    this.hud.skipTutorial(this.introOn, () => this.skipIntro());
    this.save();
  }

  // ------------------------------------------------------------------ the first patrol

  /** the first patrol is running (the guided rescue a new patrol starts with) */
  private get introOn() {
    return this.p.tutorial === 'intro' && this.p.active?.id === 'intro';
  }

  /** Koda's good morning: the first patrol is on, and the call has not come in yet */
  private get opening() {
    return this.introOn && (this.callIn > 0 || this.p.active!.step === 0);
  }

  private startIntro() {
    this.p.active = newRun('intro');
    this.coachSeen.clear();
    this.coachWalked = 0;
    this.coachLooked = false;
    this.syncMissionVisuals();
    // the first thing in the game is Koda, by the fire, looking up at you: no card, no call, no
    // instruments. The day starts once you have said good morning to him (firstCall)
    const k = HEARTHSIDE;
    this.walker.x = k.vince.x;
    this.walker.z = k.vince.z;
    this.walker.yaw = faceYaw(k.vince.x, k.vince.z, k.koda.x, k.koda.z);
    this.dog.x = k.koda.x;
    this.dog.z = k.koda.z;
    this.dog.yaw = faceYaw(k.koda.x, k.koda.z, k.eye.x, k.eye.z);
    this.dog.mode = 'stay';
    this.hud.quiet(true);
    this.look = { t: 0, secs: Infinity, at: k.at, eye: k.eye, snug: true };
  }

  /** The first call of the season, once Koda has had his good morning. */
  private firstCall() {
    const def = mission('intro');
    this.look = null;
    this.hud.quiet(false);
    if (this.dog.mode === 'stay') this.dog.mode = 'follow';
    this.cam.setMode('indoor');
    this.cam.snapBehind(-Math.PI / 2);
    this.audio.radio();
    this.hud.chapter('Your first day', def.title, `${FAMILY_LABEL[def.family]} · called in by ${def.from}`, def.family);
    this.hud.radio(def.from, `Kessel Patrol, it's the ski school. ${def.alert}`, 6);
    this.hud.radio('Dispatch', 'Koda heard that. He is ready when you are, Vince.', 3.5);
  }

  /** Skip the first patrol: straight to the mission table, and it never comes back. */
  private skipIntro() {
    if (this.p.active?.id === 'intro') this.p.active = null;
    this.look = null;
    this.callIn = 0;
    this.hud.quiet(false);
    if (this.dog.mode === 'stay') this.dog.mode = 'follow';
    this.p.tutorial = 'skipped';
    this.hud.skipTutorial(false);
    this.hud.coach(null);
    this.markers.setPaws([], 0);
    if (this.dog.mode === 'track') this.dog.mode = 'follow';
    this.dog.trail = [];
    this.hud.cutRadio();
    this.hud.radio('Dispatch', 'Ski school found Mia by the lift. Panic over. There is a call on your mission table, Vince.', 5);
    this.syncMissionVisuals();
    this.save();
  }

  private callerKid: string | null = null;
  private coachSeen = new Set<CoachId>();
  private coachShown = new Map<CoachId, { step: number; t: number }>();
  private coachClock = 0;
  private coachWalked = 0;
  private coachLooked = false;
  private coachStep = -1;
  private coachStepT = 0;
  private coachTracking = false;

  // the field lessons (the first flight, skis, avalanche control): what has been learned, and the
  // counters each lesson's "done it" reads, kept from the moment the current mode began
  private fieldSeen = new Set<FieldId>();
  private field = { mode: '', step: -1, stepT: 0, flown: 0, hoverT: 0, skied: 0, climbed: 0, carveT: 0, fast: false, stopped: false, pops: 0, x: 0, z: 0 };
  private fieldUp: Prompt<FieldId> | null = null;
  private fieldUpT = 0;
  private coachRideT = 0;
  private coachLast = { x: 0, z: 0 };

  /** The coach's prompt for this frame (coach.ts): learned prompts and ones whose step has passed never return. */
  private updateCoach(dt: number) {
    if (!this.introOn) {
      this.updateFieldCoach(dt);
      return;
    }
    const r = this.p.active!;
    const s = currentStep(r);
    if (r.step !== this.coachStep) {
      // a prompt shown on a step that has now passed has done its job
      // (one that only flashed up as the step ended, like 'ride' in the frame you climb on, has not)
      for (const [id, at] of this.coachShown) if (at.step < r.step && this.coachClock - at.t > 1.5) this.coachSeen.add(id);
      for (const [id, at] of this.coachShown) if (at.step < r.step && !this.coachSeen.has(id)) this.coachShown.delete(id);
      this.coachStep = r.step;
      this.coachStepT = 0;
    }
    // Koda taking the scent starts the step's second half: its clock starts again
    if (r.tracking !== this.coachTracking) {
      this.coachTracking = r.tracking;
      this.coachStepT = 0;
    }
    this.coachStepT += dt;
    this.coachClock += dt;
    const pos = this.pos2();
    if (this.mode === 'foot') this.coachWalked += Math.min(2, Math.hypot(pos.x - this.coachLast.x, pos.z - this.coachLast.z));
    this.coachLast = pos;
    this.coachRideT = this.mode === 'sled' ? this.coachRideT + dt : 0;
    const st: CoachState = {
      device: this.input.touch ? 'touch' : 'keys',
      step: s?.kind ?? '',
      stepId: s?.kind === 'interact' ? s.id : undefined,
      walked: this.coachWalked,
      looked: this.coachLooked,
      stepT: this.coachStepT,
      action: this.lastActId,
      mode: this.mode,
      rideT: this.coachRideT,
      speed: this.speedNow(),
      tracking: r.tracking,
      toGo: s?.kind === 'track' ? Math.hypot(this.pos2().x - s.start.x, this.pos2().z - s.start.z) : undefined,
      holding: this.holdT > 0 && this.holdId !== 'pet-pose',
    };
    for (const id of ['move', 'look', 'ride', 'follow-road', 'follow'] as CoachId[]) if (!this.coachSeen.has(id) && learned(id, st)) this.coachSeen.add(id);
    // nothing to learn while he is being petted, or while the chapter's card is up
    let pr = this.callIn > 0 || this.hud.titled ? null : coach(st, this.coachSeen);
    // the compass's tag hangs where the radio prints: it waits its turn
    if (pr?.anchor === 'compass' && this.hud.talking) pr = null;
    if (pr && !this.coachShown.has(pr.id)) this.coachShown.set(pr.id, { step: r.step, t: this.coachClock });
    this.hud.coach(pr, st.device === 'touch');
  }

  /** The field lessons are on: not skipped, and the first patrol (which coaches itself) is not running. */
  private get lessonsOn() {
    return this.p.tutorial !== 'skipped' && !this.introOn;
  }

  /**
   * The first flight, the first time on skis and the first control job: one prompt at a time beside the
   * control it is about, gone for good once done (kept in the save), up for at least 1.5 s once shown.
   */
  private updateFieldCoach(dt: number) {
    if (!this.lessonsOn || this.fieldSeen.size === FIELD_IDS.length) {
      this.fieldUp = null;
      this.hud.coach(null);
      return;
    }
    const f = this.field;
    const pos = this.mode === 'heli' ? { x: this.heli.x, z: this.heli.z } : this.mode === 'skis' ? { x: this.skis.x, z: this.skis.z } : this.pos2();
    if (f.mode !== this.mode) {
      // a new mode: its counters start again, and a prompt about the last one goes with it
      Object.assign(f, { mode: this.mode, flown: 0, hoverT: 0, skied: 0, climbed: 0, carveT: 0, fast: false, stopped: false, pops: 0, x: pos.x, z: pos.z });
      this.fieldUp = null;
    }
    const moved = Math.min(5, Math.hypot(pos.x - f.x, pos.z - f.z));
    f.x = pos.x;
    f.z = pos.z;
    const r = this.p.active;
    const step = r ? currentStep(r) : null;
    const at = r ? r.step : -1;
    if (at !== f.step) {
      f.step = at;
      f.stepT = 0;
    }
    f.stepT += dt;
    const h = this.heli;
    const agl = this.mode === 'heli' && !h.landed ? Math.max(0, h.y - this.terrain.height(h.x, h.z)) : 0;
    const hspeed = Math.hypot(h.vx, h.vz);
    const mv = this.input.move;
    let speed = 0;
    if (this.mode === 'heli') {
      if (agl > 2) f.flown += moved;
      f.hoverT = agl > 2 && hspeed < 1.5 ? f.hoverT + dt : 0;
    } else if (this.mode === 'skis' && !this.ride) {
      const s = this.skis;
      speed = glideSpeed(s);
      f.skied += moved;
      if (this.ski.skin === 1) f.climbed += moved;
      if (!s.airborne && speed > 5 && Math.abs(mv.x) > 0.4) f.carveT += dt;
      if (speed > 6) f.fast = true;
      // a hockey stop: from speed to a standstill with the stick pulled back
      if (f.fast && speed < 1 && mv.y < -0.3) f.stopped = true;
      if (speed < 1 && mv.y >= -0.3) f.fast = false;
    }
    const st: FieldState = {
      device: this.input.touch ? 'touch' : 'keys',
      mode: this.mode,
      step: step?.kind ?? '',
      stepT: f.stepT,
      action: this.lastActId,
      agl,
      flown: f.flown,
      hoverT: f.hoverT,
      assist: this.p.settings.heliAssist,
      padDist: step?.kind === 'land' ? Math.hypot(h.x - step.at.x, h.z - step.at.z) : Infinity,
      speed,
      skied: f.skied,
      carveT: f.carveT,
      braking: this.mode === 'skis' && mv.y < -0.3,
      uphill: this.mode === 'skis' && !this.ride && this.ski.rise > SKI.skins.on,
      climbed: f.climbed,
      stopped: f.stopped,
      pops: f.pops,
      choose: step?.kind === 'charges' && !!step.choose,
      charges: r?.charges.length ?? 0,
      fire: r ? fireState(r, pos.x, pos.z) : 'none',
      fired: !!r?.fired,
    };
    for (const id of FIELD_IDS) if (!this.fieldSeen.has(id) && fieldLearned(id, st)) this.learnLesson(id);
    let pr = fieldCoach(st, this.fieldSeen);
    if (pr) {
      if (pr.id !== this.fieldUp?.id) this.fieldUpT = 0;
      this.fieldUp = pr;
    } else if (this.fieldUp && !this.fieldSeen.has(this.fieldUp.id) && this.fieldUpT < 1.5) {
      // a prompt once up stays long enough to read, unless it has been done
      pr = this.fieldUp;
    } else this.fieldUp = null;
    this.fieldUpT += dt;
    this.hud.coach(pr, st.device === 'touch');
  }

  private learnLesson(id: FieldId) {
    this.fieldSeen.add(id);
    if (!this.p.lessons.includes(id)) this.p.lessons.push(id);
    this.save();
  }

  /** Skip the field lessons: the same switch as skipping the first patrol, and they never come back. */
  private skipLessons() {
    this.p.tutorial = 'skipped';
    this.fieldUp = null;
    this.hud.coach(null);
    this.save();
  }

  // ------------------------------------------------------------------ vehicles

  /** name the skill when it happens: a long jump set down softly gets a short callout */
  private cleanLanding(g: Glider) {
    const air = cleanLanding(g);
    if (air > 0) this.hud.toast(`Clean landing · ${air.toFixed(1)} s of air`, 'good', 1.8);
  }

  private mountSled(silent = false) {
    this.mode = 'sled';
    this.cam.setMode('sled');
    this.player.setSkis(false);
    this.dog.mode = this.p.active?.passenger ? 'follow' : 'ride';
    this.sled.vx = this.sled.vz = 0;
    if (!silent) this.audio.click();
  }

  private mountHeli(silent = false) {
    if (this.cond.grounded) {
      this.hud.toast('Grounded: storm', 'warn');
      this.hud.radio('Dispatch', 'Nobody flies in this. Wait for it to pass.', 3.5);
      return;
    }
    this.mode = 'heli';
    this.cam.setMode('heli');
    this.heli.running = true;
    this.dog.mode = 'ride';
    if (!silent) this.hud.toast('Climb to lift off', '');
  }

  private dismount() {
    if (this.ops.aim) {
      this.ops.leaveGun();
      this.cam.hold = null;
      this.cam.setMode('foot');
      return;
    }
    // Koda jumps out of the sled or the helicopter after you
    if ((this.mode === 'sled' || (this.mode === 'heli' && this.heli.landed)) && this.dog.mode === 'ride') {
      const v = this.mode === 'sled' ? this.sled : this.heli;
      this.dogLeap = { fx: v.x, fy: v.y + 1.2, fz: v.z, t: 0 };
    }
    if (this.mode === 'sled') {
      const s = this.sled;
      const rx = Math.cos(s.yaw);
      const rz = -Math.sin(s.yaw);
      this.placeWalker(s.x + rx * 1.6, s.z + rz * 1.6, s.yaw);
      this.mode = 'foot';
      this.dog.mode = 'follow';
      this.dog.x = s.x - rx * 1.4;
      this.dog.z = s.z - rz * 1.4;
    } else if (this.mode === 'heli') {
      if (!this.heli.landed) {
        this.hud.toast('Land first', 'warn');
        return;
      }
      const h = this.heli;
      const rx = Math.cos(h.yaw);
      const rz = -Math.sin(h.yaw);
      this.placeWalker(h.x + rx * 3.2, h.z + rz * 3.2, h.yaw);
      h.running = false;
      this.mode = 'foot';
      this.dog.mode = 'follow';
      this.dog.x = h.x + rx * 4.2;
      this.dog.z = h.z + rz * 4.2 + 1;
    } else if (this.mode === 'skis') {
      this.toggleSkis();
      return;
    }
    this.cam.setMode('foot');
    this.audio.click();
  }

  private sledLeanIn = 0;

  // ------------------------------------------------------------------ phase 3: the patrol day

  /** The resort safety rating moves (and says why, once in a while). */
  private safety(d: number, why: string) {
    const moved = adjustSafety(this.p, d);
    if (this.p.patrolDay) this.p.patrolDay.safety += moved;
    if (moved) this.hud.toast(`Resort safety ${moved > 0 ? '+' : ''}${moved}: ${why}`, moved > 0 ? 'good' : 'warn', 2.2);
  }

  /** Gear and rank into the operations: the transceiver, the shovel, the airbag, the heaviest charge. */
  private applyGear() {
    const e = this.p.equip;
    this.ops.gear = { range: item(e.beacon).stat ?? 1, shovel: item(e.shovel).stat ?? 1, airbag: e.pack === 'pack-airbag', maxCharge: rank(this.p) >= 2 ? 3 : 2, howitzer: rank(this.p) >= 1 };
    // the backcountry gate behind the top station opens for an Avalanche Tech
    this.solid.setEnabled('bcgate', rank(this.p) < 3);
  }

  /** Start a patrol day (free play's own, or today's Daily Storm): the morning briefing first. */
  private startDay(plan: DayPlan) {
    const p = this.p;
    if (p.active) {
      this.hud.toast('Finish or drop the job you are on first', 'warn');
      return;
    }
    p.patrolDay = newDayState(JSON.parse(JSON.stringify(plan)), p.trickPoints);
    // the day's weather: the morning, the new snow, the kind of day
    p.weather.minute = 7 * 60;
    p.weather.kind = plan.kind;
    // the first few days are what they look like: no surprises while the work is new
    if (!plan.daily && p.days < 2) delete p.patrolDay.plan.turn;
    p.weather.turn = p.patrolDay.plan.turn ?? null;
    p.weather.freshSnow = plan.snow;
    p.weather.controlled = false;
    this.ops.reset();
    this.ops.day = newControlDay(plan.seed, plan.danger);
    // a wind slab day: two zones carry heavy slabs
    if (plan.kind === 'windslab') for (const z of this.ops.day.zones.slice(0, 2)) z.load = Math.max(z.load, 0.85);
    this.cond = conditions(p.weather);
    this.mountain.reset();
    this.save();
    this.briefing();
  }

  private briefing() {
    const d = this.p.patrolDay;
    if (!d) return;
    const plan = d.plan;
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    const body = this.panels.sheet(plan.daily ? `Daily Storm · ${dateLabel(plan.date!)}` : `Patrol day ${this.p.days + 1}`, 'min(520px, 100%)');
    const loaded = this.ops.day.zones.filter((z) => zoneLoaded(z)).length;
    const guests = crowd(this.p.safety, plan.kind);
    const last = this.p.yesterday;
    const word = last && guests >= last.guests + 3 ? ' Word gets around.' : last && guests <= last.guests - 3 ? ' Quieter than last time.' : '';
    body.innerHTML = `<div class="dangerline"><div class="lvl d${plan.danger}">${plan.danger}</div><div><div class="label">Avalanche danger</div>${DANGER_LABEL[plan.danger]}</div></div><p><b>${KIND_LABEL[plan.kind]}.</b> ${KIND_BRIEF[plan.kind]}${plan.turn ? ` ${turnBrief(plan.turn)}` : ''}</p><p>About <b>${guests} guests</b> expected, and they are queueing already.${word} New snow overnight: <b>${plan.snow} cm</b>. Loaded start zones: <b>${loaded} of ${ZONES.length}</b>. Calls expected today: <b>${plan.calls.length}</b>.</p><p class="aside">1. Work the control route from the bunker (runs closed). 2. Open the runs from the route board. 3. Answer the radio. If two things happen at once, whoever is hurt can come first: the other job keeps. You can pass a call on, and end the day whenever you like.</p><div class="row"><button class="btn red" data-a="go">Morning control route</button><button class="btn ghost" data-a="skip">Skip control, open the runs</button></div>`;
    (body.querySelector('[data-a=go]') as HTMLElement).onclick = () => {
      d.phase = 'control';
      this.ops.startRoute();
      this.panels.close();
      this.save();
    };
    (body.querySelector('[data-a=skip]') as HTMLElement).onclick = () => {
      d.phase = 'control';
      const r = openRuns(this.ops.day);
      if (r.left.length) this.safety(-3, 'runs opened over loaded slopes');
      this.panels.close();
      this.save();
    };
  }

  /** The patrol day's clock: the runs open, calls come in on the radio, the day ends with a report. */
  private updatePatrolDay(dt: number) {
    const d = this.p.patrolDay;
    if (!d) return;
    if (d.phase === 'control' && this.ops.day.opened) {
      d.phase = 'calls';
      d.t = 0;
      const left = this.ops.day.zones.filter(zoneLoaded).map((z) => controlZone(z.id).name);
      if (!left.length) this.safety(4, 'runs opened clean');
      tell(d, left.length ? `You opened with ${left.length === 1 ? left[0] : `${left.length} slopes`} still loaded.` : 'You opened clean, with nothing left hanging over anybody.');
      this.hud.radio('Dispatch', 'Runs are open. Stay on the radio.', 3.5);
      if (d.plan.kind === 'night') {
        this.p.weather.minute = 19 * 60 + 40;
        this.hud.radio('Dispatch', 'It is dark already. Headlamps on.', 3);
      }
      this.save();
    }
    if (d.phase !== 'calls') return;
    const m = this.mountain.state;
    const held = !!this.callWaiting || !!this.ops.burial || !!this.later || this.panels.open;
    for (const w of d.waiting ?? []) w.waited += dt;
    const active = this.p.active;
    const job = active ? parseCall(active.id)?.type : null;
    if (active && job === 'hoist' && !held && m.grounded && this.mode !== 'heli' && mission(active.id).steps[active.step]?.kind === 'mount') {
      // the front beat you to the helicopter: they start down on foot, and it is the dog's job now
      const seed = parseCall(active.id)!.seed;
      this.p.active = null;
      this.accept(this.callFor(d, { type: 'lostskier', seed, at: 0 }), ['Tannberg lifts', 'They have not waited for the weather. They are off the cliff and down in the trees below the top station. Bring Koda.']);
      tell(d, 'The storm beat you to the helicopter, so Koda went for them instead.');
      this.save();
      return;
    }
    if (active && job && !held) {
      // a job that can wait, and somebody who can not
      const c = interrupts(d, m, job, active.time);
      if (c) this.twoAtOnce(d, c, job);
    }
    // (counted from when you last had your hands free, so the radio leaves a breath between jobs)
    this.freeT = active || held ? 0 : this.freeT + dt;
    if (!active && !held && this.freeT > 2.5 && this.pickUp(d)) return;
    const c = tickDay(d, dt, !!active || held, m);
    if (c) this.ring(d, c);
    // whiteout: Koda knows the way to the job
    if (this.cond.fog > 0.85) this.whiteoutGuide();
    else if (this.guiding) {
      // it has cleared: you can both see where you are going
      this.guiding = false;
      if (this.dog.mode === 'work') this.dog.mode = 'follow';
      this.markers.setPaws([], 0);
    }
    if (dayDone(d) && !this.p.active && !this.callWaiting && !this.ops.burial) this.endDay();
  }

  private freeT = 0;
  private callFor = (d: DayState, c: CallSpec) => callId(c.type, c.seed, d.plan.daily ? 2 : rank(this.p));

  /** A call comes in on the radio: take it, or pass it on to the Tannberg crew. */
  private ring(d: DayState, c: CallSpec) {
    const id = this.callFor(d, c);
    this.callWaiting = id;
    const m = mission(id);
    if (c.type === 'closerun') this.mountain.slab();
    this.audio.radio();
    this.hud.radio(m.from, m.alert, 5);
    if (c.type === 'resupply' && this.mountain.state.track && m.where.label === 'Fernhut') this.hud.radio('Dispatch', 'The track up there is under that slide. The helicopter would do it.', 4);
    if (c.type === 'lostskier' && this.cond.grounded) this.hud.radio('Dispatch', 'Nobody can look from the air in this. It has to be Koda.', 3.5);
    this.hud.alert(
      m.title,
      m.alert,
      () => {
        this.callWaiting = null;
        this.accept(id);
      },
      () => {
        this.callWaiting = null;
        d.results.push({ type: c.type, stars: 0, points: 0, skipped: true });
        // they rope it for you: it is still shut, and there is still something over it
        if (c.type === 'closerun') this.mountain.rope();
        this.hud.radio('Tannberg crew', HURT[c.type] ? 'We have this one, Vince. On our way.' : 'We will sort it out this end.', 3);
        this.save();
      },
      { later: 'Pass it on' },
    );
  }

  /** You are on a job that keeps, and somebody is hurt. Go now, or go when this is done: either way it gets done. */
  private twoAtOnce(d: DayState, c: CallSpec, job: CallType) {
    const id = this.callFor(d, c);
    const m = mission(id);
    this.callWaiting = id;
    this.audio.radio();
    this.hud.radio(m.from, m.alert, 5);
    this.hud.alert(
      m.title,
      `${m.alert} ${WHILE_AWAY[job] ?? 'This job will keep.'}`,
      () => {
        this.callWaiting = null;
        d.parked = this.p.active;
        this.p.active = null;
        this.markers.setPaws([], 0);
        if (this.dog.mode === 'track') this.dog.mode = 'follow';
        this.dog.trail = [];
        this.accept(id);
        tell(d, `You left ${JOB_WORDS[job]} half done for ${JOB_WORDS[c.type]}.`);
      },
      () => {
        this.callWaiting = null;
        (d.waiting ??= []).push({ ...c, waited: 0 });
        this.hud.radio('Dispatch', 'Copy. They are wrapped up and somebody is sitting with them. Soon as you can.', 3.5);
        tell(d, `You finished ${JOB_WORDS[job]} first, and then went for ${JOB_WORDS[c.type]}.`);
        this.save();
      },
      { label: 'Two at once', go: 'Go now', later: 'Finish this first' },
    );
  }

  /** Hands free again: whoever has been waiting for you, then the job you left. */
  private pickUp(d: DayState): boolean {
    const w = d.waiting?.shift();
    if (w) {
      this.accept(this.callFor(d, w));
      // the clock on them started when they called
      this.p.active!.time = Math.min(75, w.waited);
      return true;
    }
    if (!d.parked) return false;
    this.p.active = d.parked;
    d.parked = null;
    const type = parseCall(this.p.active.id)?.type;
    if (type) tell(d, `Then you went back for ${JOB_WORDS[type]}.`);
    this.hud.radio(mission(this.p.active.id).from, (type && KEPT[type]) ?? 'Still here whenever you are.', 4);
    this.syncMissionVisuals();
    this.save();
    return true;
  }

  /** The chair is stopped with people on it, and it is on your sheet one way or another. */
  private evacuating(): boolean {
    const is = (id: string | null | undefined) => !!id && parseCall(id)?.type === 'chairlift';
    const d = this.p.patrolDay;
    return is(this.p.active?.id) || is(this.callWaiting) || is(d?.parked?.id) || !!d?.waiting?.some((w) => w.type === 'chairlift');
  }

  /** The chairs an evacuation goes to, and which of them have been emptied already. */
  private strandForEvac(r: MissionRun) {
    const at = mission(r.id).steps.slice(r.step).map((k) => (k.kind === 'interact' && k.at !== 'dog' ? evacChair(k.at) : 0)).filter(Boolean);
    this.mountain.strand(at);
  }

  /** A call finished: its stars and points go on the day's sheet. */
  private callDone(type: Parameters<typeof callStars>[0], seconds: number, dumps: number) {
    const d = this.p.patrolDay;
    const stars = callStars(type, seconds, dumps);
    const pts = callPoints(stars, d?.plan.daily ? 2 : rank(this.p));
    if (d) d.results.push({ type, stars, points: pts });
    this.hud.trickPop(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, `${CALL_LABEL[type]} · +${pts}`, 'clean', 2.4);
  }

  /** The end-of-day report: stars, XP, reputation, the safety rating; a Daily Storm adds the share card. */
  private endDay() {
    const p = this.p;
    const d = p.patrolDay;
    if (!d) return;
    // calls never sent (the day ended early) count as missed
    for (const w of d.waiting ?? []) d.results.push({ type: w.type, stars: 0, points: 0, skipped: true });
    const parked = d.parked && parseCall(d.parked.id);
    if (parked) d.results.push({ type: parked.type, stars: 0, points: 0, skipped: true });
    d.waiting = [];
    d.parked = null;
    for (let i = d.next; i < d.plan.calls.length; i++) d.results.push({ type: d.plan.calls[i].type, stars: 0, points: 0, skipped: true });
    d.next = d.plan.calls.length;
    const rep = dayReport({ control: this.ops.day.score, calls: d.results, rescues: d.rescues, safety: d.safety, style: Math.max(0, p.trickPoints - d.styleAtStart) });
    const rankBefore = rank(p);
    p.xp += rep.xp;
    p.rep += Math.max(0, rep.rep);
    p.funds += Math.round(rep.total / 10);
    p.days++;
    p.bestDay = Math.max(p.bestDay, rep.total);
    let share = '';
    if (d.plan.daily && d.plan.date) {
      finishStorm(p.storm, d.plan.date, rep.total);
      share = shareText(d.plan, rep, p.storm.streak);
    }
    const story = dayStory(d);
    p.yesterday = { guests: d.guests ?? 0 };
    p.patrolDay = null;
    p.weather.kind = null;
    p.weather.turn = null;
    this.mountain.reset();
    this.save();
    this.input.release();
    this.audio.reward();
    if (rank(p) > rankBefore) this.audio.promote();
    this.showReport(d.plan, rep, share, rank(p) > rankBefore ? RANKS[rank(p)].name : null, story, d.guests ?? 0);
  }

  private showReport(plan: DayPlan, rep: ReturnType<typeof dayReport>, share: string, rankUp: string | null, story: string[], guests: number) {
    const p = this.p;
    const body = this.panels.sheet(plan.daily ? `Daily Storm · ${dateLabel(plan.date!)}` : 'End of the day', 'min(520px, 100%)');
    const unlock = rankUp ? RANK_UNLOCKS.find((u) => u.rank === rank(p)) : null;
    body.innerHTML = `<div class="stars" aria-label="${rep.stars} of 3 stars">${'★'.repeat(rep.stars)}${'☆'.repeat(3 - rep.stars)}</div><p class="daystory">${story.join(' ')}</p><table class="score">${rep.lines.map((l) => `<tr><td>${l.label}</td><td>${l.points}</td></tr>`).join('')}<tr><th>Total</th><th>${rep.total}</th></tr></table><p><b>+${rep.xp} XP</b> · <b>+${Math.max(0, rep.rep)} reputation</b> · resort safety <b>${p.safety}</b>/100${guests ? ` · <b>${guests}</b> guests on the mountain` : ''}</p>${rankUp ? `<p class="note">Promoted: <b>${rankUp}</b>. ${unlock ? unlock.text : ''}</p>` : ''}${share ? `<p>Streak: <b>${p.storm.streak}</b> day${p.storm.streak === 1 ? '' : 's'} (best ${p.storm.best}).</p><pre class="share">${share}</pre>` : ''}<div class="row">${share ? '<button class="btn red" data-a="copy">Copy result</button>' : ''}<button class="btn ${share ? 'ghost' : 'red'}" data-a="ok">Free patrol</button></div>`;
    (body.querySelector('[data-a=ok]') as HTMLElement).onclick = () => this.panels.close();
    const copy = body.querySelector('[data-a=copy]') as HTMLElement | null;
    if (copy)
      copy.onclick = () => {
        const done = () => (copy.textContent = 'Copied');
        try {
          void navigator.clipboard?.writeText(share).then(done, () => (copy.textContent = 'Select and copy above'));
        } catch {
          copy.textContent = 'Select and copy above';
        }
      };
  }

  /** The patrol day block on the mission table: start a day, today's Daily Storm, or the day under way. */
  private boardDay() {
    const body = document.querySelector('.panel-wrap .panel .body');
    if (!body) return;
    const p = this.p;
    const today = dateSeed(new Date());
    const did = p.storm.last === today;
    const box = document.createElement('div');
    box.className = 'page dayblock';
    const d = p.patrolDay;
    // a first morning: the call dispatch sent you to leads, and the patrol day waits below it
    const learning = !d && firstRun(p);
    box.innerHTML = d
      ? `<div class="label">Patrol day under way</div><p>${KIND_LABEL[d.plan.kind]} · ${d.phase === 'control' ? 'control route, runs closed' : `${d.results.length} of ${d.plan.calls.length} calls`}</p><p class="aside">${this.mountain.status()}.${d.parked ? ` Waiting for you: ${mission(d.parked.id).title}.` : ''}</p><div class="row"><button class="btn ghost" data-a="end">End the day and report</button></div>`
      : `<div class="label">Patrol day</div><p>A full day: the briefing, the control route, the calls, the report. About ten to fifteen minutes.</p><div class="row"><button class="btn ${learning ? 'ghost' : 'red'}" data-a="day">Start a patrol day</button><button class="btn ghost" data-a="storm">Daily Storm · ${dateLabel(today)}${did ? ' (done)' : ''}</button></div><p class="aside">Streak ${p.storm.streak} · resort safety ${p.safety}/100 · Koda's bond ${p.bond}/100 · ${p.xp} XP</p>`;
    if (learning) {
      box.classList.add('later');
      (body.querySelector('.board > div:last-child') ?? body).append(box);
    } else body.prepend(box);
    const on = (a: string, f: () => void) => {
      const b = box.querySelector(`[data-a=${a}]`) as HTMLElement | null;
      if (b) b.onclick = f;
    };
    on('day', () => this.startDay(planDay(this.p.weather.day * 31 + this.p.days * 7 + 1, rank(this.p))));
    on('storm', () => this.startDay(stormPlan(today)));
    on('end', () => {
      this.panels.close();
      this.endDay();
    });
  }

  /** Whiteout: Koda runs ahead toward the job, paw prints in the snow behind him. */
  private guideT = 0;
  private guiding = false;
  private whiteoutGuide() {
    const r = this.p.active;
    const d = this.dog;
    if (!r || (this.mode !== 'foot' && this.mode !== 'skis') || (d.mode !== 'follow' && d.mode !== 'work') || this.ops.search || this.hare || this.kodaCheckT > 0) return;
    const t = navTarget(r, this.pos2());
    if (!t || typeof t !== 'object') return;
    const pos = this.pos2();
    const dx = t.x - pos.x;
    const dz = t.z - pos.z;
    const L = Math.hypot(dx, dz);
    if (L < 15) {
      if (d.mode === 'work') d.mode = 'follow';
      return;
    }
    d.mode = 'work';
    this.guiding = true;
    const gx = pos.x + (dx / L) * 9;
    const gz = pos.z + (dz / L) * 9;
    const k = Math.hypot(gx - d.x, gz - d.z);
    if (k > 0.5) {
      const sp = Math.min(k, (this.speedNow() + 3) * 0.016 * 2);
      d.x += ((gx - d.x) / k) * sp;
      d.z += ((gz - d.z) / k) * sp;
      d.stride += sp;
      d.yaw = Math.atan2(-(gx - d.x), -(gz - d.z));
      d.anim = this.speedNow() > 5 ? 'run' : 'trot';
    } else d.anim = 'sniff';
    this.guideT -= 0.016;
    if (this.guideT <= 0) {
      this.guideT = 0.5;
      const trail = [];
      for (let i = 1; i <= 8; i++) trail.push({ x: pos.x + (dx / L) * i * 4, z: pos.z + (dz / L) * i * 4 });
      this.markers.setPaws(trail, 0);
    }
  }

  /** The people of a call: the injured guest where they wait (or riding the sled), a lost dog. */
  private placeCallPeople(dt: number) {
    const r = this.p.active;
    const def = r ? mission(r.id) : null;
    const call = r && parseCall(r.id);
    const sub = call || r?.id === 'intro' ? def?.subject : undefined;
    if (sub && sub.kind === 'skier') {
      if (!this.caller) {
        this.caller = new PatrollerMesh(true, { hair: 0x5a3a26, long: true });
        this.caller.useModel(this.personModel);
        this.rig.scene.add(this.caller.group);
      }
      const c = this.caller;
      // Mia is nine, in a red ski-school jacket (her beanie is the one on the school's fence); a call's guest is an adult in blue
      const kid = r!.id === 'intro';
      // bareheaded until Vince has warmed her up and given it back to her
      const hat = kid && r!.step > aidIndex('intro') ? 'hat-beanie' : 'none';
      const look = kid ? hat : 'guest';
      if (this.callerKid !== look) {
        this.callerKid = look;
        if (kid) c.setLook(MIA_JACKET, 0xf3efe6, hat, BEANIE, 0xf3efe6, 0x222222, 0);
        else c.setLook(0x2f7fb8, 0xf2c230, 'hat-beanie', 0xd8382a, 0xf3efe6, 0x7fd3e8, 0xf2c230);
        c.setChild(kid);
        c.group.scale.setScalar(kid ? 0.72 : 1);
      }
      this.placePatient(c, sub, dt);
    } else if (this.caller && !(this.patientExit?.mesh === this.caller)) this.caller.group.visible = false;
    // walking into the clinic after the hand-over (the job is already done)
    if (this.patientExit) {
      const walked = this.patientExit.mesh;
      this.placePatient(walked, null, dt);
      // Greta is through the clinic door: she is home on her porch the next time you look
      if (!this.patientExit && walked === this.props.greta && this.p.active?.id !== FINALE_ID) this.gretaHome();
    }
    // the lost dog
    if (sub && sub.kind === 'cat' && call?.type === 'lostdog') {
      if (!this.pup) {
        this.pup = hareMesh();
        this.pup.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) m.material = new THREE.MeshLambertMaterial({ color: 0x8a5a36 });
        });
        this.pup.scale.setScalar(1.6);
        this.rig.scene.add(this.pup);
      }
      const s = currentStep(r!);
      const found = s?.kind === 'goto';
      const me = this.pos2();
      const x = found ? me.x + 1.4 : sub.x;
      const z = found ? me.z + 1 : sub.z;
      this.pup.position.set(x, this.terrain.height(x, z), z);
      // (aboard with you, once found, in the sled or the helicopter)
      this.pup.visible = !(found && (this.mode === 'heli' || this.mode === 'sled'));
    } else if (this.pup) this.pup.visible = false;
    // the toboggan behind your skis
    const towing = r && currentStep(r)?.kind === 'tow' && this.mode === 'skis';
    if (towing) {
      if (!this.toboggan) {
        this.toboggan = tobogganMesh();
        this.rig.scene.add(this.toboggan);
      }
      const k = this.skis;
      const bx = k.x + Math.sin(k.yaw) * 2.4;
      const bz = k.z + Math.cos(k.yaw) * 2.4;
      this.toboggan.position.set(bx, this.terrain.height(bx, bz) + 0.1, bz);
      this.toboggan.rotation.set(0, k.yaw, this.towT > 0 ? 1.4 : 0);
      this.toboggan.visible = true;
    } else if (this.toboggan) this.toboggan.visible = false;
  }

  /**
   * The one you rescue (Mia, Nils, a call's skier): waiting and turning to you, kneeling for first aid,
   * walking to the sled while you help them on, on the seat (riding or parked), and after the hand-over
   * walking from the sled into the clinic. `sub` null: the walk into the clinic, after the job is done.
   */
  private placePatient(m: PatrollerMesh, sub: { x: number; z: number } | null, dt: number) {
    const r = this.p.active;
    const st = r ? currentStep(r) : null;
    // the sled's seat, and the point beside it where they stop before climbing on
    const seat = this.tmp2.copy(this.sledMesh.rack);
    seat.z -= 0.35;
    const side = this.tmp3.copy(seat);
    side.x += 0.8;
    this.sledMesh.body.localToWorld(seat);
    this.sledMesh.body.localToWorld(side);
    const ex = this.patientExit;
    if (ex) ex.t += dt;
    const boardHold = st?.kind === 'carry' && this.holdId === 'board' ? this.holdT / 1.2 : 0;
    const pos = this.pos2();
    // the lost skier comes down with you once they are warm
    const led = r && parseCall(r.id)?.type === 'lostskier' && r.step > aidIndex(r.id) ? this.mode : undefined;
    const state = {
      step: st ? { kind: st.kind, id: st.kind === 'interact' ? st.id : undefined } : null,
      passenger: !!r?.passenger && !ex,
      found: sub ?? { x: 0, z: 0 },
      player: { x: pos.x, z: pos.z, yaw: this.mode === 'skis' ? this.skis.yaw : this.walker.yaw },
      riding: this.mode === 'sled',
      hurt: !!r && r.step <= mission(r.id).steps.findIndex((k) => k.kind === 'interact' && /splint/i.test(k.text)),
      warmed: !!r && aidIndex(r.id) >= 0 && r.step > aidIndex(r.id),
      led,
      boarding: boardHold,
      seatSide: { x: side.x, z: side.z },
      exit: ex && ex.mesh === m ? ex : null,
    };
    const place = placePatient(state);
    m.setBlanket(wearsBlanket(state));
    if (place.at === 'hidden') {
      m.group.visible = false;
      this.patientPos = null;
      if (ex && ex.mesh === m) this.patientExit = null;
      return;
    }
    m.group.visible = true;
    if (place.at === 'follow') {
      // off the seat and keeping up with Vince
      const p = (this.patientPos ??= led && sub ? { x: sub.x, z: sub.z } : { x: side.x, z: side.z });
      const dx = place.x - p.x;
      const dz = place.z - p.z;
      const d = Math.hypot(dx, dz);
      const onSkis = led === 'skis';
      const speed = d > 0.05 ? Math.min(onSkis ? 34 : FOLLOW_MAX, d * 3) : 0;
      m.setSkis(onSkis);
      if (d > 1e-3) {
        const step = Math.min(d, speed * dt);
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
      }
      m.group.position.set(p.x, this.terrain.height(p.x, p.z), p.z);
      m.group.rotation.set(0, m.group.rotation.y, 0);
      const want = speed > 0.4 ? faceYaw(0, 0, dx, dz) : this.walker.yaw;
      let a = want - m.group.rotation.y;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      m.group.rotation.y += a * Math.min(1, dt * 6);
      this.patientStride += speed * dt;
      m.animate(onSkis ? 'ski' : speed > 2.4 ? 'run' : speed > 0.3 ? 'walk' : 'idle', this.patientStride, speed, 0, dt);
      return;
    }
    if (place.at === 'seat') {
      this.patientPos = null;
      m.group.position.copy(seat).y -= 0.62;
      m.group.quaternion.copy(this.sledMesh.group.quaternion);
      m.animate('ride', 0, 0, 0, dt);
      return;
    }
    m.group.position.set(place.x, this.terrain.height(place.x, place.z), place.z);
    // upright again off the sled, then turn smoothly to the way they face
    m.group.rotation.set(0, m.group.rotation.y, 0);
    if (place.yaw !== null) {
      let a = place.yaw - m.group.rotation.y;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      m.group.rotation.y += a * Math.min(1, dt * 5);
    }
    this.patientStride += place.speed * dt;
    m.animate(place.pose, this.patientStride, place.speed, 0, dt);
  }

  /** Towing the toboggan on skis: too fast, too much air or a skid sideways and it goes over. */
  private towToboggan(s: Glider, sp: number, dt: number) {
    const r = this.p.active;
    if (!r || currentStep(r)?.kind !== 'tow') return;
    this.towT = Math.max(0, this.towT - dt);
    if (this.towT > 0) {
      s.vx *= Math.exp(-dt * 3);
      s.vz *= Math.exp(-dt * 3);
      return;
    }
    if ((sp > 17 || s.slip > 3.6 || (s.airborne && s.air > 0.35)) && this.towT <= 0) {
      r.dumps = (r.dumps ?? 0) + 1;
      this.towT = 1.6;
      this.hud.trickPop('Dumped the toboggan!', 'Easy: smooth turns, keep it under 60 km/h', 'bad', 2);
      this.audio.crash();
      buzz(this.p.settings.vibrate, BUZZ.crash);
    }
  }

  // ------------------------------------------------------------------ phase 2: control, rescue, Koda

  private opsHost(): OpsHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const g = this;
    return {
      get terrain() {
        return g.terrain;
      },
      get scene() {
        return g.rig.scene;
      },
      pos: () => g.pos2(),
      calm: () => g.introOn,
      mode: () => g.mode,
      speed: () => g.speedNow(),
      get dog() {
        return g.dog;
      },
      bond: () => g.p.bond,
      setBond: (b: number) => g.bondUp(b - g.p.bond),
      toast: (t, k = '', secs = 2.4) => g.hud.toast(t, k, secs),
      radio: (w, t, secs) => g.hud.radio(w, t, secs),
      pop: (t, sub, kind, secs) => g.hud.trickPop(t, sub, kind, secs),
      kick: (a) => g.cam.kick(a),
      slowMo: (secs) => (g.slowT = Math.max(g.slowT, secs)),
      buzz: (pat) => buzz(g.p.settings.vibrate, pat),
      sfx: {
        boom: (d) => g.audio.boom(d),
        gun: (k, d) => g.audio.gun(k, d),
        crack: () => g.audio.crack(),
        thud: (w, d) => g.audio.thud(w, d),
        bark: () => g.audio.bark(g.dogDist()),
        whine: () => g.audio.whine(),
        chime: () => g.audio.chime(),
        click: () => g.audio.click(),
        warning: () => g.audio.warning(),
        reward: () => g.audio.reward(),
        work: (k) => g.audio.work(k),
      },
      fx: {
        blast: (x, y, z) => g.particles.blast(x, y, z),
        cloud: (x, y, z, vx, vz, k) => g.particles.cloud(x, y, z, vx, vz, k),
        puff: (x, y, z, vx, vy, vz) => g.particles.emit(x, y, z, vx, vy, vz, { life: 1.4, size: 0.5, grow: 1.6, alpha: 0.5, drag: 0.8, rise: 0.4, kind: FX_KIND.powder }),
      },
      carry: (x, z) => {
        if (g.mode === 'skis') {
          g.skis.x = x;
          g.skis.z = z;
          g.skis.vx = g.skis.vz = 0;
        } else if (g.mode === 'sled') {
          g.dismount();
          g.placeWalker(x, z, g.walker.yaw);
        } else g.placeWalker(x, z, g.walker.yaw);
      },
      setBuried: (on) => {
        if (on && g.mode === 'skis') g.toggleSkis(true);
        g.player.group.visible = !on;
      },
      addFunds: (n, rep) => {
        g.p.funds += n;
        g.p.rep += rep;
      },
      day: () => g.p.weather.day,
      danger: () => avalancheDanger(g.p.weather, g.cond ?? conditions(g.p.weather)),
      minute: () => g.p.weather.minute,
      save: () => g.save(),
      safety: (d, why) => g.safety(d, why),
      skiers: () => g.mountain?.skiers() ?? [],
      takeSkier: (near) => g.mountain.take(near),
    };
  }

  /** Today's control state from the save, if it belongs to today. */
  private restoreControl() {
    const c = this.p.control;
    if (c && c.day === this.p.weather.day) {
      const { day: _d, ...rest } = c;
      void _d;
      this.ops.day = rest;
    } else this.ops.newDay();
  }

  private bondUp(n: number) {
    const r = addBond(this.p.bond, n);
    this.p.bond = r.bond;
    for (const sk of r.opened) {
      this.hud.trickPop(`Koda: ${sk.name}`, sk.blurb, 'hot', 3);
      this.audio.promote();
    }
  }

  private buyTreat() {
    if (this.p.funds < TREAT_COST) return this.audio.deny();
    this.p.funds -= TREAT_COST;
    this.p.treats++;
    this.audio.chime();
    this.hud.radio('Greta', 'One of the good ones. He will know it is from me, mind.', 3);
  }

  private giveTreat() {
    if (this.p.treats <= 0) return;
    this.p.treats--;
    this.bondUp(BOND.treat);
    pet(this.dog);
    this.dog.happy = 2.5;
    this.audio.whine();
    this.hud.toast(`Koda loves that. Bond ${this.p.bond}/100`, 'good', 2);
    this.save();
  }

  private barkT = 0;
  private bark() {
    this.barkT = 1.2;
    this.audio.bark(this.dogDist());
    // a bark carries: anyone buried within earshot... and a slope that is about to go, if he knows
    const loadedNear = ZONES.some((z) => zoneLoaded(this.ops.day.zones.find((q) => q.id === z.id)!) && Math.hypot(z.x - this.pos2().x, z.z - this.pos2().z) < 150);
    if (loadedNear && SKILLS[3].at <= this.p.bond) this.hud.toast('Koda growls at the loaded slope above you', 'warn', 2.2);
  }

  /** The camera at a gun (behind it, along the aim) or on the shot landing. */
  private gunCam(): { at: THREE.Vector3; yaw: number; pitch: number; dist: number } | null {
    const o = this.ops;
    if (o.watch && (o.shell || o.watch.t > 0)) {
      const w = o.watch;
      return { at: new THREE.Vector3(w.x, this.terrain.height(w.x, w.z) + 4, w.z), yaw: (o.aim?.yaw ?? 0) + Math.PI, pitch: 0.42, dist: 120 };
    }
    if (!o.aim) return null;
    const g = GUNS[o.aim.gun];
    // three-quarters behind the gun, looking out along the line of fire: the gun, and the arc climbing
    // toward the mountain (the watch camera lifts its target 4 m)
    return { at: new THREE.Vector3(g.x + Math.sin(o.aim.yaw) * 14, this.terrain.height(g.x, g.z) + 1, g.z + Math.cos(o.aim.yaw) * 14), yaw: o.aim.yaw + Math.PI - 0.55, pitch: 0.1, dist: 24 };
  }

  /** The HUD for control and rescue: the gun sight, the transceiver, the route on the task card. */
  private updateOpsHud() {
    const o = this.ops;
    if (o.aim) {
      const a = o.aim;
      const pts = o.trajectory(a.gun, a.yaw, a.elev, a.charge);
      const end = pts[pts.length - 1];
      const g = GUNS[a.gun];
      const zs = a.zoneId ? o.day.zones.find((q) => q.id === a.zoneId)! : null;
      const zz = a.zoneId ? ZONES.find((q) => q.id === a.zoneId)! : null;
      const safe = zz ? o.inPath(zz) === 0 && o.day.runsClosed : o.day.runsClosed;
      this.hud.setAim({ gun: g.label, charge: a.charge, elev: a.elev, range: Math.hypot(end.x - g.x, end.z - g.z), target: zz ? zz.name : null, status: zs ? shotRead(zs, a.charge) : 'Stick: turn and raise', safe });
    } else this.hud.setAim(null);
    if (o.struggle) this.hud.setBeacon({ stage: 'signal', distance: 0, turn: null, odds: 1, minutes: 0, left: 0, air: o.struggle.air });
    else {
      const b = this.mode === 'foot' && o.onDebris() ? o.beacon() : null;
      if (b) {
        const heading = this.cam.yaw;
        // the arrow on screen: the bearing relative to where the camera looks (north-up bearing, + clockwise)
        const turn = b.bearing === null ? null : b.bearing + heading;
        this.hud.setBeacon({ stage: b.stage, distance: b.distance, turn, odds: b.odds, minutes: b.minutes, left: b.left });
      } else this.hud.setBeacon(null);
    }
    // at a gun the chips are the charge and the way out
    if (o.aim) this.hud.setChips({ off: 'Leave', skis: this.chargeChip(o.aim.charge), charge: true, koda: null, bark: false });
  }

  private chargeChip = (charge: number) => (charge >= 3 ? `Heavy (${heavyLeft(this.ops.day)})` : CHARGE_LABEL[charge]);

  /** The Tannberg side of the valley's map (north-west corner, width and height, m), drawn once for the control route */
  private static readonly ROUTE_VIEW = { x: 340, z: -420, w: 460, h: 620 };
  private routeTopo: HTMLCanvasElement | null = null;
  private routeDrawing = false;
  private onRouteTopo: (() => void) | null = null;

  /**
   * The control route's map: that side of the valley with today's start zones and the guns on it. The relief
   * goes in under the marks as soon as it is drawn (it is prepared soon after the game starts).
   */
  private routeMap(): HTMLCanvasElement {
    const { x: X0, z: Z0, w: W, h: H } = Game.ROUTE_VIEW;
    /** canvas px to a metre: sharp on a phone's screen */
    const K = 2;
    const cv = document.createElement('canvas');
    cv.width = W * K;
    cv.height = H * K;
    cv.className = 'routemap';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Map of the start zones above the Tannberg run and the town');
    const g = cv.getContext('2d');
    if (!g) return cv;
    const names: (MapLabel & { text: string; ink: string })[] = [];
    const marks: MapBox[] = [];
    // the sheet shrinks to a phone's width: its lettering grows to match, so a name stays 12 px or more
    const px = 13 * Math.min(1.45, Math.max(1, W / (window.innerWidth - 72)));
    const font = `600 ${px}px Jost, sans-serif`;
    g.font = font;
    const name = (text: string, x: number, y: number, gap: number, ink = '#2a2520') => {
      const w = g.measureText(text).width + 6;
      const u = gap + w / 2;
      names.push({ text, ink, w, h: px + 3, at: [{ x: x + u, y }, { x: x - u, y }, { x, y: y + gap + px * 0.7 }, { x, y: y - gap - px * 0.7 }] });
      marks.push({ x: x - gap, y: y - gap, w: gap * 2, h: gap * 2 });
    };
    for (const z of ZONES) name(`${z.id} ${z.name}`, z.x - X0, z.z - Z0, z.r * 1.3);
    // a gun off the sheet stands at its edge
    const guns = Object.entries(GUNS).map(([id, at]) => ({ id, x: at.x - X0, y: Math.min(at.z - Z0, H - 12), off: at.z - Z0 > H }));
    for (const s of guns) name(s.id === 'howitzer' ? 'Howitzer' : 'Avalauncher', s.x, s.y, 7, '#4a2330');
    const spots = placeLabels(names, marks, { w: W, h: H });
    const draw = () => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#ece8dc';
      g.fillRect(0, 0, cv.width, cv.height);
      if (this.routeTopo) g.drawImage(this.routeTopo, 0, 0, H * K, H * K);
      g.setTransform(K, 0, 0, K, 0, 0);
      for (const z of ZONES) {
        const st = this.ops.day.zones.find((q) => q.id === z.id)!;
        g.fillStyle = st.done ? 'rgba(63,154,98,0.55)' : zoneLoaded(st) ? 'rgba(212,66,47,0.55)' : 'rgba(224,176,66,0.5)';
        g.beginPath();
        g.arc(z.x - X0, z.z - Z0, z.r * 1.3, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#4a2330';
      for (const s of guns) {
        g.beginPath();
        // a square where it stands; an arrow pointing on down the valley when that is off the sheet
        if (s.off) for (const [dx, dy] of [[-6, -4], [6, -4], [0, 6]]) g.lineTo(s.x + dx, s.y + dy);
        else g.rect(s.x - 5, s.y - 5, 10, 10);
        g.fill();
      }
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(247,240,227,0.85)';
      names.forEach((n, i) => {
        const at = n.at[spots[i]];
        g.strokeText(n.text, at.x, at.y);
        g.fillStyle = n.ink;
        g.fillText(n.text, at.x, at.y);
      });
    };
    draw();
    this.onRouteTopo = draw;
    this.drawRouteTopo();
    return cv;
  }

  /** The route map's relief, a few milliseconds at a time; whoever is waiting for it (onRouteTopo) is told. */
  private drawRouteTopo() {
    if (this.routeDrawing) return;
    this.routeDrawing = true;
    const { x, z, h } = Game.ROUTE_VIEW;
    const job = topoJob(this.terrain, h * 1.5, { x, z, span: h });
    const more = () => {
      if (!job.step(8)) return void setTimeout(more, 16);
      this.routeTopo = job.canvas;
      this.onRouteTopo?.();
    };
    more();
  }

  /** The control route board: the start zones on the map, today's loading, the tool for each, the runs. */
  private openRoute() {
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    const o = this.ops;
    const body = this.panels.sheet('Control route');
    const cv = this.routeMap();
    const rows = ZONES.map((z) => {
      const st = o.day.zones.find((q) => q.id === z.id)!;
      const state = st.done ? (st.natural ? 'Ran naturally' : `Done: ${st.result === 'full' ? (st.buried ? 'down, across the run' : 'brought down') : st.result === 'sluff' ? 'sluff' : 'no result, stable'}`) : `${LOAD_LABEL(st.load)}${hanging(st) ? ', cracked' : ''}`;
      return `<tr class="${st.done ? 'done' : zoneLoaded(st) ? 'hot' : ''}"><td><b>${z.id}</b> ${z.name}</td><td>${state}</td><td>${z.methods.map((m) => METHOD_LABEL[m]).join(' or ')}</td><td>${z.below}</td></tr>`;
    }).join('');
    const left = o.day.zones.filter(zoneLoaded).length;
    body.innerHTML = `<div class="dangerline"><div class="lvl d${o.day.danger}">${o.day.danger}</div><div><div class="label">Avalanche danger</div>${DANGER_LABEL[o.day.danger]}</div></div><p class="aside">Close the runs, clear the paths, then work the loaded zones. Open the runs when it is safe: anything loaded you leave can run on its own later.</p>${o.gear.maxCharge >= 3 ? `<p>Heavy charges in the magazine: <b>${heavyLeft(o.day)}</b>. One breaks a heavily loaded slope where a standard takes two, but the snow runs a long way: look at what is below.</p>` : ''}<div class="routewrap"></div><table class="route"><tr><th>Zone</th><th>Today</th><th>Tool</th><th>Below</th></tr>${rows}</table><p>${o.day.opened ? 'The runs are open.' : `The runs are closed. ${left} loaded zone${left === 1 ? '' : 's'} left.`} Score today: ${o.day.score}.</p><div class="row"><button class="btn red" data-a="go">${o.routeOn ? 'Back to the route' : 'Start the route'}</button><button class="btn ghost" data-a="open" ${o.day.opened ? 'disabled' : ''}>Open the runs</button></div>`;
    body.querySelector('.routewrap')!.appendChild(cv);
    (body.querySelector('[data-a=go]') as HTMLElement).onclick = () => {
      if (!o.routeOn) o.startRoute();
      this.panels.close();
    };
    (body.querySelector('[data-a=open]') as HTMLElement).onclick = () => {
      const r = openRuns(o.day);
      this.hud.radio('Snow safety', r.left.length ? `Runs open. You left ${r.left.join(', ')} loaded: keep an eye on it.` : `Runs open, and every loaded zone is down. +${r.points}.`, 5);
      o.routeOn = false;
      this.save();
      this.panels.close();
    };
  }

  /** Koda's personality: leaping out, cheering a big trick, checking on you after a wipeout, greeting you at HQ, the odd hare. */
  private hare: { m: THREE.Group; x: number; z: number; vx: number; vz: number; t: number } | null = null;
  private updateKodaLife(dt: number) {
    const d = this.dog;
    const pos = this.pos2();
    this.barkT = Math.max(0, this.barkT - dt);
    // checking on you after a wipeout
    if (this.kodaCheckT > 0) {
      this.kodaCheckT -= dt;
      if (d.mode === 'follow' || d.mode === 'work') {
        d.mode = 'work';
        const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
        if (dist > 1.4) {
          const k = Math.min(1, (12 * dt) / dist);
          d.x += (pos.x - d.x) * k;
          d.z += (pos.z - d.z) * k;
          d.stride += 12 * dt;
          d.yaw = Math.atan2(-(pos.x - d.x), -(pos.z - d.z));
          d.anim = 'run';
        } else d.anim = 'sniff';
      }
      if (this.kodaCheckT <= 0 && d.mode === 'work' && !this.ops.search) {
        d.mode = 'follow';
        d.happy = 1.5;
      }
    }
    // home to Patrol HQ after a while away: a happy greeting
    const atHq = this.lastDistrict === 'hq';
    if (!atHq) this.awayFromHq += dt;
    else {
      if (this.awayFromHq > 60 && d.mode === 'follow' && this.mode === 'foot') {
        d.happy = 2.5;
        this.audio.bark(this.dogDist());
        this.hud.toast('Koda is glad to be home', 'good', 2);
      }
      this.awayFromHq = 0;
    }
    // a hare across the snow while you stand about: off he goes, and back again
    if (!this.hare && d.mode === 'follow' && this.mode === 'foot' && d.still > 8 && this.indoors < 0.2 && Math.random() < dt * 0.02) {
      const a = Math.random() * Math.PI * 2;
      const m = hareMesh();
      this.hare = { m, x: d.x + Math.cos(a) * 12, z: d.z + Math.sin(a) * 12, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, t: 4 };
      this.rig.scene.add(m);
      d.mode = 'work';
      this.audio.bark(this.dogDist());
    }
    if (this.hare) {
      const h = this.hare;
      h.t -= dt;
      h.x += h.vx * dt;
      h.z += h.vz * dt;
      h.m.position.set(h.x, this.terrain.height(h.x, h.z) + Math.abs(Math.sin(h.t * 9)) * 0.35, h.z);
      h.m.rotation.y = Math.atan2(h.vx, h.vz);
      const dx = h.x - d.x;
      const dz = h.z - d.z;
      const l = Math.hypot(dx, dz) || 1;
      d.x += (dx / l) * 9 * dt;
      d.z += (dz / l) * 9 * dt;
      d.stride += 9 * dt;
      d.yaw = Math.atan2(-dx, -dz);
      d.anim = 'run';
      if (h.t <= 0) {
        this.rig.scene.remove(h.m);
        this.hare = null;
        d.mode = 'follow';
      }
    }
  }
  private readonly qa = new THREE.Quaternion();
  private readonly qb = new THREE.Quaternion();
  private readonly tmpAxis = new THREE.Vector3();
  private readonly tmpAxis2 = new THREE.Vector3();

  /** What is under the helicopter: a marked LZ, flat enough snow, or too steep to set down on. */
  private landingBelow(): 'lz' | 'flat' | 'steep' {
    const h = this.heli;
    if (LZS.some((l) => (l.rank ?? 0) <= rank(this.p) && Math.hypot(h.x - l.x, h.z - l.z) < l.r)) return 'lz';
    return this.terrain.slope(h.x, h.z) < 0.21 ? 'flat' : 'steep';
  }

  /** A trick event on skis: callouts, sound, haptics, the landing's push or tumble. */
  private onTrick(ev: ReturnType<typeof stepTricks>[number], s: Glider) {
    const v = this.p.settings.vibrate;
    if (ev.type === 'start') {
      this.audio.whoosh();
      buzz(v, BUZZ.air);
    } else if (ev.type === 'trick' && ev.trick) {
      const n = this.tricks.tricks.length;
      this.hud.trickPop(ev.trick.name, n > 1 ? `Combo x${n}` : '', 'trick', 0.9);
    } else if (ev.type === 'land') {
      if (ev.landing === 'clean') {
        if (ev.points) {
          const fx = -Math.sin(s.yaw);
          const fz = -Math.cos(s.yaw);
          s.vx += fx * (ev.boost ?? 0);
          s.vz += fz * (ev.boost ?? 0);
          // the jump called by its name (Cork 720 Mute), the way it would be on the hill
          this.hud.trickPop(ev.name || 'Stomped it', `${ev.name ? 'Stomped · ' : ''}+${ev.points}${ev.combo! > 1 ? ` · combo x${ev.combo}` : ''} · boost`, 'clean', 1.8);
          this.audio.stomp(ev.combo ?? 1);
          buzz(v, BUZZ.trick);
          this.p.trickBest = Math.max(this.p.trickBest, ev.points);
          // a big one: Koda cheers it
          if (ev.points >= 600 && Math.hypot(this.dog.x - s.x, this.dog.z - s.z) < 60) {
            this.audio.bark(this.dogDist());
            this.dog.happy = 1.5;
          }
          this.p.trickPoints += ev.points;
        } else if (s.flew >= 0.8 && !this.flatHop(s)) this.cleanLanding(s);
      } else if (ev.landing === 'stumble') {
        s.vx *= 0.6;
        s.vz *= 0.6;
        this.hud.trickPop('Stumble', `${Math.round(ev.off ?? 0)}° off`, 'bad', 1.1);
        this.cam.kick(0.35);
        buzz(v, BUZZ.landing);
      } else this.wipeout(s);
    } else if (ev.type === 'butter' && ev.trick) {
      this.hud.trickPop(ev.trick.name, `+${ev.points}`, 'clean', 1.3);
      this.audio.stomp(1);
      buzz(v, BUZZ.air);
      this.p.trickPoints += ev.points ?? 0;
    } else if (ev.type === 'styleFull') {
      this.hud.trickPop('Style x2', 'Double points, a little extra speed', 'hot', 1.8);
      this.audio.reward();
      buzz(v, BUZZ.trick);
    }
  }

  /** Down in the snow: a tumble you are up from in about a second. */
  private wipeout(s: Glider) {
    this.tricks.last = 'wipeout';
    this.tricks.recoverT = TRICK.wipeoutSecs;
    this.hud.trickPop('Wipeout', 'Up you get', 'bad', 1.2);
    // Koda runs over to check on you
    if (this.dog.mode === 'follow') this.kodaCheckT = 3;
    this.audio.crash();
    this.cam.kick(0.9);
    buzz(this.p.settings.vibrate, BUZZ.crash);
    this.spray.burst(s, 1);
  }

  /**
   * The pop: JUMP let go. Off the snow it springs you up from the slope you are on; just past a lip it adds
   * to the lip's throw. A puff of snow, a scuff and a tick under the thumb.
   */
  private popSkis(s: Glider, vy: number, charge: number, lip: boolean) {
    this.field.pops++;
    if (lip) s.vy += vy;
    else {
      // the slope's own rise or fall under the skis carries into the jump (bounded: rough snow is noisy)
      s.vy = Math.max(-12, Math.min(6, s.vy)) + vy;
      s.airborne = true;
      s.air = 0;
      this.hopFrom = s.y;
    }
    this.extendT = 0.14;
    this.audio.pop(charge);
    buzz(this.p.settings.vibrate, BUZZ.air);
    this.particles.powder(s.x, s.y + 0.15, s.z, 4 + Math.round(charge * 6), 1.2 + charge, 1.4, s.vx * 0.2, s.vz * 0.2, 0.6, FX_KIND.powder);
    this.tracks.lift('ski-l');
    this.tracks.lift('ski-r');
  }

  /** a landing from a pop on the flat that came down about where it left: a hop, not a jump to call out */
  private flatHop(s: Glider) {
    return this.hopFrom !== null && this.hopFrom - s.y < 1.5;
  }

  /** Start riding a chairlift, or the rope tow (null) (on skis: they go on if you are on foot). */
  private startRide(lift: Lift | null) {
    if (this.mode === 'foot') this.toggleSkis(true);
    if (this.mode !== 'skis') return;
    // fast-forwarded: each chair takes its own few seconds, the tow 5
    this.ride = { lift, towers: lift ? liftTowers(this.terrain, lift) : [], t: 0, dur: lift ? lift.secs * (this.mountain.lift === 'wind' && lift.id === 'tannberg' ? 1.6 : 1) : 5 };
    this.runClock.course = null;
    this.ski = newSki();
    this.audio.click();
    this.hud.toast(!lift ? 'Rope tow to the top of the park' : this.mountain.lift === 'wind' && lift.id === 'tannberg' ? 'Wind hold: they are running it slowly, for you' : lift.toast, '', 2);
    this.tricks.recoverT = 0;
    this.jump = newJump();
  }

  private stepRide(dt: number) {
    const r = this.ride!;
    const s = this.skis;
    r.t += dt;
    const k = Math.min(1, r.t / r.dur);
    const e = k * k * (3 - 2 * k);
    const a = r.lift ? { x: r.lift.from[0], z: r.lift.from[1] } : ROPE_TOW.from;
    const b = r.lift ? { x: r.lift.to[0], z: r.lift.to[1] } : ROPE_TOW.to;
    s.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    if (r.lift) {
      // in the chair, under the cable's uphill side: the lift runs at your pace while you are on it
      const c = cableAt(r.towers, e);
      s.x = c.x - Math.cos(s.yaw) * 1.5;
      s.z = c.z + Math.sin(s.yaw) * 1.5;
      s.y = Math.max(c.y - CHAIR_SEAT, this.terrain.height(s.x, s.z));
      this.world.carry = { id: r.lift.id, f: e };
    } else {
      s.x = a.x + (b.x - a.x) * e;
      s.z = a.z + (b.z - a.z) * e;
      s.y = this.terrain.height(s.x, s.z);
    }
    s.vx = s.vy = s.vz = 0;
    s.airborne = false;
    if (k >= 1 || (this.input.pressed('btn:action') && r.t > 1.5)) {
      // off at the top, a few metres on, facing down
      const top = r.lift ? r.lift.off : { x: b.x - 6, z: b.z + 4, yaw: Math.PI };
      s.x = top.x;
      s.z = top.z;
      s.y = this.terrain.height(top.x, top.z);
      s.yaw = top.yaw;
      this.ride = this.world.carry = null;
      this.cam.snapBehind(s.yaw);
      // Koda was waiting at the bottom: he catches up
      this.dog.x = s.x + 2;
      this.dog.z = s.z + 1.5;
      this.audio.click();
    }
  }

  /** The clock on the runs: started, a split against your best, and the time at the bottom. */
  private onRun(ev: ClockEvent) {
    const best = this.p.runs[ev.course.id];
    const club = ev.course.id === 'piste' && this.p.course?.best ? this.p.course : null;
    if (ev.type === 'start') {
      this.gatesHit.clear();
      this.hud.trickPop(ev.course.name, club && !club.won ? `${club.who} did it in ${runTime(club.best!)}` : best ? `Best ${runTime(best.t)}` : 'The clock is running', 'trick', 1.6);
      this.audio.click();
      return;
    }
    if (ev.type === 'split') {
      const d = best ? ev.split - best.split : 0;
      this.hud.trickPop(best ? `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}` : runTime(ev.split), best ? (d <= 0 ? 'Ahead of your best' : 'Behind your best') : 'Halfway', !best || d <= 0 ? 'clean' : 'trick', 1.4);
      return;
    }
    const record = !best || ev.t < best.t;
    if (record) this.p.runs[ev.course.id] = { t: ev.t, split: ev.split };
    this.hud.trickPop(runTime(ev.t), `${record ? (best ? `New best by ${(best.t - ev.t).toFixed(2)} s` : ev.course.name) : `${(ev.t - best.t).toFixed(2)} s off your best`} · top ${Math.round(ev.top * 3.6)} km/h`, record ? 'hot' : 'clean', 4);
    if (record) this.audio.reward();
    else this.audio.stomp(1);
    buzz(this.p.settings.vibrate, BUZZ.trick);
    if (club && !club.won) this.raceClub(ev.t, club);
    this.save();
  }

  /** You, down your own course, against the club's best: for a coffee. */
  private raceClub(t: number, club: NonNullable<Profile['course']>) {
    const missed = club.gates.length - this.gatesHit.size;
    if (missed > 0) this.hud.radio('Tannberg race club', `${runTime(t)}, and ${missed === 1 ? 'a gate' : `${missed} gates`} missed. You set them, patrol. Does not count.`, 4);
    else if (t < club.best!) {
      club.won = true;
      this.p.funds += COFFEE.funds;
      this.p.rep += COFFEE.rep;
      this.hud.radio('Tannberg race club', `${runTime(t)}! ${club.who} is staring at the clock. Patrol takes the coffee.`, 5);
      this.hud.toast(`The coffee is yours: +${COFFEE.funds} funds, +${COFFEE.rep} reputation`, 'good', 3);
      this.audio.reward();
    } else this.hud.radio('Tannberg race club', `${runTime(t)}. ${(t - club.best!).toFixed(2)} off ${club.who}. Not bad in patrol boots.`, 4);
  }

  private raceHeld = false;
  /** The course you set: its gates on the run for the day, and the club coming down it. */
  private updateRace(dt: number) {
    const p = this.p;
    if (p.course && p.course.day !== p.weather.day) p.course = null;
    const c = p.course;
    if ((c?.gates.length ?? 0) !== this.raceDay.gates.length) this.raceDay.setGates(c?.gates ?? []);
    if (!c) return;
    const rd = this.raceDay;
    // the last gate is in: the club was only waiting for that (or was cut short last time you played)
    const shut = this.mountain.run;
    const ready = (shut === null || shut === 'race') && this.mountain.lift === null;
    if (c.raced && !c.best && !rd.race && !ready && !this.raceHeld) {
      this.raceHeld = true;
      this.hud.radio('Tannberg race club', shut === 'snow' ? 'We are not racing through that. The cat first, then us. The gates it took, we will stand back up.' : shut === 'rope' ? 'Run is roped, so we wait. Nobody minds. There is soup.' : this.mountain.lift === 'stopped' ? 'Nobody can get up to the start until that chair turns. We will wait.' : 'Not in this. The start hut is warm and somebody brought cards.', 4.5);
      tell(p.patrolDay, 'The race waited, and nobody complained.');
    }
    if (c.raced && !c.best && !rd.race && ready) this.raceHeld = false;
    if (c.raced && !c.best && !rd.race && ready) rd.start(c.day * 7 + c.gates.length, this.personModel, !!p.completed.intro, this.rig.quality.tier === 'low');
    const pos = this.pos2();
    const club = 'Tannberg race club';
    for (const e of rd.update(dt, this.solid, pos, this.mode !== 'heli', this.rig.quality.tier === 'low' ? 0.35 : 0.8)) {
      const r = e.r;
      if (e.type === 'off') {
        if (r.kid) this.hud.radio(club, 'Course is open. Mia is forerunning, she has been asking all week. Be nice.', 4);
        else if (r.name === 'Ingrid') this.hud.radio(club, 'Ingrid on course.', 2);
        continue;
      }
      const lead = rd.race!.leader();
      if (r.kid) this.hud.radio('Mia', 'I did all of them! Did you see? Did Koda see?', 3.5);
      else if (rd.race!.racers.some((q) => q.state !== 'down')) this.hud.radio(club, `${r.name}, ${runTime(r.t)}.${lead === r ? ' Quickest so far.' : ''}`, 2.6);
      else {
        c.best = lead!.t;
        c.who = lead!.name;
        this.hud.radio(club, `${lead!.name} has it in ${runTime(lead!.t)}. Fair course, patrol. It stays up all day if you fancy the coffee yourself.`, 6);
        this.save();
      }
    }
  }

  private gradeDim = false;
  /** the lens grade closes in at night and in heavy weather */
  private grade() {
    const dim = this.rig.night > 0.55 || this.cond.fog > 0.6;
    if (dim === this.gradeDim) return;
    this.gradeDim = dim;
    document.getElementById('grade')?.classList.toggle('dim', dim);
  }

  private placeWalker(x: number, z: number, yaw: number) {
    const r = this.solid.resolve(x, z, 0.5);
    this.walker.x = r.x;
    this.walker.z = r.z;
    this.walker.y = this.terrain.height(r.x, r.z);
    this.walker.yaw = yaw;
    this.walker.vx = this.walker.vz = 0;
  }

  /** The chip beside the action button (and Q): the charge while you are laying a gun or about to throw one, the skis otherwise. */
  private skisOrCharge() {
    if (this.ops.aim) this.ops.cycleCharge();
    else if (this.handChoice()) this.ops.cycleHand();
    else this.toggleSkis();
  }

  /** On foot above a loaded slope with a hand charge ready and a heavy one to choose. */
  private handChoice(): Zone | null {
    if (this.mode !== 'foot' || !this.ops.canHeavy) return null;
    const z = this.ops.handZone();
    return z && zoneLoaded(this.ops.day.zones.find((q) => q.id === z.id)!) ? z : null;
  }

  private toggleSkis(silent = false) {
    if (this.mode === 'foot') {
      if (inLodge(this.walker.x, this.walker.z) || inGarage(this.walker.x, this.walker.z)) {
        this.hud.toast('Not indoors', 'warn');
        return;
      }
      this.skis = newGlider(this.walker.x, this.walker.z, this.walker.yaw, this.terrain);
      this.ski = newSki();
      this.runClock.course = null;
      this.snowUp.set(0, 1, 0);
      // a fresh start: no crouch carried over from the last time the skis were on
      this.jump = newJump();
      this.hopFrom = null;
      this.mode = 'skis';
      this.cam.setMode('skis');
      this.player.setSkis(true);
      this.tracks.lift('ski-l');
      this.tracks.lift('ski-r');
      if (!silent) this.audio.click();
    } else if (this.mode === 'skis') {
      this.placeWalker(this.skis.x, this.skis.z, this.skis.yaw);
      this.mode = 'foot';
      this.cam.setMode('foot');
      this.player.setSkis(false);
      this.audio.click();
    }
  }

  private kodaCommand() {
    const d = this.dog;
    if (this.ops.onDebris() && d.mode !== 'work') {
      this.ops.sendKoda();
      this.audio.click();
      return;
    }
    if (d.mode === 'work') {
      this.hud.toast('Koda is working');
      return;
    }
    if (d.mode === 'track') {
      this.hud.toast('Koda is on the scent');
      return;
    }
    if (d.mode === 'stay') {
      d.mode = 'follow';
      this.hud.toast('Koda: heel');
    } else if (this.mode === 'foot' || this.mode === 'skis') {
      d.mode = 'stay';
      this.hud.toast('Koda: stay');
    }
    this.audio.click();
  }

  // ------------------------------------------------------------------ the frame

  private frame() {
    const now = performance.now();
    // wall-clock, uncapped, for the stats readout (the simulation's steps below are capped)
    const frameMs = now - this.last;
    this.realDt = Math.min(0.25, (now - this.last) / 1000);
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.fps += (1 / Math.max(dt, 1e-3) - this.fps) * 0.05;
    // hit-stop: the world's clock slows for a beat on the biggest moments (sound and HUD stay real-time)
    if (this.slowT > 0) {
      // a near miss: the world runs at a third for a beat
      this.slowT -= this.realDt;
      dt *= 0.33;
    }
    if (this.hitStop.running) {
      dt *= this.hitStop.step(this.realDt);
      if (this.feelTrace.length < 120) this.feelTrace.push({ wall: this.realDt, world: dt });
      this.feelTail = 6;
    } else if (this.feelTail > 0) {
      // a few frames after the stop, so the record shows the recovery even where the whole stop fits
      // in one or two slow frames
      this.feelTail--;
      if (this.feelTrace.length < 120) this.feelTrace.push({ wall: this.realDt, world: dt });
    }
    this.time += dt;
    shared.time.value = this.time;
    if (this.state === 'title') this.titleFrame(dt);
    else if (!this.panels.open) this.playFrame(dt);
    else this.idleFrame(dt);
    // Behind a panel the valley only needs to look alive: drawing it about eight times a second leaves
    // the phone's GPU and main thread to the panel (a map being pinched stays smooth), and the render
    // scale is left alone rather than dropped for frames that were never rendered.
    // On a device where a frame is expensive it is drawn less often still (up to a second apart), so
    // the main thread stays free for the fingers on the panel.
    if (this.bench && this.bench.t0 > 0 && !this.bench.done && this.panels.open) this.bench.interrupted = true;
    if (this.state !== 'title' && this.panels.open && now - this.lastBehind < Math.min(1000, Math.max(120, this.renderMs * 10))) {
      this.stats?.frame(frameMs, { renderer: this.rig.renderer, tier: this.rig.quality.preset, scale: this.rig.renderScale });
      this.input.endFrame();
      return;
    }
    this.lastBehind = now;
    if (!this.panels.open) {
      this.rig.adapt(this.realDt);
      // Auto judges Full on play frames only (not the title, panels or a benchmark run it would skew)
      if (this.auto && this.state === 'play' && !this.bench) {
        const next = this.auto.sample(frameMs, this.rig.renderScale);
        if (next) this.rig.setQuality(presetQuality(next, window.devicePixelRatio || 1));
      }
    } else this.auto?.reset();
    this.forest.update(this.rig.camera.position);
    const r0 = performance.now();
    this.rig.render();
    this.renderMs += (performance.now() - r0 - this.renderMs) * 0.2;
    this.stats?.frame(frameMs, { renderer: this.rig.renderer, tier: this.rig.quality.preset, scale: this.rig.renderScale });
    this.benchSample(now, frameMs);
    this.input.endFrame();
  }

  private titleFrame(dt: number) {
    // a symmetrical, one-point view of the lodge front, square on, with a slow push in and out
    const c = this.rig.camera;
    const push = 0.5 - 0.5 * Math.cos(this.time * 0.06);
    const front = LODGE.x + LODGE.w / 2;
    // (a wide screen comes in closer, so the lodge and the two of them fill the middle of it; a phone on
    // its side steps to the left, still square on, so the lodge stands clear of the name: style.css)
    const wide = c.aspect > 1;
    const z = LODGE.z + (wide && window.innerHeight <= 520 ? 9 : 0);
    c.position.set(front + (wide ? 21 : 29) - push * (wide ? 3.5 : 7), this.station.y + 2.7 + push * 0.5, z);
    c.lookAt(front - 2, this.station.y + (wide ? 4 : 3.4), z);
    this.cond = conditions(this.p.weather);
    this.rig.setConditions(this.cond);
    this.grade();
    this.rig.focus(this.tmp2.set(HQ.x, this.station.y, HQ.z), 70);
    this.station.update(dt, this.rig.night);
    this.world.update(dt, this.rig.night, this.cond.wind);
    this.kitView.update(dt, this.rig.night);
    this.lamps.update(dt, this.rig.night, null);
    this.placeActors(dt, true);
    this.dogMesh.animate('sit', 0, dt);
    this.smoke(dt);
    this.particles.update(dt, this.rig.fog, this.pixelScale());
    this.snowfall.update(dt, c.position, this.cond.snow, this.cond.wind * 4, this.cond.wind);
    this.updateVeil(dt, this.cond.snow, this.cond.wind);
  }

  /** While a panel is open: the world holds still, the fire still flickers. */
  private idleFrame(dt: number) {
    this.input.frame();
    // the keys that open a panel also close it
    if (this.input.pressed('Escape') || (this.panels.kind === 'map' && (this.input.pressed('KeyM') || this.input.pressed('Tab')))) this.panels.close();
    this.station.update(dt, this.rig.night);
    this.hud.update(Math.max(dt, this.realDt));
    this.audio.update(dt, { engine: 0, speed: 0, rotor: this.mode === 'heli' ? this.heli.rotor * 0.5 : 0, hiss: 0, wind: this.cond.wind, rumble: 0, fire: this.indoors, outdoors: 1 - this.indoors, day: 1 - this.rig.night, talking: this.hud.talking });
  }

  private pixelScale() {
    return (window.innerHeight * this.rig.renderer.getPixelRatio()) / (2 * Math.tan((this.rig.camera.fov * Math.PI) / 360));
  }

  private playFrame(dt: number) {
    const p = this.p;
    // on skis Space is the jump; anywhere else it acts
    this.input.spaceJumps = this.mode === 'skis' && !this.ride;
    const { look } = this.input.frame();
    if (this.bench) this.benchDrive();
    else {
      this.cam.look(look.x, look.y, p.settings.look, p.settings.invertY);
      if (Math.abs(look.x) + Math.abs(look.y) > 2) this.coachLooked = true;
    }
    if (this.find) {
      // the find holds for a few seconds; moving, looking or acting takes the camera back
      this.find.t += this.realDt;
      const mv = this.input.move;
      const touched = Math.hypot(mv.x, mv.y) > 0.3 || Math.abs(look.x) + Math.abs(look.y) > 2 || this.input.pressed('btn:action') || this.input.pressed('KeyE') || this.input.pressed('Space');
      if (this.find.t > FIND_SECONDS || (this.find.t > FIND_GRACE && touched)) this.endFind();
    }
    if (this.look) {
      // a held view (Koda by the fire, the wall by the door): it is over in its own time, or as soon as you move
      this.look.t += this.realDt;
      const push = Math.hypot(this.input.move.x, this.input.move.y) > 0.3;
      if (!push) this.look.held = false;
      if (this.look.t > this.look.secs || (this.look.t > FIND_GRACE && !this.callIn && ((push && !this.look.held) || Math.abs(look.x) + Math.abs(look.y) > 2))) this.endLook();
    }
    if (this.callIn > 0) {
      this.callIn = Math.max(0, this.callIn - this.realDt);
      if (!this.callIn) this.firstCall();
    }
    if (this.later && !this.panels.open) {
      // the world's clock, like the walk itself: on a slow frame rate a wall-clock timer ran ahead and
      // opened the card (pausing the world) with the patient still in the street
      this.later.cap -= dt;
      if (!this.patientExit) this.later.t -= dt;
      if (this.later.t <= 0 || this.later.cap <= 0) {
        const run = this.later.run;
        this.later = null;
        run();
      }
    }
    if (!this.bench) this.playKeys();
    if (this.panels.open) return;

    // weather and the clock
    const minute0 = p.weather.minute;
    tickWeather(p.weather, dt);
    this.cond = conditions(p.weather);
    p.played += dt;

    this.moveActors(dt);
    this.updateDog(dt);
    if (!this.bench) this.updateMission(dt);
    this.updateAvalanche(dt);
    this.updateInteractions(dt);
    if (!this.bench) {
      this.updateWall();
      this.updateBadges();
      this.updateEvents(dt);
    }
    {
      const mv = this.input.move;
      const mash = this.input.pressed('btn:action') || this.input.pressed('KeyE') || this.input.pressed('Space');
      this.ops.update(dt, this.realDt, { x: this.ops.aim ? mv.x : 0, y: this.ops.aim ? mv.y : 0, mash });
      this.updateKodaLife(dt);
      if (!this.bench) {
        this.mountain.update(dt, p.weather.minute - minute0);
        this.updatePatrolDay(dt);
      }
    }
    if (!this.bench) {
      this.updateRace(dt);
      this.updateJourney(dt);
    }
    this.playView(dt);
  }

  /**
   * The rides between jobs: one small moment every 25-40 s of riding (an elk across the road, a raven,
   * Koda howling back at the wind, chatter, a landmark as you crest), never while the game is asking
   * something of you. journey.ts decides when and which; journeyStage.ts stages it.
   */
  private updateJourney(dt: number) {
    const s = this.sled;
    const rider: Rider = this.mode === 'sled' ? { x: s.x, y: s.y, z: s.z, heading: s.yaw, speed: glideSpeed(s) } : { ...this.pos2(), y: this.focusPos().y, heading: this.headingNow(), speed: 0 };
    const active = this.p.active;
    const ctx: StageContext = {
      wind: this.cond.wind,
      night: this.rig.night,
      rescue: !!active && (active.id === 'intro' || active.id === 'skier' || active.id === 'pepper'),
      radioFree: !this.hud.talking,
      kodaAboard: this.dog.mode === 'ride' && this.mode === 'sled',
      lowTier: this.rig.quality.tier === 'low',
      reducedMotion: this.cam.reduced,
      chatter: null,
    };
    const busy =
      this.hud.asking ||
      (this.lastActId !== null && this.lastActId !== 'pet') ||
      this.watching > 0 ||
      !!this.find ||
      !!this.look ||
      this.hitStop.running ||
      this.slowT > 0 ||
      (this.pack.fired && !this.pack.done) ||
      !!this.ops.burial ||
      !!this.ops.search ||
      !!this.later;
    const beat = stepJourney(this.journey, {
      dt,
      onSled: this.mode === 'sled' && !this.qaView && this.indoors < 0.5,
      busy,
      x: rider.x,
      z: rider.z,
      heading: rider.heading,
      speed: rider.speed,
      can: (k) => {
        if (k === 'radio' && !ctx.chatter) {
          const w = this.p.weather.kind ?? null;
          ctx.chatter = chatterLine({ mission: active?.id ?? null, weather: w, night: this.rig.night > 0.5, windy: this.cond.wind > 0.35, done: Object.keys(this.p.completed) }, this.heard, Math.random());
        }
        return this.moments.can(k, rider, ctx);
      },
    });
    if (busy) this.moments.hush();
    if (beat) {
      this.journeyLog.push({ t: +this.p.played.toFixed(2), kind: beat.kind === 'landmark' ? `landmark:${beat.landmark.id}` : beat.kind, busy, x: Math.round(rider.x), z: Math.round(rider.z) });
      if (beat.kind === 'radio' && ctx.chatter) {
        this.heard.push(ctx.chatter.text);
        if (this.heard.length > 8) this.heard.shift();
      }
      this.moments.start(beat, rider, ctx);
    }
    const out = this.moments.update(dt, rider, ctx);
    this.cam.lean = this.mode === 'sled' ? out.lean : 0;
    this.cam.raise = this.mode === 'sled' ? out.raise : 0;
    this.kodaGaze = out.gaze;
  }

  /** QA: stage a journey moment now, where you are (as if the director had drawn it). */
  private cueMoment(kind: string): boolean {
    const s = this.sled;
    const rider: Rider = { x: s.x, y: s.y, z: s.z, heading: s.yaw, speed: Math.max(glideSpeed(s), 10) };
    const ctx: StageContext = { wind: this.cond.wind, night: this.rig.night, rescue: false, radioFree: true, kodaAboard: this.dog.mode === 'ride', lowTier: this.rig.quality.tier === 'low', reducedMotion: this.cam.reduced, chatter: { who: 'Dispatch', text: 'Kessel Patrol, radio check. Loud and clear, Vince.' } };
    const lm = LANDMARKS.find((l) => l.id === kind);
    if (lm) {
      this.moments.start({ kind: 'landmark', landmark: lm }, rider, ctx);
      return true;
    }
    const k = kind as BeatKind;
    if (k !== 'radio' && k !== 'koda' && !this.moments.can(k, rider, ctx)) return false;
    this.moments.start({ kind: k }, rider, ctx);
    return true;
  }

  /** Koda's head toward the journey's moment, from where he is and which way he faces. */
  private gazeFrom(x: number, z: number, yaw: number): { yaw: number; up: number; howl?: boolean } | null {
    const g = this.kodaGaze;
    if (!g) return null;
    const a = Math.atan2(-(g.x - x), -(g.z - z)) - yaw;
    return { yaw: Math.atan2(Math.sin(a), Math.cos(a)), up: g.up, howl: g.howl };
  }

  /** The keys that open menus or change what you are doing (not during the benchmark). */
  private playKeys() {
    if (this.input.pressed('Escape') || this.input.pressed('KeyP')) return this.openPause();
    if (this.input.pressed('KeyM') || this.input.pressed('Tab')) return this.openMap();
    if (this.input.pressed('KeyQ')) {
      if (this.mode === 'foot' || this.mode === 'skis') this.skisOrCharge();
    }
    if (this.input.pressed('KeyX')) this.dismount();
    if (this.input.pressed('KeyG')) this.kodaCommand();
    if (this.input.pressed('KeyB')) this.bark();
  }

  /** After the simulation: indoors or out, the camera, the light and the HUD. */
  private playView(dt: number) {
    const p = this.p;
    const c = this.cond;

    // indoors?
    const fp = this.pos2();
    const px = fp.x;
    const pz = fp.z;
    const inside = this.mode === 'foot' && (inLodge(px, pz) || inGarage(px, pz));
    this.indoors += ((inside ? 1 : 0) - this.indoors) * Math.min(1, dt * 4);
    if (this.watching <= 0) this.cam.setMode(inside ? 'indoor' : this.mode === 'foot' ? 'foot' : this.mode);
    const snug = !!this.look?.snug;
    this.station.cutaway(px, pz, this.rig.camera.position, snug);
    // with the roof on there is no valley to be seen: nothing past the walls is drawn
    this.rig.reach(snug ? SNUG_REACH : undefined);

    // camera
    this.cam.portrait = THREE.MathUtils.clamp((1 - this.rig.camera.aspect) / 0.5, 0, 1);
    const pos = this.focusPos();
    const gunView = this.ops.aim && !this.qaView ? this.gunCam() : null;
    if (gunView) {
      this.cam.setMode('watch');
      this.cam.yaw = gunView.yaw;
      this.cam.pitch = gunView.pitch;
      this.cam.hold = gunView.dist;
      this.cam.update(dt, this.tmp2.copy(gunView.at), gunView.yaw, 0);
    } else if (this.qaView) {
      // a fixed overview for the evidence shots (QA only)
      this.cam.setMode('watch');
      this.cam.yaw = this.qaView.yaw;
      this.cam.pitch = this.qaView.pitch;
      this.cam.hold = this.qaView.dist;
      this.cam.update(dt, this.tmp2.copy(this.qaView.at), this.qaView.yaw, 0);
    } else if (this.watching > 0 && !this.watchSkip) {
      const t = this.avalancheFocus();
      this.cam.setMode('watch');
      // from the side, so you see it run down the slope
      this.cam.yaw = 1.3;
      this.cam.pitch = 0.2;
      this.cam.update(dt, t, 1.3, 0);
    } else if (this.find) {
      // Koda may wander off to Vince: keep the two of them in the frame, from the same side
      const f = this.find.shot;
      const w = this.find.who;
      const now = findShot(this.dog.x, this.dog.z, w.x, w.z, w.x + Math.sin(f.yaw), w.z + Math.cos(f.yaw), undefined, this.halfView());
      f.x = now.x;
      f.z = now.z;
      f.dist = now.dist;
      this.cam.setMode('watch');
      this.cam.yaw = f.yaw;
      this.cam.pitch = f.pitch;
      this.cam.hold = f.dist;
      // the watch camera looks from its lift above the point: put the point so the eye is at Koda's height
      this.cam.update(dt, this.tmp2.set(f.x, this.terrain.height(f.x, f.z) + FIND_EYE - PROFILE.watch.lift, f.z), f.yaw, 0);
    } else if (this.look) {
      this.cam.setMode('watch');
      const { at, eye, t } = this.look;
      const fl = this.station.y + 0.25;
      // a slow push in, a hand's breadth over the whole of it (none with reduced motion)
      const k = this.cam.reduced ? 0 : 0.05 * (1 - Math.exp(-t / 3));
      this.rig.camera.position.set(eye.x + (at.x - eye.x) * k, fl + eye.y + (at.y - eye.y) * k, eye.z + (at.z - eye.z) * k);
      this.rig.camera.lookAt(at.x, fl + at.y, at.z);
    } else {
      this.cam.aloft = !!this.ride?.lift;
      this.cam.fall = this.ride ? 0 : this.mode === 'skis' ? this.fallAhead(this.skis.yaw) : this.mode === 'sled' ? Math.min(0, this.fallAhead(this.sled.yaw, this.terrain.normal(this.sled.x, this.sled.z))) : 0;
      this.cam.bank = this.mode === 'skis' ? this.skis.lean : 0;
      this.cam.update(dt, pos, this.headingNow(), this.speedNow());
    }

    this.rig.setConditions(c, this.indoors);
    this.grade();
    this.rig.focus(pos, this.mode === 'heli' ? 110 : 55);
    snowUniforms.fresh.value = Math.min(1, p.weather.freshSnow / 40);
    this.station.update(dt, this.rig.night);
    this.world.update(dt, this.rig.night, c.wind);
    this.kitView.update(dt, this.rig.night);
    this.updateLamps(dt);
    this.props.update(dt);
    for (const im of this.props.impacts) {
      const me = this.pos2();
      const d = Math.hypot(im.x - me.x, im.z - me.z);
      this.audio.thud(0.6 + im.hard * 0.6, d);
      this.particles.powder(im.x, im.y, im.z, 4 + Math.round(im.hard * 6), 2.2, 1.6 * im.hard + 0.5, 0, 0, 1.1);
      if (d < 14) this.cam.kick(0.08 * im.hard * (1 - d / 14));
    }
    this.markers.update(dt, this.rig.camera.position, this.rig.night);
    this.placeActors(dt, false);
    this.smoke(dt);
    this.particles.update(dt, this.rig.fog, this.pixelScale());
    this.snowfall.update(dt, this.rig.camera.position, c.snow * (1 - this.indoors * 0.8), c.wind * 6, c.wind * 2);
    this.updateVeil(dt, c.snow, c.wind);
    this.drift.update(dt, this.rig.camera.position, c.wind, 4, 1, c.snow, 1 - this.indoors);
    this.cam.wind = c.wind;
    this.spindrift(dt, c.wind, c.light);
    this.tracks.update(dt, c.snow);
    this.updateHud(dt);
    // wall time: the beeps, pants and chatter keep their rhythm through a slow frame, a hit-stop or slow motion
    this.updateAudio(this.realDt);
    this.saveT += dt;
    if (this.saveT > 12) this.save();
  }

  /** how steeply the ground falls away the way you face (sine; uphill is negative) */
  private fallAhead(yaw: number, up: { x: number; z: number } = this.snowUp): number {
    return up.x * -Math.sin(yaw) + up.z * -Math.cos(yaw);
  }

  /** Coming in from the cold to something new on the wall by the door: a look at it, and who it is from. */
  private updateWall() {
    const inside = this.mode === 'foot' && inLodge(this.walker.x, this.walker.z);
    if (!inside || this.walker.x > LODGE.x + LODGE.w / 2 - 2.2 || this.look || this.find) return;
    const now = wallOf(this.p.completed);
    const id = newOnWall(this.wall, now);
    if (now.cards === this.wall.cards && !id) return;
    this.wall = now;
    this.station.keepsakes.set(now);
    if (!id) return;
    const k = KEEPSAKES.find((q) => q.id === id)!;
    // from a step inside the door, looking along at it, with the caption over its head
    const s = this.station.keepsakes.spot(id);
    const z = LODGE.z + this.station.keepsakes.group.position.z + s.z;
    const m = this.input.move;
    this.look = { t: 0, secs: 4.2, at: { x: LODGE.x + 7.6, y: s.y + 0.42, z }, eye: { x: LODGE.x + 4.1, y: s.y + 0.25, z: z - 0.7 }, held: Math.hypot(m.x, m.y) > 0.3 };
    this.hud.quiet(true);
    this.audio.chime();
    this.hud.place(k.name, k.line, 4.2);
  }

  private endLook() {
    this.look = null;
    this.hud.quiet(false);
    this.cam.setMode(this.indoorsNow() ? 'indoor' : 'foot');
    this.cam.snapBehind(this.headingNow());
  }

  private headingNow(): number {
    switch (this.mode) {
      case 'sled':
        return this.sled.yaw;
      case 'skis':
        return this.skis.yaw;
      case 'heli':
        return this.heli.yaw;
      default:
        return this.walker.yaw;
    }
  }

  private speedNow(): number {
    switch (this.mode) {
      case 'sled':
        return glideSpeed(this.sled);
      case 'skis':
        return glideSpeed(this.skis);
      case 'heli':
        return Math.hypot(this.heli.vx, this.heli.vz);
      default:
        return this.walker.speed;
    }
  }

  private focusPos(): THREE.Vector3 {
    switch (this.mode) {
      case 'sled':
        return this.tmp.set(this.sled.x, this.sled.y, this.sled.z);
      case 'skis':
        return this.tmp.set(this.skis.x, this.skis.y, this.skis.z);
      case 'heli':
        return this.tmp.set(this.heli.x, this.heli.y, this.heli.z);
      default:
        return this.tmp.set(this.walker.x, this.walker.y, this.walker.z);
    }
  }

  private pos2(): { x: number; z: number } {
    const f = this.focusPos();
    return { x: f.x, z: f.z };
  }

  private moveActors(dt: number) {
    if (this.qaFreeze) return;
    const mv = this.input.move;
    const f = this.cam.forward();
    // stick to world: up is camera-forward
    const wx = -f.z * mv.x + f.x * mv.y;
    const wz = f.x * mv.x + f.z * mv.y;
    const free = (this.watching <= 0 || this.watchSkip) && !this.ops.aim && !this.ops.buried && !this.ops.struggle;
    const e = this.p.equip;
    if (this.mode === 'foot') {
      const indoors = inLodge(this.walker.x, this.walker.z) || inGarage(this.walker.x, this.walker.z);
      const working = this.holdT > 0;
      stepWalker(this.walker, free && !working ? wx : 0, free && !working ? wz : 0, dt, this.terrain, this.solid, this.grid, indoors);
      // (footsteps, boot prints and the snow they kick up come from the animation's footfalls)
    } else if (this.mode === 'sled') {
      const s = this.sled;
      const boost = item(e.sledEngine).stat ?? 1;
      const trackStat = item(e.sledTrack).stat ?? 1;
      // the deep lug track floats and bites in powder
      const prof = { ...SLED, powderDrag: SLED.powderDrag * trackStat, powderBite: 1 / Math.sqrt(trackStat) };
      // sidehilling: across a slope, leaning into the hill (steering uphill) holds the line; otherwise the
      // sled slides down the fall line
      const nrm = this.terrain.normal(s.x, s.z);
      const across = nrm.x * Math.cos(s.yaw) + nrm.z * -Math.sin(s.yaw);
      const leanIn = Math.abs(across) > 0.12 && mv.x * across < -0.25;
      if (leanIn) prof.grip = SLED.grip * 1.9;
      this.sledLeanIn = leanIn ? -Math.sign(across) : 0;
      stepGlider(s, prof, free ? mv.x : 0, free ? sledThrottle(mv.x, mv.y, forwardSpeed(s)) : 0, dt, this.terrain, this.solid, this.grid, boost, this.p.settings.sledAssist);
      if (s.landed > 1) this.sledMesh.land(s.landed);
      else if (s.bump > 2) this.sledMesh.land(s.bump * 0.5);
      // climb assist: held on a slope too steep for the track while you are on the throttle: say why
      this.heldT = s.held && mv.y > 0.2 ? this.heldT + dt : 0;
      if (this.heldT > 1.2 && this.time - this.heldHintAt > 10) {
        this.heldHintAt = this.time;
        this.hud.toast('Too steep for the track. Angle across the slope.', 'warn', 3);
      }
      const sp = glideSpeed(s);
      const fx = -Math.sin(s.yaw);
      const fz = -Math.cos(s.yaw);
      if (!s.airborne && sp > 1) {
        this.tracks.add('sled-l', s.x - fx * 0.8, s.z - fz * 0.8, fx, fz, 0.2, -0.32, 0.45);
        this.tracks.add('sled-r', s.x - fx * 0.8, s.z - fz * 0.8, fx, fz, 0.2, 0.32, 0.45);
      } else {
        this.tracks.lift('sled-l');
        this.tracks.lift('sled-r');
      }
      // powder spray off the track and out of the turns
      const powder = s.surface === 'powder' ? 1 : s.surface === 'crust' ? 0.4 : s.surface === 'ice' ? 0.1 : 0.3;
      if (!s.airborne && sp > 3) {
        const n = Math.round((sp / 8 + s.slip * 0.6) * powder * (this.rig.quality.tier === 'low' ? 1 : 2));
        if (n > 0) this.particles.powder(s.x - fx * 1.9, s.y + 0.4, s.z - fz * 1.9, n, 2.5 + s.slip, 2 + sp * 0.12, -fx * sp * 0.25 + s.vx * 0.3, -fz * sp * 0.25 + s.vz * 0.3, 0.9);
      }
      // the track digging in on a climb: a rooster tail of snow thrown up behind
      const climbing = -(nrm.x * fx + nrm.z * fz) > 0.12;
      if (!s.airborne && climbing && mv.y > 0.5 && s.power > 0.5) {
        const n = Math.round((this.rig.quality.tier === 'low' ? 1 : 2) * (s.surface === 'powder' ? 2 : 1));
        this.particles.powder(s.x - fx * 2, s.y + 0.3, s.z - fz * 2, n, 1.2, 4 + sp * 0.15, -fx * 4, -fz * 4, 1.1, FX_KIND.powder);
      }
      if (s.landed > 3) {
        this.particles.powder(s.x, s.y + 0.3, s.z, 14, 6, 3, s.vx * 0.3, s.vz * 0.3, 1.4, FX_KIND.powder);
        this.audio.landing(s.landed, 'sled');
        this.cam.kick(Math.min(1, s.landed / 10));
        if (s.landed > 6) {
          buzz(this.p.settings.vibrate, BUZZ.landing);
          this.hitStop.start(LANDING);
        }
      }
      // a clean landing on the sled: a shove of speed out of it
      if (cleanLanding(s) > 0) {
        s.vx += fx * 3;
        s.vz += fz * 3;
        this.hud.trickPop('Clean landing', `${s.flew.toFixed(1)} s of air · boost`, 'clean', 1.4);
        this.audio.stomp(1);
        buzz(this.p.settings.vibrate, BUZZ.trick);
      }
      if (s.bump > 3) {
        this.audio.bump(s.bump);
        this.cam.kick(Math.min(1, s.bump / 10));
        this.particles.powder(s.x, s.y + 1, s.z, 10, 4, 2, 0, 0, 1, FX_KIND.powder);
      }
    } else if (this.mode === 'skis' && this.ride) {
      this.stepRide(dt);
    } else if (this.mode === 'skis') {
      const s = this.skis;
      const tr = this.tricks;
      const k = this.ski;
      const gear = this.skiGear;
      gear.turn = item(e.skis).stat ?? 1;
      gear.climb = item(e.skins).stat ?? 1;
      gear.tow = this.p.active && currentStep(this.p.active)?.kind === 'tow' ? SKI.tow : 0;
      gear.float = item(e.skis).float ?? 0;
      gear.deep = deepness(this.p.weather.freshSnow);
      // a wipeout takes the stick away for a moment; a stumble only dulls it
      const ctl = tr.recoverT <= 0 ? 1 : tr.last === 'wipeout' ? 0 : 0.4;
      // JUMP: crouch while it is held, spring up when it lets go (off a lip, on top of what the lip gives)
      const jp = stepJump(this.jump, free && this.input.held('jump'), s.airborne, s.air, dt, tr.recoverT <= 0);
      if (jp) this.popSkis(s, jp.vy, jp.charge, jp.lip);
      const thr = skiThrottle(mv.y, this.input.key('KeyS', 'ArrowDown'), tr.press, this.input.key('KeyW', 'ArrowUp'));
      this.skiIn.steer = free ? skiSteer(mv.x, this.input.key('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight')) * ctl : 0;
      this.skiIn.throttle = free ? thr * ctl : 0;
      const skinned = k.skins;
      stepSkis(s, k, this.skiIn, dt, this.terrain, this.solid, this.grid, gear);
      if (k.skins !== skinned) this.audio.skins(k.skins);
      const run = stepRunClock(this.runClock, s.x, s.z, k.speed, dt);
      if (run) this.onRun(run);
      if (this.runClock.course?.id === 'piste') this.raceDay.gates.forEach((g, i) => Math.hypot(s.x - g.x, s.z - g.z) < GATE_HALF + 0.8 && this.gatesHit.add(i));
      const sp = glideSpeed(s);
      // let out of a loaded carve: the kick into the next turn, felt and heard, and it earns style
      if (k.sprung > 0.6) {
        this.audio.pop((k.sprung / SKI.spring) * 0.45);
        buzz(this.p.settings.vibrate, BUZZ.air);
        tr.style = Math.min(1, tr.style + k.sprung * 0.03);
      }
      const fx = -Math.sin(s.yaw);
      const fz = -Math.cos(s.yaw);
      // tricks in the air; clean fast lines on the snow feed the style meter
      const fast = !s.airborne && sp > 11 && s.slip < 2.5 && s.bump < 1;
      for (const ev of stepTricks(tr, { held: free && this.input.held('trick'), sx: mv.x, sy: mv.y }, s.airborne, dt, fast, sp > 2.5)) this.onTrick(ev, s);
      if (!s.airborne) this.hopFrom = null;
      this.towToboggan(s, sp, dt);
      // full style: a little extra glide
      if (tr.hotT > 0 && !s.airborne && sp > 4) {
        s.vx += fx * TRICK.hotPush * dt;
        s.vz += fz * TRICK.hotPush * dt;
      }
      // a wipeout skids you to a stop in a spray of snow
      if (tr.recoverT > 0 && tr.last === 'wipeout' && !s.airborne) {
        const k = Math.exp(-dt * 2.5);
        s.vx *= k;
        s.vz *= k;
        if (sp > 2 && Math.random() < dt * 20) this.particles.powder(s.x, s.y + 0.4, s.z, 2, 1.6, 2, s.vx * 0.3, s.vz * 0.3, 0.7, FX_KIND.powder);
      }
      const vee = k.skins && this.player.vee > 0.2;
      if (!s.airborne && sp > 0.6 && !vee) {
        // a clean edge cuts a fine line, the outside ski's deeper; a skid smears it wide
        const smear = Math.min(1, s.slip * 0.09 + k.skid);
        // (wading, the skis leave a trench; a wide pair leaves two broad shallow lines)
        const wide = gear.float && s.surface === 'powder' ? 0.045 : 0;
        const half = 0.085 + wide + this.skiSunk * 0.07 + smear * 0.3;
        const deep = 0.85 * (1 - smear * 0.55) * (wide ? 0.7 : 1);
        const gap = Math.max(0.5, sp * 0.04);
        this.tracks.add('ski-l', s.x, s.z, fx, fz, half, -0.17, k.edge > 0.2 ? deep : deep * 0.7, gap);
        this.tracks.add('ski-r', s.x, s.z, fx, fz, half, 0.17, k.edge < -0.2 ? deep : deep * 0.7, gap);
      } else if (s.airborne || vee) {
        this.tracks.lift('ski-l');
        this.tracks.lift('ski-r');
      }
      this.spray.step(dt, s, k, this.rig.quality.tier === 'low' ? 0.6 : 1);
      if (s.landed > 3) {
        this.spray.burst(s, Math.min(1, s.landed / 9));
        this.audio.landing(s.landed, 'ski');
        // the same weight on the legs as on the sled, a little lighter
        this.cam.kick(Math.min(0.8, s.landed / 12));
        if (s.landed > 6) {
          buzz(this.p.settings.vibrate, BUZZ.landing);
          this.hitStop.start(LANDING);
        }
      }
      if (s.bump > 3) {
        this.audio.bump(s.bump);
        this.cam.kick(0.5);
        // a knock you can see: snow shaken loose where you hit
        this.particles.powder(s.x, s.y + 0.8, s.z, 8, 3, 1.8, 0, 0, 0.9, FX_KIND.powder);
        // square into a tree or a wall at speed: down you go
        if (s.bump > SKI.crash && tr.recoverT <= 0) this.wipeout(s);
      }
      // rough snow at speed: the ground's vertical speed jumping about shakes the camera a little
      if (!s.airborne) {
        const rough = Math.abs(s.vy - this.lastVy);
        if (rough > 1.1 && sp > 6) this.cam.kick(Math.min(0.28, (rough - 1.1) * 0.07));
        this.lastVy = s.vy;
      }
    } else if (this.mode === 'heli') {
      const h = this.heli;
      const lift = (this.input.held('up') ? 1 : 0) - (this.input.held('down') ? 1 : 0);
      const gust = Math.sin(this.time * 0.7) * 0.5 + Math.sin(this.time * 1.9) * 0.3;
      const w = this.cond.wind * (1 + gust * 0.5) * 1.1;
      stepHeli(h, HELI, free ? wx : 0, free ? wz : 0, lift, dt, this.terrain, { x: w, z: w * 0.3 }, this.p.settings.heliAssist);
      // easy landings: low, slow and gentle over flat snow or a marked LZ, it settles onto the skids
      const below = this.landingBelow();
      if (!h.landed && below !== 'steep' && heliAgl(h, this.terrain) < 2.2 && h.vy > -3.2 && Math.hypot(h.vx, h.vz) < 4.5 && lift <= 0) {
        h.vy = Math.min(h.vy, -1.2);
        if (heliAgl(h, this.terrain) < 0.45) {
          h.landed = true;
          h.vx = h.vy = h.vz = 0;
          this.audio.landing(2, 'heli');
          buzz(this.p.settings.vibrate, BUZZ.landing);
          if (below === 'lz') this.hud.toast('Down on the LZ', 'good', 1.6);
        }
      }
      // rotor wash: snow blown off the ground when low
      const agl = heliAgl(h, this.terrain);
      if (h.rotor > 0.6 && agl < 20) {
        // the wash: a ring of snow blown out from under the rotor, wider and harder the lower you are
        const low = 1 - agl / 20;
        const n = Math.round(low * low * (this.rig.quality.tier === 'low' ? 4 : 8));
        const ring = 2.5 + low * 4;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const gx = h.x + Math.cos(a) * ring;
          const gz = h.z + Math.sin(a) * ring;
          const v = 6 + low * 8;
          this.particles.emit(gx, this.terrain.height(gx, gz) + 0.3, gz, Math.cos(a) * v, 1 + Math.random() * 2.5 * low, Math.sin(a) * v, { life: 1.3, size: 1.6 + low, grow: 2.8, alpha: 0.45 + low * 0.2, drag: 1.4, rise: -1 });
        }
      }
      if (h.bump > 4) {
        this.audio.bump(h.bump);
        this.cam.kick(0.6);
      }
    }
    // the sled and skis you are not on stay where they are, settled on the ground
    if (this.mode !== 'sled') {
      this.sled.vx = this.sled.vz = 0;
      this.sled.y = this.terrain.height(this.sled.x, this.sled.z);
    }
    if (this.mode !== 'heli' && this.heli.landed) {
      this.heli.running = false;
      stepHeli(this.heli, HELI, 0, 0, 0, dt, this.terrain);
    }
  }

  private updateDog(dt: number) {
    const d = this.dog;
    const pos = this.pos2();
    const owner = { x: pos.x, z: pos.z, yaw: this.headingNow(), speed: this.speedNow() };
    // in a vehicle, Koda rides along
    if (this.mode === 'heli' || (this.mode === 'sled' && !this.p.active?.passenger)) {
      if (d.mode !== 'track') d.mode = 'ride';
    } else if (d.mode === 'ride') d.mode = 'follow';
    // at night at the station, Koda heads for the bed by the fire
    const nearBed = Math.hypot(pos.x - SPOTS.bed.x, pos.z - SPOTS.bed.z) < 6;
    if (this.rig.night > 0.6 && nearBed && d.mode === 'follow' && this.walker.speed < 0.3) {
      d.mode = 'bed';
      d.x = SPOTS.dogBed.x;
      d.z = SPOTS.dogBed.z;
    } else if (d.mode === 'bed' && (!nearBed || this.walker.speed > 1.5)) d.mode = 'follow';
    const scents: Scent[] = [];
    for (const b of BADGES) if (!this.p.badges.includes(b.id)) scents.push({ id: b.id, x: b.x, z: b.z });
    const range = hasUpgrade(this.p, 'kennel') ? 44 : 32;
    const ev = stepHusky(d, owner, dt, this.terrain, this.solid, d.mode === 'ride' ? [] : scents, range, this.rig.night > 0.6);
    for (const e of ev) {
      if (e.type === 'bark') this.audio.bark(this.dogDist());
      if (e.type === 'noticed') {
        this.hud.toast('Koda found something', 'good');
        this.audio.whine();
      }
      if (e.type === 'found') {
        this.hud.radio('Vince', 'Good dog. Good, good dog.', 2.5);
        this.audio.whine();
      }
    }
  }

  // ------------------------------------------------------------------ missions

  private get thermal() {
    return !!item(this.p.equip.heliScanner).heat;
  }

  private snapshot() {
    const pos = this.pos2();
    const vehicle: Vehicle = this.mode;
    return {
      x: pos.x,
      z: pos.z,
      vehicle,
      heliLanded: this.heli.landed,
      heliAgl: heliAgl(this.heli, this.terrain),
      heliYaw: this.heli.yaw,
      scanRange: item(this.p.equip.heliScanner).stat ?? 1,
      thermal: this.thermal,
      avalancheDone: this.pack.done,
      rescueStarted: this.rescueBase >= 0 && this.ops.burials > this.rescueBase,
      rescueClear: !this.ops.burial,
    };
  }

  /** Kessel Bowl's loaded slopes as the snowpack should have them: the run's, today's, or the story's. */
  private bowlLoaded(): readonly string[] {
    const p = this.p;
    if (p.active?.loaded?.length) return p.active.loaded;
    return p.loaded.length ? p.loaded : STORY_LOADED;
  }

  private accept(id: string, say?: [who: string, text: string]) {
    const def = mission(id);
    this.p.active = newRun(id, def.bowl ? this.p.loaded : undefined);
    this.p.active.step = firstStep(this.p, id);
    this.panels.close();
    this.hud.clearAlert();
    this.alertShown = null;
    this.audio.radio();
    this.audio.accept();
    this.hud.radio(...(say ?? ([def.from, def.alert] as [string, string])), 5);
    // a first flight and a first control job: one line on what is at stake, behind the call itself
    if (this.lessonsOn) {
      if (def.steps.some((s) => s.kind === 'mount' && s.vehicle === 'heli') && !this.fieldSeen.has('heli-climb'))
        this.hud.radio('Dispatch', 'Your first flight on your own. Lift her off gently and keep her low and slow over the bowl.', 5);
      else if (def.steps.some((s) => s.kind === 'charges') && !this.fieldSeen.has('ctl-fire'))
        this.hud.radio('Avalanche service', 'First time on the charges. Nothing goes off until you are clear of the slope and you say so.', 5);
    }
    // someone lost, a thermal scanner in the hangar and weather to fly in: another way to look for them
    if (def.heat && this.thermal && !this.cond.grounded) this.hud.radio('Dispatch', 'You have the thermal on the ship. A warm body shows up well in this cold, if you can tell it from the elk.', 5);
    // the title card: story missions are chapters, callouts are interludes
    const story = MISSIONS.filter((m) => !m.dynamic);
    const n = story.findIndex((m) => m.id === id);
    const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
    this.hud.chapter(n >= 0 ? `Chapter ${WORDS[n] ?? n + 1}` : id.startsWith('call:') ? 'Radio call' : 'An interlude', def.title, `${FAMILY_LABEL[def.family]} · called in by ${def.from}`, def.family);
    if (id === 'tree') {
      this.props.resetTree();
      this.props.tree.visible = true;
    }
    if (id === 'drift') {
      this.props.van.visible = true;
      this.props.driver.group.visible = true;
    }
    if (isControl(id)) this.pack.reset(this.bowlLoaded());
    if (id === FINALE_ID) {
      beginLongNight(this.p);
      this.hud.radio('Dispatch', 'Nobody flies tonight, Vince. It is you, the sled and the dog.', 4.5);
    }
    if (parseCall(id)?.type === 'chairlift') this.strandForEvac(this.p.active);
    this.syncMissionVisuals();
    this.save();
  }

  private handle(ev: RunEvent[]) {
    const r = this.p.active;
    if (!r) return;
    const def = mission(r.id);
    for (const e of ev) {
      switch (e.type) {
        case 'step': {
          this.audio.chime();
          const s = def.steps[e.index];
          const before = def.steps[e.index - 1];
          if (before?.kind === 'track') this.startFind(r.id, def.subject ?? before.at, !!r.sighted && !r.tracking);
          // the poachers set off the West Face as you arrive
          if (s.kind === 'rescue') {
            this.rescueBase = this.ops.burials;
            this.ops.triggered(controlZone('Z2'), 2);
          }
          if (!this.opening) this.hud.toast('Objective done', 'good', 1.6);
          if (r.id === 'intro' && s.kind === 'track') this.hud.radio('Ski school', 'Over here! She was right behind us. That is her hat, on the post.', 4);
          if (s.kind === 'scan') this.hud.radio('Scanner', 'Scanner on. Point the nose at each slope, close and low, and hold it there.', 5);
          if (s.kind === 'fire') {
            this.audio.warning();
            this.hud.radio('Avalanche service', 'Charges set. Get clear of the slope: up on the ridge is safe. Then fire.', 5);
          }
          if (s.kind === 'carry') {
            // the carry begins: the one you have just warmed up says so, in their own words (Nils's line is recorded)
            const who = mission(r.id).subject?.name;
            if (r.id === 'skier') this.hud.radio('Nils', "Thank you. I really didn't fancy another night out here.", 4);
            else if (r.id === 'intro') this.hud.radio('Mia', 'Is that your snowmobile? Can I really ride on it?', 3.5);
            else if (r.id === FINALE_ID) this.hud.radio('Greta', 'I saw two eyes up the meadow and I followed them. Silly old woman.', 4.5);
            else if (who) this.hud.radio(who, 'Thank you. I could not feel my feet any more.', 3.5);
          }
          // the first ride: the compass points straight over the mountain, the road goes round it
          if (r.id === 'rounds' && s.kind === 'goto' && firstRun(this.p) && !this.p.settings.routeLine)
            this.hud.radio('Dispatch', 'Stay on the pass road: follow the dots and the orange poles. Route line in the pause menu keeps the dots on every call.', 6);
          if (r.id === 'skier' && s.kind === 'goto' && e.index === 4) this.hud.radio('Tannberg ski patrol', 'The clinic in Hollin is expecting him.', 3.5);
          this.syncMissionVisuals();
          this.save();
          break;
        }
        case 'complete':
          this.finishMission(def);
          return;
        case 'scan': {
          const s = currentStep(r);
          if (s?.kind !== 'scan') break;
          const ct = stepContacts(r, s)[e.ev.index];
          this.audio.chime();
          this.hud.toast(`${ct.label}: ${e.ev.type === 'found' ? 'Loaded' : 'Stable'}`, e.ev.type === 'found' ? 'warn' : 'good');
          this.hud.radio('Scanner', ct.clear, 4);
          break;
        }
        case 'heat': {
          this.audio.chime();
          // the one you came for is not kept waiting behind an elk
          if (e.contact.target) this.hud.cutRadio();
          this.hud.radio('Scanner', e.contact.clear, 4);
          if (!e.contact.target) break;
          this.hud.toast(`${e.contact.label} found`, 'good', 2.4);
          buzz(this.p.settings.vibrate, BUZZ.done);
          this.dog.happy = 2;
          this.syncMissionVisuals();
          this.save();
          break;
        }
        case 'charge':
          this.audio.click();
          this.hud.toast(`Charge set: ${CHARGE_SPOTS.find((c) => c.id === e.spot)!.label}`, 'good');
          if (currentStep(r)?.kind === 'charges' && (currentStep(r) as { choose?: boolean }).choose && r.charges.length === 1) this.hud.radio('Avalanche service', 'Charge the slopes you think are loaded, then get clear and fire.', 4);
          break;
        case 'fire':
          this.fireCharges(e.charges);
          break;
        case 'track':
          this.audio.whine();
          this.hud.radio('Vince', FIND_LINE[r.id] ?? 'Koda, find him. Find!', 2.5);
          {
            const s = currentStep(r);
            if (s?.kind === 'track') startTrack(this.dog, s.trail);
          }
          break;
        case 'boarded':
          this.audio.chime();
          break;
        case 'cargo':
          this.syncMissionVisuals();
          break;
      }
    }
  }

  private finishMission(def: MissionDef) {
    const before = available(this.p);
    const run = this.p.active;
    const res0 = this.pack.result;
    const control = def.graded && run ? { charged: [...run.charges], loaded: [...(run.loaded ?? [])], share: res0.weakTotal ? res0.weakReleased / res0.weakTotal : 0 } : undefined;
    const call = parseCall(def.id);
    const r = complete(this.p, def.id, control);
    if (call && run) this.callDone(call.type, run.time, run.dumps ?? 0);
    if (call?.type === 'closerun') this.mountain.rope();
    this.audio.reward();
    buzz(this.p.settings.vibrate, BUZZ.done);
    if (r.rankAfter > r.rankBefore) this.audio.promote();
    this.hud.radio(def.from, def.done, 5);
    this.dog.mode = this.dog.mode === 'track' ? 'follow' : this.dog.mode;
    this.dog.trail = [];
    this.markers.setPaws([], 0);
    if (def.id === 'drift') {
      this.props.van.visible = false;
      this.props.driver.group.visible = false;
    }
    this.syncMissionVisuals();
    const after = available(this.p).filter((id) => !before.includes(id) && !mission(id).dynamic).map((id) => mission(id).title);
    let extra = '';
    if (isControl(def.id)) {
      const res = this.pack.result;
      const pct = Math.round((res.weakReleased / Math.max(1, res.weakTotal)) * 100);
      extra = `${pct}% of the loaded snow came down under control. ${res.roadHit ? 'Some reached the road: the barrier kept it clear of traffic.' : 'The berm held: nothing reached the road.'}${res.secondary ? ' The flow also knocked loose a little snow off a neighbouring slope.' : ''}`;
      const g = r.grade;
      if (g && control) {
        const names = (ids: string[]) => slopeList(ids);
        extra += ` Loaded today: ${names(control.loaded)}. You charged ${names(control.charged)}.`;
        extra += g.clean ? ` A clean read: +${CONTROL_PAY.clean.funds} funds bonus.` : `${g.missed ? ` ${g.missed === 1 ? 'One loaded slope was' : `${g.missed} loaded slopes were`} left standing.` : ''}${g.wasted ? ` ${g.wasted === 1 ? 'One charge' : `${g.wasted} charges`} went on sound snow (-${CONTROL_PAY.wasted * g.wasted} funds).` : ''}`;
      }
    }
    if (def.id === 'survey') extra = 'Slopes A and C are marked on the map and flagged on the mountain.';
    if (def.id === FINALE_ID) extra = 'The storm is blowing itself out over the Grauhorn. Every call of the season answered, and everyone home.';
    if (def.id === 'bowl-recon') extra = `${slopeList(this.p.marked)} ${this.p.marked.length === 1 ? 'is' : 'are'} loaded: flagged on the mountain and the map. The control job is on the mission table.`;
    this.save();
    this.input.release();
    if (def.id === 'intro') {
      // the first patrol is over: the coach and the skip button go, for good, and the season starts
      this.p.tutorial = 'done';
      this.hud.coach(null);
      this.hud.skipTutorial(false);
      extra = 'Every job on the mountain works like this one: the call, the ride, Koda, the people. Mia is drawing you something. Look for it on the wall by the lodge door.';
      this.save();
    }
    // the one you brought in walks into the clinic first; the card waits for them
    const open = () => this.panels.debrief(def.title, def.done, r.funds, r.rep, r.rankAfter > r.rankBefore ? RANKS[r.rankAfter].name : null, after, extra, () => {
      if (def.id === FINALE_ID) {
        this.seasonEnd();
        return;
      }
      if (def.id !== 'intro' || this.p.active) return;
      // the next job comes to you, by radio, where you stand (the sled is right here, the table is not)
      const next = mission('rounds');
      this.audio.radio();
      this.hud.radio('Dispatch', 'Nice work, Vince. One more before lunch: the Grauhorn weather station went quiet overnight.', 5);
      this.hud.alert(next.title, next.alert, () => this.accept('rounds'), () => {
        this.hud.toast('On the mission table');
        this.hud.radio('Dispatch', 'No rush. It is on your mission table in the lodge.', 4);
      });
    });
    if (this.patientExit) this.later = { t: CARD_BEAT, cap: EXIT_SECONDS + 1.5, run: open };
    else open();
  }

  /** The card at the end of the season: what this patrol did, who made the game, and the valley still open. */
  private seasonEnd() {
    this.audio.promote();
    this.panels.seasonEnd(seasonSummary(this.p), RANKS[rank(this.p)].name, () => {
      this.hud.radio('Dispatch', 'Morning, Kessel Patrol. Quiet out there, for once. The valley is yours.', 5);
    });
  }

  private updateMission(dt: number) {
    const r = this.p.active;
    if (!r) {
      this.markers.setPins([]);
      this.updateHeat(null);
      this.updateFlags();
      return;
    }
    const ev = tickRun(r, this.snapshot(), dt);
    this.handle(ev);
    const rr = this.p.active;
    // recon pins over the slopes
    const s = rr ? currentStep(rr) : null;
    if (rr && s?.kind === 'scan' && rr.scan) {
      this.markers.setPins(
        stepContacts(rr, s).map((c, i) => ({
          id: c.label,
          x: c.x,
          z: c.z,
          state: rr.scan!.identified[i] ? (c.target ? 'loaded' : 'stable') : 'unknown',
          progress: rr.scan!.progress[i],
        })),
      );
    } else this.markers.setPins([]);
    this.updateHeat(rr);
    if (rr && s?.kind === 'track' && rr.tracking) this.markers.setPaws(s.trail, this.dog.trailI);
    this.updateFlags();
  }

  /** The elk bedded down in the woods somebody is lost in, and what the thermal scanner makes of everything warm there. */
  private updateHeat(r: MissionRun | null) {
    const all = r ? mission(r.id).heat : undefined;
    const elk = (all ?? []).filter((c) => c.kind === 'elk');
    const pos = this.pos2();
    while (this.herd.length < elk.length && elk.some((c) => Math.hypot(c.x - pos.x, c.z - pos.z) < 260)) {
      const e = new Elk(false);
      this.rig.scene.add(e.group);
      this.herd.push(e);
    }
    this.herd.forEach((e, i) => {
      const c = elk[i];
      e.group.visible = !!c && Math.hypot(c.x - pos.x, c.z - pos.z) < 260;
      if (!e.group.visible) return;
      e.group.position.set(c.x, this.terrain.height(c.x, c.z) - 0.05, c.z);
      e.group.rotation.y = c.heading ?? 0;
    });
    const h = this.heli;
    const agl = heliAgl(h, this.terrain);
    if (!r || !all || !this.thermal || this.mode !== 'heli' || h.landed || agl > SCAN_CEILING || (!heatSearch(r) && !r.sighted)) {
      this.markers.setHeat([]);
      return;
    }
    const range = SCAN_RANGE * (item(this.p.equip.heliScanner).stat ?? 1);
    this.markers.setHeat(
      all.map((c, i) => {
        const dx = c.x - h.x;
        const dz = c.z - h.z;
        const d = Math.hypot(dx, dz);
        // off the nose it is only a smudge: turn to it to read it
        const ang = d < 25 ? 0 : Math.acos(THREE.MathUtils.clamp((-dx * Math.sin(h.yaw) - dz * Math.cos(h.yaw)) / d, -1, 1));
        const k = (1 - 0.55 * THREE.MathUtils.smoothstep(ang, SCAN_CONE, SCAN_CONE * 2)) * (1 - THREE.MathUtils.smoothstep(d, range * 0.95, range * 1.1));
        const read = !!r.heat?.identified[i];
        return { x: c.x, z: c.z, size: HEAT_SIZE[c.kind] * Math.max(1, d / 55), k, progress: read && c.target ? 1 : (r.heat?.progress[i] ?? 0), cold: read && !c.target };
      }),
    );
  }
  private readonly herd: Elk[] = [];

  private updateFlags() {
    const r = this.p.active;
    const show = this.p.marked.length > 0 && !(isControl(r?.id) && r!.fired);
    this.markers.setFlags(show ? this.p.marked.map((id) => ({ id, x: CHARGE_SPOTS.find((c) => c.id === id)!.x, z: CHARGE_SPOTS.find((c) => c.id === id)!.z, charged: !!r?.charges.includes(id) })) : []);
  }

  /** Koda has found the one he was tracking: the shot at his height, his delight, the first words. */
  private startFind(id: string, who: { x: number; z: number }, fromAir = false) {
    const pos = this.pos2();
    // the camera move is the part reduced motion leaves out; the sound and the words stay
    const d = this.dog;
    // he stays with the one he found, wiggling, facing them (a happy Koda on heel would trot off to Vince)
    const held = d.mode === 'follow' || d.mode === 'track';
    if (held) {
      d.mode = 'stay';
      d.yaw = Math.atan2(-(who.x - d.x), -(who.z - d.z));
    }
    d.happy = FIND_SECONDS;
    if (!this.cam.reduced) this.find = { t: 0, shot: findShot(d.x, d.z, who.x, who.z, pos.x, pos.z, (x, z) => this.terrain.height(x, z), this.halfView()), who, held };
    else if (held) d.mode = 'follow';
    this.slowT = Math.max(this.slowT, 0.5);
    this.audio.whine();
    this.audio.bark(2);
    buzz(this.p.settings.vibrate, BUZZ.done);
    if (id === 'intro') {
      this.hud.radio('Mia', 'A dog! Is he yours? He found me!', 3.5);
      this.hud.radio('Vince', "That's Koda. He's the best there is. Let's get you warm, Mia.", 4);
    } else if (id === FINALE_ID) {
      this.hud.radio('Greta', 'Koda? Oh, you clever boy. I only came out to call the cat in.', 4.5);
      this.hud.radio('Vince', "We've got you, Greta. Let's get you out of this.", 3.5);
    } else if (fromAir) this.hud.radio('Vince', 'There you are. You were the warmest thing on the mountain.', 3);
    else this.hud.radio('Vince', 'Good find, Koda. Good boy.', 2.5);
  }

  /** the screen's horizontal half-angle (rad) */
  private halfView(): number {
    const c = this.rig.camera;
    return Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect);
  }

  private endFind() {
    if (this.find?.held && this.dog.mode === 'stay') this.dog.mode = 'follow';
    this.find = null;
    this.cam.hold = null;
    this.cam.setMode(this.mode === 'foot' ? 'foot' : this.mode);
    this.cam.snapBehind(this.headingNow());
  }

  /** The charges go off: the slab, the flash, the boom, the hit-stop and the buzz. */
  private fireCharges(charges: readonly string[]) {
    this.pack.fire(charges);
    this.watching = 1;
    this.watchSkip = false;
    for (const ev2 of this.pack.events) if (ev2.type === 'boom') this.particles.blast(ev2.x, this.terrain.height(ev2.x, ev2.z), ev2.z);
    const d = Math.hypot(this.pos2().x - CHARGE_SPOTS[0].x, this.pos2().z - CHARGE_SPOTS[0].z);
    this.audio.boom(d);
    this.cam.kick(0.8);
    this.hitStop.start();
    this.feelTrace = [];
    buzz(this.p.settings.vibrate, BUZZ.blast);
    this.pack.events.length = 0;
    this.hud.radio('Avalanche service', 'Fire in the hole.', 2.5);
  }

  private updateAvalanche(dt: number) {
    const pack = this.pack;
    if (pack.fired && !pack.done) {
      pack.step(dt);
      let k = 0;
      const step = this.rig.quality.tier === 'low' ? 7 : 4;
      for (const b of pack.blocks) {
        if (b.state !== 2) continue;
        if (k++ % step !== Math.floor(this.time * 30) % step) continue;
        const sp = Math.hypot(b.vx, b.vz);
        if (sp > 2) this.particles.cloud(b.x, b.y, b.z, b.vx, b.vz, Math.min(1, sp / 20));
      }
      for (const e of pack.events) {
        if (e.type === 'crack') this.audio.crack();
        // slab blocks letting go: heavy, dull, further off the later they arrive
        if (e.type === 'release') this.audio.thud(1.6, Math.hypot(e.x - this.pos2().x, e.z - this.pos2().z) * 0.35);
        if (e.type === 'secondary') this.hud.radio('Avalanche service', 'Secondary release on the next slope over. That is fine, let it run.', 4);
      }
      pack.events.length = 0;
      const d = Math.hypot(this.pos2().x - -120, this.pos2().z - -330);
      if (pack.moving > 0) this.cam.kick(Math.min(0.5, (pack.moving / 200) * (200 / Math.max(80, d))));
    }
    if (this.watching > 0 && pack.done) {
      this.watching = 0;
      this.hud.radio('Avalanche service', pack.result.roadHit ? 'It is down. A little over the road, but the barrier did its job.' : 'It is down. The berm caught the lot. Beautiful.', 4.5);
    }
    this.avView.sync(pack);
  }

  private avalancheFocus(): THREE.Vector3 {
    let x = 0;
    let y = 0;
    let z = 0;
    let n = 0;
    for (const b of this.pack.blocks) {
      if (b.state !== 2) continue;
      x += b.x;
      y += b.y;
      z += b.z;
      n++;
    }
    if (!n) return new THREE.Vector3(-120, this.terrain.height(-120, -330), -330);
    return new THREE.Vector3(x / n, y / n, z / n);
  }

  // ------------------------------------------------------------------ interaction

  /** Everything you could do right where you stand, best first. */
  private candidates(): Act[] {
    const out: Act[] = [];
    const p = this.p;
    const pos = this.pos2();
    const near = (x: number, z: number, r: number) => Math.hypot(pos.x - x, pos.z - z) < r;
    const r = p.active;
    // watching the avalanche
    if (this.watching > 0 && !this.watchSkip) {
      out.push({ id: 'look-away', label: 'Back to you', hold: 0, run: () => (this.watchSkip = true) });
      return out;
    }
    // avalanche control, the struggle, the rescue
    {
      const o = this.ops;
      if (o.struggle) {
        out.push({ id: 'swim', label: 'Swim!', hold: 0, red: true, run: () => {} });
        return out;
      }
      if (o.buried) return out;
      if (o.aim) {
        out.push({ id: 'fire', label: o.shell ? 'Round away' : 'Fire', hold: o.shell ? 0 : 0.4, red: true, enabled: !o.shell, run: () => o.fire() });
        return out;
      }
      const gun = o.gunNear();
      if (gun) {
        const locked = gun === 'howitzer' && rank(p) < 1;
        out.push({ id: 'gun', label: locked ? 'Howitzer: Patroller rank' : gun === 'howitzer' ? 'Man the howitzer' : 'Man the Avalauncher', hold: 0, enabled: !locked, run: () => !locked && o.manGun(gun) });
      }
      const hz = o.handZone();
      if (hz) out.push({ id: 'hand', label: o.handSize >= 3 && o.canHeavy ? 'Throw heavy charge' : 'Throw hand charge', hold: 0.8, red: true, run: () => o.throwCharge(hz) });
      if (this.mode === 'foot' && o.onDebris()) {
        const v = o.digTarget();
        if (v) out.push({ id: 'dig', label: 'Dig', hold: 0, run: () => o.dig(this.time) });
        else out.push({ id: 'probe', label: 'Probe', hold: 0.35, run: () => void o.probeHere() });
      }
      if (this.mode === 'foot' && near(BUNKER_DOOR.x, BUNKER_DOOR.z, 5)) {
        out.push({ id: 'route', label: 'Control route', hold: 0, run: () => this.openRoute() });
        if (!o.burial) out.push({ id: 'drill', label: 'Rescue drill', hold: 0.5, run: () => o.drill(DRILL.x, DRILL.z) });
      }
    }
    // firing the charges
    if (r) {
      const fs = fireState(r, pos.x, pos.z);
      // while you are still choosing charges, standing on the slope is for setting the next one:
      // the fire button only comes up once you are clear
      const choosing = currentStep(r)?.kind === 'charges';
      if (fs !== 'none' && !(choosing && fs === 'too-close')) out.push({ id: 'fire', label: fs === 'ready' ? 'Fire charges' : 'Too close to fire', hold: fs === 'ready' ? 0.6 : 0, red: true, enabled: fs === 'ready', run: () => fs === 'ready' && this.handle(fire(r)) });
    }
    // mission work
    if (r) {
      for (const it of interactables(r)) {
        const x = it.dog ? this.dog.x : it.x;
        const z = it.dog ? this.dog.z : it.z;
        if (!near(x, z, it.radius)) continue;
        if (it.onFoot && this.mode !== 'foot') continue;
        if (it.onSled && this.mode !== 'sled') continue;
        const work: Act['work'] = it.id === 'saw' ? 'saw' : it.id === 'dig' ? 'dig' : it.hold >= 2 ? 'fix' : undefined;
        out.push({
          id: it.id,
          label: it.action,
          hold: it.hold,
          work,
          at: it.dog ? undefined : { x, z },
          red: it.id.startsWith('charge'),
          run: () => this.missionInteract(it.id),
        });
      }
    }
    // vehicles
    if (this.mode === 'foot') {
      if (near(this.sled.x, this.sled.z, 2.8)) out.push({ id: 'ride', label: 'Ride the sled', hold: 0, run: () => this.mountSled() });
      if (near(this.heli.x, this.heli.z, 4.5)) out.push({ id: 'fly', label: this.cond.grounded ? 'Grounded' : 'Fly', hold: 0, enabled: !this.cond.grounded, run: () => this.mountHeli() });
    }
    if (this.mode === 'heli' && this.heli.landed && this.heli.rotor < 0.3) out.push({ id: 'off', label: 'Climb out', hold: 0, run: () => this.dismount() });
    // the chairlift and the park's rope tow, from their bottom stations, on foot or on skis
    if ((this.mode === 'foot' || this.mode === 'skis') && !this.ride) {
      for (const l of LIFTS) if (near(l.from[0], l.from[1], 9)) out.push({ id: 'chair', label: l.id !== 'tannberg' ? 'Weisskopf chair' : this.mountain.lift === 'stopped' ? 'Chair is stopped' : 'Ride the chairlift', hold: 0, enabled: l.id !== 'tannberg' || this.mountain.lift !== 'stopped', run: () => this.startRide(l) });
      if (near(ROPE_TOW.from.x, ROPE_TOW.from.z, 7)) out.push({ id: 'tow', label: 'Rope tow', hold: 0, run: () => this.startRide(null) });
    }
    if (this.ride && this.ride.t > 1.5) out.push({ id: 'hop', label: 'Skip to the top', hold: 0, run: () => (this.ride!.t = this.ride!.dur) });
    // the station
    if (this.mode === 'foot') {
      if (near(SPOTS.table.x, SPOTS.table.z, 2.6)) out.push({ id: 'table', label: 'Mission table', hold: 0, run: () => this.openBoard() });
      if (near(SPOTS.wardrobe.x, SPOTS.wardrobe.z, 2.2)) out.push({ id: 'wardrobe', label: 'Wardrobe', hold: 0, run: () => this.openOutfit('Wardrobe', ['patroller', 'rescue']) });
      if (near(SPOTS.bed.x, SPOTS.bed.z, 2.6)) out.push({ id: 'bed', label: 'Sleep till morning', hold: 1, run: () => this.sleep() });
      if (near(SPOTS.workbench.x, SPOTS.workbench.z, 2.6)) out.push({ id: 'bench', label: 'Workbench', hold: 0, run: () => this.openOutfit('Garage workbench', ['sled', 'skis']) });
      if (near(SPOTS.kennel.x, SPOTS.kennel.z, 3) || near(SPOTS.dogBed.x, SPOTS.dogBed.z, 2)) out.push({ id: 'kennel', label: "Koda's gear", hold: 0, run: () => this.openOutfit("Koda's corner", ['koda']) });
      if (near(SPOTS.heli.x, SPOTS.heli.z, 10) && !near(this.heli.x, this.heli.z, 4.5)) out.push({ id: 'heligear', label: 'Helicopter kit', hold: 0, run: () => this.openOutfit('Helicopter kit', ['heli']) });
      if (hasUpgrade(p, 'hangar') && near(SPOTS.hangarDoor.x, SPOTS.hangarDoor.z, 4)) out.push({ id: 'hangar', label: 'Hangar', hold: 0, run: () => this.openOutfit('Hangar', ['heli']) });
      if (hasUpgrade(p, 'equipment') && near(SPOTS.equipDoor.x, SPOTS.equipDoor.z, 3)) out.push({ id: 'equip', label: 'Equipment room', hold: 0, run: () => this.openOutfit('Equipment room', ['skis', 'patroller', 'rescue']) });
      // the Kettle's counter and Koda's treats come after any job (Greta's errands are handed over right here)
      if (near(GRETA_AT.x, GRETA_AT.z, 3.5)) out.push({ id: 'treat', label: `Buy a dog treat (${TREAT_COST})`, hold: 0, enabled: p.funds >= TREAT_COST, run: () => this.buyTreat() });
      if (p.treats > 0 && near(this.dog.x, this.dog.z, 2.4) && this.dog.mode !== 'work') out.push({ id: 'give', label: `Give Koda a treat (${p.treats})`, hold: 0, run: () => this.giveTreat() });
      if (near(this.dog.x, this.dog.z, 2.4) && this.dog.mode !== 'track') out.push({ id: 'pet', label: 'Pet Koda', hold: 0, quiet: true, run: () => this.petDog() });
    }
    return out;
  }

  private petDog() {
    pet(this.dog);
    this.p.affection++;
    // the bond grows with play, a few pets a day
    const day = this.p.weather.day;
    if (this.p.pets.day !== day) this.p.pets = { day, n: 0 };
    if (this.p.pets.n < BOND.petPerDay) {
      this.p.pets.n++;
      this.bondUp(BOND.pet);
    }
    this.audio.whine();
    this.player.animate('pet', 0, 0, 0, 0.016);
    this.holdId = 'pet-pose';
    // on the first morning he has all the time in the world
    this.holdT = this.opening ? 2.2 : 0.9;
  }

  private missionInteract(id: string) {
    const r = this.p.active;
    if (!r) return;
    if (id === 'pet') this.petDog();
    // the radio leaves the two of them a moment
    if (id === 'pet' && r.id === 'intro') this.callIn = 2.4;
    if (id === 'anemometer') {
      this.world.setStationWorking(true);
      this.hud.radio('Dispatch', 'Data coming through. Nice work.', 3);
    }
    if (id === 'saw') this.props.sawTree();
    if (id === 'locker') this.hud.radio('Vince', 'Two charges, detonators, the firing box. Signed out.', 3.5);
    if (id === 'gate-close') this.hud.radio('Dispatch', 'Pass road closed below Kessel Bowl.', 3);
    if (id === 'gate-open') this.hud.radio('Dispatch', 'Pass road open again.', 3);
    if (id === 'aid-nils') this.hud.radio('Nils', 'I heard the dog first. I thought I was dreaming.', 4);
    if (id === 'unload') this.hud.radio('Greta', "Oh, bless you both. Mind the step, it's icy.", 3);
    if (id === 'pepper-home') this.hud.radio('Greta', 'Pepper! You silly thing. Come here, you are frozen.', 3);
    if (id === 'dig') this.hud.radio('Van driver', "That's it, she's free! Thank you. I'd still be sat here at midnight.", 3.5);
    if (id === 'pepper') this.audio.whine();
    if (r.id === 'intro' && id === 'c-aid') {
      this.hud.radio('Mia', "I followed a hare and then I couldn't see the others any more. My fingers hurt.", 4.5);
      this.audio.whine();
    }
    if (r.id === 'intro' && id === 'c-handover') this.hud.radio('Mia', 'Bye, Koda!', 2.5);
    if (r.id === FINALE_ID && id === 'c-handover') this.hud.radio('Greta', 'Somebody put my kettle on. These two have earned it.', 4);
    // brought in on the sled: they climb off and walk into the clinic while the job closes
    if ((id === 'c-handover' || id === 'handover-nils') && r.passenger) {
      const mesh = r.id === 'skier' ? this.props.nils : r.id === FINALE_ID ? this.props.greta : this.caller;
      if (mesh) {
        const side = this.tmp3.copy(this.sledMesh.rack);
        side.z -= 0.35;
        side.x += 0.8;
        this.sledMesh.body.localToWorld(side);
        const from = this.patientPos ?? { x: side.x, z: side.z };
        this.patientExit = { t: 0, from: { ...from }, door: doorOf(CLINIC, 6), mesh };
        // a wave back at Koda on the way in
        mesh.wave = WAVE;
        this.dog.happy = EXIT_SECONDS;
      }
    }
    // a race gate goes in where you are standing
    if (id.startsWith('c-gate-')) {
      const pos = this.pos2();
      const n = Number(id.slice(7));
      const def = mission(r.id);
      const c = (this.p.course = n === 0 || !this.p.course ? { day: this.p.weather.day, gates: [], raced: false } : this.p.course);
      // (a course begun on an older save: the gates before this one stand on their marks)
      while (c.gates.length < n) c.gates.push({ ...(def.steps[c.gates.length] as { at: Target }).at });
      c.gates.push({ x: pos.x, z: pos.z });
      if (n === def.steps.length - 1) c.raced = true;
      this.particles.powder(pos.x, this.terrain.height(pos.x, pos.z) + 0.2, pos.z, 8, 1.4, 1.2, 0, 0, 0.6);
    }
    if (id.startsWith('c-') && parseCall(r.id)?.type === 'chairlift') {
      const step = mission(r.id).steps[r.step];
      if (step?.kind === 'interact' && step.id === id && step.at !== 'dog' && evacChair(step.at)) this.mountain.lowered(evacChair(step.at));
    }
    const ev = interact(r, id);
    this.handle(ev);
    this.syncMissionVisuals();
  }

  private updateInteractions(dt: number) {
    const list = this.candidates();
    const pos = this.pos2();
    // rings on the ground where you can act
    const r = this.p.active;
    const rings: { x: number; z: number; r: number }[] = [];
    if (r) for (const it of interactables(r)) if (!it.dog && Math.hypot(pos.x - it.x, pos.z - it.z) < 60) rings.push({ x: it.x, z: it.z, r: it.radius });
    this.markers.setRings(rings);
    const a = list[0];
    if (this.holdId === 'pet-pose') {
      this.holdT -= dt;
      if (this.holdT <= 0) this.holdId = '';
    }
    if (!a) {
      this.hud.setAction(null);
      this.lastAct = null;
      this.lastActId = null;
      if (this.holdId !== 'pet-pose') {
        this.holdId = '';
        this.holdT = 0;
      }
      return;
    }
    const held = this.input.held('action');
    const pressed = this.input.actionPressed();
    const enabled = a.enabled !== false;
    this.lastActId = a.id;
    if (pressed && !enabled) this.audio.deny();
    if (a.hold <= 0) {
      if (pressed && enabled) a.run();
      this.hud.setAction(a.label, !!a.red, 0, enabled, !!a.quiet);
      this.lastAct = { label: a.label, hold: 0, enabled };
      return;
    }
    this.workAt = a.at ?? null;
    if (held && enabled) {
      if (this.holdId !== a.id) {
        this.holdId = a.id;
        this.holdT = 0;
      }
      this.holdT += Math.max(dt, this.realDt);
      if (a.work && Math.random() < dt * 8) this.audio.work(a.work);
      if (this.holdT >= a.hold) {
        this.holdT = 0;
        this.holdId = '';
        this.audio.done();
        this.hud.actDone();
        a.run();
      }
    } else if (this.holdId !== 'pet-pose') {
      this.holdT = Math.max(0, this.holdT - dt * 2);
      if (this.holdT === 0) this.holdId = '';
    }
    this.hud.setAction(a.label, !!a.red, this.holdId === a.id ? this.holdT / a.hold : 0, enabled);
    this.lastAct = { label: a.label, hold: this.holdId === a.id ? this.holdT / a.hold : 0, enabled };
  }

  private updateBadges() {
    if (this.mode === 'heli' && !this.heli.landed) return;
    const pos = this.pos2();
    for (const b of BADGES) {
      if (this.p.badges.includes(b.id)) continue;
      if (Math.hypot(pos.x - b.x, pos.z - b.z) < 3) {
        findBadge(this.p, b.id);
        this.station.setBadges(this.p.badges);
        this.audio.sparkle();
        this.hud.toast(`Old patrol badge: ${b.name}`, 'good', 3);
        this.hud.radio('Vince', `${this.p.badges.length} of ${BADGES.length}. That one goes on the board in the lodge.`, 3.5);
        this.save();
      }
    }
  }

  private updateEvents(dt: number) {
    if (checkBowl(this.p)) {
      const m = mission('bowl-control');
      this.audio.radio();
      this.hud.radio(m.from, m.alert, 5);
      if (done(this.p, 'release')) this.pack.reset(this.bowlLoaded());
      this.save();
    }
    const id = tickEvents(this.p, dt, this.cond.sky === 'storm', this.rng);
    if (id) {
      const m = mission(id);
      this.audio.radio();
      this.hud.radio(m.from, m.alert, 5);
      if (id === 'tree') {
        this.props.resetTree();
        this.props.tree.visible = true;
      }
      if (id === 'drift') {
        this.props.van.visible = true;
        this.props.driver.group.visible = true;
      }
      this.save();
    }
    // offer the waiting callout when you are free
    const waiting = this.p.events[0];
    if (waiting && !this.p.active && this.alertShown !== waiting && !this.panels.open) {
      this.alertShown = waiting;
      const m = mission(waiting);
      this.hud.alert(m.title, m.alert, () => this.accept(waiting), () => this.hud.toast('On the mission table'));
    }
  }

  /** Window light on the snow, and the headlamp when Vince is out on foot or on skis after dark. */
  private updateLamps(dt: number) {
    const onFoot = (this.mode === 'foot' || this.mode === 'skis') && this.indoors < 0.5 && this.player.group.visible;
    const want = onFoot ? THREE.MathUtils.smoothstep(this.rig.night, 0.3, 0.6) : 0;
    const at = this.player.headlamp(want, this.lampAt);
    const yaw = this.mode === 'skis' ? this.skis.yaw : this.walker.yaw;
    this.lamps.update(dt, this.rig.night, at ? { x: at.x, y: at.y, z: at.z, yaw } : null);
  }

  // ------------------------------------------------------------------ actors on screen

  /** the soft shade under Vince, Koda, the sled and the helicopter where they meet the snow */
  private readonly contact = new ContactShadows();
  private placeContactShadows() {
    const c = this.contact;
    const ground = (key: string, x: number, z: number, w: number, d: number, yaw: number, k: number, lift = 0) => {
      const n = this.terrain.normal(x, z);
      const indoor = inLodge(x, z) || inGarage(x, z);
      c.set(key, x, (indoor ? this.station.y + 0.32 : this.terrain.height(x, z)) + lift, z, w, d, yaw, k, n.x, n.y, n.z);
    };
    // dimmer at night (there is little light to block) and in a storm's flat light it is all there is
    const k = 0.55 - this.rig.night * 0.25;
    const onFoot = this.mode === 'foot' || this.mode === 'skis';
    const pos = this.mode === 'skis' ? this.skis : this.walker;
    if (onFoot && this.player.group.visible) ground('vince', pos.x, pos.z, this.mode === 'skis' ? 0.8 : 0.95, this.mode === 'skis' ? 1.7 : 0.8, pos.yaw, k);
    else c.set('vince', 0, 0, 0, 1, 1, 0, 0);
    const d = this.dog;
    if (this.dogMesh.group.visible && d.mode !== 'ride') ground('koda', d.x, d.z, 0.62, 1.2, d.yaw, k * 0.9);
    else c.set('koda', 0, 0, 0, 1, 1, 0, 0);
    ground('sled', this.sled.x, this.sled.z, 1.5, 3.2, this.sled.yaw, k);
    // the helicopter's fades as it lifts off the pad
    const agl = heliAgl(this.heli, this.terrain);
    ground('heli', this.heli.x, this.heli.z, 3.2, 6.5, this.heli.yaw, k * THREE.MathUtils.clamp(1 - agl / 12, 0, 1));
  }

  private placeActors(dt: number, title: boolean) {
    const pl = this.player;
    const sledY = this.sled.y;
    const n = this.terrain.normal(this.sled.x, this.sled.z);
    // sidehilling, the sled leans into the hill on top of the turn's own lean
    const sledLean = THREE.MathUtils.clamp(this.sled.lean + this.sledLeanIn * 0.7, -1.3, 1.3);
    this.sledMesh.sync(this.sled.x, sledY, this.sled.z, this.sled.yaw, n.x, n.y, n.z, sledLean, glideSpeed(this.sled), this.mode === 'sled' ? this.input.move.x : 0, dt, this.sled.airborne ? this.sled.vy || 0.001 : 0);
    this.sledMesh.setHeadlight(this.rig.night > 0.4 && this.mode === 'sled');
    const hl = this.heli;
    this.heliMesh.sync(hl.x, hl.y, hl.z, hl.yaw, hl.pitch, hl.roll, hl.rotor, this.time, dt, this.mode === 'heli' && this.p.active ? currentStep(this.p.active)?.kind === 'scan' : false);
    this.heliMesh.setSearchlight(this.p.equip.heliLight === 'light-search' && this.rig.night > 0.4 && this.mode === 'heli' && !hl.landed);
    pl.group.visible = this.mode !== 'heli';
    let pose: Pose = 'idle';
    if (title) {
      // either side of the door, square to the camera
      pl.group.position.set(SPOTS.lodgeDoor.x + 4, this.station.y + 0.3, SPOTS.lodgeDoor.z - 1.4);
      pl.group.rotation.y = -Math.PI / 2;
      pl.animate('idle', 0, 0, 0, dt);
      this.dogMesh.group.position.set(SPOTS.lodgeDoor.x + 4, this.station.y + 0.3, SPOTS.lodgeDoor.z + 1.4);
      this.dogMesh.group.rotation.y = -Math.PI / 2;
      return;
    }
    if (this.mode === 'foot') {
      pl.backSkis(true);
      const w = this.walker;
      const indoors = inLodge(w.x, w.z) || inGarage(w.x, w.z);
      pl.group.position.set(w.x, w.y + (indoors ? 0.32 : 0), w.z);
      pl.group.quaternion.setFromAxisAngle(UP, w.yaw);
      const carrying = !!this.p.active?.carrying;
      pose = this.holdT > 0 && this.holdId && this.holdId !== 'pet-pose' && !this.holdId.includes('handover') ? 'work' : this.holdId === 'pet-pose' ? 'pet' : carrying ? 'carry' : w.speed > 4 ? 'run' : w.speed > 0.3 ? 'walk' : 'idle';
      // kneel facing Koda (who wiggles in to the hand), or the one you are treating, the crate, the tree:
      // not wherever you happened to be looking
      const facing = pose === 'pet' ? this.dog : pose === 'work' && this.workAt ? this.workAt : null;
      if (facing && w.speed < 0.3 && Math.hypot(facing.x - w.x, facing.z - w.z) > 0.3) {
        let a = Math.atan2(-(facing.x - w.x), -(facing.z - w.z)) - w.yaw;
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        w.yaw += a * Math.min(1, dt * 7);
        pl.group.quaternion.setFromAxisAngle(UP, w.yaw);
      }
      // the ground's rise ahead, so planted feet meet a slope instead of floating over it
      const fx = -Math.sin(w.yaw);
      const fz = -Math.cos(w.yaw);
      const slope = indoors ? 0 : this.terrain.height(w.x + fx * 0.4, w.z + fz * 0.4) - this.terrain.height(w.x - fx * 0.4, w.z - fz * 0.4);
      pl.animate(pose, w.stride, w.speed, 0, dt, THREE.MathUtils.clamp(slope / 0.8, -0.8, 0.8));
      // a boot meets the snow on this frame: the sound and the kick of snow come from that boot
      const ff = pl.footfall;
      if (ff) {
        const surf = indoors ? 'packed' : this.terrain.surface(w.x, w.z);
        const soft = surf === 'powder' ? 1 : surf === 'ice' ? 0 : 0.3;
        this.audio.step(ff.hard, soft);
        if (!indoors) {
          pl.footWorld(ff.side, this.footPos);
          // a boot print where the boot actually landed (powder takes a deeper one)
          this.tracks.print(this.footPos.x - Math.sin(w.yaw) * 0.06, this.footPos.z - Math.cos(w.yaw) * 0.06, -Math.sin(w.yaw), -Math.cos(w.yaw), 0.3, 0.07, 0.22 + soft * 0.14);
          // powder flies off a running boot; packed snow only puffs a little
          // a small kick of snow off the boot: a couple of grains on packed snow, a little more in powder
          const n = surf === 'powder' ? 2 + Math.round(ff.hard) : ff.hard > 0.6 ? 1 : 0;
          const fx = -Math.sin(w.yaw);
          const fz = -Math.cos(w.yaw);
          if (n) this.particles.powder(this.footPos.x, this.footPos.y + 0.03, this.footPos.z, n, 0.35 + ff.hard * 0.3, 0.3 + ff.hard * 0.4, fx * w.speed * 0.15, fz * w.speed * 0.15, 0.14 + ff.hard * 0.1 + soft * 0.08);
        }
      }
    } else if (this.mode === 'sled') {
      this.sledMesh.group.updateMatrixWorld(true);
      this.seat.copy(this.sledMesh.seat);
      this.sledMesh.body.localToWorld(this.seat);
      pl.group.position.copy(this.seat).y -= 0.62;
      pl.group.quaternion.copy(this.sledMesh.group.quaternion);
      pl.animate('ride', 0, glideSpeed(this.sled), this.sled.lean, dt);
      pl.backSkis(false);
    } else if (this.mode === 'skis') {
      const s = this.skis;
      const tr = this.tricks;
      const k = this.ski;
      // too narrow for the snow, he wades: shin deep until he is quick enough to come up on top
      this.skiSunk += ((s.airborne || this.ride || k.skins ? 0 : sunk(s.surface, k.speed, this.skiGear)) - this.skiSunk) * Math.min(1, dt * 4);
      pl.group.position.set(s.x, s.y + 0.03 - this.skiSunk * 0.3, s.z);
      // skis lie along the slope: he stands square to the snow, eased over its facets, and in the air tips
      // slowly to meet the slope he is coming down on
      const n = this.terrain.normal(s.x, s.z);
      const up = this.ride ? this.tmpAxis.set(0, 1, 0) : this.tmpAxis.set(n.x, n.y, n.z);
      this.snowUp.lerp(up, 1 - Math.exp(-dt * (s.airborne ? 2.5 : 14))).normalize();
      this.qa.setFromUnitVectors(UP, this.snowUp);
      // the spin turns you about the vertical, the flip about your own side, both round the hips; a hockey
      // stop throws the skis across the way you are going
      this.qa.multiply(this.qb.setFromAxisAngle(UP, s.yaw - tr.spin - k.skidSide * k.skid * 1.4));
      let roll = 0;
      if (tr.recoverT > 0 && tr.last === 'wipeout') {
        // down in the snow on your side, then back up
        const k = tr.recoverT / TRICK.wipeoutSecs;
        roll = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * 1.35;
      } else if (tr.recoverT > 0) roll = Math.sin(tr.recoverT * 22) * 0.18 * (tr.recoverT / TRICK.stumbleSecs);
      this.qb.setFromAxisAngle(this.tmpAxis.set(1, 0, 0), -tr.flip);
      this.qa.multiply(this.qb);
      if (tr.tilt > 0.001) {
        // off axis: a Cork tips over sideways and back, a Misty forward over the tips, nearly flat at the
        // middle of it, upright again as it unwinds
        const d = tr.spinDir;
        if (tr.axis === 'misty') this.qa.multiply(this.qb.setFromAxisAngle(this.tmpAxis.set(1, 0, 0), -1.05 * tr.tilt)).multiply(this.qb.setFromAxisAngle(this.tmpAxis.set(0, 0, 1), d * 0.35 * tr.tilt));
        else this.qa.multiply(this.qb.setFromAxisAngle(this.tmpAxis.set(0, 0, 1), -d * 1.15 * tr.tilt)).multiply(this.qb.setFromAxisAngle(this.tmpAxis.set(1, 0, 0), 0.4 * tr.tilt));
      }
      if (roll) this.qa.multiply(this.qb.setFromAxisAngle(this.tmpAxis.set(0, 0, 1), roll));
      pl.group.quaternion.copy(this.qa);
      if (tr.flip || roll || tr.tilt > 0.001) {
        // keep the hips where they were: rotate about 1 m up, not about the boots
        this.tmpAxis.set(0, 1, 0).applyQuaternion(this.qa);
        pl.group.position.x -= this.tmpAxis.x;
        pl.group.position.y += 1 - this.tmpAxis.y;
        pl.group.position.z -= this.tmpAxis.z;
      }
      pl.grab += ((tr.grabT > 0 ? 1 : 0) - pl.grab) * Math.min(1, dt * 14);
      // the crouch while JUMP is held (at once, deeper as it charges), the legs snapping straight on the pop
      this.extendT = Math.max(0, this.extendT - dt);
      // a landing soaks into the knees, deeper the harder it was
      if (s.flew > 0) pl.crouch = Math.max(pl.crouch, Math.min(0.85, 0.3 + s.into * 0.1));
      const crouch = this.extendT > 0 ? -0.6 : s.airborne ? 0 : crouchOf(this.jump);
      pl.crouch += (crouch - pl.crouch) * Math.min(1, dt * (this.extendT > 0 ? 30 : crouch > pl.crouch ? 18 : 9));
      // what the pose needs: in the air, the rotation, the grab (Mute, Safety, Tail), the butter
      const sk = pl.ski;
      sk.air = s.airborne;
      sk.spin = Math.sign(tr.spinRate);
      sk.flip = Math.sign(tr.flipRate);
      if (tr.grabT > 0) sk.grabKind = (['tail', 'safety', 'japan', 'blunt'] as const).find((k) => tr.grabName.toLowerCase().startsWith(k)) ?? 'mute';
      sk.press = s.airborne ? 0 : tr.press;
      sk.tuck = k.tuck;
      sk.skate = this.ride ? 0 : k.skate;
      sk.stop = k.skid * k.skidSide;
      // climbing: the skins, and the hill ahead of him and across him
      sk.skin = this.ride ? 0 : k.skin;
      sk.skins = k.skins;
      sk.rise = k.rise;
      sk.cross = (-this.snowUp.x * Math.cos(s.yaw) + this.snowUp.z * Math.sin(s.yaw)) / Math.max(0.3, this.snowUp.y);
      sk.turn = k.edge;
      if (Math.abs(sk.press) > 0.01) {
        // the butter: the body tips onto the tips (tails up) or the tails (tips up), pivoting about the
        // end still on the snow
        const a = -0.3 * sk.press;
        const pivot = this.tmp2.set(0, 0, sk.press > 0 ? -0.82 : 0.78);
        const swung = this.tmpAxis.copy(pivot).applyAxisAngle(this.tmpAxis2.set(1, 0, 0), a);
        pl.group.position.add(pivot.sub(swung).applyQuaternion(pl.group.quaternion));
        pl.group.quaternion.multiply(this.qb.setFromAxisAngle(this.tmpAxis2.set(1, 0, 0), a));
      }
      if (this.ride?.lift) pl.animate('ride', 0, 0, 0, dt);
      else {
        pl.animate('ski', s.x + s.z, this.ride ? 0 : glideSpeed(s), s.lean, dt);
        // each ski sliding through on a climb: a hush of plush over snow, and the pole's crunch
        if (pl.glide) {
          this.audio.skinGlide(s.surface === 'powder' ? 1 : s.surface === 'ice' ? 0 : 0.3);
          if (pl.vee > 0.2) {
            // herringbone: the ski just set down leaves its own print, turned out
            const left = pl.glide === 'R';
            const a = s.yaw + (left ? pl.vee : -pl.vee);
            pl.footWorld(left ? 'L' : 'R', this.footPos);
            this.tracks.print(this.footPos.x, this.footPos.z, -Math.sin(a), -Math.cos(a), 1.5, 0.06, 0.5);
          }
        }
      }
    }
    // Nils, from the find to the clinic door
    const r = this.p.active;
    this.placeCallPeople(dt);
    if (r?.id === 'skier') this.placePatient(this.props.nils, mission('skier').subject!, dt);
    if (r?.id === FINALE_ID) this.placePatient(this.props.greta, mission(FINALE_ID).subject!, dt);
    this.props.greta.animate('idle', 0, 0, 0, dt);
    {
      const at = this.pos2();
      this.school.update(dt, { x: at.x, z: at.z, step: r?.id === 'intro' ? r.step : -1, tracking: !!r?.tracking, shut: this.rig.night > 0.6 || r?.id === FINALE_ID || this.indoorsNow() });
    }
    if (this.props.driver.group.visible) this.props.driver.animate('idle', 0, 0, 0, dt);
    // Koda
    const d = this.dog;
    const dm = this.dogMesh;
    if (d.mode === 'ride' && this.mode === 'sled') {
      const rack = this.tmp2.copy(this.sledMesh.rack);
      this.sledMesh.body.localToWorld(rack);
      dm.group.visible = true;
      dm.group.position.copy(rack).y -= 0.45;
      dm.group.quaternion.copy(this.sledMesh.group.quaternion);
      dm.gaze = this.gazeFrom(rack.x, rack.z, this.sled.yaw);
      dm.animate('ride', 0, dt);
    } else if (d.mode === 'ride' && this.mode === 'heli') {
      dm.group.visible = false;
    } else {
      dm.group.visible = true;
      dm.group.position.set(d.x, d.y + (inLodge(d.x, d.z) ? 0.32 : 0), d.z);
      dm.group.quaternion.setFromAxisAngle(UP, d.yaw);
      dm.gaze = d.mode === 'follow' ? this.gazeFrom(d.x, d.z, d.yaw) : null;
      // jumping down out of the sled or the helicopter
      if (this.dogLeap) {
        const L = this.dogLeap;
        L.t += dt / 0.55;
        const k = Math.min(1, L.t);
        const gy = this.terrain.height(d.x, d.z);
        dm.group.position.set(L.fx + (d.x - L.fx) * k, L.fy + (gy - L.fy) * k + Math.sin(Math.PI * k) * 1.1, L.fz + (d.z - L.fz) * k);
        if (L.t >= 1) {
          this.dogLeap = null;
          this.particles.powder(d.x, gy + 0.1, d.z, 4, 0.8, 0.8, 0, 0, 0.5);
        }
      }
      // a bark on command (unless he is busy running)
      const anim = this.barkT > 0 && d.speed < 4 ? 'bark' : this.dogLeap ? 'run' : d.anim;
      dm.animate(anim, d.stride, dt);
      if ((d.anim === 'run' || d.anim === 'trot') && Math.random() < dt * 6 && this.terrain.surface(d.x, d.z) === 'powder') this.particles.powder(d.x, d.y + 0.1, d.z, 1, 0.6, 0.6, 0, 0, 0.4);
    }
    this.placeContactShadows();
  }

  /** The FXCraft flipbook atlas for the particles (Light, or a failed load, keeps the plain discs). */
  private fxAtlas: THREE.Texture | null = null;
  private loadFxAtlas() {
    if (!this.rig.quality.fx) return this.particles.setAtlas(null);
    if (this.fxAtlas) return this.particles.setAtlas(this.fxAtlas);
    getTexture(
      `${import.meta.env.BASE_URL}fx/kessel-fx.png`,
      (t) => {
        t.flipY = false;
        t.colorSpace = THREE.NoColorSpace;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        this.fxAtlas = t;
        if (this.rig.quality.fx) this.particles.setAtlas(t);
      },
      () => this.particles.setAtlas(null),
    );
  }

  /** The vfx.snow flipbook: its atlas gives the frames, its meta the rate. Light, or a failed load, goes without. */
  private veilLoading = false;
  private loadSnowVeil() {
    if (this.veil) this.veil.mesh.visible = false;
    if (!this.rig.quality.fx || this.veil || this.veilLoading) return;
    this.veilLoading = true;
    const base = `${import.meta.env.BASE_URL}fx/`;
    Promise.all([getJson(`${base}snow_atlas.json`), getJson(`${base}snow_flipbook.json`), new Promise<THREE.Texture>((ok, no) => getTexture(`${base}snow_flipbook.png`, ok, () => no(new Error('snow_flipbook'))))])
      .then(([atlas, meta, tex]) => {
        tex.flipY = false;
        tex.colorSpace = THREE.NoColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        this.veil = new SnowVeil(snowLoop(atlas, meta), tex);
        this.rig.scene.add(this.veil.mesh);
      })
      .catch(() => {
        /* the 3D flakes carry the snowfall on their own */
      });
  }

  private readonly veilRight = new THREE.Vector3();
  private updateVeil(dt: number, snow: number, wind: number) {
    const v = this.veil;
    if (!v) return;
    if (!this.rig.quality.fx) {
      v.mesh.visible = false;
      return;
    }
    // the wind blows along +x, +z (as the falling flakes do): how much of it crosses the view
    const right = this.veilRight.setFromMatrixColumn(this.rig.camera.matrixWorld, 0);
    const across = (right.x * 6 + right.z * 2) / Math.hypot(6, 2);
    const cv = this.rig.renderer.domElement;
    v.update(dt, veilAmount(snow, this.indoors), wind * 6 * across, cv.clientWidth, cv.clientHeight, this.rig.fog.color);
  }

  private hearthFlame = 0;
  private readonly hearthPos = new THREE.Vector3();

  /**
   * Spindrift: the wind tearing snow off the summits in long plumes, streaming east. Seen from the
   * valley floor it says how hard it blows up high even when it is still down here.
   */
  private spindrift(dt: number, wind: number, light: number) {
    this.spinT -= dt;
    if (this.spinT > 0 || light < 0.2) return;
    this.spinT = 0.5 / (0.4 + wind * 1.6);
    const p = PEAKS[Math.floor(Math.random() * PEAKS.length)];
    const y = this.terrain.height(p.x, p.z) + 6;
    const v = 6 + wind * 16;
    this.particles.emit(p.x + (Math.random() - 0.5) * 30, y + Math.random() * 8, p.z + (Math.random() - 0.5) * 30, v * 0.97, 1.5 + Math.random() * 2, v * 0.25, {
      life: 5 + Math.random() * 4,
      size: 18 + Math.random() * 16,
      grow: 2.6,
      alpha: 0.18 + wind * 0.22,
      drag: 0.05,
      rise: 0.3,
      kind: FX_KIND.powder,
    });
  }

  private smoke(dt: number) {
    // the hearth burns while you are in the lodge to see it
    if (this.indoors > 0.5 && inLodge(this.walker.x, this.walker.z)) {
      this.hearthFlame += dt * (this.rig.quality.tier === 'low' ? 14 : 24);
      if (this.hearthFlame >= 1) this.station.hearthAt(this.hearthPos);
      for (; this.hearthFlame >= 1; this.hearthFlame--) this.particles.flame(this.hearthPos.x, this.hearthPos.y, this.hearthPos.z);
    }
    this.smokeT -= dt;
    if (this.smokeT > 0) return;
    this.smokeT = this.rig.quality.tier === 'low' ? 0.35 : 0.2;
    const camPos = this.rig.camera.position;
    for (const list of [this.station.smokeSources, this.world.smokeSources])
      for (const s of list) {
        if (s.distanceToSquared(camPos) > 400 * 400) continue;
        if (s === this.station.chimney && this.station.chimneyHidden) continue;
        this.particles.smoke(s.x, s.y, s.z, this.cond.wind);
      }
  }

  // ------------------------------------------------------------------ HUD

  private freeHint(): string {
    const pos = this.pos2();
    const atHq = Math.hypot(pos.x - HQ.x, pos.z - HQ.z) < 90;
    const ids = available(this.p);
    if (!ids.length) return 'All quiet. Explore, look for old patrol badges, or sleep at the station.';
    return atHq ? `${ids.length === 1 ? 'A call is' : `${ids.length} calls are`} waiting on the mission table in the lodge.` : 'Calls come in on the radio. The mission table is at the station.';
  }

  private updateHud(dt: number) {
    const p = this.p;
    const r = p.active;
    const pos = this.pos2();
    if (r) {
      const def = mission(r.id);
      const s = currentStep(r);
      let obj = s ? s.text : '';
      const search = heatSearch(r);
      if (search && this.thermal && this.mode === 'heli') obj = 'Sweep the trees for heat, or put down and work it with Koda';
      else if (r.sighted && s?.kind === 'track') obj = this.mode === 'heli' ? 'Put down somewhere flat close by' : 'Go in to where they showed warm';
      if (s?.kind === 'charges') obj += s.choose ? ` (${r.charges.length} set)` : ` (${r.charges.length} of ${s.spots.length})`;
      if (s?.kind === 'scan' && r.scan) obj += ` (${r.scan.identified.filter(Boolean).length} of ${stepContacts(r, s).length})`;
      this.hud.setTask({ family: FAMILY_LABEL[def.family], title: def.title, objective: obj, steps: def.steps.length, current: r.step }, '');
    } else this.hud.setTask(null, this.freeHint());
    // where to go
    let target: { x: number; z: number; label: string } | null = null;
    if (r) {
      const t = navTarget(r, { ...pos, sled: this.mode === 'foot' ? this.sled : undefined });
      if (t === 'dog') target = { x: this.dog.x, z: this.dog.z, label: 'Koda' };
      else if (t === 'sled') target = this.mode === 'sled' ? null : { x: this.sled.x, z: this.sled.z, label: 'Sled' };
      else if (t === 'heli') target = this.mode === 'heli' ? null : { x: this.heli.x, z: this.heli.z, label: 'Helicopter' };
      else if (t) target = t;
      if (t && typeof t === 'object' && r.id === 'rounds' && r.step === 0) target = null;
    } else if (available(p).length && Math.hypot(pos.x - HQ.x, pos.z - HQ.z) < 400) target = { x: SPOTS.table.x, z: SPOTS.table.z, label: 'Mission table' };
    const heading = ((-this.cam.yaw * 180) / Math.PI + 3600) % 360;
    if (target) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      const dist = Math.hypot(dx, dz);
      this.hud.setCompass(heading, bearing, dist, target.label);
      this.markers.setBeacon(dist > 12 ? target.x : null, target.z, this.p.active ? 'nav' : 'waiting');
    } else {
      this.hud.setCompass(heading, null, 0, '');
      this.markers.setBeacon(null);
    }
    this.updateRoute(target, pos);
    const c = this.cond;
    const danger = avalancheDanger(p.weather, c);
    // minimal: the temperature, and the sky only when it matters (snow, a storm that grounds the helicopter)
    this.hud.setConditions(clock(p.weather.minute), c.sky === 'snow' || c.sky === 'storm' ? SKY_LABEL[c.sky] : `${c.temp}°`, danger, DANGER_LABEL[danger], p.funds);
    // chips
    const busyDog = this.dog.mode === 'track';
    // one skis toggle (blue while they are on), Koda's command as the word that button will say to
    // Koda, and the way out of a vehicle only while you are in one
    this.hud.setChips({
      off: this.mode === 'sled' ? 'Get off' : this.mode === 'heli' ? (this.heli.landed ? 'Shut down' : null) : null,
      skis: this.handChoice() ? this.chargeChip(this.ops.handSize) : (this.mode === 'foot' && !this.indoorsNow()) || this.mode === 'skis' ? 'Skis' : null,
      charge: !!this.handChoice(),
      skisOn: this.mode === 'skis',
      koda: this.mode === 'foot' || this.mode === 'skis' ? (this.ops.onDebris() && this.dog.mode !== 'work' ? 'Search' : this.dog.mode === 'work' ? 'Working' : busyDog ? 'Tracking' : this.dog.mode === 'stay' ? 'Heel' : 'Stay') : null,
      kodaOn: busyDog || this.dog.mode === 'stay' || this.dog.mode === 'work',
      bark: (this.mode === 'foot' || this.mode === 'skis') && !this.ops.aim,
    });
    this.updateOpsHud();
    this.hud.setLever(this.mode === 'heli');
    if (this.mode === 'sled') this.hud.setSpeedo(Math.abs(forwardSpeed(this.sled)) * 3.6, SURFACE_LABEL[this.sled.surface]);
    else if (this.mode === 'skis') this.hud.setSpeedo((this.ride ? 0 : this.ski.speed) * 3.6, this.runClock.course ? runTime(this.runClock.t) : this.ski.skins ? 'Skins on' : this.skiSunk > 0.25 && this.ski.speed > 1 ? 'Wading' : this.skiGear.float && this.skis.surface === 'powder' ? 'Floating' : SURFACE_LABEL[this.skis.surface], this.tricks.style, this.tricks.hotT > 0, !!this.runClock.course);
    else this.hud.setSpeedo(null, '');
    // TRICK takes the action button's place on skis; on the snow, a job or a lift to ride comes first
    const air = this.mode === 'skis' && this.skis.airborne;
    const skiing = this.mode === 'skis' && !this.ride;
    this.hud.setSki(skiing, skiing && (air || !this.lastAct), air, crouchOf(this.jump) > 0 ? this.jump.charge : null);
    if (this.mode === 'heli') this.hud.setAlt(heliAgl(this.heli, this.terrain), elevation(this.heli.y), Math.hypot(this.heli.vx, this.heli.vz), this.heli.vy, this.heli.landed ? null : this.landingBelow());
    else this.hud.setAlt(null);
    // speed: lines at the edges and the view widening, on skis and the sled past about 50 km/h
    const sp = this.mode === 'skis' || this.mode === 'sled' ? this.speedNow() : this.mode === 'heli' ? this.speedNow() * 0.55 : 0;
    const onSkis = this.mode === 'skis';
    const fast = (onSkis ? THREE.MathUtils.smoothstep(sp, 11, 34) : THREE.MathUtils.smoothstep(sp, 13, 27)) * (this.cam.reduced ? 0 : 1);
    this.fov += (fast * (onSkis ? 17 : 9) - this.fov) * Math.min(1, dt * 3);
    this.rig.pushFov(this.fov);
    this.hud.setSpeedLines(onSkis ? THREE.MathUtils.smoothstep(sp, 20, 38) * (this.cam.reduced ? 0 : 0.7) : fast * 0.85);
    // the minimap, five times a second
    this.miniT -= dt;
    if (this.miniT <= 0) {
      this.miniT = 0.2;
      const d = districtAt(pos.x, pos.z);
      // walking into a district of the town: its name, once, as you arrive
      const did = d?.id ?? '';
      if (did !== this.lastDistrict) {
        this.lastDistrict = did;
        if (d && this.mode !== 'heli' && !this.opening) this.hud.toast(d.name, '', 1.8);
      }
      this.hud.drawMini(this.topo, this.topo.width, pos.x, pos.z, this.headingNow(), target, d ? d.name : 'Map');
    }
    // the SKYTRACE scanner readout
    const s = r ? currentStep(r) : null;
    if (r && s?.kind === 'scan' && r.scan && this.mode === 'heli' && r.scan.looking >= 0) {
      this.hud.setScan(`Reading ${stepContacts(r, s)[r.scan.looking].label}`, r.scan.progress[r.scan.looking]);
    } else if (r && s?.kind === 'scan' && this.mode === 'heli' && !this.heli.landed && heliAgl(this.heli, this.terrain) > 200) {
      this.hud.setScan('Too high to read the snow', 0);
    } else if (r && this.thermal && this.mode === 'heli' && !this.heli.landed && heatSearch(r)) {
      const h = this.heli;
      const { contacts } = heatSearch(r)!;
      const seen = r.heat?.looking ?? -1;
      const way = bearing(contacts, r.heat ?? newScan(contacts), h, item(this.p.equip.heliScanner).stat);
      const read = heliAgl(h, this.terrain) > SCAN_CEILING ? 'Too high for heat' : seen >= 0 ? 'Warm. Hold on it' : way ? (way === 'behind' ? 'Warm behind you' : `Warm to the ${way}`) : 'Nothing warm here';
      this.hud.setScan(read, seen >= 0 ? r.heat!.progress[seen] : 0);
    } else this.hud.setScan(null, 0);
    // the old two-line touch hint gives way to the coach on the first patrol
    this.hud.hint(!this.input.touch || this.introOn ? false : p.played < 25 && this.mode === 'foot');
    this.updateCoach(Math.max(dt, this.realDt));
    this.hud.update(Math.max(dt, this.realDt));
  }

  /**
   * The route line (an assist, off unless chosen, and shown on the first ride up the pass road): dots on
   * the snow along the roads to the objective. Planned again only when the target moves or you have come a way; on foot, on the sled and on
   * skis (from the helicopter the beacon and compass are the guide).
   */
  private updateRoute(target: { x: number; z: number } | null, pos: { x: number; z: number }) {
    const on = routeGuided(this.p) && !!target && this.mode !== 'heli' && !(this.watching > 0 && !this.watchSkip);
    if (!on || !target) {
      this.way = null;
      this.markers.setRoute(null);
      return;
    }
    const f = this.wayFrom;
    const moved = Math.hypot(pos.x - f.x, pos.z - f.z);
    const retarget = Math.hypot(target.x - f.tx, target.z - f.tz) > 5;
    if (!this.way || retarget || moved > 40) {
      this.way = wayTo(this.roads, pos, target, this.mode === 'sled' || this.mode === 'skis' ? (x, z) => this.terrain.height(x, z) : undefined);
      this.wayFrom = { x: pos.x, z: pos.z, tx: target.x, tz: target.z };
    }
    this.markers.setRoute(trimWay(this.way, pos, 166), this.p.active ? 'nav' : 'waiting');
  }

  private indoorsNow() {
    return inLodge(this.walker.x, this.walker.z) || inGarage(this.walker.x, this.walker.z);
  }

  private updateAudio(dt: number) {
    const m = this.mode;
    const sp = this.speedNow();
    const s = m === 'sled' ? this.sled : m === 'skis' ? this.skis : null;
    this.audio.update(dt, {
      engine: m === 'sled' ? 0.15 + this.sled.power * 0.85 : 0,
      speed: sp,
      rotor: this.heli.rotor * (this.mode === 'heli' ? 1 : Math.max(0, 1 - Math.hypot(this.heli.x - this.walker.x, this.heli.z - this.walker.z) / 120)),
      hiss: s && !s.airborne ? Math.min(1, sp / 15) : 0,
      carve: s && !s.airborne ? Math.min(1, Math.abs(s.lean) * Math.min(1, sp / 12) + s.slip * 0.08 + (m === 'skis' ? this.ski.skid : 0)) : 0,
      wind: this.cond.wind,
      rumble: Math.max(this.ops.rumble, this.pack.fired && !this.pack.done ? Math.min(1, this.pack.moving / 120) : 0),
      rumbleDist: Math.min(this.ops.rumbleDist, this.pack.fired && !this.pack.done ? this.packDist() : Infinity),
      fire: this.indoors * (inLodge(this.walker.x, this.walker.z) ? 1 : 0),
      outdoors: 1 - this.indoors * 0.7,
      day: 1 - this.rig.night,
      talking: this.hud.talking,
      intensity: this.musicIntensity(),
      beacon: this.mode === 'foot' && this.ops.onDebris() ? this.ops.beacon() : null,
      pant: this.dogPant(dt),
      score: {
        intensity: this.musicIntensity(),
        snow: this.cond.snow,
        wind: this.cond.wind,
        cloud: this.cond.cloud,
        day: 1 - this.rig.night,
        danger: avalancheDanger(this.p.weather, this.cond),
        indoors: this.indoors > 0.5,
        slow: this.slowT > 0 ? Math.min(1, this.slowT / 0.3) : 0,
      },
    });
  }

  /** metres from you to Koda, for how loud a bark is */
  private dogDist(): number {
    const p = this.pos2();
    return Math.hypot(this.dog.x - p.x, this.dog.z - p.z);
  }

  /** metres from you to the story's slide on Kessel Bowl (its start zone) */
  private packDist(): number {
    const f = this.avalancheFocus();
    const p = this.pos2();
    return Math.hypot(f.x - p.x, f.z - p.z);
  }

  /** how puffed Koda is: builds while he runs, fades over half a minute; heard panting when he stops near you */
  private puff = 0;
  private dogPant(dt: number): number {
    const d = this.dog;
    if (d.speed > 3.2) this.puff = Math.min(1, this.puff + dt * 0.12);
    else this.puff = Math.max(0, this.puff - dt * 0.035);
    if (this.dog.mode === 'ride' || d.speed > 2.2 || this.mode === 'heli' || this.mode === 'sled') return 0;
    const near = Math.max(0, 1 - this.dogDist() / 9);
    return this.puff * near;
  }

  /** How hard the theme plays: the patrol bed, a call in hand, the avalanche about to go or going. */
  private musicIntensity(): 0 | 1 | 2 {
    const a = this.p.active;
    if ((this.pack.fired && !this.pack.done) || (isControl(a?.id) && (currentStep(a!)?.kind === 'fire' || fireState(a!, this.pos2().x, this.pos2().z) !== 'none'))) return 2;
    return a ? 1 : 0;
  }

  // ------------------------------------------------------------------ screens

  private openBoard(tab: 'calls' | 'station' | 'log' = 'calls') {
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    const danger = avalancheDanger(this.p.weather, this.cond);
    this.panels.board(
      this.p,
      this.cond,
      danger,
      (id) => this.accept(id),
      (u) => {
        if (build(this.p, u as UpgradeId)) {
          this.audio.reward();
          this.station.setUpgrades(this.p.upgrades);
          this.solid.setEnabled(u, true);
          this.hud.toast(`Built: ${UPGRADES.find((k) => k.id === u)!.name}`, 'good', 3);
          this.save();
        } else this.audio.deny();
        this.openBoard('station');
      },
      tab,
    );
    if (tab === 'calls') this.boardDay();
  }

  private openOutfit(title: string, groups: Group[]) {
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    this.panels.outfit(
      title,
      groups,
      this.p,
      (id) => {
        if (buy(this.p, id)) {
          this.audio.chime();
          this.applyProfile();
          this.save();
        } else this.audio.deny();
      },
      (id) => {
        equip(this.p, id);
        this.audio.click();
        this.applyProfile();
        this.save();
      },
    );
  }

  /**
   * A sharp copy of the map for zooming in, drawn a few milliseconds at a time once the valley is up.
   * Its own method (not a closure in the constructor), so its drawing buffers are freed when it is done.
   */
  private drawSharpMap() {
    const sharp = topoJob(this.terrain, 1536);
    const drawSharp = () => {
      if (!sharp.step(6)) return void setTimeout(drawSharp, 24);
      const c = sharp.canvas;
      c.toBlob((b) => {
        if (b) this.panels.setTopo(URL.createObjectURL(b));
        this.sharpMap = !!b;
        // the PNG is all the map needs from here: give the canvas's memory back
        c.width = c.height = 0;
        // then the control route's close-up, so it is ready before the first route board
        this.drawRouteTopo();
      }, 'image/png');
    };
    drawSharp();
  }

  private openMap() {
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    const pos = this.pos2();
    const r = this.p.active;
    let target: { x: number; z: number; label: string } | null = null;
    if (r) {
      const t = navTarget(r, { ...pos, sled: this.mode === 'foot' ? this.sled : undefined });
      if (t && typeof t === 'object') target = t;
      else if (t === 'sled') target = { x: this.sled.x, z: this.sled.z, label: 'Sled' };
      else if (t === 'dog') target = { x: this.dog.x, z: this.dog.z, label: 'Koda' };
    }
    this.panels.map(this.p, {
      me: { ...pos, yaw: this.headingNow() },
      koda: { x: this.dog.x, z: this.dog.z },
      sled: { x: this.sled.x, z: this.sled.z },
      heli: { x: this.heli.x, z: this.heli.z },
      target,
      badges: hasUpgrade(this.p, 'mast') ? BADGES.map((b) => ({ x: b.x, z: b.z, found: this.p.badges.includes(b.id) })) : this.p.badges.map((id) => ({ ...BADGES.find((b) => b.id === id)!, found: true })),
    });
  }

  private openPause() {
    this.input.release();
    if (!this.panels.open) this.audio.paper();
    this.save();
    this.panels.pause(
      this.p.settings,
      (s) => this.applySettings(s),
      () => {
        this.save();
        this.panels.close();
        this.showTitle();
      },
      () => {
        this.panels.close();
        this.resetProfile();
        try {
          this.store?.removeItem('rockslide.patrol.v1');
        } catch {
          /* ignore */
        }
        this.showTitle();
      },
      this.introOn ? () => this.skipIntro() : this.lessonsOn && this.fieldUp ? () => this.skipLessons() : undefined,
    );
  }

  private applySettings(s: Settings) {
    const q = s.quality !== this.p.settings.quality;
    this.p.settings = s;
    this.audio.setMix(mixOf(s));
    if (q) {
      this.rig.setQuality(detectQuality(s.quality));
      this.auto = s.quality === 'auto' ? new AutoQuality(this.rig.quality.preset) : null;
      this.loadFxAtlas();
      this.loadSnowVeil();
    }
    this.save();
  }

  private sleep() {
    const p = this.p;
    nextDay(p.weather);
    this.ops.newDay();
    const reloaded = checkBowl(p);
    if (done(p, 'release')) this.pack.reset(this.bowlLoaded());
    const bonus = hasUpgrade(p, 'wing') ? 60 : 0;
    p.funds += bonus;
    this.cond = conditions(p.weather);
    this.audio.chime();
    this.save();
    this.input.release();
    this.panels.morning(p.weather.day, this.cond, avalancheDanger(p.weather, this.cond), bonus, reloaded ? `Kessel Bowl has reloaded overnight (${Math.round(p.weather.freshSnow)} cm, ${p.loadWind} wind). The avalanche service has two calls on the mission table.` : '');
  }

  // ------------------------------------------------------------------ the benchmark (?bench)

  /**
   * Open the benchmark instead of the title: a fresh patrol held in memory (the player's own save is
   * never read for play nor written), a clear morning, and a card that starts the run on a tap, so the
   * sound is unlocked and the phone is in the player's hand when the clock starts.
   */
  benchmark(title?: TitleScreen) {
    title?.remove();
    this.store = null;
    this.resetProfile();
    this.p.tutorial = 'skipped';
    this.p.fresh = false;
    this.p.weather = { ...newWeather(), minute: 10 * 60, kind: 'bluebird' };
    this.bench = { t0: 0, seg: null, fired: false, done: false, interrupted: false, samples: [] };
    const body = this.panels.sheet('Benchmark', 'min(460px, 100%)');
    body.innerHTML =
      `<p>One fixed minute through the valley, the same on every device: ${BENCH_LEGS.map((l) => l.name).join('; ')}.</p>` +
      `<p class="aside">Your patrol's save is not touched. For a fair number: Low Power Mode off, other tabs closed, the phone not hot, and leave it running until the results appear.</p>` +
      `<button class="btn red" data-a="go">Start the run</button>`;
    // closing either card leaves the benchmark for the game itself
    const leave = () => (location.href = location.pathname);
    this.panels.onClose = leave;
    (body.querySelector('[data-a=go]') as HTMLElement).onclick = () => {
      this.audio.unlock();
      this.applySettings(this.p.settings);
      this.panels.onClose = null;
      this.panels.close();
      this.state = 'play';
      this.hud.show(true);
      this.bench!.t0 = performance.now();
    };
  }

  /** Put the patrol where the route is this second (before the simulation runs, so it carries on from there). */
  private benchDrive() {
    const b = this.bench!;
    const t = (performance.now() - b.t0) / 1000;
    if (t >= BENCH_SECONDS) {
      this.endBench();
      return;
    }
    const pose = benchPose(t);
    this.p.weather.minute = 10 * 60;
    const fx = -Math.sin(pose.yaw);
    const fz = -Math.cos(pose.yaw);
    if (pose.seg !== b.seg) {
      b.seg = pose.seg;
      if (pose.mode === 'foot') {
        this.mode = 'foot';
        this.heli.running = false;
        this.cam.setMode('foot');
        this.dog.mode = 'follow';
        this.dog.x = pose.x + 1.5;
        this.dog.z = pose.z + 1;
        if (pose.seg === 'avalanche') {
          // the helicopter set down on the ridge beside you
          this.heli.x = pose.x - 12;
          this.heli.z = pose.z + 8;
          this.heli.y = this.terrain.height(this.heli.x, this.heli.z);
          this.heli.vx = this.heli.vy = this.heli.vz = 0;
          this.heli.landed = true;
          this.heli.rotor = 0;
          // looking down the bowl
          pose.yaw = Math.PI;
        }
      } else if (pose.mode === 'sled') {
        this.mountSled(true);
      } else {
        this.heli.y = this.terrain.height(pose.x, pose.z) + pose.agl;
        this.mountHeli(true);
        this.heli.rotor = 1;
      }
      this.cam.snapBehind(pose.yaw);
    }
    if (pose.mode === 'foot') {
      const w = this.walker;
      w.x = pose.x;
      w.z = pose.z;
      w.y = this.terrain.height(pose.x, pose.z);
      if (pose.seg !== 'avalanche') w.yaw = pose.yaw;
      w.vx = fx * pose.speed;
      w.vz = fz * pose.speed;
    } else if (pose.mode === 'sled') {
      const g = this.sled;
      g.x = pose.x;
      g.z = pose.z;
      g.y = this.terrain.height(pose.x, pose.z);
      g.yaw = pose.yaw;
      g.vx = fx * pose.speed;
      g.vz = fz * pose.speed;
      g.vy = 0;
      g.power = 0.7;
    } else {
      const h = this.heli;
      // clear the highest ground under the track and 80 m ahead of it
      const ground = Math.max(this.terrain.height(pose.x, pose.z), this.terrain.height(pose.x + fx * 80, pose.z + fz * 80));
      h.x = pose.x;
      h.z = pose.z;
      h.y += (ground + pose.agl - h.y) * Math.min(1, this.realDt * 1.5);
      h.yaw = pose.yaw;
      h.vx = fx * pose.speed;
      h.vz = fz * pose.speed;
      h.vy = 0;
      h.landed = false;
      h.running = true;
      h.rotor = 1;
    }
    if (!b.fired && t >= BENCH_FIRE_AT) {
      b.fired = true;
      this.fireCharges(STORY_LOADED);
    }
  }

  /** Record a drawn frame of the run (the first one after the tap is the card's, so it is left out). */
  private benchSample(now: number, ms: number) {
    const b = this.bench;
    if (!b || !b.t0 || b.done || now - ms < b.t0) return;
    const r = this.rig.renderer.info.render;
    b.samples.push({ t: (now - b.t0) / 1000, ms, calls: r.calls, tris: r.triangles, scale: this.rig.renderScale });
  }

  /** What this run was measured on, for the results card. */
  private benchDevice() {
    const gl = this.rig.renderer.getContext();
    let gpu = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    } catch {
      gpu = 'unknown';
    }
    const c = this.rig.renderer.domElement;
    return {
      build: __BUILD__,
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      ua: navigator.userAgent,
      gpu,
      screen: `${screen.width}x${screen.height} @${window.devicePixelRatio}x`,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      canvas: `${c.width}x${c.height}`,
      quality: `${this.p.settings.quality === 'auto' ? `Auto: ${this.auto?.reason ?? this.rig.quality.preset}` : this.rig.quality.preset} (${this.rig.quality.tier} tier, pixel ratio ${this.rig.quality.pixelRatio}${this.rig.quality.maxFps ? `, ${this.rig.quality.maxFps} fps cap` : ''})`,
    };
  }

  private endBench() {
    const b = this.bench!;
    if (b.done) return;
    b.done = true;
    // the live readout would sit over the card
    this.stats?.el.remove();
    this.stats = null;
    const all = summarise(b.samples);
    const legs = BENCH_LEGS.map((l) => ({ name: l.short, ...summarise(b.samples.filter((f) => f.t >= l.from && f.t < l.to)) }));
    const worst = worstFrames(b.samples);
    const dev = this.benchDevice();
    const result = { kind: 'rockslide-bench', version: 1, device: dev, interrupted: b.interrupted, overall: all, legs, worst };
    (window as unknown as { __bench: unknown }).__bench = result;
    const f1 = (n: number) => n.toFixed(1);
    const pc = (n: number) => `${Math.round(n * 100)}%`;
    const row = (name: string, s: typeof all) =>
      `<tr><td>${name}</td><td>${f1(s.fps)}</td><td>${f1(s.p50)}</td><td>${f1(s.p95)}</td><td>${f1(s.p99)}</td><td>${f1(s.worst)}</td><td>${pc(s.over60)}</td><td>${Math.round(s.calls)}</td></tr>`;
    const body = this.panels.sheet('Benchmark results', 'min(640px, 100%)');
    body.classList.add('bench');
    body.innerHTML =
      `${b.interrupted ? '<p class="note">A menu was opened during the run, so these numbers are not comparable. Run it again.</p>' : ''}` +
      `<table class="score bench-table"><tr><th></th><th>fps</th><th>p50</th><th>p95</th><th>p99</th><th>worst</th><th>&gt;16.7</th><th>calls</th></tr>` +
      row('Whole run', all) +
      legs.map((l) => row(l.name, l)).join('') +
      `</table>` +
      `<p class="aside">Frame times in ms. ${all.frames} frames. &gt;16.7: share of frames that missed 60 fps; ${pc(all.over30)} missed 30 fps. Lowest render scale ${all.minScale.toFixed(1)}. ${Math.round(all.tris / 1000)}k triangles a frame.</p>` +
      `<p class="aside">Longest frames: ${worst.map((w) => `${f1(w.ms)} ms at ${f1(w.t)} s (${w.seg})`).join(', ')}.</p>` +
      `<p class="aside bench-dev">Build ${dev.build} · ${dev.date} · ${dev.gpu} · screen ${dev.screen} · canvas ${dev.canvas} · ${dev.quality}<br>${dev.ua}</p>` +
      `<div class="row"><button class="btn" data-a="copy">Copy results</button><button class="btn" data-a="again">Run again</button><button class="btn red" data-a="play">Play</button></div>`;
    const copy = body.querySelector('[data-a=copy]') as HTMLElement;
    copy.onclick = () => {
      void navigator.clipboard?.writeText(JSON.stringify(result, null, 1)).then(
        () => (copy.textContent = 'Copied'),
        () => (copy.textContent = 'Copy failed'),
      );
    };
    (body.querySelector('[data-a=again]') as HTMLElement).onclick = () => location.reload();
    (body.querySelector('[data-a=play]') as HTMLElement).onclick = () => (location.href = location.pathname);
    this.panels.onClose = () => (location.href = location.pathname);
  }

  // ------------------------------------------------------------------ saving

  private save() {
    this.saveT = 0;
    if (this.state !== 'play') return;
    const p = this.p;
    const pos = this.pos2();
    p.player = { x: pos.x, z: pos.z, yaw: this.headingNow(), mode: this.mode };
    if (this.mode === 'skis') p.player = { x: this.skis.x, z: this.skis.z, yaw: this.skis.yaw, mode: 'skis' };
    p.sled = { x: this.sled.x, z: this.sled.z, yaw: this.sled.yaw };
    p.heli = { x: this.heli.x, z: this.heli.z, yaw: this.heli.yaw };
    if (this.ops) p.control = { ...this.ops.day, day: p.weather.day };
    saveProfile(this.store, p);
  }

  /** QA: a fixed camera for an overview shot (null: the game's own camera) */
  private qaView: { at: THREE.Vector3; yaw: number; pitch: number; dist: number } | null = null;
  /** QA: hold the actors still (a mid-air frame for the evidence shots) */
  private qaFreeze = false;

  /** QA staging for scripts/shots.mjs: put Vince, the camera and the clock where a named view needs them. */
  private stage(name: string): boolean {
    const D = this.debug();
    this.ops.reset();
    this.cam.hold = null;
    this.qaView = null;
    this.cam.hold = null;
    this.qaFreeze = false;
    this.hud.trickPop('', '', 'trick', 0.01);
    if (this.mode !== 'foot') {
      this.heli.landed = true;
      this.mode = 'foot';
      this.dog.mode = 'follow';
      this.cam.setMode('foot');
      this.player.setSkis(false);
    }
    switch (name) {
      case 'town': {
        // the whole base area from above the parking lot: Main Street up to the lift base plaza
        D.teleport(453, 300, 0);
        this.qaView = { at: new THREE.Vector3(450, this.terrain.height(450, 320), 320), yaw: 0.1, pitch: 0.72, dist: 230 };
        return true;
      }
      case 'trick': {
        // off the big kicker in the terrain park, mid-720 with a grab, the combo called out
        const j = { x: 416, z: 196 };
        D.teleport(j.x, j.z, Math.PI);
        this.toggleSkis(true);
        const sk = this.skis;
        sk.x = j.x;
        sk.z = j.z;
        sk.y = this.terrain.height(j.x, j.z) + 4.2;
        sk.yaw = Math.PI;
        sk.vx = 0;
        sk.vz = 13;
        sk.vy = 1.5;
        sk.airborne = true;
        const tr = this.tricks;
        tr.air = true;
        tr.spin = Math.PI * 1.35;
        tr.grabT = 0.5;
        tr.style = 0.62;
        tr.tricks = [{ kind: 'grab', name: 'Mute grab', points: 100 }, { kind: 'spin', name: '360', points: 250 }];
        this.player.grab = 1;
        this.hud.trickPop('360', 'Combo x2', 'trick', 60);
        this.qaView = { at: new THREE.Vector3(sk.x, sk.y + 0.6, sk.z), yaw: Math.PI / 2 + 0.25, pitch: 0.05, dist: 7 };
        this.qaFreeze = true;
        return true;
      }
      case 'heli': {
        // coming in to the Kessel Ridge LZ: the landing light on the readout
        this.mountHeli(true);
        this.heli.running = true;
        this.heli.rotor = 1;
        D.heliTo(-215, -458, this.terrain.height(-215, -458) + 9);
        this.heli.vy = -1.5;
        this.heli.yaw = 0;
        this.cam.snapBehind(0);
        this.cam.pitch = 0.32;
        return true;
      }
      case 'plaza': {
        // the lift base plaza from Main Street's head: the base lodge, the chairlift, the run and the park
        D.teleport(462, 262, 0.15);
        this.qaView = { at: new THREE.Vector3(466, this.terrain.height(466, 250) + 2, 250), yaw: 0.25, pitch: 0.22, dist: 26 };
        return true;
      }
      case 'route': {
        // the control route board in the bunker: the start zones, today's loading, the tools
        D.teleport(BUNKER_DOOR.x - 2, BUNKER_DOOR.z, Math.PI / 2);
        this.openRoute();
        return true;
      }
      case 'briefing': {
        // today's Daily Storm, the morning briefing
        D.teleport(SPOTS.table.x + 1.5, SPOTS.table.z, -Math.PI / 2);
        this.p.patrolDay = null;
        this.startDay(stormPlan(dateSeed(new Date())));
        return true;
      }
      case 'report': {
        // a finished Daily Storm: the report and the share card
        const plan = stormPlan(dateSeed(new Date()));
        this.p.patrolDay = newDayState(plan, this.p.trickPoints);
        const d = this.p.patrolDay;
        d.phase = 'calls';
        d.next = plan.calls.length;
        plan.calls.forEach((c, i) => d.results.push({ type: c.type, stars: i % 3 === 2 ? 2 : 3, points: callPoints(i % 3 === 2 ? 2 : 3, 2) }));
        d.rescues = 1;
        this.ops.day.score = 820;
        this.endDay();
        return true;
      }
      case 'toboggan': {
        // a radio call: the toboggan haul down the Tannberg run
        const id = callId('toboggan', 4242, 1);
        this.accept(id);
        document.querySelector('.chapter')?.remove();
        const r = this.p.active!;
        r.step = 2;
        const p = buildTowStart(this.terrain);
        D.teleport(p.x, p.z, Math.PI);
        this.toggleSkis(true);
        this.skis.yaw = Math.PI;
        this.cam.yaw = Math.PI + 0.5;
        this.cam.pitch = 0.3;
        return true;
      }
      case 'whiteout': {
        // a whiteout patrol day: Koda leads you to the job through the cloud
        this.p.weather.kind = 'whiteout';
        this.p.patrolDay = newDayState(planDay(7, 1), this.p.trickPoints);
        this.p.patrolDay.phase = 'calls';
        this.accept(callId('race', 77, 1));
        document.querySelector('.chapter')?.remove();
        D.teleport(462, 262, 0);
        this.dog.x = 464;
        this.dog.z = 255;
        this.cam.yaw = 0;
        this.cam.pitch = 0.1;
        return true;
      }
      case 'thermal': {
        // a lost skier, the thermal scanner fitted, and you over the trees they went into
        this.p.owned.push('scanner-thermal');
        this.p.equip.heliScanner = 'scanner-thermal';
        if (!this.p.upgrades.includes('hangar')) this.p.upgrades.push('hangar');
        this.accept(callId('lostskier', 12, 1));
        document.querySelector('.chapter')?.remove();
        const who = mission(this.p.active!.id).heat![0];
        this.mountHeli(true);
        D.heliTo(who.x + 40, who.z + 130, this.terrain.height(who.x + 40, who.z + 130) + 50);
        this.heli.yaw = Math.atan2(40, 130);
        this.cam.snapBehind(this.heli.yaw);
        return true;
      }
      case 'race': {
        // the course is set and the club is in the start hut; you by the finish, looking up the run
        const def = mission(callId('race', 4, 1));
        this.p.course = { day: this.p.weather.day, gates: def.steps.map((k) => ({ x: (k as { at: Target }).at.x, z: (k as { at: Target }).at.z })), raced: true };
        const c = COURSES.find((k) => k.id === 'piste')!;
        const f = pathPointAt(runLine('piste'), c.finish + 6);
        D.teleport(f.x + f.tz * 6, f.z - f.tx * 6, Math.atan2(f.tx, f.tz));
        this.cam.yaw = Math.atan2(f.tx, f.tz);
        return true;
      }
      case 'cannon': {
        // at the howitzer by the bunker, laid on the Lift Line Gully
        D.teleport(GUNS.howitzer.x - 1.5, GUNS.howitzer.z - 1.5, 0);
        this.ops.manGun('howitzer');
        this.ops.aimAt('Z3');
        return true;
      }
      case 'chase': {
        // the Tannberg Headwall lets go above you on skis: cut hard to the side
        const z = ZONES[0];
        const n = this.terrain.normal(z.x, z.z);
        const l = Math.hypot(n.x, n.z);
        const dx = n.x / l;
        const dz = n.z / l;
        const sx = z.x + dx * 50 + -dz * 24;
        const sz = z.z + dz * 50 + dx * 24;
        D.teleport(sx, sz, 0);
        this.toggleSkis(true);
        this.skis.yaw = Math.atan2(dz, -dx);
        this.ops.day.zones[0].load = 0.95;
        this.ops.natural(z);
        const ls = this.ops.slides[this.ops.slides.length - 1];
        ls.warn = 0;
        for (let i = 0; i < 50; i++) ls.slide.step(1 / 30);
        // from below and to the side: you, cutting out, and the slide coming down beside you
        // high and across the slope, between you and the slide: both in frame
        const mx = sx * 0.68 + z.x * 0.32;
        const mz = sz * 0.68 + z.z * 0.32;
        this.qaView = { at: new THREE.Vector3(mx, this.terrain.height(mx, mz) - 4, mz), yaw: Math.atan2(-dz, dx) + 0.35, pitch: 0.55, dist: 70 };
        this.qaFreeze = true;
        return true;
      }
      case 'beacon': {
        // a burial on the drill field; you are 20 m out, coarse search
        this.ops.reset();
        this.ops.drill(DRILL.x, DRILL.z, 2, 5);
        const v = this.ops.burial!.victims.find((q) => q.beacon)!;
        this.ops.burial!.minutes = 6;
        D.teleport(v.x + 14, v.z + 14, Math.atan2(14, 14));
        this.cam.yaw = Math.atan2(14, 14);
        this.cam.pitch = 0.32;
        return true;
      }
      case 'koda': {
        // Koda has the scent of the one with no beacon: pawing and digging, the wisps rising
        this.ops.reset();
        this.ops.drill(DRILL.x, DRILL.z, 2, 5);
        const b = this.ops.burial!;
        const v = b.victims.find((q) => !q.beacon) ?? b.victims[1];
        v.beacon = false;
        D.teleport(v.x + 5, v.z + 3, Math.atan2(5, 3));
        this.ops.sendKoda();
        this.dog.x = v.x + 0.6;
        this.dog.z = v.z;
        this.ops.search!.target = v;
        this.ops.search!.work = 2.2;
        // (the watch camera lifts its target 4 m: aim under the snow to frame Koda)
        this.qaView = { at: new THREE.Vector3(v.x, this.terrain.height(v.x, v.z) - 3.4, v.z), yaw: 0.9, pitch: 0.42, dist: 7 };
        return true;
      }
      case 'queue': {
        // first thing, before the runs open: the guests waiting at the lift
        this.p.active = null;
        this.startDay({ seed: 77, kind: 'bluebird', danger: 3, snow: 20, calls: [], daily: false, date: null });
        this.panels.close();
        this.p.patrolDay!.phase = 'control';
        for (const z of this.ops.day.zones) Object.assign(z, { done: true, load: 0.05 });
        D.teleport(486, 222, 1);
        this.cam.yaw = 1;
        this.cam.pitch = 0.12;
        return true;
      }
      case 'front': {
        // the middle of a patrol day with a front over the mountain: the chair on hold, nobody flying
        this.p.active = null;
        this.startDay({ seed: 77, kind: 'powder', danger: 3, snow: 30, calls: [{ type: 'lostdog', seed: 5, at: 600 }], daily: false, date: null, turn: { kind: 'storm', from: 700, to: 900 } });
        this.panels.close();
        this.p.patrolDay!.phase = 'control';
        for (const z of this.ops.day.zones) Object.assign(z, { done: true, load: 0.05 });
        openRuns(this.ops.day);
        this.p.weather.turn = { kind: 'storm', from: 700, to: 900 };
        this.p.weather.minute = 790;
        D.teleport(480, 242, 0.05);
        this.cam.yaw = 0.05;
        this.cam.pitch = 0.1;
        return true;
      }
      case 'street': {
        D.teleport(453, 405, 0);
        this.cam.pitch = 0.16;
        return true;
      }
      default:
        return false;
    }
  }

  /** For the browser test scripts. */
  /** The read-only view behind `window.game` (see snapshot.ts): plain values only, built on each read. */
  publicState(): GameSnapshot {
    const p = this.p;
    const f = this.focusPos();
    const r = p.active;
    const step = r ? currentStep(r) : null;
    const res = this.pack.result;
    const rk = rank(p);
    return {
      state: this.state,
      panel: this.panels.open,
      day: p.weather.day,
      minute: Math.floor(p.weather.minute),
      funds: p.funds,
      reputation: p.rep,
      rank: { index: rk, name: RANKS[rk].name },
      mode: this.mode,
      position: { x: f.x, y: f.y, z: f.z },
      speedKmh: this.speedNow() * 3.6,
      heading: (-this.headingNow() * 180) / Math.PI,
      heli: { altitudeAboveGround: heliAgl(this.heli, this.terrain), landed: this.heli.landed, rotor: this.heli.rotor },
      koda: { mode: this.dog.mode, distance: Math.hypot(this.dog.x - f.x, this.dog.z - f.z) },
      weather: { sky: this.cond.sky, windKmh: this.cond.windKmh, tempC: this.cond.temp, snow: this.cond.snow, grounded: this.cond.grounded, avalancheDanger: avalancheDanger(p.weather, this.cond) },
      mission: r && step ? { id: r.id, title: mission(r.id).title, step: r.step, steps: mission(r.id).steps.length, stepKind: step.kind, objective: step.text, seconds: r.time } : null,
      action: this.state === 'play' && this.lastAct ? { ...this.lastAct } : null,
      progress: {
        storyDone: MISSIONS.filter((m) => !m.dynamic && done(p, m.id)).length,
        storyTotal: MISSIONS.filter((m) => !m.dynamic).length,
        calloutsAnswered: MISSIONS.filter((m) => m.dynamic).reduce((a, m) => a + (p.completed[m.id] ?? 0), 0),
        badges: p.badges.length,
        badgesTotal: BADGES.length,
        buildings: [...p.upgrades],
      },
      avalanche: { fired: this.pack.fired, settled: this.pack.done, releasedShare: res.weakTotal ? res.weakReleased / res.weakTotal : 0, reachedRoad: res.roadHit },
      assists: { heliHover: p.settings.heliAssist, sledClimb: p.settings.sledAssist, routeLine: p.settings.routeLine },
    };
  }

  debug() {
    return {
      game: this,
      profile: () => this.p,
      /** reduced motion (QA): whether the camera honours it, and how much shake is left */
      motion: () => ({ reduced: this.cam.reduced, shake: this.cam.shakeScale }),
      /** the last hit-stop as the game ran it, frame by frame: each frame's wall seconds and the world seconds it advanced */
      feel: () => this.feelTrace.map((f) => ({ ...f })),
      /**
       * The rides between jobs (QA): the director's state and every moment staged so far this session;
       * `cue(kind)` stages one now where you are (a landmark by its id), as the director would.
       */
      journey: () => ({ quiet: this.journey.quiet, due: this.journey.due, riding: this.journey.riding, seen: [...this.journey.seen], log: this.journeyLog.map((l) => ({ ...l })) }),
      cue: (kind: string) => this.cueMoment(kind),
      /** the valley's animals in a row, for the art bible (a new patrol clears them) */
      lineup: (x: number, z: number, yaw: number) => this.moments.lineup(x, z, yaw),
      /** the Kessel kit (QA): how much is placed, in how many draw calls, and the pieces nearest a point */
      /** which code-built meshes the MeshCraft models replaced */
      models: () => ({ ...this.modelled }),
      /** the audio files (QA): format, theme on, intensity, how many voice lines have played */
      audio: () => this.audio.stats(),
      /** QA: play one of the engine's sounds by name, and read the output level */
      sound: (name: string, ...args: unknown[]) => (this.audio as unknown as Record<string, (...a: unknown[]) => void>)[name]?.(...args),
      level: () => this.audio.level(),
      hearth: () => ({ at: this.station.hearthAt(new THREE.Vector3()).toArray(), indoors: this.indoors, particles: this.particles.count, atlas: this.particles.uniforms.uUseAtlas.value }),
      /** set an effect off where you are looking (QA and the trailer): a charge, or the powder cloud */
      fx: (what: 'blast' | 'cloud', x: number, z: number) => {
        const y = this.terrain.height(x, z);
        if (what === 'blast') this.particles.blast(x, y, z);
        else for (let i = 0; i < 160; i++) this.particles.cloud(x + (Math.random() - 0.5) * 30, y + 1, z + (Math.random() - 0.5) * 30, 0, 8, 1);
      },
      /** the forest's level of detail: cells near and far, and a switch for A/B checks */
      forest: (lod?: boolean) => {
        if (lod !== undefined) this.forest.setLod(lod);
        return this.forest.stats();
      },
      kit: (x?: number, z?: number, kind?: string) => ({
        loaded: this.kitLoaded,
        placed: this.kitView.placed,
        drawCalls: this.kitView.drawCalls,
        near:
          x === undefined || z === undefined
            ? []
            : this.scattered
                .filter((p) => !kind || p.kind.startsWith(kind))
                .map((p) => ({ ...p, d: Math.hypot(p.x - x, p.z - z) }))
                .sort((a, b) => a.d - b.d)
                .slice(0, 5),
      }),
      sharpMap: () => this.sharpMap,
      route: () => ({ dots: this.markers.routeDots, way: this.way ? { roads: this.way.roads, length: Math.round(this.way.length), points: this.way.pts.length } : null }),
      actor: () => ({ yaw: this.walker.yaw, speed: this.walker.speed, camYaw: this.cam.yaw, x: this.walker.x, z: this.walker.z }),
      info: () => ({ calls: this.rig.renderer.info.render.calls, tris: this.rig.renderer.info.render.triangles, heli: { ...this.heli }, dog: { mode: this.dog.mode, anim: this.dog.anim, x: this.dog.x, z: this.dog.z } }),
      /** the step the job is on, and how the mountain stands */
      job: () => (this.p.active ? currentStep(this.p.active) : null),
      mountain: () => ({ ...this.mountain.state, status: this.mountain.status(), guests: this.mountain.guests.list.map((g) => ({ state: g.state, s: g.s, x: g.x, z: g.z })) }),
      state: () => ({ mode: this.mode, pos: this.pos2(), active: this.p.active, fps: Math.round(this.fps), step: this.p.active ? currentStep(this.p.active)?.kind : null, watching: this.watching, pack: { fired: this.pack.fired, done: this.pack.done, moving: this.pack.moving, result: this.pack.result } }),
      teleport: (x: number, z: number, yaw = 0) => {
        if (this.mode === 'sled') {
          this.sled.x = x;
          this.sled.z = z;
          this.sled.yaw = yaw;
          this.sled.y = this.terrain.height(x, z);
        } else if (this.mode === 'heli') {
          this.heli.x = x;
          this.heli.z = z;
          this.heli.yaw = yaw;
          this.heli.y = Math.max(this.heli.y, this.terrain.height(x, z) + 40);
        } else if (this.mode === 'skis') {
          this.skis.x = x;
          this.skis.z = z;
          this.skis.yaw = yaw;
          this.skis.y = this.terrain.height(x, z);
        } else this.placeWalker(x, z, yaw);
        this.cam.snapBehind(yaw);
      },
      sledTo: (x: number, z: number) => {
        this.sled.x = x;
        this.sled.z = z;
        this.sled.y = this.terrain.height(x, z);
      },
      heliTo: (x: number, z: number, y: number) => {
        this.heli.x = x;
        this.heli.z = z;
        this.heli.y = y;
        // arrive in a hover: a flight before the jump does not carry the helicopter on past the spot
        this.heli.vx = this.heli.vy = this.heli.vz = 0;
        this.heli.landed = false;
        this.heli.running = true;
        this.heli.rotor = 1;
      },
      dogTo: (x: number, z: number) => {
        this.dog.x = x;
        this.dog.z = z;
      },
      setTime: (minute: number) => (this.p.weather.minute = minute),
      setDay: (d: number) => (this.p.weather.day = d),
      accept: (id: string) => this.accept(id),
      complete: (id: string) => complete(this.p, id),
      funds: (n: number) => (this.p.funds = n),
      rep: (n: number) => (this.p.rep = n),
      apply: () => this.applyProfile(),
      camYaw: (y: number) => (this.cam.yaw = y),
      camPitch: (y: number) => (this.cam.pitch = y),
      closePanel: () => this.panels.close(),
      save: () => this.save(),
      missions: () => MISSIONS.map((m) => m.id),
      /** stage a named view for the evidence screenshots (scripts/shots.mjs); false when unknown */
      stage: (name: string) => this.stage(name),
      /** the field lessons: learned, and the one up now */
      lessons: () => ({ seen: [...this.fieldSeen], up: this.fieldUp?.id ?? null, text: this.fieldUp?.text ?? null, on: this.lessonsOn }),
    };
  }
}
