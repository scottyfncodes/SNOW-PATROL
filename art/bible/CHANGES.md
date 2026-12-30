# Two captures added: what people send, and the ski school (2026-12-30)

No palette, type or `:root` token changed; `tokens.json` is unchanged.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| 13 | The wall inside the lodge door carries what the people you brought home have sent up (`keepsakes.ts`); the lodge's walls now stay up while you and the camera are both well inside | Capture `env-keepsakes`, `env-lodge-inside` re-taken, one rule |
| 14 | The Tannberg ski school stands at the top of Main Street: a fence with a banner, small skis in the snow, the teacher and the class (`skiSchool.ts`); they, Mia and the callout guests wear the villagers' own model (`rs_villager`), where Mia and the guests were code-built | Capture `env-ski-school` |

# Art bible edition 3.0: one hand drew it all (2026-12-29)

A cohesion pass. The same world, interface, palette and type; what changed is that things which belonged to the
same family but looked made by different hands now match. No `:root` token changed.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| 3, 4, 8, 10 | The panels carry the HUD's graph paper: burgundy is the notebook's cover and what you could choose, paper is what is written down (the day's report, briefs, reports, the picked call) and what you chose (`.page`, `style.css`) | Rules and captures |
| 7, 10 | The chapter card is a card of tone stock over the valley, not a full-screen wash | Specimen, rule, capture |
| 10 | The map: names placed so none covers another, the town's districts named on zooming in, "scroll to zoom" for a mouse; the control route has a sharp close-up map of its own (`topoMap.ts`) | Rule and capture |
| 12 | Villagers rebuilt at Vince's level (`patrol_people.py`, `person(villager=True)`): lofted cardigans with a Fair Isle yoke, their own hair; Nils and the driver in weathered dyes | Spec, colours, captures |
| 12 | The elk carved as one form with a real coat, eyes and a five-tined rack (`wildlife.ts`) | Spec and capture |
| 14, 15 | The far hills wooded with small spruces of the valley's own shape (`terrainView.ts` `farForest`), where they were speckled | Rule; all world captures re-taken |
| 14, 17 | The Avalauncher stands on a tripod that meets under its barrel, and both guns are in graded paint (`opsView.ts` `gunModel`) | No page shows them close |
| 17 | One navigation blue in the world, the interface's own: `--nav-ink` by day, `--cyan` at night (was `#5AD1FF`) | Rule and captures; `tokens.json` |

# One capture added: climbing on skins (2026-12-28)

Pushing uphill on skis puts climbing skins on by themselves: a signal-blue plush strip under each ski, looped over
the tip and clipped at the tail, and a climbing stride with the heels free (a glide, short steps, a herringbone as it
steepens). Page 11 shows it (`env-skins`) and says how he moves on them. No palette, type, token or shader changed;
`tokens.json` is unchanged, and every other capture still shows the game as it is.

# Art bible edition 2.9: real skiing and the Weisskopf Downhill (2026-12-28)

The same world, interface, kit colours, `grade()`, type and `:root` tokens. What moved is how fast you go through
it: a second lift and a kilometre of steep piste, race furniture in the kit's own colours, tracks you can see,
and Vince's skiing poses. The midday sun is a touch less yellow on the snow, so `tokens.json` is regenerated.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | Finer corduroy in overlapping passes; day snow light [1.06, 1.00, 0.91] and exposure 1.04 (`fieldGuide.ts`, `rig.ts`) | All captures re-taken from the new build (`capture.mjs`) |
| 11 Vince | Poles are held in the hands and planted, trailed or tucked; carve, tuck and hockey stop | Captures |
| 14 Places | The Weisskopf Downhill and its chairlift: gates, arches and netting in barn red, signal blue and white (`raceway.ts`, `worldView.ts`) | New capture `env-downhill`, one line on race furniture and tracks |
| 14 Places | Tracks in the snow are drawn in the snow's own shade, cobalt (they were laid face down and never seen) | The same line |
| In play | The trick and run-time pop stands on a small aubergine card, so a time reads against sunlit snow | No page shows it |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.9 |

# Art bible edition 2.8: Visual Evolution (2026-12-23)

The same world and interface, taken further: how light, snow, stone, trees and sky are drawn. Kit colours,
`grade()`, type and the `:root` tokens are unchanged; the sky, sun and snow-light values moved, so
`tokens.json` is regenerated.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | One film curve for every material (`film.ts`), exposure metered on the snow; snow relief from true slopes (no contour artefacts), rock edges broken by the stone's grain, road ruts and piste corduroy; new spruce with separate snow-loaded boughs (`art/3d/scripts/spruce.ts`); granite boulders with snow on top and drifted at the foot; broader far summits, forest instead of a smear on the foothills; anti-aliasing on phones | All captures re-taken from the new build (`capture.mjs`) |
| 5 Colour | Sky, sun and skylight values; the sky is now shown in its true colours (it was written to the screen without its colour conversion) | Swatches |
| 7 Shapes | Spruce | The shape language |
| 8 Interface | The title as a poster: the name in the sky, the lodge clear, the button on the snow; no plum wash | The rules of the title |
| 11 Vince | A real pair of skis on his back (it read as one plank) | Captures |
| 14 Places | Ledges, ruts, corduroy, spruce, boulders | Captions |
| 15, 16 Light and air | Sculpted clouds, a sun and moon disc, round stars; spray, smoke and powder take the light of the hour; blowing snow as streamers; timber walls readable by moonlight | Captions |
| 17 Markers | The beacon is a soft shaft of light | Caption |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.8 |
| 2, 18 | The game moved to `snowpatrol.vercel.app`; the share card shows today's lodge, with Vince and Koda in front, and the new address | `share-card` from the new `public/og-image.jpg` (`art/pipeline/4_share_card_capture.mjs`) |

# One capture re-taken for the paid-game polish, phase 3 stage 4: field lessons (2026-12-10)

The first flight, the first time on skis and the first control job each teach their controls with the
same cream coaching tags the guided first patrol uses, one at a time; a tag about the helicopter's lever
or the JUMP button sits above it (or lifted clear of the chips, its pointer dropped). The helicopter's
Climb and Descend chips now size to their longer label: a fixed 64 px chip had Descend touching its edges
on a wide screen and cut off on a phone. Page 9's `ui-hud-heli` is re-taken to show them. The bible's
captures skip the guided patrol, which also skips the field lessons, so no tag appears in them. No palette,
type, token, model or shader changed; `tokens.json` is unchanged.

# Captures re-taken for the paid-game polish, phase 3 stage 2: the rides between jobs (2026-12-09)

The rides gain the valley's animals, built like the people from faceted gems and cylinders in kit colours
through `grade()`: a bull and a cow elk in weathered timber (`PAL.log`, `logLight`, `logDark`, the rack in
`PAL.wood`), a snowshoe hare in `PAL.white` with `PAL.dark` ear tips and eye, and a raven in `PAL.dark`.
Page 12 shows them staged in a row with Vince for scale (`env-wildlife`). On the HUD a landmark's name comes
up once as you pass it: a small field-notebook card under the top bar, the name in tracked Jost caps in the
nav pencil and one line of Courier Prime in graphite; page 9's `ui-hud-sled` now shows it. No palette, type,
token or shader changed; `tokens.json` is unchanged. Every capture re-taken.

# Captures re-taken for the paid-game polish, phase 2: the first ten minutes (2026-12-08)

A new patrol now opens on a guided rescue with coaching tags: cream paper luggage tags in Jost with a small
pointer, beside the control they are about, and a dashed ghost of the stick on a phone. A quiet aubergine
*Skip tutorial* pill sits under the objective (phone) or under the clock (wide). The pause menu is a short
column of storybook buttons (Resume in red first), with Settings and How to play as their own cards behind a
back arrow; the title gains a Settings link. The bible's captures skip the guided patrol so they show
ordinary play. No palette, type, token, model or shader of the world changed; `tokens.json` is unchanged.

# Captures re-taken for the paid-game polish, phase 1: audio (2026-12-08)

The pause menu leads with a Sound group: Master, Music and Effects sliders (a cream rule on the card, the
filled part in paper, a paper disc to drag, the value in IBM Plex Mono beside it) and a Mute toggle, then
the existing rows under a "Controls and display" heading. No palette, type, token, model or shader of the
world changed; `tokens.json` is unchanged. Every capture re-taken.

# Captures re-taken for the gameplay pass: first morning and the snow veil (2026-11-18)

A new patrol's first mission table leads with Morning Rounds (its brief and Take this call, above the map
on a phone) and puts the patrol day under it with a ghost button; from the second morning on the table is
as before. The objective chip lets the place name give way to the distance on a narrow screen. In falling
snow a fine veil from the FXCraft snow flipbook (`public/fx/snow_flipbook.png`) hangs in front of the lens,
tinted by the air (page 16 says so). No palette, type, token, model or shader of the world changed;
`tokens.json` is unchanged. `capture.mjs` marks Morning Rounds done before the `ui-board`,
`ui-board-station` and `phone-board` shots so the bible keeps showing the standard table, and the
`ui-forecast` crop now frames the forecast (since the patrol day block went in above it the crop had shown
a corner of that block). Every capture re-taken.

# Captures re-taken for the gameplay expansion, phase 3 (2026-11-09)

The backcountry gate behind the top station (posts, rope and a sign in the existing signal red), a
small heli ledge in the Weisskopf's bowl, and the ranks' new names on the HUD and boards. No palette,
type, token, model or shader changed; `tokens.json` is unchanged. Every capture re-taken.

# Captures re-taken for the gameplay expansion, phase 2 (2026-11-09)

Avalanche control and rescue on the Tannberg side: the howitzer by the Patrol HQ bunker and the
Avalauncher on the top station (kit solids in the existing olive, yellow and slate roles), slide debris
in the snow's own colour, and the Tannberg avalanche paths left open (treeless, as Kessel Bowl's is). No
palette, type, token, model or shader changed; `tokens.json` is unchanged. Every capture re-taken.

# Captures re-taken for the gameplay expansion, phase 1 (2026-11-09)

The base area became one planned town (Tannberg Village: Main Street, Patrol HQ and the vehicle yard,
Hollin guest village, the lift base plaza and terrain park). No palette, type, token, model or shader
changed: the new buildings, signposts, light poles, bunker, fuel island and kickers are built from the
existing kit in its existing roles. Every capture of edition 2.7 was re-taken from the new build
(`capture.mjs`; the station views moved with the station by (385, 50)); `tokens.json` is unchanged.

# Art bible edition 2.7: Character Evolution (2026-11-09)

Character Evolution (`docs/character-evolution/REPORT.md`): Vince and Koda rebuilt as characters on their existing
skeletons, a phone-first camera and HUD, contact shadows. Palette roles, type, `grade()` and the `:root` tokens are
unchanged.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | Vince: lofted parka, boots, gloves, a larger face, his hair as a model, the rescue pack; Koda: one lofted barrel with the husky coat, plume tail; contact shadows; a frosted far forest; the phone camera closer | All captures re-taken from the new build (`capture.mjs`) |
| 7 Shapes | People and Koda are lofted, tapered forms; on a phone the chips are round buttons on an arc | Captions |
| 9 Interface | One top bar (instruments, Map, Pause); the thumb cluster; Pet Koda as a small paper button | The rules of the HUD |
| 11 Vince | The new figure | The spec |
| 12 Koda | The new Koda | Coat and tail |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.7 |

# Art bible edition 2.6: Art Direction A, Stylized Alpine 3D, milestone 1 (2026-11-09)

Art Direction A (`docs/art-direction-a/REPORT.md`): the patroller, the lodge and the snowmobile, with the ground
around the lodge, carried toward a stylized alpine 3D look through the new shared Alpine kit
(`art/3d/scripts/alpine_kit.py`). Palette roles, type, `grade()` and the `:root` tokens are unchanged.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | The lodge stands on a fieldstone socle under a soft snow load with icicles, with the patrol plaque, a lamp, a woodpile and skis on its yard wall; the snowmobile has a smooth cowl, suspension, bogie wheels and strapped bags; Vince's shell is layered (baffles, storm flap, fleece collar, gauntlets) with a belt, first-aid pouch and sleeve cross | All captures re-taken from the new build (`capture.mjs`) |
| 13 Places | The lodge | Captions |
| 11 Vince | Gear in existing roles | Caption |
| 17 Machines | The snowmobile | Caption |
| 19 Rules | Buildings stand on a stone socle; snow is a soft load, never a slab | The shape check |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.6 |

# Art bible edition 2.5: Field Guide Alpine, Phase C (2026-11-09)

Art Direction 2.0, Phase C (`docs/art-direction-2/phase-c/REPORT.md`): every building gets the garage's
construction logic, and walls in shade take light bounced from the snow. Palette roles, type, `grade()` and the
`:root` tokens are unchanged.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | Hangar, equipment room, kennel and mast hut rebuilt; chalets, chapel, cabin, boathouse and barrier hut detailed; shaded walls lifted by the snow bounce | All captures re-taken from the new build (`capture.mjs`) |
| Every page with a world capture | The range eases up out of the valley instead of a 100 m step (no grey wall under the foothills) | Re-captured |
| 13 Places | The yard livery and construction rule | Caption |
| 15 Light | The snow bounce | A rule beside the sky ramp |
| 4 Colour tokens, 7 Shapes, 9 Interface | The in-play HUD is a field notebook (new tokens `--kraft`, `--graphite`, `--nav-ink`); panels keep the storybook card stock | Tokens, captions, HUD captures |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.5 |

# Art bible edition 2.4: Field Guide Alpine, Phase B (2026-11-09)

Art Direction 2.0, Phase B (`docs/art-direction-2/phase-b/REPORT.md`): one modelling language for the cast, a
working garage, and a lighter HUD. Palette roles, type, `grade()` and the `:root` tokens are unchanged.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | Vince, the villagers and Koda are soft carved figures, smooth shaded (no flat facets); Vince carries his skis diagonally across the pack; the garage is barn-red board and batten on a concrete stem wall with a timber-framed bay | All captures re-taken from the new build (`capture.mjs`) |
| 3 Direction, 7 Shapes, 19 Rules | Figures: rounded masses, smooth shading, hard edges only on gear | Shape rules rewritten; "never a smooth figure" retired, "never skis carried upright" added |
| 7 Shapes, 9 Interface | HUD cards are burgundy glass (74 % over a blur); on a phone the chips are pills down the right edge above a 78 px act button | Shape and HUD captions |
| 5 Colour | The garage is repainted from mint to barn red | The repaint rule |
| 11, 12 People; 13 Places | Build, carry, the villagers; the yard | Captions |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.4 |

# Art bible edition 2.3: Field Guide Alpine, Phase A (2026-11-09)

Art Direction 2.0 (`docs/art-direction-2/PLAN.md`), Phase A: the world's light, air and horizon. The interface,
type, palette roles and `grade()` are unchanged. The new world-light values live in `src/render/fieldGuide.ts`
and are quoted in `tokens.json` under `light`; `tests/field-guide.test.ts` holds them to the game.

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| Every page with a world capture | The surround is three ridge bands (timbered foothills, a serrated granite range, separate summits), each a step further into the haze; snow is lit cream and shaded cobalt-violet, with wind drifts and sastrugi; the night has a cold moon, a fill and rim on the people, window light on the snow and Vince's headlamp | All captures re-taken from the new build (`capture.mjs`) |
| 15 Light | The rules above | Captions and the rules beside the sky ramp; the sky ramp's night sun is now the moon (`#9FB4E8`) |
| Running header | Edition | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.3 |

# Art bible edition 2.2: the game is now SNOW PATROL (2026-11-08)

A naming edition. The game was renamed from ROCKSLIDE to SNOW PATROL; the art direction is unchanged (no new
tokens, palette, type or world colours).

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| 1 Cover | The name | SNOW PATROL in Jost SemiBold (72 pt, so the two words clear the lodge), KESSEL VALLEY beneath |
| Running header | The name | SNOW PATROL · KESSEL ART BIBLE · EDITION 2.2 |
| 6 Typography | The wordmark reads SNOW PATROL; the sub-brand under it is KESSEL VALLEY; the wordmark stays on one line (`white-space: nowrap`) and is sized `clamp(28px, 8.6vw, 60px)` so it fits a 320 px phone and the desktop title card | `ui-title` re-captured; the wordmark crop widened to the longer name; the wordmark text |
| 8 Title and the mission table | The title screen shows the new name | `phone-title` re-captured; the title text |
| 18 Identity | The share card carries the new name | `share-card` from the new `public/og-image.jpg`; the share card text |

# Art bible edition 2.1: synchronised with the quality and retention pass (2026-11-05)

A point edition: the interface changed in small ways, so the pages that show it were brought back in step. Nothing
else was re-captured or re-laid; the palette, type, tokens and world colours are unchanged (no new tokens).

| Page | What changed in the game | In the bible |
| --- | --- | --- |
| 8 Title and the mission table | The next rank above the forecast; locked calls as dashed open cards (were faded to 45%, which failed contrast); one column on a phone that fits 390 px; tabs 44 px; hover, press and focus on every card button | `ui-board`, `ui-board-station`, `phone-board` re-captured; the "What makes it" text |
| 9 The HUD | The round action button brightens and rises a pixel under a mouse | Text |
| 10 Calls, the map and progression | Kessel Bowl's repeat calls (one shared pin, "up to" rewards); map card on the 4 px grid with the 8 px card radius and paper controls; locked shop items as dashed cards | `ui-map`, `ui-wardrobe`, `ui-pause` re-captured; the progression text |
| 15 Weather | The forecast moved down on the board | `ui-forecast` crop moved |

`capture.mjs` now waits 2.6 s for a panel to finish rising before it shoots (the 1.4 s it had caught the board
mid fade-in under software WebGL).

# Art bible edition 2: what changed

Edition 2 (`art/kessel-art-bible.pdf`, 20 pages) replaces edition 1 (3 pages: an emblem, a palette
and a ten-piece kit contact sheet on dark slate). It was rebuilt from the game as it ships, not edited
from edition 1.

## Retired references

| Edition 1 said or showed | Today | Where it is now stated |
| --- | --- | --- |
| Slate ink pages and "slate instrument housings" (#141C24, #1D2731), muted #9FB0BF, paper #F1ECE1 | Aubergine and burgundy card stock, cream paper (`src/ui/style.css :root`) | Pages 4, 7, 19 |
| Inter Display, Inter, JetBrains Mono | Jost, Courier Prime, IBM Plex Mono (Archivo and Inter belonged to earlier versions of the game) | Page 6, 19 |
| "Flat palette colour, lit like a clear winter morning" | A hard warm sun, a cold blue skylight, aerial perspective, the lens grade | Pages 3, 15, 16 |
| A palette of 26 storybook roles as the colours | Those roles are the paints; `grade()` turns them into the rendered colours | Page 5 |
| Pole orange #FF7A1A as an interface accent | Survives only as the snow-pole tip's picked colour (renders #D38851) | Pages 5, 17, 19 |
| The kit sheet as the direction | The kit is in the game; the direction is the two layers | Pages 3, 19 |

Also out of date and corrected in this change: `art/README.md`'s "storybook valley" section
(a raspberry lodge, a pastel Hollin, the plum print), the header comment in `src/ui/style.css`
("slate instrument housings") and `public/manifest.webmanifest`, which still gave the installed app
#141C24 as its theme and splash colour (now `--slate` #4A2330 and the page background #2A1C26).

## New standards

- **Two layers**: a storybook interface over a Colorado high-country world; never mixed (page 3).
- **Colour from code**: interface values are the CSS tokens; world values are `grade()` outputs;
  light (sky, sun, beacon) is ungraded. `tokens.json` is generated, never typed (pages 4, 5).
- **Three faces, three jobs** with sizes and tracking from the stylesheet; 12 px minimum on phones,
  44 px touch targets (page 6).
- **Card treatments**: 8 radius panels with a 1 px cream rule and a soft deep shadow, 44 px chips,
  paper, red and ghost buttons, the double-ruled chapter frame, the lens grade (page 7).
- **Character continuity**: Vince's honey-blonde curls, red shell, green scarf; Koda's flopped left
  ear; one strong jacket colour per villager; the shared skeletons (pages 11, 12).
- **Lighting reference**: one camera at 06:40, 12:00, 18:40, 21:30 and in four weathers (15, 16).
- **Picture tags**: in-game capture, staged in engine, illustrative, generated, shipped asset,
  retired (page 2).
- **Checklist and review procedure** for any new asset, screen or document (page 19).

## Guards

`tests/art-direction.test.ts` runs in `npm test` and CI:

- the stylesheet's `:root` must equal the bible's interface tokens;
- every kit colour's `grade()` output must equal the bible's world colours;
- the bible, its layout, captures, fonts list and QA record must be in the repository;
- nothing that ships (`src/`, `index.html`, the web manifest) may use #141C24, #1D2731, #F1ECE1,
  #9FB0BF, Inter, Inter Display, JetBrains Mono or Archivo;
- `index.html` loads exactly Jost, Courier Prime and IBM Plex Mono; the theme colour is `--slate`.

`CLAUDE.md` at the repository root points future Claude Code sessions at the bible.
