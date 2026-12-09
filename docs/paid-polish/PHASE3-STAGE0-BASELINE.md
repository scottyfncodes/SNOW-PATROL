# Phase 3, Stage 0: measure first

Stage 0 changes nothing a player sees in normal play. It adds the tools that the rest of Phase 3 is judged
by, so every later stage can be compared against numbers from a real iPhone instead of an emulator.

## What was added

| | What | Where |
|---|---|---|
| 1 | **`?bench`**: one fixed minute through the heaviest places in the valley, identical on every device | `src/game/bench.ts`, `Game.benchmark()` |
| 2 | A **results card** at the end of the run (frame rate, p50/p95/p99/worst frame time, missed frames, draw calls, per leg; the device, GPU, screen, quality tier and build), plus **Copy results** (JSON) | `Game.endBench()` |
| 3 | The **`?stats`** overlay now shows p50, p95, p99 and the worst frame of the last two seconds, plus the pixel ratio (it showed the median and p90) | `src/ui/stats.ts` |
| 4 | The **hit-stop is measured inside the game**, frame by frame; the playthrough reads that record | `Game.feelTrace`, `patrol.feel()`, `scripts/playthrough.ts` |
| 5 | The build's commit appears on the results card, so a screenshot names the build it came from | `vite.config.ts` (`__BUILD__`) |

### The route

| Seconds | Leg | Why it is in the route |
|---|---|---|
| 0–8 | Patrol HQ yard on foot, a slow circle round the yard | The most draw calls in the game (lodge, garage, hangar, kennel, the yard's props) |
| 8–30 | Main Street, the Lift Base Plaza and up the Tannberg run by sled, 60 km/h | Village buildings, villagers, the forest at speed, powder spray, tracks |
| 30–48 | Over the Weisskopf to Kessel Ridge by helicopter, 150 km/h, 45 m above the ground | Long view distance, the most terrain and forest on screen, rotor and wash |
| 48–60 | Kessel Bowl release, watched from the ridge (the charges go off at 49 s) | The real avalanche simulation, the powder cloud, the hit-stop and the heaviest particle load |

The route is driven by the wall clock, not the simulation: a slow phone sees the same places at the same
second as a fast one and simply draws fewer frames. The weather is fixed (a clear morning, 10:00), the patrol is a
fresh one held in memory, and **the player's save is never read for play or written**. Checked: the saved
patrol in `localStorage` is byte-identical before and after a run. Menus are blocked during the run. If a menu
opens anyway, the card says so and asks for another run.

Tested (`tests/bench.test.ts`, 9 tests):
- the legs cover the minute in order;
- a pose depends only on the clock;
- the route never jumps between frames, faces the way it moves and stays within each vehicle's speed;
- the walk round the yard clears every building;
- the sled stays on Main Street, the plaza and the run, clear of every building;
- the statistics (quantiles, missed-frame shares, worst frames) are exact.

## Who runs it: CI, on every push to any branch (`.github/workflows/qa.yml`)

Nobody has to run anything by hand. Every push gets three jobs (a pull request from a fork runs them on its pull request instead; one from this repository is covered by its branch's push and is not run twice):

| Job | Browser | What it does |
|---|---|---|
| `play` | Chromium, phone viewport | The whole campaign end to end (`scripts/playthrough.ts`, 116 checks), then the release check on five iPhone sizes (`scripts/verify.mjs`). A failure is run again: one that then passes is reported as **flaky** and still fails the job. |
| `compare` | Chromium, phone and desktop | `scripts/qa.ts` against the build it would replace (main for a branch, the commit before for a push to main), on the same runner: load times and JS heap, nine staged views pixel-diffed (with a blank-render check; a view above 6% is shot again on both builds and a change that does not repeat is reported as unsettled), and `?bench` three times on each build, interleaved. A timing change counts only when it is larger than the spread between repeated runs. |
| `webkit` | WebKit (the Safari engine), iPhone viewport | Load, every staged view, and one benchmark run, for what only Safari's engine gets wrong. |

Results appear in each job's summary on the Actions tab, and the images and reports are attached as artifacts.

**What these are not:** a physical iPhone. Chromium renders with SwiftShader on the CPU, and WebKit runs in a macOS VM. Their
frame times compare builds against each other within one run; they never stand in for a phone. `?bench` on a real
phone is still the only device measurement. It remains available, and a run on a real device is reported as a
device measurement, but no pull request waits for one.

## Measured here (software rendering; not real-device numbers)

Everything below ran in headless Chromium with SwiftShader, a CPU renderer that is roughly 10 to 20 times slower than a
phone's GPU. These runs prove that the route, the card and the measurements work. **They are not a
performance baseline and must not be read as one.** The baseline is your iPhone's.

| Run (SwiftShader, headless Chromium) | Tier | fps | p50 ms | p95 ms | worst ms | Notes |
|---|---|---|---|---|---|---|
| Desktop 1280x720 | high | 4.1 | 242 | 383 | 492 | the route, the card and the avalanche all ran |
| iPhone 15 portrait size (393x659 viewport) | low | 14.7 | 62 | 110 | 264 | the render scale fell to 0.6, as it does under load |
| iPhone 15 landscape size | low | 11.8 | 79 | 142 | 279 | |

What these runs do show:
- the per-leg ordering of cost on the low tier: the yard is the heaviest leg (about 225 draw calls) and the helicopter the lightest (about 97);
- the player's save is unchanged by a run;
- there are no page errors;
- the card fits a phone held upright or on its side.

What they don't show: anything about how fast an iPhone is.

### The hit-stop, measured in the game

The Phase 2 playthrough failed one check: "the world clock nearly stops on the blast" (each frame under 0.012 world
seconds at the floor). The check read the mission clock from outside the page. On a slow renderer, each read
spanned several frames and blurred the stop into the frames around it. The game now records the stop itself,
one entry per frame, and the playthrough reads that record. **The threshold is unchanged.**

Measured in the playthrough (SwiftShader, about 10 fps, so each frame is capped at 0.05 s):

    world seconds per frame: 0.003, 0.0053, 0.0154, 0.0251, 0.0329, 0.0384, 0.042, 0.0474, 0.0494, 0.05

The floor frame advanced the world 0.003 s (6% speed), and the world was back to full speed ten frames
later. The check passes, and the full playthrough is **116/116**.

The record also exposed a defect, now fixed: the hit-stop ran on the simulation's capped steps, not wall time,
so at 10 fps it lasted about 1 s instead of the 0.49 s it is tuned for, and a phone dropping frames played it
long. It now runs on wall time (`HitStop` in `src/game/feel.ts`), and the frame it begins on is always held,
so a frame longer than the 0.09 s hold can't skip the freeze. Regression tests: the same wall duration at
60, 30, 10 and 5 fps, and the floor reached at every rate (`tests/feel.test.ts`).

## Found by the automated checks and fixed

| Severity | Found by | Problem | Fix |
|---|---|---|---|
| Medium | `verify.mjs`, 5 iPhone sizes | The "Skip tutorial" pill was a 30 px button; its 44 px target came from a pseudo-element the check could not see | The button itself is 44 px; the pill is drawn inside it, in the same place |
| Medium | the hit-stop record | Hit-stop timed in capped frame steps, so it lasted twice as long at 10 fps | Wall-time clock, first frame always held |
| Test | `verify.mjs` | "Start over" expected no mission, but since Phase 2 a new patrol begins the First Patrol | The check now looks for what it means: nothing carried over (no old radio line, avalanche camera or held job), the intro fresh at step 0 |
| Test | `verify.mjs` | "GPU stall due to ReadPixels" counted as a game warning | Shown to come from headless Chromium (a WebGL page that only clears itself logs the same lines); only that message is filtered |
| Test | `qa.ts` | The staged views were shot by wall clock, so the follow camera was caught mid-ease (12–20% false change) | Views settle on 4 s of game time; the noise floor is now at most about 4% |

These were all failing on `main` too: nothing had been running the release check.

## What Stage 0 does not do

- It does not measure the iPhone. Only your runs do.
- It does not capture how long the first launch's shader compile takes, or the title screen's startup. The run starts
  after the valley is built and warmed. If your iPhone shows a long stall in the first second of a leg, that
  is shader compile for things seen for the first time, and the "Longest frames" line shows when it happened.
- It does not change gameplay, the look, the quality tiers or any test threshold.
