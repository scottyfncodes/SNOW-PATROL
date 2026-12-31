import type { Input } from '../core/input';
import { CHARGE_LABEL } from '../missions/control';

/** A handful of drawn glyphs; nothing from an icon font. */
export const ICON = {
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  paw: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="6" cy="10" r="2.2"/><circle cx="18" cy="10" r="2.2"/><circle cx="9.3" cy="6" r="2.2"/><circle cx="14.7" cy="6" r="2.2"/></svg>',
  off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h9"/></svg>',
  charge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="9" height="11" rx="1.5"/><path d="M5 15h9M9.5 10V7c0-2 1.500-3 3.500-3h1M18 2.500v3M16.500 4h3"/></svg>',
  skis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 3l12 17M10 3l9 13"/><path d="M15 20h4"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  bark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 10h4l5-4v12l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M19 6.5c3 3 3 8 0 11"/></svg>',
  trick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M17 2.5v4h4"/></svg>',
  jump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7 9l5-5 5 5"/><path d="M4 20c2.5-2.2 13.5-2.2 16 0"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
};

/** Weather glyphs for the forecast, drawn as instruments would. */
export function skyGlyph(sky: string): string {
  const sun = '<circle cx="12" cy="12" r="4.5" fill="var(--sun, #f2b33d)"/><g stroke="var(--sun, #f2b33d)" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g>';
  const cloud = (c: string, dy = 0) => `<path transform="translate(0 ${dy})" d="M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.3 3.3 0 0 0 7 18z" fill="${c}"/>`;
  const flakes = '<g fill="var(--flake, #eef2f5)"><circle cx="8" cy="21" r="1.2"/><circle cx="12.5" cy="22.5" r="1.2"/><circle cx="17" cy="21" r="1.2"/></g>';
  const inner = sky === 'clear' ? sun : sky === 'cloud' ? cloud('var(--cloud, #c9d3dc)') : sky === 'snow' ? cloud('var(--cloud, #c9d3dc)', -3) + flakes : cloud('var(--cloud-storm, #8c98a4)', -3) + flakes + '<path d="M3 10h5M2 14h4" stroke="var(--flake, #eef2f5)" stroke-width="1.8" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 24 24">${inner}</svg>`;
}

export interface TaskInfo {
  family: string;
  title: string;
  objective: string;
  steps: number;
  current: number;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

/** what a prompt beside a button must not cover */
const COACH_CLEAR = '.task, .compass, .wp-dist, .cond, .radio.on, .speedo, .alt, .act, .chip, .aimpanel, .beaconpanel';

export class Hud {
  readonly root: HTMLElement;
  private task: HTMLElement;
  private compass: HTMLElement;
  private tape: HTMLElement;
  private wp: HTMLElement;
  private wpDist: HTMLElement;
  private time: HTMLElement;
  private wx: HTMLElement;
  private dangerLvl: HTMLElement;
  private dangerTxt: HTMLElement;
  private fundsEl: HTMLElement;
  private act: HTMLButtonElement;
  private actLabel: HTMLElement;
  private ringCircle: SVGCircleElement;
  readonly chips: Record<'off' | 'skis' | 'koda' | 'map' | 'bark', HTMLButtonElement>;
  private aimEl: HTMLElement;
  private beaconEl: HTMLElement;
  readonly pause: HTMLButtonElement;
  private lever: HTMLElement;
  private speedo: HTMLElement;
  private radioEl: HTMLElement;
  private radioT = 0;
  private toastEl: HTMLElement;
  /** a landmark's name on the way, like a caption in a field notebook */
  private placeEl: HTMLElement;
  private placeT = 0;
  private toastT = 0;
  private alertEl: HTMLElement;
  private scanEl: HTMLElement;
  private altEl: HTMLElement;
  private hintEl: HTMLElement;
  private coachEl: HTMLElement;
  /** the button a prompt points at, when the layout decides where it is */
  private coachTarget: HTMLElement | null = null;
  private coachText: HTMLElement;
  private coachId = '';
  private skipEl: HTMLButtonElement;
  readonly trickBtn: HTMLButtonElement;
  readonly jumpBtn: HTMLButtonElement;
  private jumpRing: SVGCircleElement;
  private actions: HTMLElement;
  private speedLines: HTMLElement;
  private popEl: HTMLElement;
  private popT = 0;
  private miniCanvas: HTMLCanvasElement;
  private miniLabel: HTMLElement;
  private lastTask = '';
  private cond: HTMLElement;
  private compassW = 0;
  private cache = new Map<string, string>();
  private queue: { who: string; text: string; secs: number; idle?: boolean }[] = [];
  /** the line up now is small talk */
  private idleUp = false;

  constructor(parent: HTMLElement, input: Input) {
    this.root = el('div', 'hud hidden');
    parent.appendChild(this.root);
    this.task = el('div', 'task housing');
    this.compass = el('div', 'compass housing');
    this.tape = el('div', 'tape');
    this.wp = el('div', 'wp');
    this.compass.append(this.tape, el('div', 'center'), this.wp);
    this.wpDist = el('div', 'wp-dist housing');
    const cond = el('div', 'cond');
    const tbox = el('div', 'box wx');
    this.time = el('div', 'big');
    this.wx = el('div', 'small');
    tbox.append(this.time, this.wx);
    const dbox = el('div', 'box');
    const drow = el('div', 'danger');
    this.dangerLvl = el('div', 'lvl d3', '3');
    this.dangerTxt = el('div', 'small');
    const dcol = el('div');
    dcol.append(el('div', 'label', 'Avalanche'), this.dangerTxt);
    drow.append(this.dangerLvl, dcol);
    dbox.append(drow);
    const fbox = el('div', 'box');
    this.fundsEl = el('div', 'big', '0');
    fbox.append(this.fundsEl, el('div', 'small', 'funds'));
    this.pause = el('button', 'iconbtn', ICON.pause) as HTMLButtonElement;
    this.pause.setAttribute('aria-label', 'Pause');
    dbox.setAttribute('aria-label', 'Avalanche danger');
    // one slim strip of instruments rather than three separate cards
    const strip = el('div', 'strip housing');
    strip.append(tbox, dbox, fbox);
    // Character Evolution: the map is navigation, so it lives in the top bar beside pause (an icon
    // button; its word stays in the DOM for screen readers and tests), not in the thumb cluster
    const map = el('button', 'iconbtn mapbtn', `${ICON.map}<span class="sr">Map</span>`) as HTMLButtonElement;
    map.setAttribute('aria-label', 'Map');
    cond.append(strip, this.pause, map);

    const actions = el('div', 'actions');
    const side = el('div', 'side');
    const chip = (icon: string, label: string) => {
      const b = el('button', 'chip', `${icon}<span>${label}</span>`) as HTMLButtonElement;
      return b;
    };
    this.chips = { koda: chip(ICON.paw, 'Koda'), skis: chip(ICON.skis, 'Skis'), off: chip(ICON.off, 'Get off'), map: map, bark: chip(ICON.bark, 'Bark') };
    // the thumb cluster: round buttons on an arc round the action button, filled in order (setChips)
    side.append(this.chips.off, this.chips.skis, this.chips.koda, this.chips.bark);
    // the map button is a minimap: the ground round you, north up (the district you are in is read
    // out with its name, and called out on screen as you enter it)
    this.miniCanvas = document.createElement('canvas');
    this.miniCanvas.width = this.miniCanvas.height = 112;
    this.miniCanvas.className = 'mini';
    this.miniCanvas.setAttribute('aria-hidden', 'true');
    this.miniLabel = map.querySelector('.sr') ?? el('span', 'sr', 'Map');
    map.classList.add('minimap');
    map.querySelector('svg')?.remove();
    map.prepend(this.miniCanvas);
    this.lever = el('div', 'lever hidden');
    const up = el('button', 'chip', `${ICON.up}<span>Climb</span>`);
    const down = el('button', 'chip', `${ICON.down}<span>Descend</span>`);
    this.lever.append(up, down);
    input.bind(up, 'up');
    input.bind(down, 'down');
    // TRICK: only on skis, only does anything in the air
    this.trickBtn = el('button', 'act trick hidden', `${ICON.trick}<span>Trick</span>`) as HTMLButtonElement;
    this.trickBtn.setAttribute('aria-label', 'Trick: in the air tap to grab, hold to spin, with forward or back to flip, on a diagonal for a cork, a misty, a Japan or a Blunt; on the snow hold with forward or back to butter, to a side to butter spin');
    input.bind(this.trickBtn, 'trick');
    this.act = el('button', 'act') as HTMLButtonElement;
    this.actLabel = el('span');
    // the progress ring round a round button: a hold's work on the action button, the crouch on JUMP
    const ring = () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('aria-hidden', 'true');
      svg.classList.add('ring');
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', '50');
      c.setAttribute('cy', '50');
      c.setAttribute('r', '46');
      c.setAttribute('stroke-dasharray', `${Math.PI * 92}`);
      c.setAttribute('stroke-dashoffset', `${Math.PI * 92}`);
      svg.appendChild(c);
      return { svg, c };
    };
    const ar = ring();
    this.ringCircle = ar.c;
    this.act.append(ar.svg, this.actLabel);
    input.bind(this.act, 'action');
    // JUMP: on skis, the corner button. Hold to crouch (the ring fills with the charge), let go to jump
    this.jumpBtn = el('button', 'act jump hidden', `${ICON.jump}<span>Jump</span>`) as HTMLButtonElement;
    this.jumpBtn.setAttribute('aria-label', 'Jump: hold to crouch, let go to jump. Longer is higher; let go at the lip for big air');
    const jr = ring();
    this.jumpRing = jr.c;
    this.jumpBtn.prepend(jr.svg);
    input.bind(this.jumpBtn, 'jump');
    actions.append(side, this.lever, this.trickBtn, this.act, this.jumpBtn);
    this.actions = actions;

    this.speedo = el('div', 'speedo housing hidden');
    this.aimEl = el('div', 'aimpanel housing hidden');
    this.beaconEl = el('div', 'beaconpanel housing hidden');
    this.beaconEl.setAttribute('role', 'status');
    this.beaconEl.setAttribute('aria-label', 'Avalanche transceiver');
    this.speedLines = el('div', 'speedlines');
    this.speedLines.setAttribute('aria-hidden', 'true');
    this.popEl = el('div', 'trickpop');
    this.popEl.setAttribute('role', 'status');
    this.popEl.setAttribute('aria-live', 'polite');
    this.radioEl = el('div', 'radio housing');
    this.toastEl = el('div', 'toast housing');
    this.alertEl = el('div', 'alert housing');
    this.placeEl = el('div', 'place housing');
    this.placeEl.setAttribute('role', 'status');
    this.placeEl.setAttribute('aria-live', 'polite');
    // screen readers: the radio and the toasts are read out as they arrive, an incoming call at once;
    // the objective is read when it changes (it is only rewritten when it does)
    this.radioEl.setAttribute('role', 'log');
    this.radioEl.setAttribute('aria-live', 'polite');
    this.radioEl.setAttribute('aria-label', 'Radio');
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');
    this.alertEl.setAttribute('role', 'alertdialog');
    this.alertEl.setAttribute('aria-live', 'assertive');
    this.alertEl.setAttribute('aria-label', 'Incoming call');
    this.task.setAttribute('aria-live', 'polite');
    this.scanEl = el('div', 'scan', '<div class="ret"></div><div class="bar housing"><div class="l"></div><div class="p"><i></i></div></div>');
    this.altEl = el('div', 'alt housing hidden');
    this.hintEl = el('div', 'hint', '<div class="ghost"></div><div>Drag on the left to move<br/>Drag on the right to look</div>');
    // the cards that stack under the instruments on a phone held upright (on a landscape screen the
    // stack lays nothing out itself: `display: contents`, each card keeps its own place)
    this.skipEl = el('button', 'skiptut hidden', 'Skip tutorial') as HTMLButtonElement;
    const stack = el('div', 'stack');
    stack.append(this.task, this.skipEl, this.compass, this.wpDist, this.toastEl, this.radioEl);
    this.cond = cond;
    // the first patrol's coaching: a paper tag beside the control it is about, and a way out
    this.coachEl = el('div', 'coach hidden', '<div class="ring" aria-hidden="true"></div><div class="tag"><span class="t"></span></div>');
    this.coachEl.setAttribute('role', 'status');
    this.coachEl.setAttribute('aria-live', 'polite');
    this.coachText = this.coachEl.querySelector('.t') as HTMLElement;

    this.root.append(this.speedLines, stack, cond, actions, this.speedo, this.aimEl, this.beaconEl, this.alertEl, this.scanEl, this.altEl, this.hintEl, this.coachEl, this.popEl, this.placeEl);
    window.addEventListener('resize', () => this.layout());
    // the instruments widen when the funds gain a digit: the compass moves over for them
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => this.layout()).observe(cond);
    window.visualViewport?.addEventListener('resize', () => this.layout());
    // compass ticks
    for (let d = 0; d < 360; d += 15) {
      const t = el('div', d % 45 === 0 ? 'tick big' : 'tick');
      t.dataset.deg = String(d);
      this.tape.appendChild(t);
      if (d % 90 === 0) {
        const c = el('div', `card${d === 0 ? ' n' : ''}`, ['N', 'E', 'S', 'W'][d / 90]);
        c.dataset.deg = String(d);
        this.tape.appendChild(c);
      }
    }
  }

  show(on: boolean) {
    this.root.classList.toggle('hidden', !on);
    if (on) requestAnimationFrame(() => this.layout());
  }

  setTask(t: TaskInfo | null, freeHint: string) {
    const key = t ? `${t.title}|${t.objective}|${t.current}` : `free|${freeHint}`;
    if (key === this.lastTask) return;
    this.lastTask = key;
    if (!t) {
      this.task.className = 'task housing free';
      this.task.innerHTML = `<div class="fam label">Free patrol</div><div class="title">The valley is yours</div><div class="obj">${freeHint}</div>`;
      // the card changed size: the compass finds its place again
      this.layout();
      return;
    }
    this.task.className = 'task housing';
    let pips = '';
    for (let i = 0; i < t.steps; i++) pips += `<b class="${i < t.current ? 'done' : i === t.current ? 'now' : ''}"></b>`;
    this.task.innerHTML = `<div class="fam label"><i></i>${t.family}</div><div class="title">${t.title}</div><div class="obj">${t.objective}</div><div class="pips">${pips}</div>`;
    this.layout();
  }

  /**
   * On a landscape phone the compass sits in whatever room the task card and the instruments
   * leave at the top; when there is too little, it drops under them. Measured only when the
   * layout changes, never per frame.
   */
  layout() {
    this.placeCoach();
    const c = this.compass.style;
    const d = this.wpDist.style;
    const t = this.toastEl.style;
    const ra = this.radioEl.style;
    const al = this.altEl.style;
    c.left = c.width = c.top = d.left = d.top = t.top = ra.top = al.top = al.transform = '';
    if (this.root.classList.contains('hidden') || window.innerWidth < window.innerHeight) {
      this.compassW = this.compass.clientWidth;
      return;
    }
    const task = this.task.getBoundingClientRect();
    const cond = this.cond.getBoundingClientRect();
    const gap = cond.left - (task.width ? task.right : 0) - 20;
    let bottom = Math.max(task.bottom, cond.bottom);
    // where the compass and its waypoint end, from the layout (they may be hidden while this runs)
    let navBottom = cond.top + 52;
    if (gap >= 150) {
      // no task card (free patrol): the compass sits in the middle of the screen if it fits there
      const w = Math.min(300, gap);
      const x = task.width ? (cond.left + task.right) / 2 : Math.min(window.innerWidth / 2, cond.left - w / 2 - 16);
      c.left = d.left = `${Math.round(x)}px`;
      c.width = `${w}px`;
    } else {
      // under the instruments, lined up with their right edge
      const w = Math.min(280, cond.width);
      const below = Math.round(cond.bottom + 6);
      c.left = d.left = `${Math.round(cond.right - w / 2)}px`;
      c.width = `${w}px`;
      c.top = `${below}px`;
      // the thin compass, then its waypoint right under it
      d.top = `${below + 26}px`;
      bottom = Math.max(task.bottom, below + 48);
      navBottom = below + 48;
    }
    t.top = `${Math.round(bottom + 8)}px`;
    // the pilot's readout: on the right, under the instruments and the compass
    al.top = `${Math.round(gap >= 150 ? cond.bottom + 10 : bottom + 6)}px`;
    al.transform = 'none';
    // a short landscape screen: the radio sits under the task card, away from both thumbs
    // (with no task card it sits under the compass and its waypoint instead)
    // (the one-line task card can end above the waypoint, so it clears whichever is lowest)
    if (window.innerHeight <= 460)
      ra.top = `${Math.round(Math.max(task.width ? task.bottom : 0, navBottom) + 8)}px`;
    this.compassW = this.compass.clientWidth;
  }

  /** Write text only when it changed: the HUD updates every frame, the DOM should not. */
  private put(key: string, e: HTMLElement, v: string, html = false) {
    if (this.cache.get(key) === v) return;
    this.cache.set(key, v);
    if (html) e.innerHTML = v;
    else e.textContent = v;
  }

  /** Heading in degrees (0 = north), and the bearing to a waypoint. */
  setCompass(heading: number, bearing: number | null, dist: number, label: string) {
    const w = this.compassW || (this.compassW = this.compass.clientWidth) || 300;
    const span = 120;
    const pxPer = w / span;
    for (const c of Array.from(this.tape.children) as HTMLElement[]) {
      let d = Number(c.dataset.deg) - heading;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      c.style.display = Math.abs(d) > span / 2 ? 'none' : '';
      c.style.left = `${w / 2 + d * pxPer}px`;
    }
    if (bearing === null) {
      this.wp.style.display = 'none';
      this.wpDist.style.display = 'none';
      return;
    }
    let d = bearing - heading;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    const clamped = Math.max(-span / 2 + 3, Math.min(span / 2 - 3, d));
    this.wp.style.display = '';
    this.wp.style.left = `${w / 2 + clamped * pxPer}px`;
    this.wp.style.opacity = Math.abs(d) > span / 2 ? '0.6' : '1';
    this.wpDist.style.display = '';
    const dtxt = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    // the place's name gives way on a narrow screen; the distance never does
    const nm = label.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    this.put('wp', this.wpDist, `${label ? `<span class="nm">${nm}</span> ` : ''}<span class="d">${dtxt}</span>`, true);
  }

  setConditions(time: string, wx: string, danger: number, dangerTxt: string, funds: number) {
    this.put('time', this.time, time);
    this.put('wx', this.wx, wx);
    this.put('lvl', this.dangerLvl, String(danger));
    if (this.dangerLvl.className !== `lvl d${danger}`) this.dangerLvl.className = `lvl d${danger}`;
    this.put('dtxt', this.dangerTxt, dangerTxt);
    this.setFunds(funds);
  }

  /**
   * `quiet`: a nice-to-have (petting Koda, who is nearly always at your heel) shows as a small paper
   * button; anything the job or the place offers takes the big button and pops in.
   */
  setAction(label: string | null, red = false, progress = 0, enabled = true, quiet = false) {
    const was = this.actLabel.textContent;
    const hidden = this.act.classList.contains('hidden');
    this.act.classList.toggle('hidden', !label);
    if (!label) return;
    if (was !== label || hidden) {
      this.actLabel.textContent = label;
      // a new thing to do pops in, so you notice the button changed under your thumb
      this.act.classList.remove('pop');
      void this.act.offsetWidth;
      this.act.classList.add('pop');
    }
    this.act.classList.toggle('red', red);
    this.act.classList.toggle('quiet', quiet && !red);
    // one long word (WORKBENCH) sets a little tighter so it stays inside the circle
    this.act.classList.toggle('long', label.split(' ').some((w) => w.length >= 8));
    this.act.classList.toggle('disabled', !enabled);
    const off = (Math.PI * 92 * (1 - progress)).toFixed(1);
    if (this.ringCircle.getAttribute('stroke-dashoffset') !== off) this.ringCircle.setAttribute('stroke-dashoffset', off);
  }

  /** A held job finished: the button flashes. */
  actDone() {
    this.act.classList.remove('done');
    void this.act.offsetWidth;
    this.act.classList.add('done');
  }

  private fundsShown = -1;
  private fundsTarget = 0;
  /** Funds count up when you are paid, with the amount floating off the box. */
  setFunds(funds: number) {
    if (funds === this.fundsTarget && this.fundsShown >= 0) return;
    const gain = funds - this.fundsTarget;
    this.fundsTarget = funds;
    if (this.fundsShown < 0 || gain <= 0 || this.root.classList.contains('hidden')) {
      this.fundsShown = funds;
      this.fundsEl.textContent = String(funds);
      return;
    }
    const f = el('div', 'gain', `+${gain}`);
    this.fundsEl.parentElement!.appendChild(f);
    setTimeout(() => f.remove(), 1600);
    this.fundsEl.parentElement!.classList.add('paid');
  }

  /**
   * The contextual controls. Each shows only when it can be used; the shown ones take the arc's slots in
   * order (nearest the action button first), so the cluster never leaves a gap. `on` marks a state that
   * is engaged (skis on, Koda told to stay or on a scent) with the nav-pencil blue ring.
   */
  setChips(c: { off?: string | null; skis?: string | null; charge?: boolean; koda?: string | null; kodaOn?: boolean; skisOn?: boolean; bark?: boolean }) {
    this.chips.bark.classList.toggle('hidden', !c.bark);
    const set = (b: HTMLButtonElement, t: string | null | undefined) => {
      b.classList.toggle('hidden', !t);
      if (t) {
        const s = b.querySelector('span')!;
        if (s.textContent !== t) s.textContent = t;
      }
    };
    set(this.chips.off, c.off);
    set(this.chips.skis, c.skis);
    // at a gun, or above a slope with a charge in hand, the skis button picks the size of it
    if (this.chips.skis.dataset.icon !== (c.charge ? 'charge' : 'skis')) {
      this.chips.skis.dataset.icon = c.charge ? 'charge' : 'skis';
      this.chips.skis.querySelector('svg')!.outerHTML = c.charge ? ICON.charge : ICON.skis;
    }
    this.chips.skis.setAttribute('aria-label', c.charge ? `Charge: ${c.skis}. Change it` : 'Skis');
    set(this.chips.koda, c.koda);
    this.chips.koda.classList.toggle('on', !!c.kodaOn);
    this.chips.skis.classList.toggle('on', !!c.skisOn);
    if (c.charge) this.chips.skis.removeAttribute('aria-pressed');
    else this.chips.skis.setAttribute('aria-pressed', String(!!c.skisOn));
    this.chips.koda.setAttribute('aria-label', c.koda ? `Koda: ${c.koda}` : 'Koda');
    let slot = 0;
    for (const b of [this.chips.off, this.chips.skis, this.chips.koda, this.chips.bark]) {
      const v = b.classList.contains('hidden') ? '' : String(slot++);
      if (b.dataset.slot !== v) b.dataset.slot = v;
    }
  }

  /** The gun's sight: charge, elevation, where the round lands, and whether it is safe to fire. */
  setAim(a: { gun: string; charge: number; elev: number; range: number; target: string | null; status: string; safe: boolean } | null) {
    this.aimEl.classList.toggle('hidden', !a);
    if (!a) return;
    this.put('aim', this.aimEl, `<div class="label">${a.gun} · ${CHARGE_LABEL[a.charge]} charge</div><div class="big">${Math.round(a.elev)}°<span class="u"> elevation · ${Math.round(a.range)} m</span></div><div class="tgt ${a.target ? 'on' : ''}">${a.target ? `On target: ${a.target}` : 'Off target: aim at a start zone'}</div><div class="small">${a.status}</div><div class="safe ${a.safe ? 'good' : 'bad'}"><i></i>${a.safe ? 'Runs closed, path clear' : 'Not safe to fire'}</div>`, true);
  }

  /**
   * The avalanche transceiver and the survival clock: the search stage, the distance, the arrow (turned
   * to the screen: \`turn\` radians, null when there is none), the odds and the minutes, and while you are
   * caught, how much air you have.
   */
  setBeacon(b: { stage: string; distance: number; turn: number | null; odds: number; minutes: number; left: number; air?: number | null } | null) {
    this.beaconEl.classList.toggle('hidden', !b);
    if (!b) return;
    if (b.air !== undefined && b.air !== null) {
      this.put('beacon', this.beaconEl, `<div class="label">Caught: swim!</div><div class="meter air"><i style="width:${Math.round(b.air * 100)}%"></i></div><div class="small">Mash the button to stay on top</div>`, true);
      return;
    }
    const stage = b.stage === 'signal' ? 'Signal search' : b.stage === 'coarse' ? 'Coarse search' : 'Fine search';
    const hint = b.stage === 'signal' ? 'No signal: sweep the debris in strips' : b.stage === 'coarse' ? 'Follow the arrow' : 'Go low: find the lowest reading, then probe';
    const arrow = b.turn === null ? '' : `<svg class="arrow" viewBox="0 0 40 40" style="transform:rotate(${Math.round((b.turn * 180) / Math.PI)}deg)"><path d="M20 4l10 22-10-6-10 6z"/></svg>`;
    const pct = Math.round(b.odds * 100);
    this.put('beacon', this.beaconEl, `<div class="label">${stage} · ${b.left} buried</div><div class="row">${arrow}<div class="big">${b.stage === 'signal' ? '--' : b.distance.toFixed(1)}<span class="u"> m</span></div></div><div class="small">${hint}</div><div class="meter ${pct > 80 ? 'good' : pct > 40 ? 'warn' : 'bad'}" role="progressbar" aria-label="Survival odds" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div><div class="small">${pct}% survival · ${Math.floor(b.minutes)} min buried</div>`, true);
  }

  setLever(on: boolean) {
    this.lever.classList.toggle('hidden', !on);
  }

  /** The speedo; on skis it carries the style meter (0..1) under it, lit gold while the meter pays out. */
  setSpeedo(kmh: number | null, sub: string, style: number | null = null, hot = false, clock = false) {
    this.speedo.classList.toggle('hidden', kmh === null);
    if (kmh === null) return;
    const meter = style === null ? '' : `<span class="style${hot ? ' hot' : ''}" aria-label="Style"><i style="width:${hot ? 100 : Math.round(style * 100)}%"></i><b>${hot ? 'Style x2' : 'Style'}</b></span>`;
    this.put('speedo', this.speedo, `<span class="v">${Math.round(kmh)}</span><span class="u">km/h</span><span class="u${clock ? ' clock' : ''}">${sub}</span>${meter}`, true);
  }

  /**
   * The ski buttons. `skiing`: JUMP takes the corner and the action button moves out to the slot beside
   * it, which it shares with TRICK (`trick`: TRICK is up there; a job or a lift on the snow takes it back).
   * `air`: TRICK is lit. `charge`: JUMP is held, 0..1 into the crouch (its ring fills), else null.
   */
  setSki(skiing: boolean, trick: boolean, air: boolean, charge: number | null) {
    this.actions.classList.toggle('skiing', skiing);
    this.jumpBtn.classList.toggle('hidden', !skiing);
    this.trickBtn.classList.toggle('hidden', !trick);
    this.trickBtn.classList.toggle('air', air);
    // the trick takes the action button's slot while it is up (the two never show together)
    this.actions.classList.toggle('tricking', trick);
    this.jumpBtn.classList.toggle('held', charge !== null);
    const off = (Math.PI * 92 * (1 - (charge ?? 0))).toFixed(1);
    if (this.cache.get('jumpRing') !== off) {
      this.cache.set('jumpRing', off);
      this.jumpRing.setAttribute('stroke-dashoffset', off);
    }
  }

  /** Speed lines at the edges of the screen, 0..1. */
  setSpeedLines(k: number) {
    const v = k < 0.02 ? '0' : k.toFixed(2);
    if (this.cache.get('lines') === v) return;
    this.cache.set('lines', v);
    this.speedLines.style.opacity = v;
  }

  /** A trick callout in the middle of the screen: the trick, then the landing and its points. */
  trickPop(title: string, sub = '', kind: 'trick' | 'clean' | 'bad' | 'hot' = 'trick', secs = 1.2) {
    this.popEl.innerHTML = `<div class="t">${title}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    this.popEl.className = `trickpop on ${kind}`;
    this.popT = secs;
  }

  /**
   * The minimap: a north-up window on the map round you (`img` the valley map, `size` metres it spans),
   * you as an arrow, a gold dot for where you are going, and the district you are in under it.
   */
  drawMini(img: CanvasImageSource | null, imgSize: number, x: number, z: number, yaw: number, target: { x: number; z: number } | null, label: string) {
    const c = this.miniCanvas;
    const g = c.getContext('2d');
    if (!g) return;
    const span = 260;
    const W = c.width;
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#efe6d6';
    g.fillRect(0, 0, W, W);
    if (img) {
      const k = imgSize / 2000;
      const sx = (x + 1000) * k - (span * k) / 2;
      const sz = (z + 1000) * k - (span * k) / 2;
      g.drawImage(img, sx, sz, span * k, span * k, 0, 0, W, W);
    }
    const m = W / span;
    if (target) {
      const tx = W / 2 + (target.x - x) * m;
      const tz = W / 2 + (target.z - z) * m;
      const d = Math.hypot(tx - W / 2, tz - W / 2);
      const r = W / 2 - 8;
      const px = d > r ? W / 2 + ((tx - W / 2) / d) * r : tx;
      const pz = d > r ? W / 2 + ((tz - W / 2) / d) * r : tz;
      g.fillStyle = '#f2c230';
      g.strokeStyle = '#3a2632';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, pz, 6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.translate(W / 2, W / 2);
    g.rotate(-yaw);
    g.fillStyle = '#d8382a';
    g.strokeStyle = '#f6ecdc';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(8, 9);
    g.lineTo(0, 4);
    g.lineTo(-8, 9);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(58,38,50,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2);
    g.stroke();
    this.put('mini', this.miniLabel, label ? `Map: ${label}` : 'Map');
  }

  /**
   * The pilot's readout: height above the snow (what you fly by), then altitude and ground speed, and
   * under 30 m the landing light: what is below (a marked LZ, flat ground, too steep) and whether you are
   * coming down gently enough (`vs`: vertical speed, m/s, + up).
   */
  setAlt(agl: number | null, elev = 0, speed = 0, vs = 0, below: 'lz' | 'flat' | 'steep' | null = null) {
    this.altEl.classList.toggle('hidden', agl === null);
    if (agl === null) return;
    let land = '';
    if (below && agl < 30) {
      const gentle = vs > -3.2 && speed < 4.5;
      const ok = below !== 'steep';
      const cls = !ok ? 'bad' : gentle ? 'good' : 'warn';
      const what = below === 'lz' ? 'Marked LZ' : below === 'flat' ? 'Flat ground' : 'Too steep to land';
      const how = !ok ? 'Find flatter snow' : speed >= 4.5 ? 'Slow down' : !gentle ? 'Ease the descent' : 'Settle down';
      land = `<div class="land ${cls}"><i></i>${what} · ${how}</div>`;
    }
    this.put('alt', this.altEl, `<div class="big">${Math.round(agl)} m<span class="u"> above ground</span></div><div class="small">${elev} m · ${Math.round(speed * 3.6)} km/h · ${vs >= 0 ? '+' : ''}${vs.toFixed(1)} m/s</div>${land}`, true);
  }

  setScan(label: string | null, progress: number) {
    this.scanEl.classList.toggle('on', !!label);
    if (!label) return;
    (this.scanEl.querySelector('.l') as HTMLElement).textContent = label;
    (this.scanEl.querySelector('.p i') as HTMLElement).style.width = `${Math.round(progress * 100)}%`;
  }

  hint(on: boolean) {
    this.hintEl.classList.toggle('hidden', !on);
  }

  /** The coach's prompt (coach.ts), or null; the action button pulses while a prompt points at it. */
  coach(p: { id: string; text: string; anchor: string } | null, touch = true) {
    const id = p ? `${p.id}:${p.text}:${touch}` : '';
    if (id === this.coachId) return;
    this.coachId = id;
    this.act.classList.toggle('coached', p?.anchor === 'action');
    this.jumpBtn.classList.toggle('coached', p?.anchor === 'jump');
    if (!p) {
      this.coachTarget = null;
      this.coachEl.classList.add('hidden');
      return;
    }
    this.coachEl.className = `coach at-${p.anchor}${touch ? '' : ' keys'}`;
    this.coachText.textContent = p.text;
    const lever = this.lever.querySelectorAll<HTMLElement>('.chip');
    this.coachTarget = p.anchor === 'climb' ? lever[0] : p.anchor === 'descend' ? lever[1] : p.anchor === 'jump' ? this.jumpBtn : null;
    this.placeCoach();
    // restart the arrival animation for each new prompt
    void this.coachEl.offsetWidth;
    this.coachEl.classList.add('in');
  }

  /**
   * A prompt that points at a button the layout moves: above it, its right edge on the button's, the
   * pointer over the button; or, if a card or button is in the way (the trick button, the chips that
   * arc over JUMP on a phone, the radio), lifted clear of it without the pointer.
   */
  private placeCoach() {
    const st = this.coachEl.style;
    const target = this.coachTarget;
    const b = target?.getBoundingClientRect();
    if (!target || !b?.width) {
      st.left = st.top = '';
      // the button is not up yet (it comes up with the vehicle, a frame behind the prompt): try again
      if (target) requestAnimationFrame(() => this.placeCoach());
      return;
    }
    const room = this.root.getBoundingClientRect();
    const tag = this.coachEl.querySelector('.tag') as HTMLElement;
    const w = tag.offsetWidth;
    const h = tag.offsetHeight;
    const clear = [...this.root.querySelectorAll<HTMLElement>(COACH_CLEAR)].filter((e) => e !== target && e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
    const x = Math.max(room.left + 8, b.right - w);
    let y = b.top - 12 - h;
    for (let moved = true; moved; ) {
      moved = false;
      for (const o of clear)
        if (x < o.right && x + w > o.left && y < o.bottom + 8 && y + h > o.top - 8) {
          y = o.top - 8 - h;
          moved = true;
        }
    }
    if (y < room.top + 8) y = b.top - 12 - h;
    // lifted past something, a pointer would point at that instead: the button's own pulse shows the way
    this.coachEl.classList.toggle('lifted', y < b.top - 12 - h - 1);
    st.left = `${x - room.left}px`;
    st.top = `${y - room.top}px`;
    st.setProperty('--px', `${Math.max(10, x + w - b.right + b.width / 2 - 6)}px`);
  }

  /** The Skip tutorial button: up while the first patrol runs. A first tap arms it, a second skips. */
  skipTutorial(on: boolean, onSkip?: () => void) {
    this.skipEl.classList.toggle('hidden', !on);
    if (!on) return;
    this.skipEl.textContent = 'Skip tutorial';
    delete this.skipEl.dataset.armed;
    this.skipEl.onclick = () => {
      if (!this.skipEl.dataset.armed) {
        this.skipEl.dataset.armed = '1';
        this.skipEl.textContent = 'Tap again to skip';
        setTimeout(() => {
          if (this.skipEl.dataset.armed) {
            delete this.skipEl.dataset.armed;
            this.skipEl.textContent = 'Skip tutorial';
          }
        }, 3500);
        return;
      }
      onSkip?.();
    };
  }

  /** Nothing but the action button and its prompt (the opening): the instruments come up with the first call. */
  quiet(on: boolean) {
    this.root.classList.toggle('quiet', on);
  }

  private chapterEl: HTMLElement | null = null;
  /**
   * A title card, square on and centred: the chapter, the mission, who called it in. It fades
   * in and out over the world and never takes a touch.
   */
  chapter(kicker: string, title: string, sub: string, tone: string) {
    this.chapterEl?.remove();
    const c = el('div', `chapter tone-${tone}`, `<div class="frame"><div class="k">${kicker}</div><div class="rule"></div><div class="t">${title}</div><div class="rule"></div><div class="s">${sub}</div></div>`);
    this.root.parentElement!.appendChild(c);
    this.chapterEl = c;
    setTimeout(() => c.classList.add('out'), 2600);
    setTimeout(() => {
      c.remove();
      if (this.chapterEl === c) this.chapterEl = null;
    }, 3300);
  }

  /** a chapter card is up */
  get titled() {
    return !!this.chapterEl;
  }

  /** someone is on the radio right now */
  get talking() {
    return this.radioT > 0;
  }

  /** Hears each line as it goes up (the game speaks the voiced ones). */
  onLine: ((who: string, text: string) => void) | null = null;

  /** Keep the line that is up on screen for at least `secs` more (its voice is still talking). */
  holdRadio(secs: number) {
    if (this.radioT > 0) this.radioT = Math.max(this.radioT, secs);
  }

  /** A line on the radio, subtitled; lines queue. `idle`: small talk, which any other line cuts short. */
  radio(who: string, text: string, secs = 4.5, idle = false) {
    // the story never waits behind small talk
    if (!idle && this.idleUp && this.radioT > 0) {
      this.radioT = 0;
      this.idleUp = false;
    }
    this.queue.push({ who, text, secs, idle });
    // never let the radio fall far behind what is happening
    while (this.queue.length > 2) this.queue.shift();
    if (this.radioT <= 0) this.nextRadio();
  }

  /** Drop the line that is up and any waiting (a story that has just been called off). */
  cutRadio() {
    this.queue.length = 0;
    this.radioT = 0;
    this.idleUp = false;
    this.radioEl.classList.remove('on');
  }

  private nextRadio(): boolean {
    const n = this.queue.shift();
    if (!n) {
      this.radioEl.classList.remove('on');
      return false;
    }
    this.radioEl.innerHTML = `<span class="who">${n.who}</span>${n.text}`;
    this.radioEl.classList.add('on');
    this.radioT = n.secs;
    this.idleUp = !!n.idle;
    this.onLine?.(n.who, n.text);
    return true;
  }

  toast(text: string, kind: 'good' | 'warn' | '' = '', secs = 2.4) {
    this.toastEl.textContent = text;
    this.toastEl.className = `toast housing on ${kind}`;
    this.toastT = secs;
  }

  /** A view on the way (a landmark as you crest): its name and one line, under the top bar, briefly. */
  place(name: string, line: string, secs = 4.2) {
    this.placeEl.innerHTML = `<div class="n"></div><div class="l"></div>`;
    (this.placeEl.querySelector('.n') as HTMLElement).textContent = name;
    (this.placeEl.querySelector('.l') as HTMLElement).textContent = line;
    this.placeEl.classList.add('on');
    this.placeT = secs;
  }

  /** Take the place caption down now (the game needs the screen). */
  placeOff() {
    if (this.placeT <= 0) return;
    this.placeT = 0;
    this.placeEl.classList.remove('on');
  }

  /**
   * The game is asking something of you, or warning you: a coach prompt, a call coming in, a warning,
   * a chapter card (the rides' small moments wait for these to pass).
   */
  get asking(): boolean {
    return this.coachId !== '' || this.alertEl.classList.contains('on') || (this.toastT > 0 && this.toastEl.classList.contains('warn')) || !!this.chapterEl;
  }

  /** A call coming in: Accept or Later. */
  alert(title: string, desc: string, onAccept: () => void, onLater: () => void, says: { label?: string; go?: string; later?: string } = {}) {
    this.alertEl.innerHTML = `<div class="label" style="color:var(--red)">${says.label ?? 'Incoming call'}</div><div class="t">${title}</div><div class="d">${desc}</div><div class="row"><button class="btn red" data-a="go">${says.go ?? 'Respond'}</button><button class="btn ghost" data-a="later">${says.later ?? 'Later'}</button></div>`;
    this.alertEl.classList.add('on');
    (this.alertEl.querySelector('[data-a=go]') as HTMLElement).onclick = () => {
      this.alertEl.classList.remove('on');
      onAccept();
    };
    (this.alertEl.querySelector('[data-a=later]') as HTMLElement).onclick = () => {
      this.alertEl.classList.remove('on');
      onLater();
    };
  }

  clearAlert() {
    this.alertEl.classList.remove('on');
  }

  /** A fresh patrol: no leftover radio, toast, call or held button. */
  reset() {
    this.queue.length = 0;
    this.radioT = 0;
    this.radioEl.classList.remove('on');
    this.toastT = 0;
    this.toastEl.classList.remove('on');
    this.placeT = 0;
    this.placeEl.classList.remove('on');
    this.clearAlert();
    this.setScan(null, 0);
    this.chapterEl?.remove();
    this.chapterEl = null;
    this.lastTask = '';
    this.fundsShown = -1;
  }

  update(dt: number) {
    if (this.fundsShown !== this.fundsTarget && this.fundsShown >= 0) {
      const step = Math.max(1, Math.ceil(Math.abs(this.fundsTarget - this.fundsShown) * Math.min(1, dt * 5)));
      this.fundsShown += Math.sign(this.fundsTarget - this.fundsShown) * step;
      this.fundsEl.textContent = String(this.fundsShown);
      if (this.fundsShown === this.fundsTarget) this.fundsEl.parentElement!.classList.remove('paid');
    }
    if (this.radioT > 0) {
      this.radioT -= dt;
      if (this.radioT <= 0) this.nextRadio();
    }
    if (this.popT > 0) {
      this.popT -= dt;
      if (this.popT <= 0) this.popEl.classList.remove('on');
    }
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastEl.classList.remove('on');
    }
    if (this.placeT > 0) {
      this.placeT -= dt;
      if (this.placeT <= 0) this.placeEl.classList.remove('on');
    }
  }
}
