# Phase 3, Stage 5: performance (part 1)

Stage 5's goal is a steady 60 frames a second on your iPhone, with the look intact. Its acceptance test is
the `?bench` route on a real iPhone at p95 ≤ 16.7 ms on Auto. **That number can only come from the device**,
and no real-device bench run exists yet. So this part builds the controls and measurement the tuning
needs, and changes nothing about how the world looks on any preset that already existed. The tuning
itself (shadow cost, pixel-ratio cap, particle budgets) waits for the iPhone's numbers, so it is not
guessed from a software renderer.

## What changed

| | What | Where |
|---|---|---|
| 1 | **Graphics is Auto / Battery / Balanced / Full** (it was Auto / Light / Full). Balanced and Full keep the phone and desktop budgets exactly. Battery is the old Light (plain particle discs) drawn at **30 frames a second**, which is what actually saves a phone's battery. Each choice has a one-line note under the label. | `src/render/rig.ts` (`presetQuality`), `src/ui/panels.ts` |
| 2 | **Auto follows measured frame time.** It starts from the device (the forest's density is fixed when the valley is built, so the start has to), then judges Full on play frames: if Full cannot hold 40 frames a second on nineteen frames in twenty, or the render scale has already had to drop, it steps down to Balanced, once. A smaller shadow map and pixel ratio keep the picture sharper than drawing Full at a lowered scale. The bench card says which preset Auto chose and why; the `?stats` readout shows the preset in use. | `src/render/autoQuality.ts`, `Game.frame()` |
| 3 | **Changing Graphics now changes the shadow map.** Before, a change in Settings swapped the pixel ratio but left the shadow map at its first size until a reload. | `Rig.setQuality()` |
| 4 | **The resolution adapter judges wall time, not the game's clock.** During a slow-motion beat the game's clock runs at a third, which read as headroom and could raise the resolution in the middle of the heaviest moment. It is also judged against the preset's own target, so Battery's 30 frames are not "slow". | `Rig.adapt()` |
| 5 | **three.js ships as a file of its own** (685 KB, 173 KB gzipped), preloaded beside the game's own code (603 KB, 234 KB gzipped; it was one 1.3 MB file). three.js changes far less often than the game, so a returning player's browser keeps it cached across releases. The first visit downloads the same bytes as before. | `vite.config.ts` |
| 6 | Old saves: Light becomes Battery, Full stays Full, anything unknown becomes Auto. | `migrateSettings()` |

Shader warm-up behind the title card was already in place (`Game.warm()`, parallel compile where the
browser offers it) and is unchanged.

## Checked

- `npm run check`: 49 files, 402 tests, build passes. New: `tests/quality.test.ts` (12 tests). They cover the
  presets' budgets, Auto's judge (holds Full through a few hitches, steps down on a slow p95 or a lowered
  scale, judges only whole windows, steps once and never below Balanced), the frame cap (30 frames a second
  on 60 Hz and 120 Hz screens, with jittery vsync too) and the save migration.
- `scripts/verify.mjs`: PASS at 5 viewports.
- The four-way Graphics control fits on an iPhone SE (four 65 px buttons in a 270 px row, measured; it was
  273 px wide beside its label and cut Full off before the row was stacked).
- The playthrough chooses Battery through the real pause menu, as it chose Light before.

- Auto, end to end (software renderer, 1280×800, so it starts on Full): Full began with a 2048 shadow map;
  60 seconds in, Auto had stepped down to Balanced (1024 shadow map) with the reason "Full needed a 60% render
  scale", and no page errors. That proves the mechanism, not a device's frame rate.
- Playthrough (phone viewport, Battery chosen in the pause menu): **137/137** in 569 s.

The software renderer draws 3 to 7 frames a second, so it cannot show the 30-frame cap at work; the cap is
covered by the unit tests above, not by a frame-rate claim.

## What your iPhone needs to tell us

Open `https://rockslide-game.vercel.app/?bench` with Graphics on **Auto**, let the minute run, tap Copy
results, and send them. Then once on **Full** and once on **Battery**. With those numbers part 2 sets:

- the pixel-ratio cap and shadow-map size for Balanced, from the helicopter and Kessel Bowl legs;
- particle budgets per preset, from the Kessel Bowl release leg;
- whether Auto on a phone should start on Full (a newer iPhone may hold it).

If p95 ≤ 16.7 ms is not reachable on Auto without changing the look, part 2 will report the real number
and the trade-off rather than cutting the look quietly.
