# Paid-game polish: audit (December 2026)

Read of the whole codebase (about 31,000 lines of TypeScript, 36 test files, 271 tests, all passing) and a
play of the first minute at 390x844 and 1440x900 on the production build. The game is further along than
a "needs a polish pass" brief suggests, so this audit is written as **what exists, and the gap to $5 to $10**.

| Area | What exists | What is missing or below paid quality |
| --- | --- | --- |
| **Audio** | `audio/audio.ts` (630 lines): synthesised sled two-stroke, rotor chop and turbine, ski/runner hiss with a carve term, wind plus an AudioCraft wind bed, avalanche rumble, hearth fire, birds, boot crunch takes (`crunch.ts`). Three-layer Kessel theme (patrol / mission / emergency) on one clock, about 40 voiced radio lines, three stingers, impact samples. iOS unlock in the Start tap; suspend on hide. | **On/off only**: no master/music/sfx volume, no mute key. Music ignores **weather, night and avalanche danger** (only "mission or not"). The **transceiver is silent** (a search is all reading digits). **Koda's bark** is a sawtooth beep; no panting. Howitzer and Avalauncher share the hand-charge boom. Avalanche **rumble has no distance**: a slide 1 km away sounds like one on top of you. Radio has a squelch only on voiced lines; unvoiced lines (most calls) are silent. UI is mostly silent (a click on some buttons). No ski/sled-specific landing sounds. iOS ringer switch mutes WebAudio. |
| **Tutorial** | A first morning: two dispatch lines, an objective chip ("Mission table 5 m"), the route line forced on for the first Morning Rounds, a touch hint for the first sessions. | No **guided controls** (move, look, act, mount, ride are never taught). The first ask is "go read a menu" inside the lodge. The first mission is a weather-station repair 1 km away, **not a rescue**: Koda's tracking, the heart of the game, is mission 4. No skip, no "never again" state beyond `fresh`. |
| **Title / pause** | Title card over the live lodge: Continue / New patrol (with an erase confirm). Pause opens a 9-row settings sheet with Back / Quit / Start over. | The pause menu **is** the settings sheet: no Resume-first menu, no sections. No settings from the title. Key help is one all-caps line. |
| **Content** | 8 story/community missions, 2 world-event callouts, 2 repeatable Kessel Bowl jobs, 10 generated radio-call types, patrol days, the Daily Storm, 5 ranks, station buildings, gear, 10 hidden badges. | No **season arc**: missions are vignettes with no throughline or finale. Few named characters (Greta, Nils, voices for dispatch / avalanche service). One valley; Weisskopf Bowl is a single ledge. |
| **Game feel** | Hit-stop on the blast, near-miss slow motion, FOV push at speed, camera kicks, rotor wash ring, snow puffs, trick pop cards, haptics on Android, reduced-motion support. | Shake is **white-noise jitter** (per-frame random), not trauma-based. No hit-stop or squash on **landings**. Slow-mo has no visual or audio treatment. No district **arrival** moment (the minimap name only). No gamepad rumble. |
| **Settings** | Sound, music, look speed (3 steps), invert Y, graphics Auto/Light/Full, vibration, three assists. | No volume sliders, no fine sensitivity, no control reference, **no language-ready strings** (all English inline). |
| **Performance** | Dynamic resolution, two quality tiers, chunk culling, instancing, merged statics, `scripts/perf.mjs`. | One 1.2 MB JS chunk. No measured **frame budget** on a mid-range phone profile; perf script runs SwiftShader only. No in-game FPS readout for QA. |
| **Saves** | One `localStorage` save, migration, autosave every 12 s and on hide, mid-mission resume. | **One slot.** No save summary per slot. |
| **Touch / gamepad** | Excellent touch: floating stick, look drag, contextual action button, 44 px targets, map gestures, keyboard focus traps. | **No gamepad at all** (the Gamepad API is never read). |
| **Shipping** | `verify.mjs` fails on console warnings; Vercel deploys `main`. | No **demo build**. |

## Plan

Four phases, each a merged PR with a live link: **1 Audio** (mixer and sliders, music that follows weather,
night and danger, transceiver pings, Koda, guns, distance, radio chatter, UI, iOS), **2 First ten minutes**
(a guided first patrol ending in a scripted rescue with Koda, skippable and shown once; a real pause menu
and settings from the title), **3 Game feel and performance**, **4 Content and shipping**.
