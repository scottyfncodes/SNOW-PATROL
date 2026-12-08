# Phase 1: audio

The game already had a strong synthesised base (see [AUDIT.md](AUDIT.md)). This phase adds the mixer, makes
the score react to the world, and fills the gaps the audit found. Everything is WebAudio; nothing is fetched
from another host.

## What changed

| | Before | Now |
| --- | --- | --- |
| Mix | Sound on/off, Music on/off | Master, Music, Effects sliders (live, squared curve so the slider's travel is even) and Mute. Old saves keep their choice: Off becomes 0 on that slider. |
| Score | Three theme layers by "on a mission or not" | Plus a storm drone with the snow and wind, a danger pulse from rating 3, the music filter closing at night, in storms, indoors and in slow motion; emergencies push the weather beds back. |
| Transceiver | Silent | Beeps once a second at range, racing to about six a second in the fine search, higher pitched in the last metres; scheduled ahead on the audio clock. |
| Koda | A sawtooth beep | A two-formant falling "rowf", two or three per bark, with distance; panting when he stops near you after a run. |
| Guns | The hand-charge boom | Howitzer: a crack, a deep thump and three valley echoes. Avalauncher: a hollow gas thump and hiss. |
| Distance | A few sounds scaled by distance | One falloff rule (level, treble loss, 340 m/s delay) for barks, booms, guns and the avalanche rumble, which used to sound the same at 1 km as on top of you. |
| Landings | One generic thump | Skis clack, the sled's suspension knocks, the helicopter's skids crunch. A scrape when the edges bite into a hard turn. |
| Radio | A squelch only on recorded lines | Every unrecorded line gets the click, a murmur of chatter as long as it takes to read, and the squelch tail; other crews talk faintly on the band now and then. |
| Interface | A click on some buttons | A tick for every card button, a two-step for toggles, a lift and set-down for cards, a detent on sliders. |
| iOS | Unlock in the Start tap | The first tap or key anywhere starts sound (so the theme plays on the title), touch-end and key-down wake a suspended context, and the page asks to play through the ringer switch (`navigator.audioSession`, Safari 16.4+). |

## Verification

- `npm run check`: typecheck, 37 test files, 287 tests, build. New: `tests/audio-mix.test.ts` (16 tests: slider curve, mute, old-save migration, score for calm, storm, night, danger, emergency and slow motion, beep rate and pitch, distance, chatter length).
- Levels measured in Chromium on the real build, at the master bus before the limiter, with music off and after the opening voice line: hand charge at 30 m −8 dB peak, howitzer at 10 m −15, ski and sled landings −28, Koda at 3 m −26 and at 300 m below the bed, the outdoor bed about −42 dB RMS. Mute: −100 dB.
- The transceiver in a staged burial (`patrol.stage('beacon')`): 10 beeps in 4 s at 13 m, 27 in 4 s at 2 m, matching the rule. The first build counted 1 and 3: the timers ran on the simulation clock (capped at 50 ms a frame and slowed by hit-stop). Fixed by running audio timing on wall time and scheduling the beeps on the audio clock.
- `scripts/verify.mjs`: the one failure is a SwiftShader driver message (`GPU stall due to ReadPixels`), which the same script also reports on an untouched `main` build in this container.

## Still below paid-game quality

- **The theme is one 23-second loop.** Over a 15-minute patrol day it repeats about 40 times. This is the biggest audio gap left; it needs more composed material (variations, a night cue, a finale cue), not more code.
- **Synthesis has a ceiling.** The bark, the guns and the UI are well shaped but still sound synthesised next to the recorded voices. Recorded or AudioCraft-generated foley for Koda, the guns and the sled would be a clear step up.
- **Most radio lines are unvoiced.** About 40 lines have recordings; the ten call types and everything Phase 4 adds are subtitles with chatter.
- **Nobody has listened on an iPhone yet.** Levels were checked by meter in headless Chromium, not by ear on a phone speaker, where the low end (the 42 Hz howitzer thump, the danger pulse) will mostly disappear.
