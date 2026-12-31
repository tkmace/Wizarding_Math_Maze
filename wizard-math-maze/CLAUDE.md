# Working on Wizard Math Maze

Context for an assistant picking this up. The short version: it is a maths game
for two specific children, the art is all procedural canvas, and every rule in
here exists because something went wrong without it.

## The one rule

**Nothing may make a child feel bad at maths.** Everything else is negotiable.
In practice:

- A wrong answer costs points and never progress. Doors always open.
- Difficulty follows her, never a grade level, and rises slowly on purpose.
- Nothing is ever framed as a mark, a score out of, or a test — including the
  Attunement, which is a ceremony that cannot be failed.
- The progress page has no red on it. "Shaky" is "worth another go".
- A wrong answer gets a soft, level, neutral tone — never a buzzer, never a
  falling interval, never anything a game show would use. `again()` in
  `src/engine/sound.js` is the function to leave alone when someone later
  reaches for juicier feedback; `soundtest.mjs` asserts it does not fall and is
  quieter than the correct answer, because that is invisible in code review.
  The same reasoning governs `sealed()` (the exit gate reports that the stone is
  thick, which is a fact about the door) and `scatter()` (losing an encounter
  costs nothing, so it is glass drifting away rather than a descending run).
  In the Attunement, a right answer and a miss make the SAME sound — the
  ceremony never tells her which it was, and a cheerful chime there would leak
  the whole measurement through the speaker.

If a change would make a struggling child feel measured, it is wrong even if it
is more accurate.

## Architecture

```
src/game/    rules — no rendering, no React, testable in plain node
src/engine/  canvas drawing — no React
src/ui/      React screens, as little logic as possible
  fit.js     How big the maze and the text are on each window: beside() puts the pad at
             the side on computers and phones held sideways, scale() grows it on a monitor
src/store/   localStorage, schema migration, optional cloud mirror
api/         one Vercel function over Neon
```

The separation is load-bearing: `src/game/` is what the pure-node tests
(`attunetest`, `pacetest`, `runetest`) import directly, and they are the only
tests that can simulate thousands of children in a second.

## Art

**No image assets. Ever.** Every wizard, creature, crest, wall and trinket is
drawn procedurally. That is what makes 25 robes affordable and keeps everything
crisp at any size. When something looks flat, the fix is always one of:

- **Modelling** — a direction the light comes from, a shadow where forms meet,
  an ambient darkening where a surface turns away.
- **Soft transitions** — `ctx.filter = blur()` under a sharp pass on top. Hair,
  fur, folds and beards all use this. A hard edge is a vector tell.
- **Texture** — `grain()`. Cached as a tile; see below.
- **A rim light** along the lit edge. This is what stops a silhouette reading as
  a sticker on the background.

Two rules that came out of painful experience:

- **"Colour is free. Geometry is authored."** Each of the six wizards has her
  face, eyes and hair placed by hand for her own skull. Colours (skin, hair,
  eyes) swap freely because they move nothing. A control that overrides
  *geometry* undoes the entire reason the six stopped looking like one person
  in six wigs — that is why the eye-shape picker was removed.
- **Performance is about caching, not drawing less.** `grain()` was six thousand
  `fillRect`s per shape per frame before it was baked into a repeating tile.
  Drawing a wizard went 2.4ms → 5.5ms → 0.9ms across that change. Check
  `perfprobe.mjs` after any art work.

`src/engine/portrait.js` is the reference implementation. Read it first.

**She is mostly seen from behind.** The maze is the whole game and it shows her
back, so a curio that only works in the castle portrait is one she cannot see
while she plays. `drawHeadBack` is the other side of `drawHead`, built from the
same authored hair, and `drawTrinketsBehind` is the other side of
`drawTrinkets`. A new curio needs a decision in both, and `headtest.mjs` fails
until it has one. The head is kept on its own canvas and repainted six times a
second (`drawHeadBehind`), because the maze is already casting a ray per column;
only the three curios that never stop moving are drawn every frame.

## The 3D castle

Since December 31, 2026 the castle, the wizard, the creatures and the end of a
maze are drawn in 3D. The walls and doors are still the canvas raycaster in
`src/engine/renderer.js`, with a see-through 3D layer over them.

```
public/3d/       the 3D parts as plain scripts (THREE, LIFE, WIZ, AVATAR, CURIOS,
                 BEAST, TOWER, MAGIC). They come from the arcade's repo, mace-games,
                 so change them there and copy them over
public/builder/  My wizard, a page of its own in a frame. It gets the look, points,
                 runes and things by postMessage and hands them back
src/engine/      castle3d.js (the hall), stage3d.js (her in the maze), gifts.js, photo.js
src/ui/          Gate (the way in), Castle, Battle, Win3d, Moved
src/game/to3d.js how a child's record moves over
```

- **`to3d()` runs over real children's records.** It only adds: `look3d`,
  `bought3d`, `away3d`. `mirror()` keeps `trinkets` and `wearing` in step, because
  the map, the cloak and the Daily read those, and because the flat castle must
  still open every record. `to3dtest.mjs` turns 4,000 made-up wizards over.
- **A device without WebGL 2 gets the flat castle**, the old screens, untouched.
  So does one with `wmm.flat` in its localStorage. The browser harnesses walk
  that one: `testenv.mjs` sets the flag.
- What a child owns is hers whatever her points, though its shelf may open later
  for others. Points open things, runes buy them, and nothing makes the maths
  easier.
- Inside My wizard one tap puts a thing on and the next takes it off.
- `VITE_TRY=1` builds the private copy that Tom tries things in: no passcodes,
  no cloud, three made-up wizards.

## Tests

Playwright harnesses that drive the real built app. No unit tests, no mocks —
what is worth protecting here is emergent.

```bash
npm test                 # all of it
npm run test:fast        # skips v4test and full
npm test -- keytest      # one
```

Conventions that matter:

- **A test asserts. A shot looks.** `*test.mjs`/`*flow.mjs` print PASS/FAIL and
  are in the suite. `*shot.mjs`/`*sheet.mjs` produce output for a human to read
  — screenshots, or the loudness table from `soundsheet.mjs` — and are not. Do
  not add a "test" that cannot fail.
- **Fix the right side.** When something goes red, work out whether the bug is
  in the product or in the test *before* touching either, then fix that one.
  Widening a tolerance, raising a timeout or softening an assertion to get back
  to green is how a suite quietly stops being evidence — it will still be there,
  still passing, and no longer telling you anything. If the honest answer is
  "neither, it is the runner", say so in the commit message, because that claim
  is checkable: a runner fix changes no assertions.
- **Seed the randomness.** Statistical assertions use a seeded `mulberry32`
  over `Math.random` (see `attunetest.mjs`). An unseeded threshold test will
  flake and then be ignored, which is worse than not having it.
- **Wait for the thing, not for a duration.** Several bugs in this repo's
  history were harness races dressed as app bugs. `waitFor` the element.
- **Changing onboarding breaks the harnesses.** The shared helpers in
  `harness.mjs` (`pickWizard`, `takeLook`, `takePractice`, `skipAttunement`,
  `takeNest`) exist so the order lives in one place. Update them, not twenty
  scripts.
- `testenv.mjs` is the only file that knows anything about the machine.

Verify art with a screenshot you actually look at. Several regressions here were
invisible in code review and obvious in a 200px crop.

## Sound

Procedural WebAudio, for the same reasons as the art: no files, no licences,
nothing to keep in sync with a build. `src/engine/sound.js` is the whole of it —
two primitives (`tone`, `thud`) and about twenty sounds built from them.

Three things that are easy to get wrong:

- **An AudioContext is born suspended.** It can only be started from inside a
  real user gesture, and one that is left suspended swallows every sound in
  silence with no error anywhere. `wakeSound()` always calls `resume()` and
  plays a one-sample silent buffer; `soundReady()` is the only honest answer to
  "is there audio", and it is not the same question as "is sound switched on".
  On iOS the hardware silent switch mutes WebAudio whatever the volume is, which
  is why the castle's sound button has a third state that says so.
- **Verify under the real autoplay policy.** Do not launch a browser with
  `--autoplay-policy=no-user-gesture-required` to check audio. That switches off
  the exact restriction the code exists to handle, and a check that does it
  proves nothing — this is how the first sound release shipped silent.
  `wiretest.mjs` makes the context report `suspended` until something resumes
  it, which is what a tablet does and what desktop Chromium will not do for you.
- **Gain numbers are not loudness.** A 210Hz footstep and a 660Hz keypress at
  the same gain are nowhere near as loud as each other. `soundsheet.mjs` renders
  every sound through a small offline WebAudio and prints A-weighted loudness;
  the ordering is what matters. The four constant sounds (step, key, turn,
  erase) must stay at the bottom of that list, and `soundtest.mjs` keeps a cap
  on each so the budget cannot drift upward one commit at a time.

`master.gain` in `wakeSound()` is the single volume for the whole app.

## The adaptive system

Two mechanisms, easy to confuse:

- **Wizard's Sense** (`curriculum.js`) — the slow per-operation climb during
  normal play, 0.034 per correct answer and 0.052 for a quick one. It is a *learning* rate, tuned not to
  overwhelm. There is a beginner ceiling (`warmCap`) that stops a new player
  being launched upward by a lucky streak.
  **It only believes what it has seen.** Three rules in `recordAnswer`, all of
  them from live data. A right answer carries her no further than just past the
  level of the sum itself (`q.proves`), so easy sums on a fixed level cannot
  lift her to Legendary. A right answer that took more than three times the
  quick window barely counts, because that is a child AT her level. And sums
  made easier on purpose are marked `gentle` and prove nothing. Before this,
  easy sums and hard-won ones had both been carrying wizards to the top of the
  scale. `settledSkill` in `warmup.js` put the stored levels right,
  once per profile, on the way in.
- **The Attunement** (`attunement.js`) — a staircase that *searches*. Up on
  success, down on failure, step shrinks at each reversal, estimate is the mean
  of the last three reversals, shaded down by `SHADE` because being placed low
  costs nothing and being placed high costs everything. Settles in ~8-9
  questions. A Quick Tuning is the same engine on one operation.

  **Its length and `SHADE` are one setting, not two.** The ceremony was cut
  from ~11 questions to ~8 because it is the first thing a new wizard meets,
  and a shorter staircase is a NOISIER one — not biased, just less sure, with
  the spread growing in both directions. `SHADE` went 0.05 → 0.11 to pay for
  it, which trades a tail that hurts (placed too high) for one that costs
  nothing (placed too low, and back up within one maze at 0.045 per correct
  answer). Shortening it again without touching `SHADE` would hand back the
  accuracy and keep none of the kindness. `attunetest.mjs` now defends the
  length as well as the placement, and its error bound is deliberately
  asymmetric: tight above a fair placement, loose below.

If you change either, run `attunetest.mjs` — it simulates children of known
ability and checks the placement lands near the truth and errs low.

## Data

`src/store/storage.js` owns the profile schema and `migrate()` brings any older
one forward. **Add a field there with a default, never assume it exists.** Live
profiles belong to real children and cannot be reset. Anything read from a
profile needs a fallback (`profile.trinkets || []`).

**A repair that runs before a merge has not run.** `mergeProfiles` in
`sync.js` combines the local and cloud copies by taking `Math.max` of every
stat, which is right for counters and wrong for anything that can be
CORRECTED. The playMs cap shipped inside `migrate()`, ran on load, and was
undone a moment later by the stale figure in the database — on every login,
for three weeks, until the live data showed a wizard still carrying 24.1 hours
against 11 mazes. `cappedStats()` is now exported and applied on both sides.
It matters more than it reads: `mazeRooms()` takes playMs as input, so a
fictional number buys a real wizard the largest maze in the game.

## Commits

**Straight to `main`, no branch and no pull request.** One developer, so the
branch step was guarding against a collision that could not happen. What
replaced it is not nothing:

- `npm run test:fast` is green BEFORE the commit. CI runs the same suite on the
  push, which is after the fact.
- `git fetch`, then compare `HEAD` with `origin/main`, before starting. A local
  `main` that has fallen behind is the mistake that actually happens here.
- A push deploys to a site real children play. Say so before suggesting one,
  and never force-push.
- Rolling back on Vercel's Hobby plan reaches ONE deployment back, and turns
  off automatic deploys until something is promoted again. It does not undo
  anything `migrate()` already wrote to a profile. A change to `storage.js`,
  `sync.js` or `api/` deserves more care than "we can roll it back" suggests.

Messages explain *why*, and are often several paragraphs. That is deliberate —
most of the useful history in this repo is the reasoning behind a fix, and a
one-line "fix beard" would have thrown away the interesting part (that
`shade()` returned `rgb()` while `parse()` only read hex, silently greying four
things). Keep the habit. The code comments do the same job in the same voice.

## The Curiosity Shop

Sixteen curios, eight to two hundred and forty runes, every one of them drawn
on the figure. The rule is written out in full at the top of
`src/game/trinkets.js` and it is the thing to read before adding anything:

> **Nothing in this shop makes the MATHS easier or the POINTS bigger.**

Looking different is always fine. Navigation and interruption are fair game —
the Magic Map widens the fog and the Invisibility Cloak makes slipping past a
creature free, and neither touches a question, a tier or a reward. A
hint-giver, a points multiplier or an easier tier would all fail the rule, and
the reason is in that file: the moment the shop can buy an advantage at the
maths, the child who needs the advantage is the one who cannot afford it,
because runes come from answering questions.

Three mechanisms that are easy to miss:

- **Kinds.** `owl:snowy` is an owl of a kind. The kind lives in the id after a
  colon and the profile's `trinkets`/`wearing` are still flat lists of ids —
  that is deliberate, and it is why collectibles arrived without a schema
  migration on live children's data. `collecttest.mjs` guards both halves.
- **Framing.** A curio can say where the camera goes: `cardFrame` for its shop
  card, `wornFrame` for any portrait of someone wearing it. The cauldron and
  the cloak hang below a head-and-shoulders crop, so the castle steps back for
  them (`framingFor`). Both tables live beside the curio in
  `src/game/trinkets.js`; they were in Shop.jsx until the castle needed to
  agree with the shop.
- **Locking.** `needs: { totalPoints }` keeps a curio visible and unbuyable.
  Only the cloak uses it, at Camille's 20,000. The card says what it is waiting
  for, because a locked thing with no stated condition is a thing that might
  never open.

## The quick-recall clock belongs to the door

Not to the panel that shows it. `maze.openedAt[cell]` records when a door was
FIRST opened and `MathDoor` takes it as `since`; the hourglass keeps running
while she is somewhere else.

Camille found the hole in about a week: open a door, copy the sum onto the
scratch pad, step back out, work it out at leisure, walk in again and type the
answer in two seconds. The clock restarted on every mount, so "I thought about
it for four minutes" scored as "I knew it".

It was never only about points. `fast` drives `SKILL_UP_FAST`, the biggest
step of the Wizard's Sense climb, so the exploit was feeding the adaptive
system answers she had taken minutes over — and the one thing that system has
to be able to do is believe what it measures.

The fix is a running clock and NOT "no bonus on a second visit", which is the
tempting one-line version. Stepping out for a second and coming straight back
is still fast and must still count: a child who mis-taps, or wants the scratch
pad, or changes her mind twice, has not done anything. `clocktest.mjs` asserts
both halves, and the second one is the one a future simplification will break.

## Warming up, and being stuck

`src/game/warmup.js`. Written for a child who freezes when it is too hard, and
who presses the big button without reading what is set.

- **After a break of four days, two mazes start gently** (`profile.warm`, counted
  down when a maze is finished). Doors nearest the way in are easiest and the far
  ones are at her own level. Creatures ease off too. It works on a fixed level as
  well, because the child who needs it most is not the one who changes settings.
- **Getting stuck eases the doors still ahead, in THIS maze** (`easeMaze`). Every
  sum is chosen when the maze is made, so Wizard's Sense backing off used to do
  nothing until the next one. Two misses at a door, or half a minute looking at
  it and walking away, brings the unopened ones down a step and lowers the exit
  gate in proportion.
- **Nobody is told, ever.** No card, no line, no icon. "We made it easier for
  you" is an insult to the child it is meant to help.

`warmtest.mjs` has the rules, and `stucktest.mjs` has them in the real app.

## The room behind the bookcase

Camille's idea. `hideRoom` in `maze.js` walls up one of the maze's own dead ends,
and what closes it is a bookcase with light round it. Pushing it sinks it into
the floor; rune stones in the doorway, and a spellbook in the room whose one sum
pays double. The first one is guaranteed, after that about every other maze.

- **It is WALL on the grid until it opens**, so the map, the compass and the door
  count cannot give it away and nothing else has to know about it.
- **It is outside the exit gate's arithmetic.** Finding it only helps; missing it
  costs nothing. The runes are for finding it and the points are for the sum, so
  a child who cannot do the sum still comes away with something.
- **Nothing explains it.** There is a line at the bottom of the screen when she is
  standing in front of it, and no card.

## A tap must finish where it began

`src/ui/ghostTap.js`, for the whole app. The arrow pad acts on finger-DOWN, so a
door can open under a finger still on the glass, and the phone then clicks
whatever is there when it lifts. On an iPhone that is the 8 or the 0, and 12
became 812. Do not fix this again in one component: anything that appears under
a finger has it, and some of those buttons spend runes.

## Encounters, and the three ways out

They can be switched off in the castle (`settings.creatures`, on by default).
Neither state is called easy or brave. A creature that is beaten always leaves a
rune, so the switch can say plainly what they bring.

Backing away twice from the same creature must not restart its countdown
(`holdEncounter`): in a dead end that was a trap for anyone without runes.

A creature interrupts without being asked for, so the card always offers all
three and the middle one is the only one that costs anything:

- **Play it** — the duel or the rune catch.
- **Slip past** — free at novice, free in the cloak, two to ten runes
  otherwise (`sneakCost`). Forfeits the reward.
- **Back away** — always free, always offered. She returns to the square she
  came from and the creature holds this one for `HOLD_STEPS` of her steps.

The last one is not negotiable and should not be quietly removed to make the
price bite harder: nothing in this game may corner a child into answering a
question. The hold is what stops "back away, walk in again" being a free way
through, and because it expires on HER steps rather than a clock it can never
seal the only route to the exit.

## The maze grows

`mazeRooms(profile)` returns 6 to 9 rooms a side, on whichever of two ladders
(hours played, lifetime points) the player is further along. Camille's ask was
"the same amount of gates, but more space between, and the exit still needs the
same points", and that is an invariant with teeth — `shelftest.mjs` measures
all three across both sizes.

It is only true because of how doors are placed, and the order of the two
passes is load-bearing. First the loop that bars the cheapest route until at
least three doors are unavoidable; THEN random doors up to eleven-to-fourteen.
The other way round, the loop's workload grows with the number of routes, so a
bigger maze collected every random door plus a longer top-up — eighteen doors
instead of thirteen, dragging the exit gate up with them, since the gate asks
for a share of what the doors are worth. The count of extra wall-punches is
flat for the same reason.

## The Magician's Daily

A newspaper, a new edition every day, generated in `src/game/daily.js` and set
in newsprint in `src/ui/Daily.jsx` — the only light screen in the game, which
is most of why it reads as a newspaper at all.

**Every item is news about the CASTLE, never a measurement of the reader.** A
paper written from a child's own play is one careless sentence away from being
a report card with a serif font on it, and "GETTING BETTER!" quietly tells a
child on a bad week that the paper noticed. It may use volume and belongings —
how much has happened, what she owns, where she has been — and never accuracy.
`shelftest.mjs` reads a year of editions and fails on the words that would
give it away.

Consecutive editions never repeat, and the way that works is worth knowing
before changing it: odd-numbered editions draw from the odd-indexed half of
each pool and even ones from the even half, so two consecutive papers cannot
share an item and no edition needs to know what any other edition printed. The
obvious approach — work out yesterday's paper and exclude it — was tried first
and does not work, because yesterday's paper was itself avoiding the day
before, so the thing you compute is not the thing she read.

## Account recovery

A child who forgets her passcode MAY have a second credential: five words from
a 1024-word list, written on a card by a grown-up. `docs/recovery.md` is the
design — read it before changing anything here, because most of the decisions
are about what NOT to build (no email, no enumeration, no personal data).

**It is opt-in, and the quietness is the design, not an oversight.** One button
in the castle, no prompt at sign-up, no nudge afterwards. A recovery phrase is
still a secret somebody has to keep, which makes it worth offering and not
worth insisting on. `recoverflow.mjs` asserts that nothing interrupts the
castle, so adding a helpful reminder will turn the suite red — that is on
purpose.

Two things that are easy to break:

- **`src/game/words.js` is a published format, not source code.** A card
  written months ago must still work, so a word that is removed, respelled or
  reordered turns somebody's card into a dead end — silently, and only for the
  child who needed it. `recoverytest.mjs` pins the list with a fingerprint.
  Updating that fingerprint to match a change is not a fix.
- **The phrase and the passcode must never reach the server.** Both are
  stripped in `sync.push` and deleted again in `api/profile.js`. The database
  already holds the credential derived from the phrase; holding the phrase too
  would mean one leak gave away the lock and the key together. `recoverflow.mjs`
  checks every byte that goes over the wire.

The schema change that makes this possible — a profile has an `id`, and tokens
are rows in `auth` that point at it — is in `api/schema.sql` and has to be run
by hand. It is the one part of this that no test exercises; `api/verify.sql`
says whether it landed.

## The maze view

**The camera stands behind her, inside her own square** (`CAM_BACK` in
`renderer.js`). It used to stand where she does, half a square from the wall
ahead, which is too close to see a floor, a corner or a turning, and most of the
signs and arrows on this screen were put there to make up for it. It has to stay
under half a square or it goes into a wall when she turns.

**What tells her where she is, is on the grid.** One pillar per square, the
floor laid in the maze's own squares, dark where it meets a wall, and a carpet
that turns into every opening she can walk through. None of it is decoration
painted on the screen; if it does not move when she does, it is not helping.

**Walls are a kit** (`walls.js`). A section is painted once and kept as pixels.
Every one shares the same courses, plinth, cornice and half-pillars at the
edges, so any two join; what makes one different stays inside `PANEL`. The four
wings (hall, library, garden, observatory) are quarters of the maze, so that a
place can be recognised, and the minimap uses the same colours. `wallsheet.html`
lays them all out, `mazesheet.html` stands in the difficult places, and
`walltest.mjs` checks the joins.

**The portraits watch her, and never judge her.** Their eyes are painted blank
and drawn live over the top (`drawGazes`), so they follow her, blink, and wink
at somebody who stops to look. Do not make them react to answers: a picture that
is pleased when she is right is one that is disappointed when she is not.

`drawWallColumn` fills pixels by hand on purpose. One `drawImage` per column is
the usual way and it made the whole frame two to three times slower.

## Traps

- **`panel`, `label`, `btn` and `inputStyle` in `theme.js` are FUNCTIONS.**
  `{...panel}` spreads a function's own enumerable properties, of which there
  are none, so the element renders with no styling and no error — the
  welcome-back card shipped like that and looked deliberate for weeks.
  `style={label}` is worse: it passes a function to `style` and takes the whole
  screen down with a minified React error. Always call them.
- `shade()` returns `rgb(...)`, not hex. `parse()` handles both now; it did not,
  and the grey fallback looked deliberate for weeks.
- React refs assigned during render (`ref.current = state`) are **not** a
  synchronous guard. Two key events in one tick both pass. Assign the ref at the
  moment of the action. This caused the Attunement to score a child against a
  question it had silently swapped in.
- Canvas sprites are occlusion-tested against walls, not against each other.
  Anything new that draws in the world needs a depth pass.
- `ctx.restore()` does not reset the current path.
