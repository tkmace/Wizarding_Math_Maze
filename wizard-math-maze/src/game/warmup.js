import { SENSE, OPS, skillOf, blankSkill, levelOf, senseTier } from './math.js'

// --- Warming back up ----------------------------------------------------------
//
// A child who has been away a fortnight used to be met at her first door by the
// hardest sum she had ever worked her way up to. For some children that is the
// whole visit: they freeze, and they stop.
//
// So the first mazes after a break start low and climb. The doors nearest the
// way in are easy, and they grow with the walk until the far ones are hers
// again. The second maze starts nearer to her own level, and the third is an
// ordinary maze.
//
// Nobody is told. "We made it easier for you" is a sentence with an insult in
// it, and a child who hears it learns that the castle thinks she has forgotten.
// It holds on a fixed level too, because the child who most needs it does not
// read the settings before she presses the button.

/** Days away before a visit counts as a break. A long weekend does not. */
export const BREAK_DAYS = 4

/** Mazes that start gently after one. Counted down when a maze is FINISHED. */
export const WARM_MAZES = 2

/** Looking at a door this long and then walking away reads as stuck. */
export const STUCK_MS = 25000

/** Where the first door sits, as a share of her own level, by mazes owed. */
const START_AT = { 2: 0.4, 1: 0.7 }

/** The share of her level to ask for, `t` of the way from the first door to the last. */
export function warmth(warm, t) {
  if (!(warm > 0)) return 1
  const from = START_AT[Math.min(WARM_MAZES, warm)] ?? 0.4
  return from + (1 - from) * Math.min(1, t / 0.8)      // the last fifth is all hers
}

/**
 * The same settings, turned down to `share` of her level.
 *
 * Always comes back as Wizard's Sense, because the fixed tiers have nothing
 * between them. `gentle` marks the sums made from it, so that getting them right
 * is not taken as proof she is ready for more (see `proves` in math.js).
 */
export function gentler(diff, profile, share) {
  const skill = {}
  for (const o of OPS) skill[o.key] = levelOf(diff, profile, o.key) * share
  return { diff: SENSE, profile: { ...profile, skill, gentle: true } }
}

/** One operation, at exactly this level. */
export function atLevel(profile, op, level) {
  return { diff: SENSE, profile: { ...profile, skill: { ...(profile?.skill || {}), [op]: level }, gentle: true } }
}

/** What she needs on the way in: her levels put right once, and a gentle start if due. */
export function warmUp(profile, gift) {
  const first = !profile.settled
  const p = first ? { ...profile, skill: settledSkill(profile), settled: true } : profile
  const due = (first && (profile.plays || 0) >= 5) || (gift && gift.days >= BREAK_DAYS)
  return due ? { ...p, warm: WARM_MAZES } : p
}

// --- Putting the levels right --------------------------------------------------
//
// Until December 2026 Wizard's Sense climbed on every right answer, however easy
// the sum and however long it took. Two profiles had been carried to the top of
// the game by it. The climb is fixed in recordAnswer; this is the once-only
// repair for the numbers it had already written down.
//
// It reads her own record: the sums she has got right, mostly right, without a
// long struggle. Her level is where nearly all of THOSE sit. It can only bring a
// level down, never up, and it takes nothing she can see: no points, no robes.

/** Longer than this for her BEST go at a sum, and she does not know it yet. */
const KNOWN_MS = 20000
/** Fewer answers than this in an operation and there is nothing to judge from. */
const ENOUGH = 10

/** The lowest level at which the game would ask this. */
export function levelOfFact(op, a, b) {
  const short = OPS.find(o => o.key === op).short
  for (let s = 0; s < 1; s += 0.02) {
    const { ranges, table } = senseTier(s, op)
    const top = ranges[short][1]
    if (op === 'multiplication') {
      if (Math.max(a, b) <= top && Math.min(a, b) <= table.mul[1]) return s
    } else if (op === 'division') {
      if (b <= table.div[1] && a / b <= top) return s
    } else if (Math.max(a, b) <= top) return s
  }
  return 1
}

export function settledSkill(profile) {
  const skill = { ...blankSkill(), ...(profile.skill || {}) }
  for (const o of OPS) {
    const seen = Object.entries(profile.facts || {}).filter(([k]) => k.startsWith(`${o.short}:`))
    if (seen.reduce((n, [, f]) => n + (f.n || 0), 0) < ENOUGH) continue
    const known = seen
      .filter(([, f]) => f.right > f.wrong && f.bestMs != null && f.bestMs <= KNOWN_MS)
      .map(([k]) => levelOfFact(o.key, ...k.split(':')[1].split('_').map(Number)))
      .sort((x, y) => x - y)
    const at = known.length ? known[Math.floor((known.length - 1) * 0.85)] : blankSkill()[o.key]
    skill[o.key] = Math.min(skillOf(profile, o.key), Math.max(blankSkill()[o.key], at))
  }
  return skill
}
