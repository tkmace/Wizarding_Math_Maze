import {
  genQ, factKey, parseFactKey, factInDifficulty, opByKey,
  roundPts, blankSkill, skillOf, SENSE,
} from './math.js'

// --- Adaptive practice engine -------------------------------------------------
// A Leitner box system. Every fact she meets lands in a box; getting it right
// promotes it and pushes the next review further out, getting it wrong demotes
// it and brings it back almost immediately. Intervals are counted in *questions
// answered* rather than wall-clock time, so a child who plays once a fortnight
// still gets a sensible review order instead of a wall of overdue cards.
const BOX_INTERVAL = [1, 3, 8, 20, 50, 120]
const MAX_BOX = BOX_INTERVAL.length - 1

/** Share of door questions pulled from the review queue rather than generated fresh. */
const REVIEW_RATE = 0.45

// How far one answer moves the per-operation skill that drives Wizard's Sense.
// Still rises more slowly than it falls, so the maze backs off quickly when she
// starts struggling but makes her earn the harder numbers.
//
// These were raised once, after the first version sat too long at easy numbers —
// a confident answerer could clear a whole maze and barely feel the questions
// grow, which reads as the game not paying attention. That overshot: at 0.045 a
// steady run moved a full tier in seven doors and an all-fast run in four, so a
// child could be two tiers past comfortable before the end of one sitting.
//
// Now nine doors steady, five if every answer comes back fast. The target is a
// child who is being stretched, not chased: she should notice the numbers
// growing across a few sittings rather than within one. SKILL_DOWN is
// deliberately left ABOVE every rise, so the maze still backs off faster than it
// pushes — the asymmetry is the kindness.
const SKILL_UP_FAST  = 0.052
const SKILL_UP       = 0.034
const SKILL_UP_SLOW  = 0.008
const SKILL_DOWN     = 0.052
const SKILL_MIN      = 0.02
// Right, but it took more than three times the quick window: she got there, and
// getting there was work. That is a child AT her level, not one below it, so it
// moves her barely at all. Without this the climb could not tell a sum she knew
// from one she spent three minutes on, and it walked a child who was answering
// correctly in ninety seconds all the way to the top of the game. She loses
// nothing by being slow; it just stops being taken as a request for harder.
const HARD_WON       = 3
const SPEED_BONUS    = 0.25   // up to +25% for answering well inside the window

// How high the adaptive skill is allowed to climb in the first few questions of
// an operation. Wizard's Sense reads a child from how she answers, and at the
// very start it has almost nothing to read: a beginner who gets three lucky
// ones in a row was being handed Sorcerer-sized numbers before she had really
// begun, which is how an encounter ends up too hard for a younger sister. The
// ceiling lifts by about a tier every six questions and stops mattering after
// twenty-odd. It only ever limits a RISE — it can never drag anyone back below
// where they already are, so a returning wizard keeps her level.
const WARM_BASE = 0.16
const WARM_STEP = 0.042

/** How far past a sum's own level a right answer to it may carry her. */
const PROOF = 0.05

/** The beginner ceiling after `plays` answers of one operation. */
const warmCapAt = plays => WARM_BASE + WARM_STEP * plays

/**
 * How many answers must be on record before `skill` is allowed to sit at
 * `level` and still climb.
 *
 * The ceiling above is written for someone starting at the bottom, where it can
 * only ever slow a climb down. The Attunement breaks that assumption: it sets a
 * skill high while the play count is still zero, and then
 * `Math.min(next, Math.max(cur, warmCap))` collapses to `Math.min(next, cur)` —
 * she can fall but cannot rise, for as long as the ceiling is below where she
 * was placed. A child placed at Sorcerer would spend her first two mazes
 * sliding downhill with no way back up.
 *
 * So a placement credits the play count as well as the skill. This is the one
 * place that knows the arithmetic, rather than the constants being copied into
 * whatever does the placing.
 */
export function warmPlaysFor(level) {
  if (!Number.isFinite(level) || level <= WARM_BASE) return 0
  return Math.ceil((level - WARM_BASE) / WARM_STEP) + 2
}

export const blankFact = () => ({ n: 0, right: 0, wrong: 0, box: 0, due: 0, bestMs: null, lastMs: null, streak: 0 })

/**
 * Choose the next question. Prefers a weak, due fact that fits the operations
 * and difficulty in play; otherwise generates a fresh one. `recent` is a list of
 * fact keys to avoid, so the same problem never appears back-to-back.
 *
 * `reviews: false` leaves the queue alone. The queue is the sums she got WRONG,
 * which is no way to greet somebody.
 */
export function nextQuestion(profile, ops, diff, recent = [], reviews = true) {
  const facts = profile?.facts || {}
  const plays = profile?.plays || 0
  const opSet = ops instanceof Set ? ops : new Set(ops)

  const due = Object.entries(facts)
    .filter(([key, f]) => {
      if (f.box > 3) return false            // comfortably known — leave it alone
      if (f.due > plays) return false        // not due yet
      if (recent.includes(key)) return false
      const { op, a, b } = parseFactKey(key)
      return opSet.has(op) && factInDifficulty(op, a, b, diff, profile)
    })
    .sort((x, y) =>
      x[1].box - y[1].box ||
      (y[1].wrong - y[1].right) - (x[1].wrong - x[1].right) ||
      x[1].due - y[1].due)

  if (reviews && due.length && Math.random() < REVIEW_RATE) {
    // Sample from the neediest handful so the order still feels varied.
    const pool = due.slice(0, 5)
    const [key] = pool[Math.floor(Math.random() * pool.length)]
    const { op, a, b } = parseFactKey(key)
    return { ...genQ(opSet, diff, profile, { op, a, b }), review: true }
  }

  for (let i = 0; i < 8; i++) {
    const q = genQ(opSet, diff, profile)
    if (!recent.includes(q.key)) return q
  }
  return genQ(opSet, diff, profile)
}

/**
 * Fold one answer into the profile's fact table and adaptive skill.
 *
 * `swiftBonusMs` comes from the worn form's perk and widens the quick-recall
 * window. Returns { facts, skill, plays, fast, bonus } — `bonus` is extra
 * points for a first-try answer inside that window.
 */
export function recordAnswer(profile, q, correct, ms, swiftBonusMs = 0) {
  const facts = { ...(profile?.facts || {}) }
  const prev = facts[q.key] || blankFact()
  const plays = (profile?.plays || 0) + 1
  const firstTry = q.wrongs === 0 && !q.hinted
  const window = (q.fastMs || 6000) + swiftBonusMs
  const fast = correct && firstTry && ms <= window

  let box = prev.box
  if (correct) box = firstTry ? Math.min(MAX_BOX, box + 1) : box
  else         box = Math.max(0, box - 2)

  facts[q.key] = {
    n: prev.n + 1,
    right: prev.right + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
    box,
    due: plays + (correct ? BOX_INTERVAL[box] : 1),
    bestMs: correct && (prev.bestMs == null || ms < prev.bestMs) ? ms : prev.bestMs,
    lastMs: correct ? ms : prev.lastMs,
    streak: correct ? prev.streak + 1 : 0,
  }

  // --- Wizard's Sense ---
  const skill = { ...blankSkill(), ...(profile?.skill || {}) }
  const opPlays = { ...(profile?.opPlays || {}) }
  opPlays[q.op] = (opPlays[q.op] || 0) + 1
  const cur = skillOf(profile, q.op)
  let delta
  if (!correct)      delta = -SKILL_DOWN
  else if (fast)     delta = SKILL_UP_FAST
  else if (firstTry && ms > window * HARD_WON) delta = SKILL_UP_SLOW
  else if (firstTry) delta = SKILL_UP
  else               delta = SKILL_UP_SLOW
  // An answer that comes back in a fraction of the window isn't just correct,
  // it's unchallenged — push harder for those.
  if (delta > 0 && correct && firstTry) {
    const spare = Math.max(0, 1 - ms / Math.max(1, window))     // 0 at the buzzer, →1 instant
    delta *= 1 + SPEED_BONUS * spare
  }
  // Ease off as it approaches the ceiling so the top tier has to be earned.
  const scaled = delta > 0 ? delta * (1 - cur * 0.50) : delta
  const warmCap = warmCapAt(opPlays[q.op])
  let next = Math.min(1, Math.max(SKILL_MIN, cur + scaled))
  // An easy sum answered right proves she can do easy sums. Every answer on a
  // fixed level used to lift Wizard's Sense as well, with no ceiling, so a child
  // who sat on Apprentice doing 2 x 3 arrived at Legendary without having seen
  // one — and got it the day she tapped the button marked RECOMMENDED.
  if (delta > 0 && q.proves != null) next = Math.min(next, Math.max(cur, q.proves + PROOF))
  // The cap holds back a climb, never a wizard: `Math.max(cur, warmCap)` means
  // it can only ever slow someone down, not send them backwards.
  skill[q.op] = Math.min(next, Math.max(cur, warmCap))

  return { facts, skill, opPlays, plays, fast, bonus: fast ? roundPts(q.curPts * 0.25) : 0 }
}

// --- Classification -----------------------------------------------------------
//
// Two different questions, and the progress page used to answer only the first:
//
//   1. How is she doing on THIS SUM?           -> factState()
//   2. How is she doing at SUBTRACTION?        -> areaState()
//
// The second is the one a child and a parent actually ask, and it is the one
// the page now leads with. The first is a detail underneath it.

/**
 * How one fact is going.
 *
 * 'solid' is box 2: she has answered it right, first try, on at least two
 * occasions with other questions in between. That is a reasonable meaning for
 * "she knows this".
 *
 * It used to be box 4, and box 4 is unreachable in practice. Running the engine
 * over a simulated child, a NEAR-PERFECT answerer reaches box 4 on zero facts
 * in three hundred answers: the review queue is sorted lowest-box-first, so a
 * fact she nearly knows is never at the head of it, and most questions are
 * freshly generated anyway. So the old bar was not strict, it was impossible —
 * the progress page read "0 locked in" for every child who has ever used this,
 * including one who got 96% of three hundred questions right. See
 * docs/roadmap.md, "Variety versus fluency", for why the queue is the way it is
 * and why that is a deliberate open question rather than a bug.
 */
export function factState(f) {
  if (!f || f.n === 0) return 'new'
  if (f.box >= 2) return 'solid'
  // Only flag it as shaky if she has actually got it wrong. A fact she has seen
  // once and answered correctly is "learning", not a problem.
  if (f.box <= 1 && f.wrong > 0) return 'shaky'
  return 'learning'
}

const STATE_ORDER = ['shaky', 'learning', 'solid', 'new']

/**
 * How she is doing at a whole operation — the thing "locked in" now means.
 *
 * Two signals, because either one alone lies. Accuracy alone would call a child
 * who has answered four questions an expert. Volume alone would reward grinding
 * through sums she is getting wrong. So an area is only as good as the weaker of
 * "she gets these right" and "she has a decent number of them solid".
 *
 * The thresholds come from simulating children of known ability against the
 * real engine (see progresstest.mjs, which pins them). Roughly: a 90% answerer
 * is locked in after about a hundred answers, an 80% answerer reads as getting
 * strong however long she plays, and a child at 55% stays at building up.
 *
 * The floor is 'building', never anything worse. There is no state here that
 * tells a child she is bad at subtraction — the lowest thing the page can say
 * about an area she has worked at is that it is coming along, which is both
 * kinder and, for a child who is still practising, true.
 */
export const AREA_LEVELS = {
  locked:   { label: 'Locked in',     blurb: 'you know this one',          rank: 3 },
  strong:   { label: 'Getting strong', blurb: 'coming together nicely',    rank: 2 },
  building: { label: 'Building up',   blurb: 'this is the work paying off', rank: 1 },
  started:  { label: 'Just started',  blurb: 'early days here',            rank: 0 },
}

/** Minimum answers before an area is described at all. */
const AREA_MIN_ATTEMPTS = 12

export function areaState({ attempts = 0, right = 0, solid = 0 } = {}) {
  if (attempts < AREA_MIN_ATTEMPTS) return 'started'
  const acc = attempts ? right / attempts : 0
  if (acc >= 0.85 && solid >= 10) return 'locked'
  if (acc >= 0.72 && solid >= 4) return 'strong'
  return 'building'
}

/** Everything the parent report needs, derived from the fact table. */
export function masteryReport(profile) {
  const facts = profile?.facts || {}
  const byOp = {}
  for (const o of ['addition', 'subtraction', 'multiplication', 'division'])
    byOp[o] = { solid: 0, learning: 0, shaky: 0, attempts: 0, right: 0, wrong: 0, skill: skillOf(profile, o) }

  const rows = []
  for (const [key, f] of Object.entries(facts)) {
    const { op, a, b } = parseFactKey(key)
    if (!byOp[op]) continue
    const st = factState(f)
    if (byOp[op][st] != null) byOp[op][st] += 1
    byOp[op].attempts += f.n
    byOp[op].right += f.right
    byOp[op].wrong += f.wrong
    rows.push({ key, op, a, b, ...f, state: st, disp: `${a} ${opByKey(op).rune} ${b}` })
  }

  rows.sort((x, y) =>
    STATE_ORDER.indexOf(x.state) - STATE_ORDER.indexOf(y.state) ||
    (y.wrong - y.right) - (x.wrong - x.right) ||
    y.n - x.n)

  // How each area is going. Done here rather than in the UI so the words a
  // child reads about herself are decided in game logic, where they can be
  // tested, rather than in a render.
  for (const o of Object.keys(byOp)) byOp[o].state = areaState(byOp[o])

  const played = Object.entries(byOp).filter(([, b]) => b.attempts > 0)
  const areas = played
    .map(([op, b]) => ({ op, state: b.state, rank: AREA_LEVELS[b.state].rank, acc: b.right / b.attempts }))
    .sort((x, y) => y.rank - x.rank || y.acc - x.acc)

  const timed = rows.filter(r => r.bestMs != null)
  const all = rows.reduce((s, r) => s + r.n, 0)
  return {
    rows,
    byOp,
    areas,
    /** Her best area, for the line at the top of the page. Null before she starts. */
    bestArea: areas[0] || null,
    /** How many operations she is at or above `state` in. */
    areasAtLeast: state => areas.filter(a => a.rank >= AREA_LEVELS[state].rank).length,
    needsWork: rows.filter(r => r.state === 'shaky').slice(0, 12),
    strongest: rows.filter(r => r.state === 'solid').slice(0, 12),
    totalFacts: rows.length,
    totalAttempts: all,
    accuracy: all ? rows.reduce((s, r) => s + r.right, 0) / all : 0,
    medianMs: timed.length
      ? timed.map(r => r.bestMs).sort((a, b) => a - b)[Math.floor(timed.length / 2)]
      : null,
  }
}

export { factKey, SENSE }
