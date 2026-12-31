import { blankSkill, SENSE, parseFactKey } from '../game/math.js'
import { allSeen } from '../game/tips.js'
import { blankAppearance, randomAppearance } from '../game/appearance.js'
import { lookFromOld } from '../game/to3d.js'
import { mapLegacySkin, formById, STARTER } from '../game/skins.js'

// --- Local-first profile store ------------------------------------------------
// Progress lives in this browser. No backend to wake up, no free-tier project to
// keep alive, works on a plane. `sync.js` mirrors a profile to the cloud without
// any of the game code changing.

const KEY = 'wmm.profiles.v3'      // storage key kept stable across schema bumps
const LAST = 'wmm.lastPlayer'
const SCHEMA = 4

/** localStorage can throw (private windows, blocked site data) — never let it break the game. */
function readAll() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch { return {} }
}

function writeAll(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true }
  catch { return false }
}

export const slug = name => String(name || '').trim().toLowerCase()

export function blankProfile(name, passcode) {
  return {
    v: SCHEMA,
    name: String(name).trim(),
    passcode: String(passcode),
    totalPoints: 0,
    equippedSkin: STARTER,
    chosen: {},                    // rank -> chosen form id, one pick per rank
    bought: [],                    // form ids bought with rune stones
    trinkets: [],                  // curios bought in the shop, hers for good
    wearing: [],                   // which of those she has on right now
    appearance: randomAppearance(),// face and hair — hers, kept across every form
    nest: null,                    // one of the four nests, chosen on first run
    // The recovery card. `phrase` is the five words, kept on THIS device so a
    // grown-up can look them up again; `recoveryAt` is when they were attached
    // to the cloud. Both are stripped before sync — see sync.push, which also
    // drops the passcode, and api/profile.js, which refuses to store either.
    // A profile with neither has never been given a card, which is what the
    // castle's prompt is looking for.
    phrase: null,
    recoveryAt: null,
    skill: blankSkill(),           // per-operation 0..1, drives Wizard's Sense
    opPlays: {},                   // answers per operation — holds the adaptive
                                   // climb down while it has nothing to read yet
    seen: {},                      // first-run explanations already shown
    attunedOps: [],                // operations the Attunement has measured
    stones: 0,
    plays: 0,
    facts: {},
    stats: { mazesCleared: 0, doorsOpened: 0, correct: 0, wrong: 0, bestStreak: 0, hintsUsed: 0, playMs: 0 },
    settings: { ops: ['addition'], diff: SENSE, showCompass: true, bigKeypad: true, sound: true },
    createdAt: Date.now(),
    lastPlayed: Date.now(),
    warm: 0,                     // gentler mazes still owed — see game/warmup.js
    settled: true,               // her levels were earned under the honest rules
    awayGiftAt: 0,               // when she was last welcomed back — see game/welcome.js
  }
}

/**
 * Bring a profile from any earlier schema up to the current one.
 *
 * The v3 -> v4 step matters: v3 stored one of six skin ids, which have been
 * replaced by 25 procedurally drawn forms across 8 ranks. A returning player's
 * old skin is mapped to its nearest new form AND recorded as her chosen form for
 * that rank, so she keeps wearing something she recognises rather than being
 * silently demoted to the starter robe.
 */
/**
 * Repair the time a tablet spent sitting on a table.
 *
 * `playMs` counted wall-clock from the moment a maze opened, so a maze left on
 * screen overnight charged the child twenty-four hours of "play". The writer
 * was capped at half an hour per maze once that was found, but the TOTALS
 * already banked were never repaired.
 *
 * Half an hour per maze cleared is an upper bound rather than a guess — it is
 * the same cap the writer now enforces — so this only ever reduces, and a
 * profile whose number is already honest passes through untouched.
 *
 * Exported because capping it in ONE place does not work, and three weeks of
 * live data proved it. The repair ran in `migrate()` on load; `mergeProfiles`
 * then took `Math.max` of every stat across the local and cloud copies, so the
 * corrected 5.5 hours lost to the stale 24.1 hours sitting in the database and
 * the bad number was back before the castle had finished drawing. A value that
 * can legitimately go DOWN cannot be merged by max, and a repair that runs
 * before a merge has not run at all.
 *
 * It matters more than it used to: `mazeRooms()` reads playMs, so a wizard
 * carrying a fictional twenty-four hours is handed the largest maze in the
 * game on the strength of it.
 */
export function cappedStats(stats) {
  const ms = stats?.playMs
  if (!Number.isFinite(ms) || ms <= 0) return stats
  const ceiling = Math.max(0, stats?.mazesCleared || 0) * 30 * 60 * 1000
  return ms > ceiling ? { ...stats, playMs: ceiling } : stats
}

export function migrate(p) {
  const base = blankProfile(p.name || 'Wizard', p.passcode || '0000')
  const out = {
    ...base, ...p,
    v: SCHEMA,
    stats: { ...base.stats, ...(p.stats || {}) },
    settings: { ...base.settings, ...(p.settings || {}) },
    facts: p.facts || {},
    chosen: { ...(p.chosen || {}) },
    bought: Array.isArray(p.bought) ? [...p.bought] : [],
    trinkets: Array.isArray(p.trinkets) ? [...p.trinkets] : [],
    wearing: Array.isArray(p.wearing) ? [...p.wearing] : [],
    skill: { ...blankSkill(), ...(p.skill || {}) },
    appearance: { ...blankAppearance(), ...(p.appearance || {}) },
    opPlays: { ...(p.opPlays || {}) },
    // Not from `base`: a wizard from before this existed has NOT been settled,
    // and saying otherwise would skip the one repair the flag is for.
    settled: !!p.settled,
    seen: { ...(p.seen || {}) },
    // A wizard measured before this field existed was measured at whatever she
    // had switched on at the time, so that is the honest guess. Without it she
    // would be offered a measurement for every operation she already has one
    // for, which is worse than not offering at all.
    attunedOps: Array.isArray(p.attunedOps) ? [...p.attunedOps]
      : (p.attuned ? [...(p.settings?.ops || ['addition'])] : []),
  }

  // Someone with a real history behind her does not need to be told what a door
  // is. Anyone from before these existed who has played more than a handful of
  // questions starts with the lot marked as read.
  if (!p.seen && (p.plays || 0) >= 15) out.seen = allSeen()

  // A wizard from before opPlays existed has a real history in her fact table.
  // Count it, so the beginner's ceiling on Wizard's Sense doesn't apply to
  // someone who is plainly not a beginner.
  if (!p.opPlays) {
    const counted = {}
    for (const [key, f] of Object.entries(out.facts)) {
      const { op } = parseFactKey(key)          // the key stores 'add', not 'addition'
      counted[op] = (counted[op] || 0) + (f?.n || 0)
    }
    out.opPlays = counted
  }

  if (!Array.isArray(out.settings.ops) || !out.settings.ops.length) out.settings.ops = ['addition']

  // Repair the time a tablet spent on a table — see `cappedStats`.
  out.stats = cappedStats(out.stats)

  if ((p.v || 0) < 4) {
    const mapped = mapLegacySkin(p.equippedSkin)
    out.equippedSkin = mapped
    const form = formById(mapped)
    if (form.rank > 0 && !out.chosen[form.rank]) out.chosen[form.rank] = form.id
  }
  // Guard against a form id that no longer exists.
  if (!formById(out.equippedSkin) || formById(out.equippedSkin).id !== out.equippedSkin) {
    out.equippedSkin = STARTER
  }
  return out
}

/** Profile cards for the login screen — no passcode needed just to see who exists. */
export function listProfiles() {
  return Object.values(readAll())
    .map(migrate)
    .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
    .map(p => ({
      name: p.name,
      totalPoints: p.totalPoints || 0,
      equippedSkin: p.equippedSkin || STARTER,
      appearance: p.appearance,
      nest: p.nest || null,
      look3d: p.look3d || lookFromOld(p),
      lastPlayed: p.lastPlayed,
      mazesCleared: p.stats?.mazesCleared || 0,
    }))
}

export function profileExists(name) { return !!readAll()[slug(name)] }

/** Returns { ok, profile } or { ok:false, reason:'missing'|'passcode' }. */
export function loadProfile(name, passcode) {
  const rec = readAll()[slug(name)]
  if (!rec) return { ok: false, reason: 'missing' }
  if (String(rec.passcode) !== String(passcode)) return { ok: false, reason: 'passcode' }
  return { ok: true, profile: migrate(rec) }
}

export function createProfile(name, passcode) {
  const all = readAll()
  if (all[slug(name)]) return { ok: false, reason: 'taken' }
  const p = blankProfile(name, passcode)
  all[slug(p.name)] = p
  writeAll(all)
  setLastPlayer(p.name)
  return { ok: true, profile: p }
}

export function saveProfile(profile) {
  if (!profile?.name) return false
  const all = readAll()
  all[slug(profile.name)] = { ...profile, lastPlayed: Date.now() }
  setLastPlayer(profile.name)
  return writeAll(all)
}

export function deleteProfile(name) {
  const all = readAll()
  delete all[slug(name)]
  return writeAll(all)
}

export function setLastPlayer(name) { try { localStorage.setItem(LAST, name) } catch {} }
export function getLastPlayer() { try { return localStorage.getItem(LAST) || null } catch { return null } }
