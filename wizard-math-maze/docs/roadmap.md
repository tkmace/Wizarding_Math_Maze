# Roadmap

What is agreed but unbuilt, roughly in the order it is likely to matter. Work
items live in GitHub Issues; this file is for the shape of each thing and why it
is wanted, so an issue can stay one line.

Marked **[standalone]** where a second person can take it without colliding with
anyone — self-contained, or touching files nobody else is in.

---

## Teacher mode  **[standalone]**

A friend teaches, and wants to see whether his pupils are using it and what they
are getting wrong. Designed but not built; the full design note is in the
project knowledge base, and the constraint that shapes all of it is this:

**The server cannot look a child up by name.** The sync token is
`PBKDF2(passcode, "wmm:<name>", 100k)`, computed in the browser — by design,
so nobody can enumerate children. That rules out teacher-initiated lookup
entirely, so joining has to be child-initiated: the teacher's code
(`Mann234` — surname plus room) is entered by the child, the teacher accepts.

Needs: a classroom table, a join code, an accept flow, and a teacher view that
aggregates the fact tables the game already keeps. No new data collection — the
report page already computes everything from `facts`.

This is the largest single piece of unbuilt work and the only one with a real
user waiting.

## More hairstyles per wizard  **[standalone]**

Each of the six has one authored `hairPlan` — a list of locks drawn for her
skull. Two or three alternates each would be the biggest remaining lift to
"she looks like me", and it is pure data: no renderer changes, just more lock
lists. `trinketsheet.html` is the place to iterate.

Do not be tempted to parameterise this into one shared style with numbers. That
was tried; it is why the faces used to look like one person in six wigs.

## The easiest tier may still be too hard

Standing note, flagged and never addressed: `TIERS[0]` is roughly 1-8 plus 1-8,
which is not the bottom of the ladder for a five-year-old. A true beginner tier
(sums to 5, counting on) below the current floor would widen the audience at the
one end where the app currently has nothing to offer.

Needs care: the Attunement's `START` levels and `SHADE` assume the current
floor, and `attunetest.mjs` asserts against it.

## Timed challenges

A separate mode: a fixed set, a clock, a personal best. Deliberately apart from
the maze, where speed is a bonus and never a penalty — the moment the maze
itself is timed, the one rule is broken. Wants a different entry point and its
own framing.

## Floors, and boss doors

A maze currently ends and another begins. A descent — floor 2, floor 3, each
harder, with a boss door that needs several answers in a row — would give the
long game a shape it does not have. Interacts with the exit gate and the rank
ladder; think before building.

## A fifth wing  **[tabled, Dec 2026]**

The maze is papered in four wings, a quarter each (`src/engine/walls.js`). The
idea is that Camille designs a fifth: a theme, a stone and a carpet colour, and
four things to hang on the walls. Either a secret room in the middle where the
four meet, or a swap, where each maze uses four of the five. Tom put it to one
side to work on the game itself first, and expects to come back to it.

## Leaderboard

Asked for, and the riskiest thing on this list against the one rule. A
leaderboard that ranks children by points ranks them by how much maths they can
already do. If it happens it should rank effort (doors answered, days played,
facts moved from shaky to locked-in) and probably be per-classroom rather than
global.

## Camille's shelf — BUILT

The whole of Camille's December list is in: a witch's hat, a rat, a toad, a cat
and a collectible owl; six pairs of collectible earrings across two piercings;
a cauldron; and the three on the top shelf — the Magician's Daily, the Magic
Map and the Invisibility Cloak at 20,000 points. Mazes grow from six rooms a
side to nine with the same gates and the same exit gate. `CLAUDE.md` has the
mechanisms; `shelftest.mjs` has the invariants.

What is left on it:

- **The cloak has never been worn by a real player.** Nobody in this household
  is near twenty thousand points yet, so the locked card is the only part of it
  a child has actually seen. Worth watching the first time it opens.
- **The rune price on slipping past is a guess.** Two at apprentice rising to
  ten at legendary, free in the cloak. If encounters start being skipped every
  time, or never, that is the number to move — not the encounter.
- **The Daily's pools are short.** Twelve items and fifteen headlines, halved
  again by the odd/even rule that keeps consecutive days apart, so a regular
  reader sees the same story about once a fortnight. Adding more is pure data
  and needs no code; see the rule at the top of `src/game/daily.js` first.
- **Nothing says the maze got bigger.** `nextRoomAt()` exists and the castle
  does not call it. A line somewhere — "the walls are further apart than they
  were" — would turn an invisible change into a reward.

## Account recovery — BUILT, and deliberately quiet

Designed and implemented; see **`docs/recovery.md`**, which replaces the
analysis that used to live in this section. It is opt-in: one button in the
castle, no prompt anywhere, because a recovery phrase is still a secret
somebody has to keep and most families will not want one. The short version: five words from a
curated 1024-word list, derived into a second credential with the same PBKDF2 as
the passcode, stored as another row pointing at the same profile. No email, no
enumeration, no personal data.

What is left on it:

- **Rate limiting on `POST /api/recovery`.** At fifty bits a phrase, guessing is
  not the threat; making the database work for free is. The first thing to fix
  the week a stranger's child signs in.
- **Drop `profiles.token`.** Kept for one release so a rollback still finds its
  rows.
- **The SQL is untested.** No Postgres in the test environment, so
  `api/schema.sql` is unexercised until it runs for real. `api/verify.sql` is
  the check.

## What going public would still need

None of this is urgent while the players are two sisters and a friend's
classroom, and all of it comes due together the first time a stranger's child
signs in.

The constraint that shapes all of it is written up in `docs/recovery.md`: the
public API cannot be enumerated, but the `profiles` table stores first names in
plaintext, so the database CAN identify everyone using the app. Those are two
different claims and only the first is a guarantee.

- A privacy policy, and a way to actually delete a profile and its cloud row.
- A decision on ages, written down, with the COPPA question answered by someone
  qualified.
- The passcode is stored in clear in `localStorage` (`loadProfile` string-
  compares it). Fine on a family iPad; worth revisiting when the device might
  be shared with strangers.
- Teacher mode (above) is the same problem wearing a different hat — it is
  already designed around child-initiated joining for exactly this reason.

There is no user-generated content anywhere in the app and nothing is ever
shown to one child about another. That is worth keeping on purpose: it is why
there is no moderation problem to solve.

## Variety versus fluency

Recorded because it is a live design question, not a bug waiting to be fixed,
and because the next person to read `curriculum.js` will think it is one.

`curriculum.js` implements a Leitner box system: a fact she gets right on the
first try is promoted a box, the next review is pushed further out
(`BOX_INTERVAL = [1, 3, 8, 20, 50, 120]` questions), and a miss drops it two
boxes. `factState()` calls a fact "mastered" — "locked in" on the progress page
— at box 4.

**In practice nothing ever gets there.** Running the real engine over a
simulated child's 217 answers, no fact reaches box 4 even at 100% accuracy; the
best any fact reaches is box 2 or 3. Three mechanisms, all in `nextQuestion()`
and `factInDifficulty()`:

- The due queue is sorted by **lowest box first**, so a fact she nearly knows is
  never at the head of it. There is always some box-0 fact to ask instead.
- `REVIEW_RATE` is 0.45, so most questions are freshly generated. New facts
  enter much faster than old ones consolidate: 215 distinct facts met in 400
  answers, for one child on one operation.
- Tier ranges have a **rising floor** (addition `[1,8]` → `[1,15]` → `[5,40]`),
  and review eligibility uses the whole band. So facts below the current floor
  drop out of the review queue permanently and can never be promoted.

The live data agrees: 217 answers, 6 facts locked in.

**Tom's position (Oct 2026), and the reason this is not an open issue:** nobody
is using the app enough for fluency to be the point yet, and the variety is
arguably the better property for a game whose job is to make a child willing to
do maths at all. A tighter review loop means seeing the same sums more often,
which is how a game stops being a game.

So this is a fork, not a defect, and whoever takes it should take it as one:

- **If variety is the design**, say so in `curriculum.js`, and fix the progress
  page instead — "locked in" currently reads 0 forever, which under-reports what
  a child has actually learned and is the one place this leaks out to a user.
- **If fluency is the design**, the three mechanisms above are the three things
  to change, in that order. It is pure `src/game/` logic, so the effect is
  measurable in plain node before anyone's profile is touched.

Doing neither is the only wrong answer: the code is currently attempting the
second and achieving the first by accident.

---

## Smaller

- **Delete the paused Supabase project.** Superseded by Neon; nothing points at
  it. Still sitting there as `tkmace's Project`, status INACTIVE — a two-click
  job in the Supabase dashboard, and not one an assistant should do for you.
- **`v4test` and `full` take minutes each.** They are excluded from
  `test:fast` and CI. Worth splitting into something that can run on every push.
