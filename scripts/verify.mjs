// Release check in a real browser, on the production build: phone viewports, the HUD, the flows.
// Usage: node scripts/verify.mjs http://localhost:4173/            (exit code 1 on any failure)
//
// For each phone size (iPhones upright and on their side) it boots the game from a clean save and
// checks: no page errors or console warnings, every Kessel kit model loaded and placed (three.js as
// the game ships it), the HUD cards never overlap each other or leave the screen, the touch
// targets are big enough, the page cannot scroll, and the title, pause, panels, restart and
// continue flows leave the game in a clean state.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const url = process.argv[2] ?? 'http://localhost:4173/';
const KIT = ['rs_akja', 'rs_boulder_a', 'rs_boulder_b', 'rs_cache', 'rs_crag_a', 'rs_crag_b', 'rs_crag_c', 'rs_deadfall', 'rs_lantern', 'rs_stump'];
const SIZES = [
  ['iPhone 15', 393, 852],
  ['iPhone SE', 375, 667],
  ['iPhone 15 Pro Max', 430, 932],
  ['iPhone 15 landscape', 852, 393],
  ['iPhone SE landscape', 667, 375],
];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const fails = [];
const results = [];
const check = (ok, what) => {
  if (!ok) fails.push(what);
  return ok;
};

for (const [name, width, height] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  // Headless Chromium composites WebGL in software and logs "GPU stall due to ReadPixels" for any WebGL
  // page (a canvas that only clears itself logs the same four lines): the test browser's, not the game's.
  page.on('console', (m) => (m.type() === 'warning' || m.type() === 'error') && !/GPU stall due to ReadPixels/.test(m.text()) && logs.push(`${m.type()}: ${m.text()}`));
  await page.goto(url);
  await page.waitForFunction(() => window.patrol, null, { timeout: 180000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.patrol, null, { timeout: 180000 });
  const P = (f, a) => page.evaluate(f, a);
  // when the time runs out, the page has the last word: on a loaded runner the wait's own round trips (each
  // one queues behind a frame) can use it all up with the thing already on screen
  const until = (f, ms = 15000) => page.waitForFunction(f, null, { timeout: ms }).then(() => true, () => page.evaluate(f).then(Boolean));
  const r = { name, width, height };
  // the title: the loading card goes away (frames are slow on a software renderer, so allow time)
  r.loadingGone = await page.waitForFunction(() => getComputedStyle(document.getElementById('loading')).display === 'none', null, { timeout: 20000 }).then(() => true, () => false);
  check(r.loadingGone, `${name}: loading card still showing over the title`);
  await page.tap('[data-a=new]');
  await page.waitForTimeout(1200);
  // the kit, in the game's own three.js
  const kit = await P(() => window.patrol.kit());
  r.kit = { loaded: kit.loaded.length, placed: kit.placed, drawCalls: kit.drawCalls };
  check(KIT.every((k) => kit.loaded.includes(k)), `${name}: kit models missing: ${KIT.filter((k) => !kit.loaded.includes(k)).join(', ')}`);
  // the patrol's MeshCraft models stand in for the code-built sled, helicopter, conifer, patroller, villagers and Koda
  r.models = await P(() => window.patrol.models());
  check(Object.values(r.models).every(Boolean), `${name}: patrol models not in use: ${JSON.stringify(r.models)}`);
  check(kit.placed > 300, `${name}: only ${kit.placed} kit pieces placed`);
  // HUD geometry, on foot, on the sled and in the helicopter (with a mission card and the radio up)
  const hud = async (label) => {
    const boxes = await P(() => {
      const pick = (sel) => {
        const e = document.querySelector(sel);
        if (!e) return null;
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return null;
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height) return null;
        return { sel, x: b.left, y: b.top, r: b.right, b: b.bottom };
      };
      return ['.hud .task', '.hud .compass', '.hud .wp-dist', '.hud .cond', '.hud .radio.on', '.hud .speedo', '.hud .alt', '.hud .act:not(.trick):not(.jump)', '.hud .act.trick', '.hud .act.jump', '.hud .side', '.hud .lever', '.hud .aimpanel', '.hud .beaconpanel', '.hud > .coach:not(.hidden) .tag'].map(pick).filter(Boolean);
    });
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const ix = Math.min(a.r, b.r) - Math.max(a.x, b.x);
        const iy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
        if (ix > 2 && iy > 2) overlaps.push(`${a.sel} × ${b.sel}`);
      }
    const off = boxes.filter((b) => b.x < -1 || b.y < -1 || b.r > width + 1 || b.b > height + 1).map((b) => b.sel);
    check(!overlaps.length, `${name} ${label}: HUD overlaps ${overlaps.join(', ')}`);
    check(!off.length, `${name} ${label}: off screen ${off.join(', ')}`);
    return { cards: boxes.length, overlaps, off };
  };
  await P(() => window.patrol.game.hud.radio('Dispatch', 'Morning, Kessel Patrol. Forty centimetres up high overnight. There is a call on your mission table.', 30));
  await page.waitForTimeout(400);
  r.hudFoot = await hud('on foot');
  await P(() => {
    window.patrol.accept('rounds');
    window.patrol.sledTo(-150, -60);
    window.patrol.teleport(-150, -58, 0);
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  check(await until(() => window.patrol.state().mode === 'sled'), `${name}: could not get on the sled`);
  await page.waitForTimeout(600);
  r.hudSled = await hud('on the sled');
  await page.keyboard.press('KeyX');
  check(await until(() => window.patrol.state().mode === 'foot'), `${name}: could not get off the sled`);
  // avalanche control: at the howitzer, the gun sight; then a rescue drill, the transceiver panel
  await P(() => { window.patrol.closePanel(); window.patrol.stage('cannon'); });
  check(await until(() => !document.querySelector('.hud .aimpanel').classList.contains('hidden'), 8000), `${name}: no gun sight at the howitzer`);
  r.hudGun = await hud('at the howitzer');
  await P(() => window.patrol.stage('beacon'));
  check(await until(() => !document.querySelector('.hud .beaconpanel').classList.contains('hidden'), 8000), `${name}: no transceiver on the debris`);
  r.hudBeacon = await hud('on a rescue');
  await P(() => { window.patrol.game.ops.reset(); window.patrol.teleport(395, 286, 0); });
  // the Daily Storm through its own buttons: the mission table, the briefing, the report with its share card
  await P(() => { const g = window.patrol.game; g.p.active = null; g.p.patrolDay = null; window.patrol.closePanel(); g.openBoard('calls'); });
  check(await until(() => !!document.querySelector('.dayblock [data-a=storm]')), `${name}: no Daily Storm on the mission table`);
  await page.tap('.dayblock [data-a=storm]').catch(() => page.click('.dayblock [data-a=storm]'));
  check(await until(() => !!document.querySelector('.panel [data-a=skip]')), `${name}: no morning briefing`);
  await page.tap('.panel [data-a=skip]').catch(() => page.click('.panel [data-a=skip]'));
  check(await until(() => window.patrol.game.p.patrolDay?.phase === 'calls', 8000), `${name}: the runs did not open`);
  await P(() => window.patrol.game.endDay());
  check(await until(() => !!document.querySelector('.panel pre.share')), `${name}: no Daily Storm report`);
  r.storm = await P(() => ({ share: document.querySelector('.panel pre.share').textContent.split('\n')[0], streak: window.patrol.game.p.storm.streak }));
  check(r.storm.streak >= 1, `${name}: the streak did not count`);
  await P(() => window.patrol.closePanel());
  // on skis in the terrain park: the TRICK button and the style meter join the HUD
  await P(() => window.patrol.teleport(410, 140, Math.PI));
  await page.keyboard.press('KeyQ');
  check(await until(() => window.patrol.state().mode === 'skis'), `${name}: could not put the skis on`);
  await page.waitForTimeout(600);
  // the first time on skis, the field lesson says how to get moving, beside the stick and clear of the cards
  check(await until(() => window.patrol.lessons().up === 'ski-skate', 8000), `${name}: no skate lesson the first time on skis (${JSON.stringify(await P(() => window.patrol.lessons()))})`);
  await page.waitForTimeout(600);
  r.hudSkis = await hud('on skis');
  check(await P(() => !document.querySelector('.hud .act.trick').classList.contains('hidden')), `${name}: no TRICK button on skis`);
  check(await P(() => !document.querySelector('.hud .act.jump').classList.contains('hidden')), `${name}: no JUMP button on skis`);
  // JUMP: Space held is a crouch, let go is a pop into the air
  await page.keyboard.down('Space');
  check(await until(() => window.patrol.game.jump.charge > 0.5), `${name}: Space did not crouch on skis`);
  await page.keyboard.up('Space');
  check(await until(() => window.patrol.game.skis.airborne), `${name}: letting go of JUMP did not jump`);
  check(await until(() => !window.patrol.game.skis.airborne), `${name}: never came down from the jump`);
  await page.keyboard.press('KeyQ');
  check(await until(() => window.patrol.state().mode === 'foot'), `${name}: could not take the skis off`);
  await P(() => {
    window.patrol.complete('rounds');
    window.patrol.accept('survey');
    window.patrol.teleport(364.5, 342, Math.PI / 2);
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  check(await until(() => window.patrol.state().mode === 'heli'), `${name}: could not board the helicopter`);
  // the first flight: on the pad, the lesson to lift off points at the climb button
  check(await until(() => window.patrol.lessons().up === 'heli-climb', 8000), `${name}: no lift-off lesson on the first flight (${JSON.stringify(await P(() => window.patrol.lessons()))})`);
  await page.waitForTimeout(600);
  r.hudHeliPad = await hud('on the helicopter pad');
  await P(() => window.patrol.heliTo(-175, -335, 380));
  // up in the air, the next lesson is how to fly her
  check(await until(() => window.patrol.lessons().up === 'heli-fly', 8000), `${name}: no flying lesson in the air (${JSON.stringify(await P(() => window.patrol.lessons()))})`);
  await page.waitForTimeout(600);
  r.hudHeli = await hud('in the helicopter');
  // touch targets: every button the HUD shows is at least 44 px each way (Apple's guideline)
  const small = await P(() =>
    [...document.querySelectorAll('.hud button')]
      .filter((b) => b.offsetParent && getComputedStyle(b).visibility !== 'hidden')
      .map((b) => b.getBoundingClientRect())
      .filter((b) => b.width < 43.5 || b.height < 43.5).length,
  );
  check(small === 0, `${name}: ${small} HUD buttons smaller than 44 px`);
  // the page itself never scrolls or zooms under a drag
  r.scroll = await P(() => ({ x: document.scrollingElement.scrollWidth - innerWidth, y: document.scrollingElement.scrollHeight - innerHeight, touch: getComputedStyle(document.body).touchAction }));
  check(r.scroll.x <= 0 && r.scroll.y <= 0 && r.scroll.touch === 'none', `${name}: page can scroll (${JSON.stringify(r.scroll)})`);
  // panels: Esc closes them (frames are slow on a software renderer: wait on the state, not the clock)
  await P(() => window.patrol.closePanel());
  await page.keyboard.press('KeyM');
  const mapOpen = await until(() => document.querySelector('.panel-wrap h2')?.textContent === 'Valley map');
  await page.keyboard.press('Escape');
  const mapClosed = await until(() => !document.querySelector('.panel-wrap'));
  check(mapOpen && mapClosed, `${name}: map did not open with M (${mapOpen}) and close with Esc (${mapClosed})`);
  // start over mid-avalanche-watch: nothing carries over
  await P(() => {
    const g = window.patrol.game;
    g.watching = 1;
    g.holdId = 'saw';
    g.holdT = 1;
    g.hud.radio('Test', 'stale line', 30);
  });
  await P(() => window.patrol.closePanel());
  await page.tap('.cond .iconbtn');
  await until(() => document.querySelector('[data-a=reset]'));
  await page.tap('[data-a=reset]');
  await page.tap('[data-a=reset]');
  await page.waitForTimeout(500);
  await until(() => document.querySelector('[data-a=new]'));
  await page.tap('[data-a=new]');
  await until(() => window.patrol.game.state === 'play');
  await page.waitForTimeout(500);
  r.restart = await P(() => {
    const g = window.patrol.game;
    const s = window.patrol.state();
    return { mode: s.mode, active: s.active, watching: g.watching, holdT: g.holdT, stale: document.querySelector('.radio').textContent.includes('stale line') || g.hud.queue?.some?.((q) => q.text?.includes('stale line')), funds: g.p.funds, camMode: g.cam.mode };
  });
  // a new patrol starts the First Patrol (the guided rescue) from its first step, with the ski school's call
  // on the radio; nothing from before carries over: no avalanche camera, no half-held job, no old radio line
  const fresh = !r.restart.active || (r.restart.active.id === 'intro' && r.restart.active.step === 0 && !r.restart.active.fired && r.restart.active.time < 3);
  check(r.restart.mode === 'foot' && fresh && r.restart.watching === 0 && r.restart.holdT === 0 && !r.restart.stale && r.restart.funds === 60, `${name}: start over left state behind ${JSON.stringify(r.restart)}`);
  // continue restores where you were
  await P(() => window.patrol.teleport(395, 286, 0.3));
  await P(() => window.patrol.save());
  await page.reload();
  await page.waitForFunction(() => window.patrol, null, { timeout: 180000 });
  await page.waitForTimeout(1200);
  const hasContinue = await P(() => !!document.querySelector('[data-a=cont]'));
  check(hasContinue, `${name}: no Continue after a save`);
  if (hasContinue) {
    await page.tap('[data-a=cont]');
    await page.waitForTimeout(600);
    const pos = await P(() => window.patrol.state().pos);
    check(Math.hypot(pos.x - 395, pos.z - 286) < 3, `${name}: Continue put you at ${JSON.stringify(pos)}`);
  }
  r.logs = logs;
  check(!logs.length, `${name}: console: ${logs.join(' | ')}`);
  results.push(r);
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
console.log(fails.length ? `FAIL (${fails.length})\n- ${fails.join('\n- ')}` : `PASS: ${SIZES.length} viewports`);
process.exit(fails.length ? 1 : 0);
