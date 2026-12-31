import { AudioEngine } from './audio/audio';
import { modelFiles } from './core/files';
import { Game } from './game/game';
import { arrival, departure } from './progress/moved';
import { browserStore, loadProfile, mixOf, newProfile } from './progress/profile';
import { exposeSnapshot } from './game/snapshot';
import { loadKit } from './render/kitView';
import { loadPatrolModels } from './render/patrolModels';
import { askArrival } from './ui/arrivalCard';
import { TitleScreen } from './ui/title';
import './ui/fonts.css';
import './ui/style.css';

const loading = document.getElementById('loading')!;
const fill = loading.querySelector('.loading-fill') as HTMLElement;
const label = loading.querySelector('.loading-text') as HTMLElement;

function progress(f: number, text: string) {
  fill.style.width = `${Math.round(f * 100)}%`;
  label.textContent = text;
}

function fail(title: string, detail: string, retry = true) {
  // the title card may already be up: the message replaces it
  document.querySelector('.title-screen')?.remove();
  document.body.classList.remove('titled');
  loading.classList.remove('gone');
  loading.style.display = '';
  loading.innerHTML = `<div class="error-box"><div class="wordmark sm">SNOW PATROL</div><h2>${title}</h2><p>${detail}</p>${
    retry ? '<button class="btn red" type="button" onclick="location.reload()">Try again</button>' : ''
  }</div>`;
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/** Hand the main thread back to the browser for a moment (input, the title's animation, a paint). */
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

/** opened from a home screen icon rather than in a browser tab */
const installed = () => (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

async function boot() {
  // the old address sends the player, and their save, on to the new one
  const store = browserStore();
  const next = departure(location.hostname, location.search, store, installed());
  if (next) {
    location.replace(next);
    return;
  }
  if (!webglAvailable()) {
    fail('WebGL is unavailable', 'SNOW PATROL needs a browser with WebGL. Try a recent Safari, Chrome or Firefox.', false);
    return;
  }
  progress(0.05, 'Opening the station');
  await nextFrame();
  if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  // The title card goes up straight away and the valley is built behind it. A tap on Start before the
  // valley is ready is kept (the sound starts in that tap, as iOS wants) and play begins when it is up.
  const ui = document.getElementById('ui')!;
  const audio = new AudioEngine();
  const brought = arrival((window as { __arrived?: string }).__arrived ?? '', document.referrer, store);
  if (brought) {
    if (brought.welcome || (await askArrival(document.body, brought))) brought.accept();
    else brought.decline();
  }
  const saved = loadProfile(store) ?? newProfile();
  audio.setMix(mixOf(saved.settings));
  // the first touch or key anywhere wakes the sound (iOS will only start it inside a gesture), so the
  // theme is already playing on the title card
  const wake = () => {
    audio.unlock();
    for (const ev of ['pointerup', 'touchend', 'keydown'] as const) window.removeEventListener(ev, wake, true);
  };
  for (const ev of ['pointerup', 'touchend', 'keydown'] as const) window.addEventListener(ev, wake, true);
  const title = new TitleScreen(ui, saved, import.meta.env.BASE_URL);
  let queued: boolean | null = null;
  title.onGo = (fresh) => {
    audio.unlock();
    queued = fresh;
    title.wait(fresh);
  };
  document.body.classList.add('titled');
  // load timings for QA (scripts/qa.ts reads them): the title card is up, the valley is built, play can start
  performance.mark('snow:title');
  progress(0.08, 'Hauling up the rocks');
  // the Kessel kit: GLBs from GITCRAFT's MeshCraft (art/3d). The game still runs if one is missing.
  // ...and the patrol's sled, helicopter and spruce (art/3d/scripts/patrol_models.py). Any that fail to
  // load leave their code-built version in place.
  const files = modelFiles(import.meta.env.BASE_URL, __MODELS__, {
    progress: (f) => progress(0.08 + f * 0.06, 'Hauling up the rocks'),
    // the host wants to see a browser before it hands anything over: a reload shows it one (index.html)
    challenged: () => !!window.__again?.(),
  });
  const [kit, models] = await Promise.all([
    loadKit(files),
    loadPatrolModels(files),
  ]);
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const game = new Game(canvas, ui, audio);
  await game.build(progress, kit, models, pause);
  performance.mark('snow:built');
  progress(0.95, 'Waxing the skis');
  await pause();
  await game.warm();
  progress(1, 'Ready');
  game.start(title);
  performance.mark('snow:ready');
  // ?bench: the fixed benchmark route instead of the title (scripts and a phone in hand use the same one)
  const bench = new URLSearchParams(location.search).has('bench');
  if (bench) game.benchmark(title);
  (window as unknown as { patrol: unknown }).patrol = game.debug();
  exposeSnapshot(window, () => game.publicState());
  // two frames of the valley first, then the backdrop fades and the lodge shows behind the title
  await nextFrame();
  await nextFrame();
  loading.classList.add('gone');
  document.body.classList.add('booted');
  window.__arrivedSafe?.();
  setTimeout(() => (loading.style.display = 'none'), 700);
  if (queued !== null && !bench) title.onGo(queued);
}

window.addEventListener('error', (e) => console.error('SNOW PATROL error', e.message));
boot().catch((err) => {
  console.error(err);
  fail('The mountain would not load', 'Something went wrong while starting the game. Please reload the page.');
});
