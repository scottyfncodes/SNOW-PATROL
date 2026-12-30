# Gameplay design review: the first patrol (30 December 2026)

Marked **played** (real touch input on the production build, 390 x 664, HUD on), **simulated** (a pure test) or **read** (the code).

**Promise.** You and Koda look after a valley and its people. Not a mountain you conquer: one you are thanked for.

**Verdict: sharpen.** The rescues, the ops loop and the skiing hold up. The two minutes everybody plays, and what is left behind
after a job, did not yet say any of that.

**What was in the way**

- The dotted line led straight up a bank of about 50 degrees behind the station, through the lodge wall on the way out, and the
  sled lost its run on it (played: four or more tries).
- The game opened on Koda and covered him with a title card for 3.3 seconds, which also swallowed touches (played).
- The ski school that called did not exist in the world: no class, no fence, no beanie (played, read).
- Climbing, the camera looked into the snow in front of you (played).
- Mia "is drawing you something" was a line of text; every reward was a number (played, read).

**What changed: someone is here because you brought them home**

1. It opens on Koda by the fire, roof on, with one button and nothing else on the screen. The call comes in once he has had his good morning.
2. The first ride goes up Main Street, through the village, to a class that is waiting for her. Mia's hat is on the post; she is
   bareheaded until you give it back, and the next time you pass she is in line with the others.
3. The wall inside the lodge door is bare on the first morning. Mia's drawing goes up first, then the glove, the mug, the scarf.
   It is read from the save, so a long season already has its wall.
4. The dotted line leaves by the door, goes round houses, and never points up a bank a sled may not climb when a road goes round
   it. Uphill, the camera shows where you are going. No tree stands on a scent trail, at any quality setting.

**Evidence.** Simulated: a clumsy driver at 60, 30 and 20 frames a second, 24 seeds each, reaches the school, Mia and the clinic
every time (`tests/first-ride.test.ts`). Played: the whole patrol start to finish in about two minutes.

**What did not improve.** The first ride is a few seconds longer than the old straight line. Walking back for the sled after first
aid is still about 20 seconds of plain snow. Dispatch still repeats the pass-road line on the way home from Morning Rounds.
The lodge floor is still large for what stands on it.

**Considered, and left out.** A collection screen for the keepsakes (a wall you walk past says it better), more kinds of mission,
new vehicles, new currency.

**Ask a player.** Did you look at the wall without being told to? Did you slow down in the village? What do you think Mia's hat was
doing on the post?
