# SNOW PATROL

*The mountain is the world. The patrol station is home.*

You are Vince, twenty, long blonde hair with a bit of a curl, the newest hand on the Kessel Patrol. You run the mountain patrol for the Kessel valley: its slopes, its roads, its village and the people who get lost on it. You have a log station, a snowmobile, a helicopter, a pair of old skis, and Koda, a grey-and-white husky with one ear that never stands up.

Third-person, iPhone first, plays in the browser. Colorado high country: exposed granite, blowing snow and a working avalanche operation. Progress saves in the browser and **Continue** picks up exactly where you left off, mid-mission included.

**Play it:** https://snowpatrol.vercel.app/

> The game was called **ROCKSLIDE** until November 2026. The save keys (`rockslide.patrol.v1`, `rockslide.stats`) and the Vercel project keep the old name so saves keep working. The old address, `rockslide-game.vercel.app`, sends players on with their save ([`src/progress/moved.ts`](src/progress/moved.ts)): never remove it from the project.

## A day on patrol

**Your first day** is a short guided rescue (about five minutes): Mia, nine, has wandered off from the Tannberg ski school. Pet Koda, ride the sled up Main Street to where her class is waiting, give Koda the scent from the beanie on the fence, follow him into the trees, warm her up and get her to the clinic in Hollin. Each control is taught at the moment it is needed by a small paper tag beside it, in the words of what you are using (touch, or keys and mouse), and each tag is gone for good once you have done the thing. When it is done, Dispatch radios the next job in where you stand. *Skip tutorial* (under the objective, or in the pause menu; tap twice) hands you straight to the valley; either way it never shows again, and a save from before the tutorial existed never sees it.

1. **Wake up in the lodge.** The fire is going, Koda is by the door, the radio has a call.
2. **The mission table.** A topographic map of the valley with the calls pinned on it, the day's forecast in four periods, and the avalanche danger level (1 to 5) worked out from the new snow and wind.
3. **Pick a call, or don't.** Free patrol is always on: ride, fly, ski or walk anywhere.
4. **Go.** Sled up the pass road, fly over the bowl, ski the back of the Tannberg.
5. **Do the job.** Repair, scan, set charges, follow Koda, give first aid, deliver.
6. **Get paid.** Funds and reputation; reputation is your patrol rank.
7. **Build up.** Spend funds on the station (new buildings appear in the yard) and on gear for you, the sled, the helicopter, the skis and Koda.
8. **Sleep.** The bunk in the lodge ends the day: a new forecast, and the night's snow lands on the slopes (heavy after a snowy evening, a dusting after a clear one).

## The valley

One 2 km alpine region, hand laid out:

| Place | What is there |
| --- | --- |
| Tannberg Village | The planned base area. **Main Street** runs north from the parking lot on the Tannberg road up to the **Lift Base Plaza**, lit by light poles down both sides, with signposts at the corners pointing to each district |
| Patrol HQ and the vehicle yard | West side of Main Street: the lodge (mission table, hearth, bunk, wardrobe, badge board, Koda's bed), Koda's kennel, the avalanche control bunker (cannon storage), the garage, the fuel island and the helipad right next to them |
| Hollin | The guest village, east side of Main Street: the Kettle (Greta's lodge), the clinic, the gear shop, rentals, the après bar, condos and the chapel |
| Lift Base Plaza and the park | The base lodge, the chairlift to the top station, the bottom of the Tannberg run, and off the plaza a small terrain park (three kickers and a rope tow) |
| Tannberg | The run (600 m long, 300 m down, with natural rollers and a cornice to catch air), the top station, and a forested shelf behind it |
| Weisskopf | The big one: a second chairlift from the bottom of the run to a start hut under the summit, and the **Weisskopf Downhill**, about a kilometre of steep, sweeping groomed piste with start and finish arches, race gates and safety nets on the bends |
| Kessel Bowl | The avalanche path above the pass road: a slab start zone under a corniced ridge, an open track through the forest, and a berm in the runout |
| Grauhorn Pass | The road up to the weather station |
| Mirror Lake, Fernhut | A frozen lake with a boathouse; a remote cabin up a track |

Roads and tracks are lined with orange-tipped snow poles so you can follow them in a whiteout. The ground knows what it is: **packed** (roads, pistes, yards) is fast and grippy, **powder** is slow and slides, **wind crust** on the steeps, **lake ice** with almost no grip.

The day runs 06:00 to 22:00 in about twenty minutes; weather blends between clear, overcast, snow and storm through the day. Snowfall thickens the air and fills your tracks in faster; storms ground the helicopter.

## Getting around

| | How it plays |
| --- | --- |
| **On foot** | Walk or run: most of the stick's throw is a careful-to-brisk walk, the last part builds through a jog to a full run, and the gait follows the speed you actually have (a run builds over a stride or two and a stop takes a step). Powder slows you, steep slopes push back. Walk into the lodge and the roof lifts away. |
| **Snowmobile** | The stick: up is throttle, down brakes and reverses, sideways steers. A heavy, sprung machine with a strong engine (0 to 50 km/h in about 2.2 s on packed snow). It carves on packed snow and drifts in powder, climbs only what its track can grip (about 30° on packed snow, 20° in powder, 28° in powder with the deep lug track) and bogs down and slides back on anything steeper. The suspension keeps the track on the snow over the road's crests: it only leaves the ground where the snow really falls away (a kicker, a drop, the top of the Tannberg run), comes down sooner than something light would, soaks up the landing and does not bounce out of it into another jump. It throws a spray and leaves tracks, rolls into turns on its springs, squashes onto them on a landing, digs in and throws a rooster tail on a climb, and holds a line across a slope when you lean into the hill (steer uphill). A clean landing shoves you out of it with a burst of speed. Koda rides on the rack. |
| **Helicopter** | SKYTRACE's rescue helicopter. The stick moves you over the ground (relative to the camera), Climb and Descend on the right, and the nose follows where you go so the scanner looks ahead. It carries its momentum and banks into turns; low down the rotor wash blows a ring of snow off the ground. Under 30 m the readout shows the landing light: what is below (a marked LZ, flat ground, too steep) and whether you are coming down gently enough. Low, slow and gentle over flat snow or an LZ (orange wands and a windsock at Kessel Ridge, the top station, Grauhorn and Fernhut) and it settles onto the skids. |
| **Skis** | Gravity does the work, and it is quick: 50 km/h within about five seconds of the top, and well past 100 on both runs. **Stick forward** skates off, then folds into a **tuck** once you are moving and running straight (half the air drag: that is where the last 40 km/h are). **Sideways** rolls the skis onto their edges and carves: as tight as the snow will hold, so a turn opens out as you go faster, tighter on a groomed run than in powder, next to nothing on ice. Hold a carve and it loads up; change edge and it springs you into the next turn, so linked turns in rhythm are fast. **Pull back** for a hockey stop, skis across and snow flying. Your knees keep the skis on the snow over small rolls; a real lip throws you. **Uphill**, keep the stick forward: once the hill has slowed you, climbing **skins** go on by themselves and Vince climbs it, a long gliding stride where it is gentle, short steps with the heels up where it is steep, a herringbone on the steepest (about 16 km/h on an easy grade, half that on the steep of the Downhill). Let go and he stands where he is, no sliding back; point downhill and the skins rip off and you are skiing. Straight up a wall is too much: zigzag. Ride the two chairlifts or the park's rope tow from their bottom stations. Both runs are **timed**: ski through the start arch and the clock runs in the speedo, with a split halfway against your best and the time and top speed at the finish; leave the run and it quietly stops. **Hold JUMP** and Vince sinks into a crouch (deeper the longer you hold, full in about half a second; the button's ring fills with it), **let go** and he springs up: a tap is a hop (0.6 s of air on the flat), a full crouch over a second, enough for a grab, a flip or a 360 on flat snow. Let go on a kicker's ramp or just as the snow falls away at the lip and the pop adds to the lip's throw: on the big kicker about 3 s of air against 2.3 s without, best released right at the lip; a beat too late and the crouch is wasted. Speed shows: lines at the edge of the screen, the view widening, snow spraying off your edges, the carve getting louder, the camera shaking over rough snow. New snow off the runs has a depth: narrow skis **wade** in it, shin deep, until you are quick enough to come up on top; **powder skis** float from the first push (80 m of flat in 60 cm of new snow: 10.7 s against 16.8), and pay for it with slower edges on the runs. |
| **Tricks** | Only in the air (a kicker, a roller, any crest that throws you, or your own JUMP). **Tap TRICK** for a grab, **hold** it to spin (the way the stick leans; let go and it finishes the turn it is on), **forward or back + TRICK** for a front or back flip. With the stick on a **diagonal**, a hold is an off-axis spin (back and to a side a **Cork**, forward and to a side a **Misty**: half as many points again, the body tipping nearly flat through it, and it has to come back upright before the snow) and a tap is a **Japan** (forward) or a **Blunt** (back) grab; the other grabs are Mute (centre), Safety (left) and Tail (right). Everything in one jump chains into a combo, and the landing calls the jump by its name, the way it would be on the hill: *Cork 720 Mute*, *back flip Safety*, *Mute to Tail grab*. On the snow, **hold TRICK with the stick forward or back** for a nose or tail **butter** (half a second or more scores, up to two seconds' worth), and **with the stick to a side** for a **butter spin** round on the tips (Butter 360, Butter 720; let go and it finishes the turn it is on, pop off the snow in the middle of one and it carries on round in the air). Vince skis like he was born on them, a long way from how he walks: hips and knees driven into each carve with the shoulders level and the upper body quiet, the inside ski leading, his eyes on the next turn, a pole plant at every change of edge, a proper tuck when it runs straight and fast, a slow nod on his poles when he stops. In the air each grab has its own shape (the knees come up to the hand, the free arm out long, a tweak in the skis), spins go round with the head leading and the poles trailing, flips tuck tight, and every landing sinks into the knees. Land within 40° of a finished rotation for points and a speed boost; more is a stumble, much more a wipeout you are up from in about a second. The **style meter** under the speedo fills with tricks and clean fast lines, drains slowly, and when full gives eight seconds of double points and a little extra glide. |

Touch: a floating stick wherever your left thumb lands, drag anywhere on the right to look, one big contextual action button (hold it for work like repairs, charges and first aid), on skis JUMP in the corner under your thumb with TRICK just beside it (a job or a lift on the snow takes TRICK's place until you leave the ground), and a few chips: the minimap (it names the district you are in; tap it for the full map), Koda, Skis on, Get off. The stick has a small deadzone and a gentle curve (a short push is a careful walk or a slow line on the sled; a full push is full speed), and every touch target is at least 44 px. The camera aims a little past you, so you sit in the lower third and see where you are going; on a phone held upright it pulls back and keeps at least a 40° view across. Keyboard: WASD, Shift to run, E to act, Space jump on skis (hold to crouch; it acts everywhere else), T trick, Q skis, X get off, G Koda, R and C climb and descend, J and L turn the camera, M map (M or Esc closes it), Esc pause (and closes any panel). The pause menu: Resume, Settings, How to play (every control, touch and keys side by side), Save and quit to title, Start over (tap twice).

**Assists** (pause menu, all off unless you turn them on): *Helicopter hover and landing* holds you steady against the wind while the stick is centred, slows the last 12 m of a descent to a gentle touch and settles you onto the skids from a low hover; *Sled hill hold* stops the sled sliding back on a slope too steep for its track (it adds no grip or power, so what it can climb is unchanged) and tells you to angle across; *Route line* puts a dotted line on the snow along the roads and tracks to your objective (joining the nearest road, leaving it near the target, straight there when that is shorter), on foot, on the sled and on skis. Phones that can vibrate (not iPhone Safari) buzz on the blast, a hard landing and a finished job; that is in the pause menu too.

**The map** handles like a map on a phone: pinch with two fingers to zoom (about the point between them, from the whole valley to 6x) and pan as they move, drag with one finger, flick and it coasts, double tap to zoom in, and the +, - and locate buttons for one thumb. Pins and markers keep their size as you zoom, the map never leaves its frame, the page itself never zooms or scrolls, and only a clean tap on the dimmed edge closes it (a thumb landing there mid-pinch does not). The mission table's map does the same. A sharp 1536 px copy of the map is drawn a few milliseconds at a time after the valley loads; the valley behind an open panel is drawn only a few times a second.

## Avalanche control and rescue

The Tannberg side has six avalanche start zones above the run, the chairlift and the Fernhut track (`src/missions/control.ts`). Each morning the snowpack is new: the danger rating and the wind load each zone differently (seeded by the day).

- **The control route** starts at the avalanche control bunker in Patrol HQ: a map of the start zones, today's loading, the tool for each one, and the button that opens the runs. The runs stay closed until you open them.
- **The howitzer** by the bunker and **the Avalauncher** (a compressed-gas launcher) on the top station: man the gun, turn and raise it with the stick, pick the charge (light, standard, heavy: tap the charge button, or Q), watch the arc and the impact ring (green on a start zone), fire, and the camera follows the round in.
- **Hand charges**: from the ridge spot above a zone, throw one in, and get off the slope before the fuse runs out.
- **Standard or heavy** (`shotOutcome` and `RUNOUT` in `src/missions/control.ts`): a standard brings a loaded slope down short of the run, but only takes the top off a heavily loaded one and leaves the rest cracked and hanging, twice as likely to go by itself until a second round finishes it. A heavy (two in the magazine each day, from Senior Patroller) breaks anything to its base in one, and the snow runs a long way: fine on the big open faces, but on the small slopes close above a run it ends up lying across it. Then a **snowcat** comes up and digs the run out while everyone waits above it, and it costs you. The readout says which it will be before you fire.
- **Ski cuts**: a fast traverse across a small zone lets a soft slab go below your cut line.
- **Results** depend on the snowpack: no result, a small sluff, or a full slide that runs to the bottom. Controlled zones score; a loaded zone left alone can let go **naturally** later in the day. With the runs open that costs points and reputation; the Shelf Rollover, the Hornli Chute and the Park Bank come down right across the Tannberg Run and shut it, and whoever is skiing there goes with it.
- **Safety**: fire only with the runs closed and nobody (you, Koda, the guests) in the slide path, or the shot costs points and reputation.

**Outrunning a slide.** Ski or sled below a loaded zone and it may let go above you: a rumble, a crack line across the slope and the camera shaking give you a beat. Cut hard to the side, out of the path; a near miss slows the world for a moment. Caught, you swim (mash the button) to stay on top; stay up and a guest went with it, go under and Koda digs you out.

**Rescue** (`src/missions/rescue.ts`). A burial starts a survival clock (high for about 15 minutes, then falling steeply; 15 minutes take two and a half real minutes). The transceiver panel takes you through the **signal search** (no signal: sweep), the **coarse search** (arrow and distance) and the **fine search** (distance only; the lowest reading is right over them). Then **probe** to confirm the depth and **dig** (tap; a steady rhythm digs faster). Some victims have no transceiver: only **Koda** finds them. Rescues score on time, survival and technique, out of three stars. A **rescue drill** is always available at the bunker.

## Koda

Follows at your heel and settles at your side, sits when you stop, lies down when you take your time, noses around, sleeps on the bed by the fire at night. Pet Koda any time. Koda rides the sled rack and comes along in the helicopter.

**Koda's job and personality.** On a debris field, tap **Search**: Koda sweeps the snow, scent wisps drift up to him from anyone buried within range, and he alerts by pawing and barking, then digs. He finds people with no transceiver, and finds them faster than you can. He runs alongside you on skis, leaps out of the sled and the helicopter when you arrive, rolls in fresh snow, shakes off, snaps at snowflakes, chases the odd hare, runs over to check on you after a wipeout, barks at a big trick, and is happy to see you back at Patrol HQ. **Bark** is a button of its own (B). His **bond** (0 to 100) grows with rescues, play (petting, a few times a day) and treats (buy them from Greta at the Kettle) and opens his skills: Quick nose (20), Long range (40), Finder (60), Warning bark before a slope lets go on its own (80).

Koda is useful without being a tool: on a search, give Koda the scent and Koda leads, never more than about 18 m ahead, waiting and looking back for you, with paw prints showing the trail. Out on patrol, Koda smells **old patrol badges** (ten enamel pins hidden around the valley) and runs over and barks at the spot. Found badges go on the board in the lodge.

## Missions

Five families, one mission system (every mission is data: a short list of steps).

| Mission | Family | What you do |
| --- | --- | --- |
| Morning Rounds | Mountain response | Pet Koda, take the sled up the pass road, de-ice and restart the Grauhorn weather station, ride home |
| Eyes on Kessel Bowl | Aerial recon | Fly the helicopter over Kessel Bowl and read each of its four slopes with the scanner (SKYTRACE's recon: nose on it, close and low); two are loaded, two are stable; land back on the pad |
| Controlled Release | Avalanche control | Take charges from the locker, close the pass road at the barrier, climb the ridge track, set a charge on each loaded slope, get to safe ground, fire, and watch it run |
| Lost on the Tannberg | Search & rescue | Find the skier's glove at the top station, give Koda the scent, follow Koda into the trees, give first aid, bring the sled over, take him down to the clinic |
| Firewood for the Kettle | Community | Load the supply crate on the sled rack and deliver it to Greta in Hollin |
| Where's Pepper? | Community | Koda tracks Greta's cat to the boathouse; carry her home |
| The Long Night | Search & rescue (the last chapter) | Opens when the other six are done. The storm of the season, after dark, and Greta is out in it: the helicopter is grounded, so ride the sled to the Kettle, give Koda her scarf from the post by the porch, stay with him up the meadow behind the chapel, wrap her up and bring her down to the clinic. The debrief is followed by the end of the season: what your patrol did, in its own numbers |
| Tree Down on the Pass, Stuck in the Drift | Mountain response (world events) | Callouts that come in on the radio every few minutes of play once you are on the job (more often in storms), one at a time; saw the trunk off the road, dig out a van |
| Kessel Bowl Has Reloaded, Bring Down the Bowl | Aerial recon, avalanche control (after the story) | When 25 cm of new snow builds up on the bowl again (overnight or through a snowy day), the avalanche service posts both. The wind that came with the snow decides which slopes are loaded (one of nine patterns, from one slope to three), so it is not always A and C. The recon flight reads all four and flags the loaded ones; it is optional. The control job lets you choose which slopes to charge, then fire: pay goes by the share of the loaded snow that comes down (100 funds for the job, up to 140 more for the snow, 25 off for each charge on a stable slope, 50 more for a clean read). Skip the flight and you are reading the slopes blind |

### After the story

The season has an end (the card after The Long Night, which the patrol log keeps for you), and the valley stays open after it: the mission table counts the chapters as you go, and the radio talks about the storm before it comes.

Kessel Bowl is the long game: about one morning in three it has reloaded (more if you play through a snowy afternoon), and each time the loading is different. The mission table shows what recon flagged, or tells you nobody has flown it; the debrief says what was loaded, what you charged and what it paid. The patrol log counts the times you have brought the bowl down and how many were clean reads. The callouts keep coming alongside.

### The avalanche

Kessel Bowl carries a slab of blocks over a weak layer. A charge on a loaded slope sends a crack across it; the blocks inside the crack let go in the order it reaches them, slide and tumble under gravity against Voellmy-style friction, break into smaller blocks as they speed up, throw a powder cloud, and pile up where they stop, so later snow rides over earlier debris. A charge on a sound slope only cracks it locally. The flow can knock loose a neighbouring slope (a secondary release). The berm in the runout is what keeps it off the road; the debrief tells you how much of the loaded snow came down and whether any reached the road. The blocks are cut with the Voronoi fracture carried over from the original ROCKSLIDE.

## One mountain

Everything up there answers to everything else (`src/missions/mountain.ts` decides, `src/game/mountain.ts` joins it up). There is no meter for it: you see it.

- **The guests** (`src/actors/guests.ts`) walk up from Main Street, queue, ride the chair, ski the Tannberg Run and go round again. A shut run fills the queue; open it and they cheer, and the chairs fill. How many come follows the resort safety rating and the kind of day, so a mountain that is looked after is a busy one. Go by and they wave, or say what they make of the day.
- **The weather can turn** in the middle of a patrol day: a front for a couple of hours, or a bad morning blowing out. The briefing says when. In a front nobody flies, the chair is on wind hold (they will still run you up, slowly), you see about a hundred metres and Koda leads the way, and the wind loads the slopes over the run again.
- **Loaded slopes shut runs.** Snow safety calls for ropes; roped, the run empties and the guests wait at the bottom. Shoot the slope down and the ropes come off, or leave it and the avalanche crew do it once the weather lets them. If it comes down first, it comes down on nobody. That is what the ropes are for.
- **A slide on the run** stops everybody above it and holds the chair queue, the club race and anything else that needs the run until the snowcat is through. One down the Lift Line Gully stops the chair with people on it. One across the Fernhut Track leaves the helicopter as the way to the hut.
- **Koda and the helicopter** each have their day: a hoist nobody can fly in a storm becomes a search on foot; a buried track or a stranded hut on a clear day is a flight.
- **Two calls at once**, once a day at most (twice in a storm or at high danger): you are on a job that keeps, and somebody is hurt. Go now and pick the job up where you left it, or finish first while they wait. Either way it gets done.
- The **end-of-day report** tells the day back in a few lines: what happened, not only what it scored. A quiet day is a quiet day.

## A patrol day and the Daily Storm

From the mission table, **Start a patrol day**: a morning briefing (the kind of day, the danger rating, the new snow, the loaded zones, how many calls to expect), the **control route** before the runs open, then **radio calls** through the day, and an **end-of-day report** with stars, XP, reputation and the resort safety rating. About ten to fifteen minutes. Nothing is timed against you: answer a call or pass it on, skip the control route, or end the day whenever you like (you only miss the points).

**Ten kinds of call** (`src/missions/calls.ts`), built from a seed and scaled with rank and weather: an injured skier you ski down in the **toboggan** (too fast, airborne or skidding and it goes over), a **lost skier** that Koda tracks into the trees (from Senior Patroller they have been going round in circles, and the scent goes with them), **supplies** for the Fernhut or top station hut, by sled or by air, a **heli hoist** off a cliff band (hold a steady low hover), a **chairlift evacuation** (the chair stands still, with people on it, until you have let them down), **closing a run** with ropes and signs, **out-of-bounds poachers** who set off the West Face (a rescue), a **night rescue** by headlamp on the Fernhut track, a **lost dog** Koda finds, and **race course setup**.

**Race day**: every gate goes in where you are standing, so the course is yours, and it stays up for the rest of the day. As soon as the last one is in the Tannberg race club comes down it (`src/actors/racers.ts`, on the same ski physics as you): Mia from the ski school forerunning, then the racers a few seconds apart, times on the radio, pulling up under the finish. The best of them is then the time to beat on the run's own clock, through every gate, for a coffee.

**Looking for heat**: with the **thermal scanner** on the helicopter you can look for a lost skier or dog from the air. Everything warm in the trees glows through them, the readout says which side to turn to, and holding the nose on a glow says what it is: them, or one of the elk that live there. Find them and you put down beside them, no scent to follow. It needs flying weather and it cannot see anyone under the snow. Koda works in a storm, and through the snow as well.

**Weather days**: **powder** (deep snow, slow sleds, the danger up a level), **wind slab** (two zones heavily loaded), **bluebird** (clear, the danger down a level), **whiteout** (cloud on the snow, under a hundred metres to see, the helicopter grounded: Koda runs ahead and leads you to the job) and **night ops**.

**The Daily Storm** is one seeded patrol day per real calendar day (UTC), the same for every player: the same weather, danger, slides and calls. At the end: the score breakdown, a shareable text result with emoji stars (Copy result), and a streak counter. Free play is always there.

## Progression

- **Rank** from reputation: Rookie, Patroller, Senior Patroller, Avalanche Tech, Snow Safety Director. The mission table and the patrol log show the next rank and how much reputation it needs, with a thin bar. Each rank opens more: the howitzer (Patroller), the heavy charge, the airbag and hoist calls (Senior Patroller), the backcountry gate behind the top station and poacher and night calls (Avalanche Tech), and Weisskopf Bowl, a ledge only the helicopter reaches (Snow Safety Director).
- **Rescue kit** (wardrobe and equipment room): a three-antenna transceiver (70 m range), a pro shovel (digs 40% faster), an avalanche airbag (keeps you near the top of a slide).
- **Resort safety rating** (0 to 100): up with clean control work, opening clean and fast rescues; down with unsafe shots, natural slides with the runs open and slow rescues.
- **The station** grows with funds and rank, and each building is a real building in the yard that opens new gear: kennel run (Koda's gear, Koda smells further), garage workshop (sled paint, engines, tracks), equipment room (skis, skins, helmet), helicopter hangar (paint, thermal scanner, searchlight), radio mast (shows the badges on the map), lodge wing (night shift bonus when you sleep), yard lights and the patrol flag.
- **Gear** with real effects where it says so: engines (faster sled), deep lug track (floats on powder), race skis (quicker turns), powder skis (float on deep new snow, slower to turn on the runs), mohair skins (climb a fifth quicker), thermal scanner (finds warm bodies from the air), searchlight at night. The rest is how you, your sled, your helicopter and Koda look: jackets, hats, goggles, paint, collars, harnesses, bandanas.

## Art and assets

**Colorado high country.** The valley is a working mountain at 3,000 m: thin, dry air, a deep cobalt sky, a hard warm sun and deep blue shadows, exposed granite, and the infrastructure of an avalanche operation that has been here for decades. Before/after comparisons are in [`docs/alpine/`](docs/alpine/).

**Field Guide Alpine** (Art Direction 2.0, [`docs/art-direction-2/`](docs/art-direction-2/)): cold world, warm people. The landscape is planned in values like a plate from an old national-park field guide, and warmth comes only from what people made. The light values live in `src/render/fieldGuide.ts`.

- **Light and air** (`src/render/rig.ts`, `atmosphere.ts`): a cold blue skylight kept low so form reads, a strong sun, alpenglow at the ends of the day, and exposure metered on the open snow. One film curve sits under every material (`film.ts`): sunlit snow is bright without burning out, shadows lean cobalt, highlights cream, at no extra render pass. three.js's fog is replaced in every shader by aerial perspective: haze that builds exponentially with distance, pools in the valley and thins with altitude, and glows warm toward the sun and cold blue away from it. At night a cold moon lights the snow enough to see by; the people keep a cold fill and a rim from the sky so they read against it, and the night itself stays dark.
- **The snow** (`src/render/terrainView.ts`): never white. The sun's light on it leans cream (peach at golden hour), the sky's light in its shade cobalt, so every drift and slope reads as two planes of colour. Wind drifts tens of metres long and, up close, sastrugi are carved into its surface (warped so they never line up into a pattern), with scanned wind-pack relief and glints; roads carry ruts and pistes the groomer's corduroy. Phones draw a lighter version of the same shader. Rock shows on the steeps (from about 30 degrees) and on the crests the wind strips bare: Colorado granite with iron staining and strata, scanned relief (Poly Haven CC0) projected from the sides.
- **The range** around the valley is three ridge bands one behind the other, one mesh and one draw call: rounded, timbered foothills 0.6 km out; a serrated granite range at 1.75 km; a skyline of separate summits at 3.3 km, highest behind Kessel Bowl. Each has its own silhouette and its own step of haze, and its light falls in a few soft bands, so the eye reads depth in planes. Erosion detail on the flanks comes from a GITCRAFT WorldCraft heightfield (`src/world/frontRange.ts`).
- **Lamplight** (`src/render/lamplight.ts`): every lit window throws a soft trapezoid of warm light onto the snow (all of them in one additive draw call, no real lights), and after dark Vince's headlamp lights a pool ahead of him with a faint beam through the falling snow.
- **The working mountain** (`src/render/opsView.ts`): snow fences with their lee drifts and remote avalanche exploders on Kessel Ridge above the start zone, a solar radio repeater, AVALANCHE AREA / NO STOPPING signs where the pass road crosses the runout, a retired snowcat drifted in by the top station, and the headframe and collapsed cabin of the silver mine the pass road was built for. Two draw calls in all.
- **Wind made visible:** blowing snow streams past at boot height (thicker as the wind and snow pick up, faint even on a calm day) and spindrift tears off the summits; a held camera breathes and takes a little buffet in strong wind; an AudioCraft high-altitude wind bed sits under the synthesised gusts.
- **Materials:** every built colour passes through a high-country grade (`grade()` in `src/render/kit.ts`): weathered timber, dark standing-seam roofs, forest-service green, oxblood, galvanised steel; the spruce are Engelmann blue-green, each bough its own shape under its own snow (`art/3d/scripts/spruce.ts`); the boulders cold granite with snow on top and drifted round the foot; people and Koda carry a dusting of snow on whatever faces the sky.

The people are jointed figures driven by a procedural gait built from the leg's own geometry (`src/render/gait.ts`): the stride is as long as the leg can reach at that speed, a walk vaults over the planted leg and a run bounces off it with a flight phase, the swing foot leaves and lands at the ground's speed (heel recovery and knee drive at a run, a heel strike walking), the heel and then the ball of the foot pivot on the snow, the hips twist with the legs while the shoulders and arms counter them, and planted boots are pinned to the snow by distance travelled, so they do not slide even while speeding up or slowing down (under 1 cm, measured in the gait lab). Footsteps, boot prints and the kick of snow come from the animation's own footfalls.

**Loading.** A build packs every model into one file, and puts it, the sound, the effects and the ground textures under `/assets` by their contents (`vite.config.ts`, `src/core/pack.ts`), where a browser keeps them for good: a first visit makes about 27 requests instead of 75, and a returning one about 5 instead of 69. Every file the game asks for goes through `src/core/files.ts`, which asks again when a connection drops or the host's traffic protection answers with a security check; a check only a page can pass reloads the page, twice at most, and then says so with a button (`index.html`). `tests/files.test.ts`.

The station (the lodge and its furniture included), vehicles, people, Koda, buildings, the working mountain, the weather station and the kit are MeshCraft/ForgeCraft models (`public/models/`; the latest pass is in [`docs/modernization/REPORT.md`](docs/modernization/REPORT.md)); voices, the Kessel theme, stingers, impacts and the wind bed are AudioCraft; the particle atlas is FXCraft. See [`art/README.md`](art/README.md), [`art/audio/README.md`](art/audio/README.md), [`art/fx/README.md`](art/fx/README.md) and [`CREDITS.md`](CREDITS.md) (sources and licences for everything shipped).

## Sound

All of it is made in the browser with WebAudio (`src/audio/`), nothing from another host: the voices, the Kessel theme, three stingers, impacts and the wind bed are files shipped with the game, everything else is synthesised.

- **The mix** (pause menu): Master, Music and Effects sliders and a Mute switch; the sliders apply as they move. On iPhone the game plays through the ringer switch, and the first tap anywhere starts the sound, so the theme is already playing on the title.
- **The score follows the day**: the theme's patrol, mission and emergency layers come in with what you are doing; a cold storm drone grows with the snow and wind; a slow double heartbeat comes in once the avalanche danger is 3 or more and quickens at 5; night and storms close the music's filter (and turn the synthesised fallback pads to B minor); indoors the music is behind the wall; a near miss pulls it under water.
- **Machines**: the sled's two-stroke rises with throttle and speed, the rotor's chop and pitch with the rotor and airspeed, the turbine whines as it spools.
- **Snow**: hiss under skis and runners, a gritty carve and an edge-bite scrape at the start of a hard turn; landings sound like what landed (skis clack, the sled's suspension knocks, the skids crunch).
- **The guns and the mountain**: the howitzer's crack and roll round the valley, the Avalauncher's hollow gas thump, a charge's boom; everything far off is quieter, duller and arrives late (sound at 340 m/s), and the avalanche's rumble grows as the snow gets closer.
- **The transceiver** beeps while you search a debris field: about once a second at range, racing as you close in, higher and fastest in the fine search. The beeps are scheduled on the audio clock, so a slow frame never breaks the rhythm.
- **Koda** barks with a voiced, falling "rowf" (quieter and later from further away) and pants when he stops near you after a run.
- **The radio**: recorded lines for the main cast; every other line gets the handset's click, a murmur of band-limited chatter and the squelch tail. Now and then other crews talk faintly on the band.
- **The interface**: soft card-stock ticks for buttons and toggles, a lift and set-down as cards open and close, a detent as a slider moves.

`src/audio/mix.ts` holds the rules (slider curve, score, beep rate, distance, chatter) and `tests/audio-mix.test.ts` tests them.

## Accessibility

- **Keyboard only:** Tab reaches Start, every panel takes focus when it opens and keeps Tab inside it, Esc closes it, and focus goes back to where it was. Every button shows a 2 px cyan focus ring.
- **Screen readers:** panels are modal dialogs named by their title; the mission table and shop tabs are tab lists with the open tab marked; pause toggles say which option is on; the radio, toasts and the current objective are announced as they change, an incoming call at once; the 3D view is labelled. What is drawn in the 3D view (the valley, markers, Koda) is not described.
- **Readable:** text is at least 12 px and passes WCAG AA contrast on every panel (axe-core); locked rows are a dashed card, never faded out. Touch targets are at least 44 px.
- **Reduced motion:** with the system setting on, panels and buttons stop animating, and the camera drops its handheld breathing and wind buffet and keeps a quarter of its shake.
- **Not changed, on purpose:** the page does not zoom (`user-scalable=no`): pinch belongs to the map, and on a phone a page zoom mid-play strands the controls. axe reports this (`meta-viewport`).

`npx tsx scripts/a11y.ts <url> <outdir>` runs the audit (axe-core on eight screens at phone and desktop size, plus 35 scripted checks); results are in [`docs/accessibility/`](docs/accessibility/).

## Saving

Everything persists in `localStorage` (`rockslide.patrol.v1`): missions done and in progress (down to which slopes are charged and whether Nils is on your sled), which slopes of Kessel Bowl are loaded today and which recon flagged, funds, rank, gear owned and worn, buildings, badges, the day, time and weather, where you, the sled and the helicopter are, and settings. It saves every 12 seconds, on every mission event, and when the page is hidden or closed. A damaged or older save is repaired with defaults rather than lost. A mission interrupted mid-avalanche finishes the release on load.

## Performance on phones

The title card goes up as soon as the fonts are in, and the valley is built behind it in stages that hand the main thread back to the browser between them, so the card stays responsive; where the browser can compile shaders in parallel they are compiled while the title is up, and the sharp map is drawn on a CPU-backed canvas, so neither stalls the first seconds of play (before/after: `docs/playcraft/startup.md`). Tap Start before the valley is ready and the button says so; play begins the moment it is up, with the sound unlocked in that first tap.

Terrain in 64 chunks culled to the view; trees instanced in 25 cells with a lighter tree on phones and about half the density; every static building merged into a few meshes per material (about halving the draw calls at the station); shadows only in a box around you; pooled particles and track ribbons with a fixed budget; the renderer drops its resolution when frames run long and raises it again when there is headroom. Graphics in Settings is Auto, Battery, Balanced or Full: Balanced is the phone budget and Full the desktop one; Battery is Balanced with plain particle discs, drawn at 30 frames a second; Auto starts a phone on Balanced and anything else on Full, and steps Full down to Balanced, once, if it cannot hold 40 frames a second (`src/render/autoQuality.ts`). three.js ships as a file of its own, so a returning player's browser keeps it across releases.

To measure a device, open the game with `?bench`: one fixed minute through the heaviest places (the HQ yard on foot, Main Street and the Tannberg run by sled, the Weisskopf by helicopter, a release of Kessel Bowl), driven by the clock so every device sees the same thing, ending on a results card (frame rate, p50/p95/p99/worst frame time, missed frames, draw calls per leg, the device and the build) with a Copy button. It never reads or writes your save. `?stats` turns on a live readout (and `?stats=0` turns it off). The protocol for a real iPhone is in `docs/paid-polish/PHASE3-STAGE0-BASELINE.md`.

## Architecture

Plain TypeScript, Vite and Three.js, no backend. The rules are pure and tested; the game wires them to the scene and the screens.

| Area | Where |
| --- | --- |
| The valley | `src/world/places.ts` (layout as data), `lifts.ts` (the chairlifts and their cables), `raceway.ts` (gates, nets, start and finish), `terrain.ts` (heightfield, roads with a grade limit, surfaces), `forest.ts`, `station.ts` (the station and its upgrades), `colliders.ts`, `weather.ts` (clock, forecast, conditions, avalanche danger) |
| Moving | `src/actors/walker.ts`, `glide.ts` (the sled on snow), `ski.ts` (the skis: edges, tuck, carve, hockey stop), `runClock.ts` (the timed runs), `heli.ts`, `husky.ts` (Koda's behaviour) |
| Missions | `src/missions/catalog.ts` (every mission as data), `runner.ts` (the step machine), `recon.ts` (SKYTRACE's scanner), `avalanche.ts` (the snowpack and the release) |
| Progression | `src/progress/catalog.ts` (gear, ranks, badges), `profile.ts` (the save, buying, building, rewards, world events) |
| Rendering | `src/render/`: `rig.ts` (sky, light, fog, quality), `terrainView.ts` (snow shader), `forestView.ts`, `stationView.ts`, `worldView.ts`, the character, Koda, sled and helicopter meshes, `fx.ts` (snowfall, powder, smoke, tracks), `markers.ts` (beacons, scan pins, charge flags, paw prints, the avalanche), `topoMap.ts` |
| Game and UI | `src/game/game.ts` (the loop), `camera.ts` (third-person), `src/core/input.ts`, `src/ui/` (HUD, panels, styles), `src/audio/audio.ts` (synthesised sound and the mix), `mix.ts` (the sound's rules), `files.ts` and `lines.ts` (the voice lines, the Kessel theme and the stingers) |

### What came from where

- **From the original ROCKSLIDE (this game's earlier boulder-run version):** the Voronoi fracture (`sim/fracture.ts`, now cutting snow slab blocks), the rigid debris sim (`sim/debris.ts`, now the logs of a sawn tree), the conifer and toon/foliage/bark shaders with near-camera dithering, deterministic noise and path geometry, the synthesised audio approach, dynamic resolution and instancing.
- **From SKYTRACE:** the miniature-world look (chunky primitives, flat Lambert colour, clear silhouettes), the rescue helicopter, the recon scanner and its readout, recon pins, the floating touch stick idea, the radio subtitles, Mission Control's briefing style.
- **From GITCRAFT:** the Kessel kit (MeshCraft/ForgeCraft GLBs), the Kessel Patrol emblem, icons and share card. See [`art/README.md`](art/README.md).
- The old boulder-run game (routes, forks, mountains) is retired; it is in the git history.

## Develop

```bash
npm install
npm run dev
npm run check        # typecheck, tests, build
node scripts/play.mjs http://localhost:5173/ out/patrol [portrait]   # screenshot tour in a real browser
node scripts/showcase.mjs http://localhost:4173/ out/show [portrait]  # fixed-camera views, for before/after comparisons
node scripts/perf.mjs http://localhost:4173/ low|high                 # draw calls, triangles, frame time per view
node scripts/verify.mjs http://localhost:4173/                        # release check: five iPhone sizes, HUD overlaps, touch targets, kit, flows
node scripts/maptouch.mjs http://localhost:4173/ out/map              # map gestures with real multitouch on three iPhone sizes (pinch, pan, flick, double tap, limits)
node scripts/runcapture.mjs http://localhost:4173/ out/run            # the patroller running and stopping in the game, on the touch stick
npx tsx scripts/playthrough.ts http://localhost:4173/ docs/playcraft/evidence  # every mission end to end, with an evidence report
npx tsx scripts/skilab.ts                                             # the skis on the Tannberg run and an even pitch: speed, turns, slip, air
node scripts/skicapture.mjs http://localhost:4173/ out/ski phone down 6 20  # a film strip of skiing in the game (run, carve, tuck, powder, down, walk, lift)
npx tsx scripts/sledlab.ts                                            # the sled on every road and track: jumps, air time, landings, bounces, stalls, speed
```

`scripts/playthrough.ts` plays the whole campaign on the production build in a 390x844 touch viewport: every story mission and both callouts, building the workshop and buying an engine (and measuring that the sled really is faster), finding a badge with Koda, quitting mid-mission and continuing after a reload, sleeping to the next day. Every action is real key input or a real click; the long journeys are skipped with the debug teleport and the callout timer is wound down, and the report counts both. It writes `playthrough.json` and `playthrough.md` (each check, pass or fail, with what it saw) and exits 1 on any failure.

`scripts/verify.mjs` runs on the production build (`npm run build && npm run preview`). At iPhone 15, SE and 15 Pro Max sizes, upright and on their side, it fails on any console warning, a kit model that did not load, HUD cards that overlap or leave the screen (on foot, on the sled, in the helicopter), a HUD button under 44 px, a page that can scroll, or a start-over / continue that leaves state behind.

The gait lab, `/tools/gaitlab/` on the dev server (not shipped), films the patroller on a measured floor at any speed (`?speed=5.8`, `?profile=ramp`, `?cam=side|front|follow`) and measures how far a boot slides while it is on the snow; `node tools/gaitlab/capture.mjs <url> <out> <speed>` grabs frames and the numbers.

`window.patrol` in the browser is a debug handle (teleport, accept missions, set the time) used by the tour script. `window.game` is a read-only view of the live game for tools and tests: each read is a fresh, frozen plain object (clock, funds, rank, mode, position, speed, the mission step and its objective, the action button, weather, Koda, the avalanche result, progress, assists); nothing written to it reaches the game.
