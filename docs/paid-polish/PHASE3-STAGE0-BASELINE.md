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

## The iPhone protocol (for you to run)

Open the preview link with `?bench` on the end. Before you start:

1. **Low Power Mode off.** iOS caps Safari at 30 fps in Low Power Mode, which would halve every number.
2. Charge above 50%. Unplugged is fine but write down which. Close other Safari tabs and apps.
3. If the phone is warm, let it cool for a few minutes. A hot iPhone slows itself down.
4. Portrait or landscape, whichever you play in. Write it down and use the same one every time.
5. Tap **Start the run** and don't touch the screen for 60 seconds.
6. Screenshot the results card. **Copy results** also puts the JSON on the clipboard if you'd rather paste it.

Run it **twice**. Two runs show how far apart the numbers land on the same phone, which tells us how big a
change has to be to count. Send both screenshots.

The tier the game chose shows on the card: "auto" picks the low tier on every phone. If you play on Light or
Full, the card says so.

What 60 fps means here: Safari on iPhone runs the page at 60 Hz even on a 120 Hz ProMotion screen, so a frame
is due every 16.7 ms. The card's "&gt;16.7" column is the share of frames that missed that.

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

One thing this record shows, for Stage 1: the hit-stop is timed in *capped frame steps*, not wall time. At
10 fps it lasts about 1 s of real time instead of the 0.49 s it is tuned to. A real iPhone at 60 fps will play it
as designed, but a phone dropping frames will play it long. This stays unchanged in Stage 0; Stage 1 will decide.

## What Stage 0 does not do

- It does not measure the iPhone. Only your runs do.
- It does not capture how long the first launch's shader compile takes, or the title screen's startup. The run starts
  after the valley is built and warmed. If your iPhone shows a long stall in the first second of a leg, that
  is shader compile for things seen for the first time, and the "Longest frames" line shows when it happened.
- It does not change gameplay, the look, the quality tiers or any test threshold.
