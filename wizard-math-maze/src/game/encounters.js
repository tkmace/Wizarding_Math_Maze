import { genQ, SENSE, skillOf, senseTier, TIERS, tierByKey, opByKey, roundPts } from './math.js'
import { randomCreature } from '../engine/creatureSprite.js'
import { worn } from './trinkets.js'

// --- Wandering encounters -----------------------------------------------------
// Little animated set-pieces that interrupt the walk between doors. Two rules
// shape them:
//
//  1. The maths is EASIER than the maze's own difficulty. A door is a puzzle you
//     stop and think about; an encounter is fast and loud, so the problems have
//     to be ones she can already nearly do. Fluency practice, not new ground.
//  2. Losing costs nothing you already had. You forfeit the reward and the
//     creature scampers off. A seven-year-old should never be punished for
//     losing a game of chance she didn't choose to enter.

const CHANCE = 0.16          // per newly-entered cell
const MAX_PER_MAZE = 2
const MIN_GAP_CELLS = 4      // steps since the last encounter

export const KINDS = ['duel', 'runes']

/**
 * How many of her steps a creature she backed away from keeps standing there.
 *
 * It is what makes "SOMETHING BLOCKS THE WAY" true. Backing away is always
 * free and always available — nothing in this game may corner a child into
 * answering a question — but it costs a few steps, so paying to slip past is a
 * real choice rather than a tax on people who did not notice they could just
 * walk back and in again.
 *
 * Three. Long enough to be a detour, short enough that waiting it out is a
 * plan a seven-year-old can hold in her head, and — because it expires on its
 * own — it can never seal the only route to the exit.
 */
export const HOLD_STEPS = 3

/**
 * Should an encounter fire on stepping into this cell?
 * `state` is mutable bookkeeping kept on the maze object.
 */
export function rollEncounter(state, stepsTaken) {
  if (!state) return null
  if ((state.count || 0) >= MAX_PER_MAZE) return null
  if (stepsTaken - (state.lastAt ?? -99) < MIN_GAP_CELLS) return null
  if (Math.random() > CHANCE) return null

  state.count = (state.count || 0) + 1
  state.lastAt = stepsTaken
  return {
    kind: KINDS[Math.floor(Math.random() * KINDS.length)],
    creature: randomCreature(),
  }
}

/**
 * What meets her on this square: the creature still standing there from a
 * moment ago, or a new one, or nothing.
 *
 * Expiry is checked here rather than on a timer so that it is measured in HER
 * steps. A child who walks away comes back to a clear corridor; a child who
 * stands still and waits is not rewarded for standing still.
 */
export function encounterAt(state, stepsTaken, cell) {
  if (!state) return null
  const hold = state.hold
  if (hold) {
    if (stepsTaken >= hold.until) state.hold = null
    else if (hold.key === cell) return { ...hold.enc, held: true }
  }
  return rollEncounter(state, stepsTaken)
}

/**
 * Does she want creatures at all?
 *
 * On unless she has said otherwise. Something jumping out is the best part of
 * the maze for one child and the reason another one stops playing, and with them
 * off nothing else changes: same doors, same gate, same way out. What she goes
 * without is only what they carry.
 */
export const creaturesOn = profile => profile?.settings?.creatures !== false

/** She backed away; the creature keeps the square for a few steps. */
export function holdEncounter(state, stepsTaken, cell, enc) {
  if (!state || !enc) return
  // Backing away from the SAME creature again does not start its clock again.
  // It did, and in a short dead end with the creature across the mouth of it
  // every "no, thank you" bought three more steps of being asked. A child with
  // no runes could only get out by playing, which is the one thing the note
  // above HOLD_STEPS says can never happen.
  if (state.hold?.key === cell && stepsTaken < state.hold.until) return
  state.hold = {
    key: cell,
    until: stepsTaken + HOLD_STEPS,
    enc: { kind: enc.kind, creature: enc.creature },
  }
}

/** It is dealt with — fought, lost to, or slipped past. The way is clear. */
export function releaseEncounter(state) {
  if (state) state.hold = null
}

/**
 * An easier version of the current difficulty.
 *
 * For Wizard's Sense we drop the skill value, which slides the operand ranges
 * down smoothly. For a fixed tier we step down one named tier. Either way the
 * points follow the easier setting, so a flurry of simple answers can't out-earn
 * a hard door.
 */
export function easierDifficulty(diff, profile) {
  if (diff === SENSE) {
    const skill = {}
    for (const op of ['addition', 'subtraction', 'multiplication', 'division']) {
      skill[op] = Math.max(0.02, skillOf(profile, op) - 0.22)
    }
    return { diff: SENSE, profile: { ...profile, skill } }
  }
  const i = TIERS.findIndex(t => t.key === diff)
  const down = TIERS[Math.max(0, i - 1)] || TIERS[0]
  return { diff: down.key, profile }
}

export function encounterQuestion(ops, diff, profile) {
  const e = easierDifficulty(diff, profile)
  return genQ(ops, e.diff, e.profile)
}

/** Four answer options for the multiple-choice game: the real one plus near misses. */
export function answerChoices(q) {
  const out = new Set([q.ans])
  const spread = Math.max(2, Math.round(Math.abs(q.ans) * 0.2))
  let guard = 0
  while (out.size < 4 && guard++ < 60) {
    const delta = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * spread))
    const cand = q.ans + delta
    if (cand > 0 && cand !== q.ans) out.add(cand)
  }
  while (out.size < 4) out.add(q.ans + out.size)       // degenerate tiny answers
  return [...out].sort(() => Math.random() - 0.5)
}

// --- When does the creature start racing you? ---------------------------------
//
// A spell duel has always had a clock: the creature charges on its own and you
// answer against it. For a child who is still working out what the game even is,
// that is two hard things at once — the maths, and the hurry — and the hurry is
// the one that makes her freeze. So early on the clock simply does not run.
//
// The duel keeps every other rule. The creature's spell still grows and can
// still cost you the round, but ONLY from wrong answers. The bar stops being a
// timer and becomes a mistake meter, which is the same thing Rune Catch already
// does with its three chances — and it means nothing has to be re-explained when
// the clock does start.
//
// Two conditions, both required:
//
//  - EXPERIENCE. She has answered enough questions for the game to be familiar.
//    Not a difficulty judgement, just "she has been here a while".
//  - FLUENCY, measured on her WEAKEST operation in play, not her best. A child
//    doing addition and division together is not ready for a clock because her
//    addition is quick; she is as ready as her division makes her.
//
// The handover is a ramp, not a switch. The moment the clock starts it is at its
// most generous — sixteen seconds, half again as long as the old timer ever gave
// anyone — and it tightens as she grows into it. There is no step to fall off.
export const TIMED_BAND = 1.0       // about the Apprentice tier
export const TIMED_PLAYS = 40       // answers, summed over the operations in play

const ALL_OPS = ['addition', 'subtraction', 'multiplication', 'division']

/** Where the player sits, 0..4, on her weakest operation in play. */
function weakestBand(diff, profile, ops) {
  const list = [...(ops || [])].filter(op => ALL_OPS.includes(op))
  const inPlay = list.length ? list : ALL_OPS
  if (diff !== SENSE) return Math.max(0, TIERS.findIndex(t => t.key === diff))
  return Math.min(...inPlay.map(op => senseTier(skillOf(profile, op), op).band))
}

/**
 * Does the creature's spell charge on its own yet?
 *
 * Exported so the encounter's opening card can say which game she is about to
 * play, and so App can explain the change the first time it happens.
 */
export function duelIsTimed(diff, profile, ops) {
  const plays = [...(ops?.length || ops?.size ? ops : ALL_OPS)]
    .reduce((n, op) => n + (profile?.opPlays?.[op] || 0), 0)
  return plays >= TIMED_PLAYS && weakestBand(diff, profile, ops) >= TIMED_BAND
}

/** Creature toughness and reward, scaled so an encounter is worth roughly one good door. */
export function duelPlan(diff, profile, ops) {
  const band = weakestBand(diff, profile, ops)
  const timed = duelIsTimed(diff, profile, ops)
  return {
    hp: 3 + (band > 2.5 ? 1 : 0),
    wards: 3,
    timed,
    // Infinity rather than a flag the draw loop has to remember to check: an
    // untimed duel divides by it and adds nothing, every frame, for free.
    chargeMs: timed ? Math.max(9000, 16000 - 1700 * (band - TIMED_BAND)) : Infinity,
    hitRelief: 0.42,                    // fraction of the charge a correct answer knocks back
    // Wrong answers have to carry the whole bar when the clock isn't running,
    // or an untimed duel has no way to end badly and stops being a duel.
    missCost: timed ? 0.22 : 0.30,
  }
}

// --- Slipping past -----------------------------------------------------------
//
// Camille asked for an invisibility cloak that "will let you sneak past the
// creatures that pop up at the more advanced levels", and said that at the
// easier levels you can already sneak past without one.
//
// Tom's rule, which is the one built: slipping past is FREE at novice, and
// above that it costs rune stones — starting at two and never going far,
// topping out at ten. The cloak makes it free at every level.
//
// Why a price rather than a lock. A flat "you may not leave" turns a creature
// that pops up uninvited into something a child cannot refuse, and the whole
// reason encounters cost nothing to lose is that she did not choose to enter
// one. A price keeps the choice real and keeps it a choice: walking away is
// always allowed, it just costs the thing she was collecting anyway.
//
// It does not fail the shop's rule. Slipping past forfeits the encounter's
// points and its stone, so nothing here makes the maths easier or the points
// bigger — the cloak buys a quieter walk, not a better score.

export const SNEAK_MIN = 2
export const SNEAK_MAX = 10

/**
 * What it costs in runes to walk away from this creature: 0 at novice, 0 in
 * the cloak, and 2 to 10 in between.
 */
export function sneakCost(diff, profile, ops) {
  if (worn(profile, 'cloak')) return 0
  const band = weakestBand(diff, profile, ops)
  if (band < 1) return 0
  const span = Math.max(1, TIERS.length - 2)          // bands 1..4 carry the ramp
  const t = Math.min(1, (band - 1) / span)
  return Math.min(SNEAK_MAX, Math.round(SNEAK_MIN + t * (SNEAK_MAX - SNEAK_MIN)))
}

/**
 * Everything the encounter card needs to draw its third button.
 *
 * `free` is deliberately separate from `cost === 0`: one of them is a novice
 * who was never going to be charged, and the other is a child wearing the
 * cloak she saved twenty thousand points for. The card says so, because a
 * purchase that never visibly does anything is a purchase that feels broken.
 */
export function sneakOffer(diff, profile, ops) {
  const cost = sneakCost(diff, profile, ops)
  const cloaked = worn(profile, 'cloak')
  const runes = profile?.stones || 0
  return {
    cost,
    cloaked,
    free: cost === 0,
    can: runes >= cost,
    short: Math.max(0, cost - runes),
  }
}

/**
 * Reward for winning: the questions' own value plus a bravery bonus, and a rune
 * stone every time. It used to be a rune just under half the time. Creatures can
 * be switched off now, so the switch has to be able to say what they bring, and
 * "sometimes" is not something a child can weigh up.
 */
export function encounterReward(earned, perks) {
  const bonus = roundPts(earned * 0.5)
  return {
    points: roundPts((earned + bonus) * (perks?.fortune || 1)),
    stone: 1,
  }
}

export { opByKey, tierByKey }
