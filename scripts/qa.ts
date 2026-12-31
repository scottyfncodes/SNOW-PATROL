// Autonomous QA for a pull request: the PR's build ("head") against main's ("base"), in a real browser,
// with no one at the keyboard.
//
//   npx tsx scripts/qa.ts --head http://localhost:4173/ --base http://localhost:4174/ --out qa-out [--runs 3]
//                         [--engine chromium|webkit] [--only boot,shots,bench]
//
//   boot   loading: title card, valley built, play ready (ms); JS heap after boot; page and console errors
//   shots  the staged evidence views at phone and desktop size on both builds, pixel-diffed: what changed,
//          and a check that no view renders blank (a broken shader or camera shows as a flat image)
//   bench  the ?bench route, run --runs times on each build, interleaved so machine drift hits both
//          alike: frame time per leg, frame stability, heap; a change counts only when it is larger than
//          the spread between repeated runs of the same build
//
// Writes summary.md (also appended to $GITHUB_STEP_SUMMARY in CI), summary.json and the images.
// Exit code 1 on a hard failure in head: a page error, a console error, a blank view, a staged view that
// no longer stages, or a benchmark that does not finish. Visual and timing changes are evidence, not
// failures: whether a change is wanted is a judgement the summary puts in front of the reviewer.
//
// HONESTY: chromium here renders with SwiftShader (on the CPU) and webkit runs the Safari engine in a
// desktop VM. Both use a phone's viewport and touch; neither is a phone. Frame times are comparable only
// between builds in the same run, never with a device.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices, webkit, type Browser, type BrowserContextOptions, type Page } from 'playwright';

const arg = (k: string, d = '') => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const head = arg('head');
const base = arg('base');
const out = arg('out', 'qa-out');
const runs = Math.max(1, +arg('runs', '3'));
const engine = arg('engine', 'chromium') as 'chromium' | 'webkit';
const only = new Set(arg('only', 'boot,shots,bench').split(','));
if (!head) {
  console.error('usage: qa.ts --head <url> [--base <url>] [--out dir] [--runs n] [--engine chromium|webkit] [--only boot,shots,bench]');
  process.exit(2);
}
mkdirSync(`${out}/shots`, { recursive: true });

const SIZES: Record<string, BrowserContextOptions> = {
  phone: { ...devices['iPhone 15'], deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 800 } },
};
if (engine === 'chromium') {
  // devices['iPhone 15'] is a WebKit profile; chromium takes the same viewport, touch and user agent
  delete (SIZES.phone as { defaultBrowserType?: string }).defaultBrowserType;
}
const VIEWS = ['town', 'street', 'plaza', 'heli', 'trick', 'koda', 'beacon', 'cannon', 'whiteout', 'queue', 'front'];

const browser: Browser =
  engine === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const failures: string[] = [];
const fail = (s: string) => {
  failures.push(s);
  console.log('FAIL', s);
};

/** Console noise the test itself causes: screenshots read pixels back from the GPU, which the driver logs. */
const harness = (t: string) => /GPU stall due to ReadPixels/.test(t);

/** tsx (esbuild) names the functions it compiles with a `__name` helper that the page does not have */
const NAME_SHIM = 'window.__name = (f) => f;';

async function open(url: string, size: string, query = '') {
  const ctx = await browser.newContext(SIZES[size]);
  await ctx.addInitScript(NAME_SHIM);
  const page = await ctx.newPage();
  // the desktop views take 2 s a frame or more on a slow runner: a screenshot can outlast Playwright's 30 s,
  // and settling the town outlasts two minutes
  page.setDefaultTimeout(300000);
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on('pageerror', (e) => errors.push(`page: ${e.message}`));
  page.on('console', (m) => {
    if (harness(m.text())) return;
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    else if (m.type() === 'warning') warnings.push(m.text());
  });
  const u = new URL(url);
  if (query) for (const kv of query.split('&')) u.searchParams.set(kv.split('=')[0], kv.split('=')[1] ?? '');
  await page.goto(u.toString());
  await page.waitForFunction(() => (window as unknown as { patrol?: unknown }).patrol, null, { timeout: 240000 });
  return { ctx, page, errors, warnings };
}

// ------------------------------------------------------------------ boot

interface Boot {
  title: number | null;
  built: number | null;
  ready: number | null;
  heapMB: number | null;
  errors: string[];
  warnings: string[];
}

async function boot(url: string, size: string): Promise<Boot> {
  const { ctx, page, errors, warnings } = await open(url, size);
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const m = (n: string) => {
      const e = performance.getEntriesByName(n, 'mark')[0];
      return e ? Math.round(e.startTime) : null;
    };
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return { title: m('snow:title'), built: m('snow:built'), ready: m('snow:ready'), heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null };
  });
  await ctx.close();
  return { ...r, errors, warnings };
}

// ------------------------------------------------------------------ shots

/** What was on screen when a view was shot, so a changed view in a CI log says why without its images. */
async function viewState(page: Page): Promise<string> {
  return page.evaluate(() => {
    const g = (window as unknown as { patrol: { game: { mode: string; time: number; cond?: { snow: number; cloud: number; fog: number; wind: number } } } }).patrol.game;
    const c = g.cond;
    const text = [...document.querySelectorAll('body *')]
      .filter((e) => {
        if (e.children.length > 0) return false;
        const t = (e.textContent || '').trim();
        if (t.length < 3) return false;
        const s = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      })
      .map((e) => (e.textContent || '').trim().slice(0, 48))
      .join(' | ');
    const w = c ? `snow ${c.snow.toFixed(2)} cloud ${c.cloud.toFixed(2)} fog ${c.fog.toFixed(2)} wind ${c.wind.toFixed(2)}` : '';
    return `${g.mode} t=${g.time.toFixed(1)} ${w} :: ${text}`;
  });
}

async function stagedShots(url: string, size: string): Promise<{ shots: Record<string, Buffer | null>; state: Record<string, string>; errors: string[] }> {
  const { ctx, page, errors } = await open(url, size);
  await page.waitForTimeout(1500);
  await page.click('[data-a=new]');
  // wait until the new patrol has actually started (its first patrol is running), not for a wall-clock
  // pause: on a slow runner the start can land after the skip below and put the clock back to 8:00
  await page.waitForFunction(() => (window as unknown as { patrol: { game: { p?: { active?: { id: string } | null } } } }).patrol.game.p?.active?.id === 'intro', null, { polling: 100 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const P = (window as unknown as { patrol: { game: { skipIntro?: () => void }; closePanel(): void } }).patrol;
    P.game.skipIntro?.();
    P.closePanel();
  });
  const shots: Record<string, Buffer | null> = {};
  const state: Record<string, string> = {};
  const tag = url === head ? 'head' : 'base';
  for (const name of VIEWS) {
    const w0 = Date.now();
    const ok = await page.evaluate((n) => {
      const P = (window as unknown as { patrol: { closePanel(): void; setTime(m: number): void; stage?: (n: string) => boolean } }).patrol;
      P.closePanel();
      P.setTime(11 * 60);
      return P.stage ? P.stage(n) : false;
    }, name);
    if (!ok) {
      shots[name] = null;
      continue;
    }
    // settle by the game's own clock, not the wall's: the camera eases in over simulated time, and a
    // slow renderer draws fewer frames per wall second, so a wall-clock wait shoots it mid-ease
    const t0 = await page.evaluate(() => (window as unknown as { patrol: { game: { time: number } } }).patrol.game.time);
    await page.waitForFunction((t) => (window as unknown as { patrol: { game: { time: number } } }).patrol.game.time - t >= 4, t0, { polling: 100 });
    shots[name] = await page.screenshot();
    state[name] = await viewState(page);
    // progress, so a slow run and a stuck one look different in a CI log
    console.log('view', tag, size, name, `${((Date.now() - w0) / 1000).toFixed(1)} s`);
  }
  await ctx.close();
  return { shots, state, errors };
}

/** Compare two screenshots in the browser (no image library needed): the share of pixels that changed
 * visibly, in the HUD band at the top and in the world below it, the head image's contrast (a blank
 * render has almost none) and a diff image. */
async function compare(page: Page, a: Buffer, b: Buffer | null) {
  return page.evaluate(
    async ([ha, hb]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((ok, no) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = no;
          i.src = src;
        });
      const ia = await load(ha);
      const w = ia.width;
      const h = ia.height;
      const px = (img: HTMLImageElement) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0, w, h);
        return g.getImageData(0, 0, w, h);
      };
      const A = px(ia).data;
      let sum = 0;
      let sum2 = 0;
      for (let i = 0; i < A.length; i += 4) {
        const l = 0.299 * A[i] + 0.587 * A[i + 1] + 0.114 * A[i + 2];
        sum += l;
        sum2 += l * l;
      }
      const n = A.length / 4;
      const contrast = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2));
      if (!hb) return { contrast, changed: null, hud: null, diff: null };
      const ib = await load(hb);
      const Bd = px(ib).data;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      const D = g.createImageData(w, h);
      let changed = 0;
      let top = 0;
      // the HUD's bars and radio lines sit in the top fifth of a phone and the top tenth of a desktop
      const band = Math.round(h * (w < h ? 0.2 : 0.1)) * w * 4;
      for (let i = 0; i < A.length; i += 4) {
        const d = Math.max(Math.abs(A[i] - Bd[i]), Math.abs(A[i + 1] - Bd[i + 1]), Math.abs(A[i + 2] - Bd[i + 2]));
        const l = (A[i] + A[i + 1] + A[i + 2]) / 12;
        if (d > 32) {
          changed++;
          if (i < band) top++;
          D.data[i] = 230;
          D.data[i + 1] = 40;
          D.data[i + 2] = 60;
        } else {
          D.data[i] = D.data[i + 1] = D.data[i + 2] = l;
        }
        D.data[i + 3] = 255;
      }
      g.putImageData(D, 0, 0);
      return { contrast, changed: changed / n, hud: top / n, diff: c.toDataURL('image/png') };
    },
    [`data:image/png;base64,${a.toString('base64')}`, b ? `data:image/png;base64,${b.toString('base64')}` : null] as [string, string | null],
  );
}

// ------------------------------------------------------------------ bench

interface Leg {
  name: string;
  fps: number;
  p50: number;
  p95: number;
  p99: number;
  worst: number;
  over60: number;
  over30: number;
  calls: number;
}
interface BenchRun {
  overall: Leg;
  legs: Leg[];
  heapMB: number | null;
  errors: string[];
}

async function bench(url: string): Promise<BenchRun | 'unsupported' | string> {
  const { ctx, page, errors } = await open(url, 'phone', 'bench');
  try {
    const has = await page.evaluate(() => typeof (window as unknown as { patrol: { game: { benchmark?: unknown } } }).patrol.game.benchmark === 'function');
    if (!has) return 'unsupported';
    await page.click('[data-a=go]', { timeout: 60000 });
    await page.waitForFunction(() => (window as unknown as { __bench?: unknown }).__bench, null, { timeout: 240000, polling: 1000 });
    const r = await page.evaluate(() => {
      const b = (window as unknown as { __bench: { overall: Leg; legs: Leg[] } }).__bench;
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return { overall: { ...b.overall, name: 'Whole run' }, legs: b.legs, heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null };
    });
    return { ...r, errors };
  } catch (e) {
    return `bench did not finish: ${(e as Error).message.split('\n')[0]}`;
  } finally {
    await ctx.close();
  }
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};
/** spread of repeated runs: (max - min) / median */
const spread = (v: number[]) => (v.length > 1 ? (Math.max(...v) - Math.min(...v)) / median(v) : 0);

// ------------------------------------------------------------------ run

const md: string[] = [];
const json: Record<string, unknown> = { head, base, engine, runs };
const label =
  engine === 'webkit'
    ? 'WebKit (the Safari engine) in a desktop VM, iPhone 15 viewport and touch. **Not a physical iPhone.**'
    : 'Chromium with SwiftShader (CPU rendering), iPhone 15 viewport and touch at 1x. **Not a physical device**; frame times compare builds in this run only.';
md.push(`## QA: ${engine}`, '', label, '');

if (only.has('boot')) {
  md.push('### Loading', '', '| Build | Size | Title card | Valley built | Ready | JS heap | Errors |', '|---|---|---|---|---|---|---|');
  const res: Record<string, Boot> = {};
  for (const [tag, url] of [['head', head], ['base', base]] as const) {
    if (!url) continue;
    for (const size of Object.keys(SIZES)) {
      const b = await boot(url, size);
      res[`${tag}-${size}`] = b;
      md.push(`| ${tag} | ${size} | ${b.title ?? '–'} ms | ${b.built ?? '–'} ms | ${b.ready ?? '–'} ms | ${b.heapMB ?? '–'} MB | ${b.errors.length} |`);
      if (tag === 'head') for (const e of b.errors) fail(`boot ${size}: ${e}`);
      console.log('boot', tag, size, JSON.stringify(b));
    }
  }
  json.boot = res;
  md.push('');
}

if (only.has('shots')) {
  const cmpCtx = await browser.newContext();
  await cmpCtx.addInitScript(NAME_SHIM);
  const cmp = await cmpCtx.newPage();
  await cmp.goto('about:blank');
  md.push(
    '### Views',
    '',
    'Changed: share of pixels that differ visibly from main (rotor blades, snowfall and particles alone move up to about 5%; above 6% is a real change). ' +
      'A view above 6% is shot again on both builds: a change that does not repeat is marked **unsettled** (timing in the run, not the build). ' +
      'HUD: how much of the change is in the top band, where the bars and radio lines are.',
    '',
    '| View | Size | Changed vs main | of which HUD | Contrast |',
    '|---|---|---|---|---|',
  );
  const res: Record<string, unknown> = {};
  const REAL = 0.06;
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  for (const size of Object.keys(SIZES)) {
    const h = await stagedShots(head, size);
    for (const e of h.errors) fail(`views ${size}: ${e}`);
    const b = base ? await stagedShots(base, size) : null;
    // a second pass on both builds, only if a view looks changed
    let again: { h: typeof h; b: typeof b } | null = null;
    for (const name of VIEWS) {
      const hs = h.shots[name];
      if (!hs) {
        fail(`view ${name} (${size}) no longer stages`);
        continue;
      }
      writeFileSync(`${out}/shots/${name}-${size}-head.png`, hs);
      const bs = b?.shots[name] ?? null;
      if (bs) writeFileSync(`${out}/shots/${name}-${size}-base.png`, bs);
      const c = await compare(cmp, hs, bs);
      if (c.diff) writeFileSync(`${out}/shots/${name}-${size}-diff.png`, Buffer.from(c.diff.split(',')[1], 'base64'));
      // a working view of the valley has strong contrast (sky, snow, shadow, figures); a blank or
      // single-colour canvas has almost none
      if (c.contrast < 6) fail(`view ${name} (${size}) renders blank (contrast ${c.contrast.toFixed(1)})`);
      let note = c.changed === null ? 'new' : pct(c.changed);
      let changed = c.changed;
      let settled: boolean | null = null;
      if (c.changed !== null && c.changed > REAL && base) {
        again ??= { h: await stagedShots(head, size), b: await stagedShots(base, size) };
        const h2 = again.h.shots[name];
        const b2 = again.b?.shots[name];
        if (h2 && b2) {
          const c2 = await compare(cmp, h2, b2);
          if (c2.diff) writeFileSync(`${out}/shots/${name}-${size}-diff-again.png`, Buffer.from(c2.diff.split(',')[1], 'base64'));
          settled = c2.changed! > REAL;
          changed = Math.min(c.changed, c2.changed!);
          note = settled ? `${pct(c.changed)}, again ${pct(c2.changed!)}` : `${pct(c.changed)} → ${pct(c2.changed!)} on a second shot (**unsettled**)`;
        }
      }
      if (c.changed !== null && c.changed > REAL && b) {
        // what each build had on screen, so the log says why a view changed
        console.log(`view ${name} ${size} changed ${pct(c.changed)}\n  head: ${h.state[name]}\n  base: ${b.state[name]}`);
        if (again) console.log(`  again head: ${again.h.state[name]}\n  again base: ${again.b?.state[name]}`);
      }
      res[`${name}-${size}`] = { changed, first: c.changed, hud: c.hud, settled, contrast: +c.contrast.toFixed(1), head: h.state[name], base: b?.state[name] ?? null };
      md.push(`| ${name} | ${size} | ${note} | ${c.hud === null ? '–' : pct(c.hud)} | ${c.contrast.toFixed(0)} |`);
    }
  }
  json.shots = res;
  md.push('');
}

if (only.has('bench')) {
  const H: BenchRun[] = [];
  const B: BenchRun[] = [];
  let baseNote = '';
  for (let i = 0; i < runs; i++) {
    for (const [tag, url, into] of [['head', head, H], ['base', base, B]] as const) {
      if (!url || (tag === 'base' && baseNote)) continue;
      const r = await bench(url);
      if (r === 'unsupported') {
        if (tag === 'head') fail('bench: head has no benchmark');
        else baseNote = 'main has no benchmark yet: head only, no comparison';
        continue;
      }
      if (typeof r === 'string') {
        if (tag === 'head') fail(r);
        continue;
      }
      if (tag === 'head') for (const e of r.errors) fail(`bench: ${e}`);
      into.push(r);
      console.log('bench', tag, i + 1, `fps ${r.overall.fps.toFixed(1)} p95 ${r.overall.p95.toFixed(0)}`);
    }
  }
  md.push(`### Frame stability (the ?bench route, phone size, ${runs} runs each)`, '');
  if (baseNote) md.push(`_${baseNote}_`, '');
  const metric = (rs: BenchRun[], leg: number, k: keyof Leg) => rs.map((r) => (leg < 0 ? r.overall : r.legs[leg])[k] as number);
  md.push('| Leg | Metric | Head (median) | Run-to-run spread | Main (median) | Change | Beyond the noise? |', '|---|---|---|---|---|---|---|');
  const rows: unknown[] = [];
  const legNames = H[0] ? ['Whole run', ...H[0].legs.map((l) => l.name)] : [];
  legNames.forEach((name, j) => {
    for (const k of ['p50', 'p95', 'over60'] as const) {
      const hv = metric(H, j - 1, k);
      const bv = B.length ? metric(B, j - 1, k) : [];
      const hm = median(hv);
      const bm = bv.length ? median(bv) : NaN;
      const noise = Math.max(spread(hv), spread(bv));
      const change = bv.length ? (hm - bm) / bm : NaN;
      const real = bv.length && Math.abs(change) > noise && Math.abs(change) > 0.05;
      const f = (v: number) => (k === 'over60' ? `${(v * 100).toFixed(0)}%` : `${v.toFixed(1)} ms`);
      rows.push({ name, k, head: hv, base: bv, change, noise, real });
      md.push(`| ${name} | ${k} | ${f(hm)} | ±${(noise * 50).toFixed(0)}% | ${bv.length ? f(bm) : '–'} | ${bv.length ? `${change > 0 ? '+' : ''}${(change * 100).toFixed(0)}%` : '–'} | ${bv.length ? (real ? (change < 0 ? 'faster' : '**slower**') : 'no') : '–'} |`);
    }
  });
  const heap = (rs: BenchRun[]) => median(rs.map((r) => r.heapMB ?? NaN));
  md.push('', `JS heap after the run: head ${heap(H).toFixed(1)} MB${B.length ? `, main ${heap(B).toFixed(1)} MB` : ''}.`, '');
  json.bench = { head: H, base: B, rows };
}

md.push(failures.length ? `### Failures (${failures.length})\n\n${failures.map((f) => `- ${f}`).join('\n')}` : '### Failures\n\nNone.', '');
writeFileSync(`${out}/summary.md`, md.join('\n'));
writeFileSync(`${out}/summary.json`, JSON.stringify({ ...json, failures }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
console.log(md.join('\n'));
await browser.close();
process.exit(failures.length ? 1 : 0);
