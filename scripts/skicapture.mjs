// Film the skiing in the real game, frame by frame, whatever the machine: the page's clock is driven by
// hand at 60 Hz and only the wanted frames are drawn, so CPU rendering gives the same run a phone plays.
// A bot rides the Tannberg run with the real input (stick, JUMP), weaving, tucking, stopping.
//
//   node scripts/skicapture.mjs <url> <outdir> [phone|desktop] [plan] [everyNthFrame]
//   plan: run (weave, tuck, jump, stop) | carve | tuck | powder | down (the Weisskopf Downhill) | walk | lift (up the Weisskopf chair)
//         | climb, climb-easy, climb-steep (up the Downhill on skins) | climb-side (across the slope and up)
//         | climb-down (up for two seconds, then turned round and away)
//   add ":side" or ":front" to the plan to look at Vince from there
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url = 'http://127.0.0.1:4173/', out = 'out/ski', size = 'phone', what = 'run', nth = '30', secs = '24'] = process.argv.slice(2);
const [plan, view = 'back'] = what.split(':');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const vp = size === 'phone' ? { width: 390, height: 844 } : size === 'landscape' ? { width: 844, height: 390 } : { width: 1280, height: 720 };
const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: size !== 'desktop', hasTouch: size !== 'desktop' });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => {
  const real = performance.now.bind(performance);
  const raf = window.requestAnimationFrame.bind(window);
  const c = { manual: false, t: 0, q: [] };
  window.__clock = c;
  performance.now = () => (c.manual ? c.t : real());
  window.requestAnimationFrame = (f) => (c.manual ? c.q.push(f) : raf((t) => (c.manual ? c.q.push(f) : f(t))));
  c.take = () => { c.t = real(); c.manual = true; };
  c.step = () => { c.t += 1000 / 60; const q = c.q; c.q = []; for (const f of q) f(c.t); };
});
await page.goto(url);
await page.waitForFunction(() => window.patrol);
await page.waitForTimeout(1500);
await page.click('[data-a=new]').catch(() => page.tap('[data-a=new]'));
await page.waitForFunction(() => window.patrol?.game?.p?.active?.id === 'intro', null, { polling: 100 });
await page.waitForFunction(() => window.patrol.kit().loaded, null, { polling: 200 });
await page.waitForTimeout(1500);
await page.evaluate(([plan, view]) => {
  const P = window.patrol, g = P.game;
  P.closePanel();
  g.skipIntro();
  window.__clock.take();
  P.setTime(10.5 * 60);
  const at = { run: [594, -322, Math.PI], carve: [575, -215, Math.PI], tuck: [590, -300, Math.PI], powder: [500, -150, Math.PI], down: [180, -742, Math.PI], walk: [453, 390, Math.PI / 2], lift: [312, 170, 0.1] }[plan];
  const line = g.terrain.routes.find((r) => r.route.id === (/^(down|climb)/.test(plan) ? 'downhill' : 'piste')).line.pts;
  if (plan.startsWith('climb')) {
    // the first place up from the bottom with the grade this plan is about
    const want = { 'climb-easy': 0.22, 'climb-steep': 0.8 }[plan] ?? 0.45;
    const h = (p) => g.terrain.height(p[0], p[1]);
    const grade = (k) => (h(line[k - 3]) - h(line[k])) / Math.hypot(line[k][0] - line[k - 3][0], line[k][1] - line[k - 3][1]);
    let i = 3;
    for (let k = line.length - 8; k > 8; k--) if (Math.abs(grade(k) - want) < Math.abs(grade(i) - want)) i = k;
    P.teleport(...line[i], Math.atan2(-(line[i - 2][0] - line[i][0]), -(line[i - 2][1] - line[i][1])) + (plan === 'climb-side' ? 0.95 : 0));
  } else P.teleport(...at);
  if (plan !== 'walk') g.toggleSkis(true);
  if (plan === 'lift') g.candidates().find((i) => i.id === 'chair').run();
  const draw = g.rig.render.bind(g.rig);
  g.rig.render = () => { if (window.__draw) draw(); };
  if (view !== 'back') {
    const update = g.cam.update.bind(g.cam);
    g.cam.update = (dt, pos, heading, speed) => {
      g.cam.idle = 0;
      g.cam.yaw = heading + (view === 'side' ? Math.PI / 2 : Math.PI * 0.9);
      g.cam.pitch = 0.1;
      g.cam.hold = 4.2;
      update(dt, pos, heading, speed);
    };
  }
  window.__bot = (t) => {
    const s = plan === 'walk' ? g.walker : g.skis;
    const m = { x: 0, y: 1 };
    if (plan === 'walk') { const a = 0.3 + Math.min(1, t / 4) * 0.7; g.cam.yaw = 0.35; g.cam.pitch = 0.12; g.cam.idle = 0; g.input.stickVec = t > 5 ? { x: 0, y: 0 } : { x: a, y: 0 }; return; }
    if (plan === 'climb-down' && t > 2) {
      const n = g.terrain.normal(s.x, s.z);
      const d = Math.atan2(-n.x, -n.z) - s.yaw;
      g.input.stickVec = { x: Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * -1.6)), y: 1 };
      return;
    }
    if (plan.startsWith('climb')) {
      let i = 0, best = Infinity;
      line.forEach((p, k) => { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < best) { best = d; i = k; } });
      const j = line[Math.max(0, i - 2)];
      const d = Math.atan2(-(j[0] - s.x), -(j[1] - s.z)) + (plan === 'climb-side' ? 0.95 : 0) - s.yaw;
      g.input.stickVec = { x: Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * -1.6)), y: 1 };
      return;
    }
    if (plan === 'lift') { g.input.stickVec = { x: 0, y: 0 }; return; }
    const sp = Math.hypot(s.vx, s.vz);
    let i = 0;
    let best = Infinity;
    line.forEach((p, k) => { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < best) { best = d; i = k; } });
    const j = line[Math.min(line.length - 1, i + 1 + Math.round(Math.max(8, sp * 1.05) / 9))];
    const weave = plan === 'carve' || (plan === 'run' && t > 6 && t < 15) ? 9 * Math.sin(t * 2.4) : 0;
    const tx = plan === 'powder' ? s.x + 14 * Math.sin(t * 2) : j[0] + weave;
    const tz = plan === 'powder' ? s.z + 25 : j[1];
    let d = Math.atan2(-(tx - s.x), -(tz - s.z)) - s.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    m.x = Math.max(-1, Math.min(1, -d * 2.4));
    if (Math.abs(m.x) > 0.7) m.y = 0.3;
    if (t > +window.__secs - 2.5) { m.y = -1; m.x = 0; }
    g.input.stickVec = m;
  };
}, [plan, view]);
await page.evaluate((s) => (window.__secs = s), secs);
const log = [];
const total = Math.round(+secs * 60);
for (let f = 0; f <= total; f += +nth) {
  const st = await page.evaluate(([f, nth]) => {
    const g = window.patrol.game;
    let air = 0;
    for (let i = 0; i < nth; i++) {
      window.__bot((f + i) / 60);
      window.__draw = i === nth - 1;
      window.__clock.step();
      if (g.skis.airborne) air++;
    }
    const s = g.mode === 'skis' ? g.skis : g.walker;
    return { t: ((f + nth) / 60).toFixed(2), kmh: Math.round(Math.hypot(s.vx, s.vz) * 3.6), air, x: Math.round(s.x), z: Math.round(s.z), lean: +(s.lean ?? 0).toFixed(2), slip: +(s.slip ?? 0).toFixed(1), surf: s.surface, skin: +g.ski.skin.toFixed(2), rise: +g.ski.rise.toFixed(2) };
  }, [f, +nth]);
  log.push(st);
  await page.screenshot({ path: `${out}/${String(f / +nth).padStart(4, '0')}.png` });
}
writeFileSync(`${out}/log.json`, JSON.stringify({ log, errors }, null, 1));
for (const l of log) console.log(Object.entries(l).map(([k, v]) => `${k} ${v}`).join('  '));
if (errors.length) console.log('ERRORS', errors.slice(0, 5));
await browser.close();
