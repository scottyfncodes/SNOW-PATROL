import { FAMILY_LABEL, mission, MISSIONS, slopeList } from '../missions/catalog';
import { BADGES, GROUP_LABEL, GROUP_SLOTS, item, ITEMS, RANKS, SLOT_LABEL, type Group } from '../progress/catalog';
import { available, blockReason, done, firstRun, nextGoal, rank, seasonDone, seasonProgress, seasonSummary, upgradeBlock, type Profile, type Settings } from '../progress/profile';
import { mapUV } from '../render/topoMap';
import { DISTRICTS } from '../world/places';
import { MapView } from './mapView';
import { UPGRADES } from '../world/station';
import { DANGER_LABEL, forecast, SKY_LABEL, type Conditions } from '../world/weather';
import { skyGlyph } from './hud';
import { canVibrate } from '../game/feel';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export interface MapMarks {
  me: { x: number; z: number; yaw: number };
  koda?: { x: number; z: number };
  sled?: { x: number; z: number };
  heli?: { x: number; z: number };
  target?: { x: number; z: number; label: string } | null;
  badges?: { x: number; z: number; found: boolean }[];
}

/** Modal screens: the mission board, the outfitters, the map, the pause menu, debriefs. */
export class Panels {
  private wrap: HTMLElement | null = null;
  /** which panel is up: the keys that open one also close it */
  kind = '';
  onClose: (() => void) | null = null;

  /** the live maps on the open panel (pinch, pan) */
  private views: MapView[] = [];
  /** called when the player handles a map (for a soft click) */
  onMapGesture: (() => void) | null = null;

  constructor(private parent: HTMLElement, private topoUrl: string) {}

  /** A sharper copy of the map has been drawn: use it from now on, and on a map that is open. */
  setTopo(url: string) {
    this.topoUrl = url;
    this.wrap?.querySelectorAll<HTMLImageElement>('.mapcontent img').forEach((i) => (i.src = url));
  }

  private dropViews() {
    for (const v of this.views) v.destroy();
    this.views = [];
  }

  /** Bring the maps in a freshly drawn panel to life. `me`: centre on the player at first. */
  private wireMaps(root: HTMLElement, me?: { u: number; v: number }) {
    root.querySelectorAll<HTMLElement>('.mapcard').forEach((card) => {
      const view = new MapView(card.querySelector('.mapview') as HTMLElement, card.querySelector('.mapcontent') as HTMLElement);
      view.onChange = () => {
        card.classList.add('used');
        this.onMapGesture?.();
      };
      card.querySelectorAll<HTMLButtonElement>('[data-z]').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.z;
          if (k === 'in') view.zoomBy(1.8);
          else if (k === 'out') view.zoomBy(1 / 1.8);
          else if (k === 'me' && me) view.centreOn(me.u, me.v);
          else if (k === 'all') view.zoomBy(1 / 100);
        };
      });
      this.views.push(view);
    });
  }

  private returnFocus: HTMLElement | null = null;

  get open() {
    return !!this.wrap;
  }

  /** Interface sounds (the game wires these to the audio engine). */
  sound: ((kind: 'close') => void) | null = null;

  close() {
    if (!this.wrap) return;
    this.sound?.('close');
    this.dropViews();
    this.wrap.remove();
    this.wrap = null;
    this.kind = '';
    const f = this.onClose;
    this.onClose = null;
    const back = this.returnFocus;
    this.returnFocus = null;
    // back to where focus was, except a HUD button: in play the keyboard drives the game, and Enter on
    // a focused chip would open things mid-ride
    if (back?.isConnected && !back.closest('.hud')) back.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur?.();
    f?.();
  }

  private shell(title: string, extra = '', kind = ''): { body: HTMLElement; panel: HTMLElement; header: HTMLElement } {
    const again = !!this.wrap;
    this.dropViews();
    if (this.wrap) this.wrap.remove();
    this.kind = kind;
    const wrap = document.createElement('div');
    // re-drawn in place (a tab, a purchase) it stays put; opened fresh it rises in
    wrap.className = again ? 'panel-wrap' : 'panel-wrap enter';
    // a modal dialog named by its title; focus comes back to where it was when it closes
    if (!again) this.returnFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    wrap.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title"><header><h2 id="panel-title">${title}</h2>${extra}<button class="x" aria-label="Close">✕</button></header><div class="body"></div></div>`;
    wrap.dataset.kind = kind;
    this.parent.appendChild(wrap);
    this.wrap = wrap;
    // keyboard: focus goes into the panel when it opens (onto the panel itself, so a stray Enter or
    // Space presses nothing) and Tab cycles inside it instead of wandering to the HUD behind
    const panelEl = wrap.querySelector('.panel') as HTMLElement;
    panelEl.tabIndex = -1;
    if (!again) panelEl.focus({ preventScroll: true });
    wrap.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = [...wrap.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? f[f.length - 1] : f[i - 1]) : i === -1 || i === f.length - 1 ? f[0] : f[i + 1];
      e.preventDefault();
      next.focus();
    });
    (wrap.querySelector('.x') as HTMLElement).onclick = () => this.close();
    // the dimmed edge closes the panel on a clean tap only: a thumb that lands there mid-pinch, or a
    // drag that wanders off the map, must not throw the panel away
    let tap: { id: number; x: number; y: number; t: number } | null = null;
    let fingers = 0;
    wrap.addEventListener('pointerdown', (e) => {
      fingers++;
      tap = e.target === wrap && fingers === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    });
    const lift = (e: PointerEvent) => {
      fingers = Math.max(0, fingers - 1);
      const t = tap;
      tap = null;
      if (e.type === 'pointerup' && t && t.id === e.pointerId && e.target === wrap && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12 && e.timeStamp - t.t < 500) this.close();
    };
    wrap.addEventListener('pointerup', lift);
    wrap.addEventListener('pointercancel', lift);
    // a page that is only to read (the log) but too tall for the screen has nothing in it to focus: the body
    // takes the focus itself, so the keyboard can scroll it (once the caller has filled it)
    const body = wrap.querySelector('.body') as HTMLElement;
    requestAnimationFrame(() => {
      if (body.scrollHeight > body.clientHeight && !body.querySelector('button:not(:disabled), [href], input, select')) body.tabIndex = 0;
    });
    return { body, panel: wrap.querySelector('.panel') as HTMLElement, header: wrap.querySelector('header') as HTMLElement };
  }

  private mapCard(marks: MapMarks | null, pins: { x: number; z: number; label: string; sel?: boolean }[]): string {
    const P = (x: number, z: number) => {
      const { u, v } = mapUV(x, z);
      return `left:${(u * 100).toFixed(2)}%;top:${(v * 100).toFixed(2)}%`;
    };
    // the map itself pinches and pans (MapView); pins and markers live on it and keep their size
    let h = `<div class="mapcard"><div class="mapview" role="img" aria-label="Map of the Kessel valley. Pinch or use the buttons to zoom."><div class="mapcontent"><img src="${this.topoUrl}" alt="" draggable="false"/>`;
    // the town's districts, named at one size on screen: shown once the map is close enough (MapView)
    for (const d of DISTRICTS) h += `<div class="dl ${d.side}" style="${P(d.x + (d.side === 'left' ? -d.r : d.r), d.z)}"><span>${d.name}</span></div>`;
    for (const p of pins) h += `<div class="pin${p.sel ? ' sel' : ''}" style="${P(p.x, p.z)}"><span>${p.label}</span><b></b></div>`;
    if (marks) {
      for (const b of marks.badges ?? []) h += `<div class="dot" style="${P(b.x, b.z)};background:${b.found ? '#4cc27a' : 'transparent'};border-color:#3a2a1e"></div>`;
      if (marks.sled) h += `<div class="dot" style="${P(marks.sled.x, marks.sled.z)};background:#e0412c"></div>`;
      if (marks.heli) h += `<div class="dot" style="${P(marks.heli.x, marks.heli.z)};background:#f2b33d"></div>`;
      if (marks.koda) h += `<div class="dot" style="${P(marks.koda.x, marks.koda.z)};background:#5f6873"></div>`;
      if (marks.target) h += `<div class="pin sel" style="${P(marks.target.x, marks.target.z)}"><span>${marks.target.label}</span><b></b></div>`;
      const deg = (-marks.me.yaw * 180) / Math.PI;
      h += `<div class="me" style="${P(marks.me.x, marks.me.z)};--rot:${deg.toFixed(1)}deg"></div>`;
    }
    h += '</div></div>';
    h += `<div class="mapctl"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button>${marks ? '<button data-z="me" aria-label="Centre on you"><i class="loc"></i></button>' : ''}</div>`;
    h += '<div class="maphint label"><span class="touch">Pinch to zoom</span><span class="wheel">Scroll to zoom</span></div>';
    if (marks) h += `<div class="legend"><span><i style="background:#e0412c"></i>Sled</span><span><i style="background:#f2b33d"></i>Helicopter</span><span><i style="background:#5f6873"></i>Koda</span>${marks.badges?.length ? '<span><i style="border:2px solid #3a2a1e"></i>Old badge</span>' : ''}</div>`;
    return h + '</div>';
  }

  /** The mission table in the lodge. */
  board(p: Profile, c: Conditions, danger: number, onAccept: (id: string) => void, onBuild: (id: string) => void, tab: 'calls' | 'station' | 'log' = 'calls', sel?: string) {
    const { body, header } = this.shell('Mission table', `<span class="funds">${p.funds} funds</span>`);
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Mission table');
    const tb = (t: string, label: string) => `<button class="tab ${tab === t ? 'on' : ''}" role="tab" aria-selected="${tab === t}" data-t="${t}">${label}</button>`;
    tabs.innerHTML = tb('calls', 'Calls and forecast') + tb('station', 'Build the station') + tb('log', 'Patrol log');
    header.after(tabs);
    tabs.querySelectorAll('.tab').forEach((b) => ((b as HTMLElement).onclick = () => this.board(p, c, danger, onAccept, onBuild, (b as HTMLElement).dataset.t as 'calls', sel)));
    if (tab === 'station') {
      let h = `<div class="label" style="margin-bottom:8px">Rank: ${RANKS[rank(p)].name}. Every building opens new gear.</div><div class="upg">`;
      for (const u of UPGRADES) {
        const why = upgradeBlock(p, u.id);
        const built = why === 'Built';
        h += `<button class="item ${built ? 'eq' : why ? 'locked' : ''}" data-u="${u.id}"><div style="flex:1"><div class="nm">${u.name}</div><div class="st">${u.blurb}</div><div class="st opens">Opens: ${u.opens}</div>${!built && why ? `<div class="st why">${why}</div>` : ''}</div><div class="pr">${built ? 'Built' : u.cost}</div></button>`;
      }
      body.innerHTML = h + '</div>';
      body.querySelectorAll('[data-u]').forEach((b) => ((b as HTMLElement).onclick = () => onBuild((b as HTMLElement).dataset.u!)));
      return;
    }
    if (tab === 'log') {
      const doneN = MISSIONS.filter((m) => !m.dynamic && done(p, m.id)).length;
      const story = MISSIONS.filter((m) => !m.dynamic).length;
      let h = `<div class="page"><div class="label">Patrol</div><div style="font-size:15px;margin:4px 0 12px">${RANKS[rank(p)].name}. ${p.rep} reputation. Day ${p.weather.day}.</div>${goalLine(p)}`;
      const callouts = Object.entries(p.completed).filter(([id]) => mission(id)?.dynamic && !mission(id)?.bowl).reduce((a, [, n]) => a + n, 0);
      h += `<div class="label" style="margin-top:14px">Missions</div><div style="font-size:15px;margin:4px 0 0">${doneN} of ${story} story missions done. ${callouts} callouts answered.${p.bowlDays ? ` Kessel Bowl brought down ${p.bowlDays} ${p.bowlDays === 1 ? 'time' : 'times'} since, ${p.cleanReads} clean ${p.cleanReads === 1 ? 'read' : 'reads'}.` : ''}</div></div>`;
      h += `<div class="label slot-h">Old patrol badges: ${p.badges.length} of ${BADGES.length}</div><div class="mlist" style="margin-top:6px">`;
      for (const b of BADGES) h += `<div class="mrow ${p.badges.includes(b.id) ? 'done' : 'locked'}"><div class="nm">${p.badges.includes(b.id) ? b.name : 'Not found yet'}</div><div class="tag">${p.badges.includes(b.id) ? 'Found' : ''}</div></div>`;
      h += '</div>';
      if (seasonDone(p)) h += `<div class="row" style="margin-top:12px"><button class="btn ghost" data-season>The end of the season</button></div>`;
      body.innerHTML = h;
      const again = body.querySelector('[data-season]') as HTMLElement | null;
      if (again) again.onclick = () => this.seasonEnd(seasonSummary(p), RANKS[rank(p)].name, () => {});
      return;
    }
    const ids = available(p);
    const story = MISSIONS.filter((m) => !m.dynamic);
    const chosen = sel && (ids.includes(sel) || done(p, sel)) ? sel : ids[0];
    const fc = forecast(p.weather.day);
    let fcH = '<div class="forecast">';
    fc.forEach((f, i) => {
      const now = p.weather.minute >= f.from && (!fc[i + 1] || p.weather.minute < fc[i + 1].from);
      fcH += `<div class="fc ${now ? 'now' : ''}"><div class="label">${f.name}</div>${skyGlyph(f.sky)}<div class="t">${SKY_LABEL[f.sky]}</div><div class="t">${f.temp}°</div><div class="t">${f.wind} km/h</div></div>`;
    });
    fcH += '</div>';
    const goal = `<div class="goals">${goalLine(p)}${seasonLine(p)}</div>`;
    const dl = `<div class="dangerline"><div class="lvl d${danger}">${danger}</div><div><div class="label">Avalanche danger</div>${DANGER_LABEL[danger]}${p.weather.controlled ? ', Kessel Bowl controlled' : `, ${Math.round(p.weather.freshSnow)} cm new snow`}</div></div>`;
    let list = '<div class="mlist">';
    for (const id of ids) {
      const m = mission(id);
      list += `<button class="mrow ${id === chosen ? 'sel' : ''}" data-m="${id}" aria-pressed="${id === chosen}"><div><div class="nm">${m.title}</div><div class="fm">${FAMILY_LABEL[m.family]}${m.bowl ? ' · Kessel Bowl' : m.dynamic ? ' · callout' : ''}</div></div><div class="tag">${m.graded ? 'up to ' : ''}+${m.reward.funds}</div></button>`;
    }
    for (const m of story) {
      if (ids.includes(m.id)) continue;
      const d = done(p, m.id);
      // what is coming, and what opens it: something to aim for rather than a row of 'Later'
      const after = m.requires.filter((r) => !done(p, r)).map((r) => mission(r).title);
      list += `<div class="mrow ${d ? 'done' : 'locked'}"><div><div class="nm">${m.title}</div><div class="fm">${FAMILY_LABEL[m.family]}${d ? '' : ` · after ${after.join(' and ')}`}</div></div><div class="tag">${d ? 'Done' : 'Locked'}</div></div>`;
    }
    list += '</div>';
    let detail = '';
    if (chosen) {
      const m = mission(chosen);
      const active = p.active?.id === chosen;
      const block = m.family === 'recon' && c.grounded ? 'The helicopter is grounded in this storm. Try later in the day.' : '';
      const read = m.id === 'bowl-control' ? `<p class="read">${p.marked.length ? `Recon flagged ${slopeList(p.marked)} as loaded.` : `No recon flown today: the wind was ${p.loadWind || 'up'} overnight, and the rest is your read.`}</p>` : m.id === 'bowl-recon' ? `<p class="read">${Math.round(p.weather.freshSnow)} cm of new snow on a ${p.loadWind || 'shifting'} wind.</p>` : '';
      detail = `<div class="mdetail"><div class="from">${FAMILY_LABEL[m.family]} · from ${m.from}</div><h3>${m.title}</h3><p>${m.brief}</p>${read}<div class="rw">Reward: ${m.graded ? 'up to ' : ''}${m.reward.funds} funds, ${m.reward.rep} reputation · ${m.steps.length} steps</div>${block ? `<p class="block">${block}</p>` : ''}<div class="row"><button class="btn red" data-go ${block || active ? 'disabled' : ''}>${active ? 'In progress' : p.active ? 'Switch to this' : 'Take this call'}</button><button class="btn ghost" data-free>Free patrol</button></div></div>`;
    } else {
      const bowlNote = done(p, 'release') ? ` Kessel Bowl loads up again after enough new snow: watch the forecast, and the avalanche service will call it in.` : '';
      detail = `<div class="mdetail"><h3>All quiet</h3><p>No calls right now. Ride, fly, ski or walk the valley; calls come in over the radio. Old patrol badges are hidden all over the mountain, and Koda can smell them.${bowlNote}</p><div class="row"><button class="btn ghost" data-free>Free patrol</button></div></div>`;
    }
    const report = `<div class="page report">${fcH}${dl}</div>`;
    // calls at the same place share one pin (Kessel Bowl's recon and control)
    const pins: { x: number; z: number; label: string; sel: boolean }[] = [];
    for (const id of ids) {
      const w = mission(id).where;
      const same = pins.find((q) => Math.hypot(q.x - w.x, q.z - w.z) < 1);
      if (same) {
        same.label = w.label;
        same.sel ||= id === chosen;
      } else pins.push({ x: w.x, z: w.z, label: mission(id).title, sel: id === chosen });
    }
    // a first morning: the call dispatch sent you to comes first (above the map on a phone), the rest after it
    body.innerHTML = firstRun(p) && !p.active
      ? `<div class="board first"><div>${this.mapCard(null, pins)}</div><div>${detail}${list}${goal}${report}</div></div>`
      : `<div class="board"><div>${this.mapCard(null, pins)}</div><div>${goal}${report}${list}</div>${detail}</div>`;
    this.wireMaps(body);
    body.querySelectorAll('[data-m]').forEach((b) => ((b as HTMLElement).onclick = () => this.board(p, c, danger, onAccept, onBuild, 'calls', (b as HTMLElement).dataset.m)));
    const go = body.querySelector('[data-go]') as HTMLButtonElement | null;
    if (go && chosen) go.onclick = () => onAccept(chosen);
    const free = body.querySelector('[data-free]') as HTMLElement | null;
    if (free) free.onclick = () => this.close();
  }

  /** The outfitters: wardrobe, workbench, hangar, kennel, equipment room. */
  outfit(title: string, groups: Group[], p: Profile, onBuy: (id: string) => void, onEquip: (id: string) => void, tab?: Group) {
    const g = tab ?? groups[0];
    const { body, header } = this.shell(title, `<span class="funds">${p.funds} funds</span>`);
    if (groups.length > 1) {
      const tabs = document.createElement('div');
      tabs.className = 'tabs';
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', title);
      tabs.innerHTML = groups.map((k) => `<button class="tab ${k === g ? 'on' : ''}" role="tab" aria-selected="${k === g}" data-g="${k}">${GROUP_LABEL[k]}</button>`).join('');
      header.after(tabs);
      tabs.querySelectorAll('.tab').forEach((b) => ((b as HTMLElement).onclick = () => this.outfit(title, groups, p, onBuy, onEquip, (b as HTMLElement).dataset.g as Group)));
    }
    let h = '';
    for (const slot of GROUP_SLOTS[g]) {
      h += `<div class="label slot-h">${SLOT_LABEL[slot]}</div><div class="items">`;
      for (const it of ITEMS.filter((i) => i.slot === slot)) {
        const owned = p.owned.includes(it.id);
        const eq = p.equip[slot] === it.id;
        const why = owned ? null : blockReason(p, it);
        const sw = it.color !== undefined ? `<div class="sw" style="background:${hex(it.color)}">${it.color2 !== undefined ? `<i style="background:${hex(it.color2)}"></i>` : ''}</div>` : '';
        h += `<button class="item ${eq ? 'eq' : ''} ${why && why !== 'Not enough funds' ? 'locked' : ''}" data-i="${it.id}">${sw}<div><div class="nm">${it.name}</div><div class="st${eq ? ' on' : ''}">${eq ? 'Equipped' : owned ? 'Owned: tap to equip' : why ?? (it.note ?? 'Tap to buy')}</div></div><div class="pr">${owned ? '' : it.cost}</div></button>`;
      }
      h += '</div>';
    }
    body.innerHTML = h;
    body.querySelectorAll('[data-i]').forEach((b) => {
      (b as HTMLElement).onclick = () => {
        const id = (b as HTMLElement).dataset.i!;
        if (p.owned.includes(id)) onEquip(id);
        else onBuy(id);
        this.outfit(title, groups, p, onBuy, onEquip, g);
      };
    });
    void item;
  }

  map(p: Profile, marks: MapMarks) {
    const { body, panel } = this.shell('Valley map', '', 'map');
    panel.classList.add('mappanel');
    body.innerHTML = this.mapCard(marks, []);
    const me = mapUV(marks.me.x, marks.me.z);
    this.wireMaps(body, { u: me.u, v: me.v });
    void p;
  }

  /** Hears the volume sliders move (the game plays a detent tick and applies the mix live). */
  onSlide: ((s: Settings) => void) | null = null;

  /**
   * The pause menu: Resume first and biggest, then Settings, How to play, and the ways out. Settings and
   * How to play open as their own cards with a way back here.
   */
  pause(s: Settings, apply: (s: Settings) => void, onTitle: () => void, onReset: () => void, onSkip?: () => void) {
    const { body, panel } = this.shell('Paused');
    panel.style.width = 'min(400px, 100%)';
    panel.classList.add('pausepanel');
    body.innerHTML = `<div class="pausemenu"><button class="btn red" data-a="back">Resume</button><button class="btn" data-a="settings">Settings</button><button class="btn" data-a="help">How to play</button>${onSkip ? '<button class="btn" data-a="skip">Skip the tutorial</button>' : ''}<div class="pm-rule"></div><button class="btn ghost" data-a="title">Save and quit to title</button><button class="btn ghost" data-a="reset">Start over</button></div>`;
    const again = () => this.pause(s, apply, onTitle, onReset, onSkip);
    const skip = body.querySelector('[data-a=skip]') as HTMLElement | null;
    if (skip && onSkip)
      skip.onclick = () => {
        this.close();
        onSkip();
      };
    (body.querySelector('[data-a=back]') as HTMLElement).onclick = () => this.close();
    (body.querySelector('[data-a=settings]') as HTMLElement).onclick = () =>
      this.settings(
        s,
        (n) => {
          s = n;
          apply(n);
        },
        again,
      );
    (body.querySelector('[data-a=help]') as HTMLElement).onclick = () => this.help(again);
    (body.querySelector('[data-a=title]') as HTMLElement).onclick = () => onTitle();
    const reset = body.querySelector('[data-a=reset]') as HTMLElement;
    reset.onclick = () => {
      if (reset.dataset.armed) onReset();
      else {
        reset.dataset.armed = '1';
        reset.textContent = 'Tap again to erase your save';
      }
    };
    (body.querySelector('[data-a=back]') as HTMLElement).focus({ preventScroll: true });
  }

  /** The settings card, from the pause menu or the title: `back` returns to where it was opened from. */
  settings(s: Settings, apply: (s: Settings) => void, back: () => void) {
    const { body, panel, header } = this.shell('Settings');
    panel.style.width = 'min(520px, 100%)';
    this.backButton(header, back);
    const seg = (key: string, opts: [string, string][], cur: string) => `<div class="seg" role="group" aria-label="${SET_LABEL[key] ?? key}" data-k="${key}">${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}" data-v="${v}">${l}</button>`).join('')}</div>`;
    body.innerHTML = `
      <div class="label set-h first">Sound</div>
      ${slider('volMaster', 'Master', s.volMaster)}
      ${slider('volMusic', 'Music', s.volMusic)}
      ${slider('volSfx', 'Effects', s.volSfx)}
      <div class="setrow"><span>Mute everything</span>${seg('muted', [['0', 'Sound on'], ['1', 'Muted']], s.muted ? '1' : '0')}</div>
      <div class="label set-h">Controls and display</div>
      <div class="setrow"><span>Look speed</span>${seg('look', [['0.6', 'Slow'], ['1', 'Normal'], ['1.5', 'Fast']], String(s.look))}</div>
      <div class="setrow"><span>Look up and down</span>${seg('invertY', [['0', 'Normal'], ['1', 'Inverted']], s.invertY ? '1' : '0')}</div>
      <div class="setrow stack"><span>Graphics<small>${QUALITY_NOTE[s.quality]}</small></span>${seg('quality', [['auto', 'Auto'], ['battery', 'Battery'], ['balanced', 'Balanced'], ['full', 'Full']], s.quality)}</div>
      ${canVibrate() ? `<div class="setrow"><span>Vibration</span>${seg('vibrate', [['1', 'On'], ['0', 'Off']], s.vibrate ? '1' : '0')}</div>` : ''}
      <div class="label set-h">Assists</div>
      <div class="setrow"><span>Helicopter hover and landing<small>Holds you steady when the stick is centred and sets you down gently</small></span>${seg('heliAssist', [['1', 'On'], ['0', 'Off']], s.heliAssist ? '1' : '0')}</div>
      <div class="setrow"><span>Sled hill hold<small>Stops the sled sliding back on slopes too steep to climb</small></span>${seg('sledAssist', [['1', 'On'], ['0', 'Off']], s.sledAssist ? '1' : '0')}</div>
      <div class="setrow"><span>Route line<small>Dots on the snow along the roads to your objective</small></span>${seg('routeLine', [['1', 'On'], ['0', 'Off']], s.routeLine ? '1' : '0')}</div>
      <div class="pause-back"><button class="btn" data-a="back">Done</button></div>`;
    body.querySelectorAll('.seg').forEach((g) => {
      g.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          const k = (g as HTMLElement).dataset.k!;
          const v = (b as HTMLElement).dataset.v!;
          const next = { ...s } as Settings;
          if (k === 'muted' || k === 'invertY' || k === 'vibrate' || k === 'heliAssist' || k === 'sledAssist' || k === 'routeLine') (next as unknown as Record<string, boolean>)[k] = v === '1';
          else if (k === 'look') next.look = Number(v);
          else if (k === 'quality') next.quality = v as Settings['quality'];
          apply(next);
          const top = body.scrollTop;
          this.settings(next, apply, back);
          (this.wrap?.querySelector('.body') as HTMLElement | null)?.scrollTo(0, top);
        };
      });
    });
    // the sliders apply as they move (the mix ramps, so a drag never clicks) and save when let go
    body.querySelectorAll<HTMLInputElement>('input.vol').forEach((r) => {
      const k = r.dataset.k as 'volMaster' | 'volMusic' | 'volSfx';
      const out = r.parentElement!.querySelector('output')!;
      const read = () => {
        s = { ...s, [k]: Number(r.value) / 100 };
        out.textContent = `${r.value}`;
        r.style.setProperty('--v', `${r.value}%`);
      };
      r.oninput = () => {
        read();
        this.onSlide?.(s);
      };
      r.onchange = () => {
        read();
        apply(s);
      };
    });
    (body.querySelector('[data-a=back]') as HTMLElement).onclick = () => back();
  }

  /** How to play: the controls for each way of getting about, for touch and for keys. */
  help(back: () => void) {
    const { body, panel, header } = this.shell('How to play');
    panel.style.width = 'min(620px, 100%)';
    this.backButton(header, back);
    const rows = HELP.map(([what, touch, keys]) => `<tr><th scope="row">${what}</th><td>${touch}</td><td>${keys}</td></tr>`).join('');
    body.innerHTML = `<table class="helptable"><thead><tr><th></th><th scope="col">Touch</th><th scope="col">Keys and mouse</th></tr></thead><tbody>${rows}</tbody></table><p class="aside">Every job starts on the mission table in the lodge, or on the radio. Koda goes where you go: give him a scent and he leads.</p><div class="pause-back"><button class="btn" data-a="back">Back</button></div>`;
    (body.querySelector('[data-a=back]') as HTMLElement).onclick = () => back();
  }

  /** A back arrow in a card's header, before the title. */
  private backButton(header: HTMLElement, back: () => void) {
    const b = document.createElement('button');
    b.className = 'x back';
    b.setAttribute('aria-label', 'Back');
    b.textContent = '‹';
    b.onclick = back;
    header.prepend(b);
  }

  debrief(title: string, line: string, funds: number, rep: number, rankUp: string | null, unlocked: string[], extra: string, onDone: () => void) {
    const { body, panel } = this.shell('Mission complete');
    panel.style.width = 'min(520px, 100%)';
    body.innerHTML = `<div class="page debrief"><div class="label done">Done</div><h3>${title}</h3><p>${line}</p>${extra ? `<p class="extra">${extra}</p>` : ''}<div class="rw"><div><b>+${funds}</b>funds</div><div><b>+${rep}</b>reputation</div></div>${rankUp ? `<p><strong>Promoted: ${rankUp}.</strong> New gear and buildings are open.</p>` : ''}${unlocked.length ? `<p>New on the mission table: ${unlocked.join(', ')}</p>` : ''}<button class="btn red" data-a="ok">Back to patrol</button></div>`;
    (body.querySelector('[data-a=ok]') as HTMLElement).onclick = () => {
      this.close();
      onDone();
    };
  }

  /**
   * The end of the season: the last chapter is done. What this patrol did, in its own numbers, who made
   * the game, and the valley still open behind the card.
   */
  seasonEnd(stats: { label: string; value: string }[], rankName: string, onDone: () => void) {
    const { body, panel } = this.shell('End of the season');
    panel.style.width = 'min(560px, 100%)';
    body.innerHTML = `<div class="page debrief season"><div class="label done">Kessel Valley · winter</div><h3>Everyone came home</h3><p>The storm went out over the Grauhorn before first light. Greta's stove is lit, Pepper is on the windowsill, and there is a mug on the Kettle's counter with your name on it, and a bowl on the floor with Koda's.</p><dl class="tally">${stats.map((s) => `<div><dt>${s.label}</dt><dd>${s.value}</dd></div>`).join('')}</dl><p class="aside">You finished the season as ${rankName}. The valley stays open: the radio still calls, Kessel Bowl still loads, and the old patrol badges are still out there.</p><p class="credits">SNOW PATROL · built on three.js and Rapier · sound, voices and models made with GITCRAFT · every voice is synthetic · thank you for patrolling</p><button class="btn red" data-a="ok">Keep patrolling</button></div>`;
    (body.querySelector('[data-a=ok]') as HTMLElement).onclick = () => {
      this.close();
      onDone();
    };
  }

  /** A page on the card for a screen the game lays out itself (the control route board, a rescue debrief). */
  sheet(title: string, width = 'min(620px, 100%)'): HTMLElement {
    const { body, panel } = this.shell(title);
    panel.style.width = width;
    const page = document.createElement('div');
    page.className = 'page';
    body.append(page);
    return page;
  }

  /** The morning: a new day's forecast after sleeping. */
  morning(day: number, c: Conditions, danger: number, bonus: number, note = '') {
    const { body, panel } = this.shell(`Day ${day}`);
    panel.style.width = 'min(560px, 100%)';
    const fc = forecast(day);
    body.innerHTML = `<div class="page report"><div class="forecast">${fc.map((f) => `<div class="fc"><div class="label">${f.name}</div>${skyGlyph(f.sky)}<div class="t">${SKY_LABEL[f.sky]}</div><div class="t">${f.temp}°</div></div>`).join('')}</div><div class="dangerline"><div class="lvl d${danger}">${danger}</div><div><div class="label">Avalanche danger</div>${DANGER_LABEL[danger]}</div></div></div>${bonus ? `<p>Night shift bonus from the lodge wing: +${bonus} funds.</p>` : ''}${note ? `<p class="note">${note}</p>` : ''}<p class="aside">Koda is waiting by the door.</p><button class="btn red" data-a="ok">Head out</button>`;
    (body.querySelector('[data-a=ok]') as HTMLElement).onclick = () => this.close();
    void c;
  }
}

/** The season: how many of its chapters are told, the last one always in sight. */
function seasonLine(p: Profile): string {
  const s = seasonProgress(p);
  if (seasonDone(p)) return `<div class="goal"><div class="label">The season</div><div class="gl">Told, start to finish: everyone came home. The valley still needs its patrol.</div></div>`;
  const pct = Math.round((s.done / s.of) * 100);
  return `<div class="goal"><div class="label">The season</div><div class="gl">Chapter ${s.done + 1} of ${s.of}${s.done >= s.of - 1 ? ': the last one' : ''}</div><div class="bar" role="progressbar" aria-label="Chapters of the season done" aria-valuemin="0" aria-valuemax="${s.of}" aria-valuenow="${s.done}"><i style="width:${pct}%"></i></div></div>`;
}

/** The next rank and how far off it is: one line and a thin bar, the long goal always in sight. */
function goalLine(p: Profile): string {
  const g = nextGoal(p);
  if (!g.next) return `<div class="goal"><div class="label">Rank</div><div class="gl">${g.rank}: the top of the patrol. Kessel Bowl and the callouts still need you.</div></div>`;
  const pct = Math.round(Math.max(0, Math.min(1, g.progress)) * 100);
  return `<div class="goal"><div class="label">Next rank</div><div class="gl">${g.next} in ${g.need} reputation</div><div class="bar" role="progressbar" aria-label="Reputation towards ${g.next}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div></div>`;
}

/** How to play: what, on touch, on keys. */
const HELP: [string, string, string][] = [
  ['Walk and run', 'Drag on the left side', 'W A S D, Shift to run'],
  ['Look around', 'Drag on the right side', 'Drag the mouse, or J, L, I and K'],
  ['Act', 'The big round button (hold it for work)', 'E or Enter (hold for work)'],
  ['Sled', 'Up to go, down to brake, sideways to steer', 'W, S, A and D'],
  ['Helicopter', 'Stick to fly, Climb and Descend buttons', 'W A S D to fly, R or Shift to climb, C or Ctrl to descend'],
  ['Skis', 'Up to skate and tuck, sideways to carve, back to stop', 'W to tuck, A and D to carve, S to stop'],
  ['Ski uphill', 'Keep pushing up: climbing skins go on, and off at the top', 'Hold W: climbing skins go on, and off at the top'],
  ['Jumps', 'Hold JUMP to crouch, let go to pop; TRICK in the air', 'Hold Space, let go; T in the air'],
  ['Koda', 'The Koda button: stay or come; Bark', 'G: stay or come, B to bark'],
  ['Get on or off', 'The big button by a vehicle; Get off; Skis', 'E by a vehicle, X to get off, Q for skis'],
  ['Map and pause', 'The minimap, and the pause button', 'M or Tab, and Esc'],
];

/** What each pause setting is called, for the toggle groups' accessible names. */
/** A volume slider row: 0 to 100 in steps of 5, its number beside it. */
function slider(key: string, label: string, v: number): string {
  const n = Math.round(v * 20) * 5;
  return `<div class="setrow vrow"><label for="set-${key}">${label}</label><span class="vol-wrap"><input class="vol" id="set-${key}" type="range" min="0" max="100" step="5" value="${n}" data-k="${key}" style="--v:${n}%"><output for="set-${key}">${n}</output></span></div>`;
}

/** What each Graphics choice does, under the row's label. */
const QUALITY_NOTE: Record<Settings['quality'], string> = {
  auto: 'Picked for this device; eases off if slow',
  battery: '30 frames a second, to save battery',
  balanced: 'Lighter, for phones and small screens',
  full: 'The sharpest picture and shadows',
};
const SET_LABEL: Record<string, string> = {
  muted: 'Mute everything',
  look: 'Look speed',
  invertY: 'Look up and down',
  quality: 'Graphics',
  vibrate: 'Vibration',
  heliAssist: 'Helicopter hover and landing',
  sledAssist: 'Sled hill hold',
  routeLine: 'Route line',
};
