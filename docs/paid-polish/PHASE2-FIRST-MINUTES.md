# Phase 2: the first ten minutes

Before this phase a new patrol opened in the lodge with two radio lines ("there is a call on your mission
table") and a keyboard hint strip; the player had to find the table, read a briefing card, pick Morning
Rounds and work out every control from the button labels. The pause menu was one long card of settings.

## What changed

| | Before | Now |
| --- | --- | --- |
| First minutes | Lodge, two radio lines, find the mission table | **First Patrol**, a guided rescue straight away: the ski school radios that Mia, nine, has wandered into the trees. Pet Koda, take the sled to the terrain park, give Koda the scent from her beanie, follow him, hold First aid, bring the sled and help her on, ride her to the clinic in Hollin. About five minutes; every core verb once. |
| Teaching | A hint strip of key names (touch only) | One small paper tag at a time beside the control it is about (the action button, the stick, the look side, the compass), in the words of the input in use: "Tap the big button" on a phone, "Press E" with keys. The action button pulses while a tag points at it. Each tag goes for good once you have done the thing (walked, looked, ridden at speed, held the ring). The hint strip is off during the intro. |
| The hand-off | | Close the debrief and Dispatch radios the next job in as a call (Respond or Later), where you stand with the sled beside you: Morning Rounds starts at the sled (no second "good morning, Koda") and its objective no longer says the sled is in the garage. Later puts it on the mission table. |
| Skippable | | *Skip tutorial* (tap twice) under the objective on a phone, under the clock on a wide screen, and *Skip the tutorial* in the pause menu. Dispatch says the ski school found Mia; you are in the valley with the mission table. |
| Never twice | | `tutorial: intro, done or skipped` in the save. A save from before this phase is treated as done; reloading mid-intro resumes it where you were. |
| Title | Continue / New patrol | The same, plus Settings (the full settings card, so sound and graphics can be set before playing). |
| Pause | One long card: assists, graphics, sound, Back, Start over | A menu: **Resume** first and biggest, Settings, How to play, (Skip the tutorial), then Save and quit to title and Start over (tap twice). Settings and How to play open as their own cards with a back arrow. |
| How to play | Nowhere | A table of every action, touch and keys side by side (keys column hidden on a phone). The key list was checked against the input code (K is look down, G is Koda, X gets off, Q is skis). |
| Objective column | A 120 m translucent light column | Fades out inside 40 m of the camera: arriving at any objective it used to wash the whole screen cyan. |

## Bugs found by playing it (and fixed before this PR)

- *Pet Koda* is offered whenever Koda is at your heel, so the coach took any moment as "the sled is here, climb on". The coach now reads which job the button is offering.
- A tag that appeared in the frame its step ended ("ride", the instant you climb on) was retired with the step and never seen. Tags now need 1.5 s on screen to count.
- The clock-based lessons ("follow the road", "follow Koda") were being marked learned on unrelated steps.
- A cleared tag stayed visible in the stick position (a CSS specificity slip).
- Phones were coached in keyboard words until the first in-game touch; the device's main pointer now seeds it.
- The skip pill sat on the sled speedometer and under the stick ghost; it now lives at the top.
- Dispatch said "Koda is already at the door" while he stood beside you.
- After first aid, **every** rescue (Mia, and the generated night calls) played Nils's recorded thank-you from Lost on the Tannberg. Each rescued person now speaks for themselves.
- The project's own playthrough showed the intro ending at the clinic in Hollin with the next job on the lodge table 150 m away and the sled back at the clinic: a walk there and a walk back in the first ten minutes. Fixed by the radio hand-off above.
- Found on the way, not in the first ten minutes but fatal: in **Lost on the Tannberg** Koda took the scent and then stood sniffing for ever. The backcountry gate's rope (added with the rank unlocks) lies across Nils's trail; Koda and the player stop at it. Also broken on `main`. The trail now goes round the rope's end, and `tests/trails.test.ts` walks every authored scent trail against the world's colliders (it fails on the old trail).
- Also found by the playthrough and also broken on `main`: at the Kettle the action button offered **Buy a dog treat** instead of **Unload** (Firewood for the Kettle) and **Hand over** (Where's Pepper?), so neither could be finished. Jobs now come before the counter.
- Skipping left the intro's queued radio lines playing ahead of "Ski school found Mia"; skipping now cuts them.
- On a phone the coaching tags sat on the Bark and Stay chips and the walking tag ran into them; tags now clear the chip arc and the walking tag stands above its ghost stick.

## Verification

- `npm run check`: typecheck, 39 test files, build. New: `tests/coach.test.ts` (15 tests: save migration, the intro's steps and distances, the route line, every coach prompt in order on touch and keys, Koda-at-heel, the tutorial clocks).
- The whole intro played in Chromium at 390×844 (touch) and 1440×900 (keys and mouse): real taps, holds and key presses for every action; teleports only for the rides (SwiftShader runs at a few frames a second). Debrief, then `tutorial: done`, reload, Continue, no tutorial. Skip: armed on the first tap, gone on the second, `tutorial: skipped`, not back after a reload. No page errors.
- `scripts/playthrough.ts` now opens with the pause menu (Settings, Light graphics, Done, Resume), plays First Patrol step by step, then takes Morning Rounds from the radio call. Its clinic and Kettle stops now come from the missions' own targets (they had drifted when the village moved). Result: **115 of 116 checks**, every mission completed and paid. The one failure is the blast hit-stop timing check (see below).
- Screenshots at 390×844 and 1440×900: [phase2/](phase2/).
- The art bible's captures re-taken (they now skip the guided patrol, so the bible shows ordinary play).

The hit-stop check samples the world clock a few frames after it sees the blast; on this software renderer
(about ten frames a second) the stop is already easing out by then (`[0.04, 0.06, 0.09, 0.1 …]` s a frame).
Nothing in this phase touches that path, and `main`'s own playthrough cannot reach the blast to compare
(its weather-station return points at the old station). Phase 3 reworks hit-stops and will measure them
inside the game rather than from outside.

## Still below paid-game quality

- **The rides are long and unguided for a ten-year-old.** The beanie is about 120 m from the garage and the clinic about 250 m from Mia; on a phone that is a minute or two of sled with only the compass and the route dots. A real tutorial would put a voice line or a Koda moment in the middle of each.
- **Mia is a scaled-down adult model** (the villager at 0.72 in a red jacket). She reads as "small person", not as a child; a paid game would have a child model and a short "found her" moment (camera, Koda's bark, her running to him).
- **No camera framing for the key beats.** Koda taking the scent and finding Mia happen wherever the follow camera happens to point. A short authored camera move would sell the first rescue.
- **The coach does not teach the map, the helicopter, skis or avalanche control.** Those still arrive as plain mission briefings. The intro is the first five minutes, not the first ten; Morning Rounds and Eyes on Kessel Bowl should each get one or two tags of their own.
- **Gamepad words exist in the coach but nothing drives them yet** (Phase 4).
- **The pause menu has no art of its own**: correct and on-palette, but a $10 game would show the valley map or the day's log behind it.
- **The title screen is unchanged in look** (by design: the art direction is locked). It does not show the slot, rank or play time of the save beyond the last-played line.
