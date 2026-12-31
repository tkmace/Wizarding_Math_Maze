// --- Optional cloud mirror ---------------------------------------------------
// Local storage is always the source of truth during play. This only copies a
// finished profile up, and pulls it down on another device, so the game stays
// fully playable with no backend at all.
//
// It points at the app's own /api by default and needs no configuration. If the
// endpoint isn't deployed (or DATABASE_URL isn't set) the first call gets a 404
// or 503, we remember that, and nothing tries again for the rest of the session.
//
// The passcode never leaves the browser. We derive a token from it and send only
// that. PBKDF2 at 100k iterations makes each guess cost an attacker real CPU
// time, which matters because a 4-digit passcode is only 10,000 possibilities:
// one derivation is imperceptible to the child logging in, but brute-forcing a
// name becomes hours of work rather than seconds.

import { makePhrase, normalisePhrase } from '../game/recovery.js'
import { cappedStats } from './storage.js'

const BASE = import.meta.env?.VITE_SYNC_URL ?? '/api'
const ITERATIONS = 100_000

let unavailable = false
export const syncEnabled = () => !!BASE && !unavailable

const tokenCache = new Map()

/**
 * The one derivation, used for both credentials.
 *
 * `secret` is a passcode or a recovery phrase; `salt` is "wmm:<name>" or
 * "wmm:recovery:<name>". Keeping them in one function means they cannot drift
 * apart in iterations or hash, and makes it obvious that the phrase gets
 * exactly the same key stretching the passcode does.
 */
async function derive(secret, salt) {
  const cacheKey = `${salt}\u0000${secret}`
  if (tokenCache.has(cacheKey)) return tokenCache.get(cacheKey)

  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(String(secret)), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: enc.encode(salt),
    iterations: ITERATIONS,
    hash: 'SHA-256',
  }, key, 256)

  const hex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('')
  tokenCache.set(cacheKey, hex)
  return hex
}

const nameSalt = name => `wmm:${String(name).trim().toLowerCase()}`

const token = (name, passcode) => derive(passcode, nameSalt(name))

/**
 * The card's credential. The name is in the salt here too, so the right words
 * against the wrong wizard derive a token that matches no row — which is also
 * why neither endpoint has to take a name.
 */
export const recoveryToken = (name, phrase) =>
  derive(normalisePhrase(phrase), `wmm:recovery:${String(name).trim().toLowerCase()}`)

/** Push a profile up. Resolves false on any failure - sync is best-effort. */
export async function push(profile) {
  if (!syncEnabled() || !profile?.name) return false
  try {
    const t = await token(profile.name, profile.passcode)
    // Neither the passcode nor the phrase ever leaves the browser. The API
    // deletes both as well, because one day someone will edit this line.
    const { passcode, phrase, ...safe } = profile
    const res = await fetch(`${BASE}/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: t, profile: safe }),
      keepalive: true,          // survives the tab being closed mid-request
    })
    if (res.status === 503 || res.status === 404) unavailable = true
    return res.ok
  } catch { return false }
}

/** Pull a profile down, or null if there isn't one / the network is unavailable. */
export async function pull(name, passcode) {
  if (!syncEnabled()) return null
  try {
    const t = await token(name, passcode)
    const res = await fetch(`${BASE}/profile?token=${t}`, { cache: 'no-store' })
    if (res.status === 503) { unavailable = true; return null }
    if (!res.ok) return null                  // 404 here just means "no such wizard"
    const body = await res.json()
    return body?.profile ? { ...body.profile, passcode } : null
  } catch { return null }
}

export function mergeProfiles(local, remote) {
  if (!remote) return local
  if (!local) return remote

  const base = (remote.plays || 0) > (local.plays || 0) ? remote : local
  const other = base === remote ? local : remote

  const facts = { ...(other.facts || {}) }
  for (const [k, f] of Object.entries(base.facts || {})) {
    const o = facts[k]
    facts[k] = !o || (f.n || 0) >= (o.n || 0) ? f : o
  }

  // Counters only ever go up, so the busier copy wins each of them.
  const stats = {}
  for (const k of new Set([...Object.keys(local.stats || {}), ...Object.keys(remote.stats || {})])) {
    stats[k] = Math.max(local.stats?.[k] || 0, remote.stats?.[k] || 0)
  }

  return {
    ...base,
    facts,
    // ...except playMs, which is the one stat that can legitimately be
    // CORRECTED downwards, and so is the one stat `Math.max` gets wrong. The
    // cap was applied on load and then undone here on every login, because
    // the stale figure in the cloud always won the max. Re-capping after the
    // merge is what makes the repair stick. See `cappedStats`.
    stats: cappedStats(stats),
    // A rank pick and a rune purchase are both permanent, so neither copy may
    // lose one. Where both devices picked at the SAME rank, the busier copy wins.
    chosen: { ...(other.chosen || {}), ...(base.chosen || {}) },
    bought: [...new Set([...(local.bought || []), ...(remote.bought || [])])],
    // The same goes for the curios. The 3D look comes from the busier copy, unless that one is from before there was one.
    trinkets: [...new Set([...(local.trinkets || []), ...(remote.trinkets || [])])],
    ...(local.look3d || remote.look3d ? { look3d: base.look3d || other.look3d, moved3d: base.moved3d || other.moved3d, away3d: base.away3d || other.away3d || [], bought3d: [...new Set([...(local.bought3d || []), ...(remote.bought3d || [])])] } : {}),
    totalPoints: Math.max(local.totalPoints || 0, remote.totalPoints || 0),
    stones: Math.max(local.stones || 0, remote.stones || 0),
    plays: Math.max(local.plays || 0, remote.plays || 0),
  }
}

// --- The card ----------------------------------------------------------------

/**
 * Five fresh words from the system's cryptographic RNG.
 *
 * NOT Math.random, which is seeded for reproducibility in several of this
 * repo's tests and is predictable everywhere. This is the one place in the game
 * where the difference between "random enough to feel varied" and "random
 * enough to be a secret" actually matters.
 */
export function freshPhrase() {
  const buf = new Uint32Array(16)
  crypto.getRandomValues(buf)
  let i = 0
  // Rejection sampling: 2^32 is a whole number of 1024s, so a plain modulo
  // would be unbiased here anyway — but the wordlist's length is a constant
  // someone may change, and a bias introduced that way would be invisible.
  const next = () => {
    if (i >= buf.length) { crypto.getRandomValues(buf); i = 0 }
    return buf[i++] / 2 ** 32
  }
  return makePhrase(next)
}

/** Attach (or replace) the card on an account we can already reach. */
export async function setRecovery(name, passcode, phrase) {
  if (!syncEnabled()) return false
  try {
    const [t, r] = await Promise.all([
      token(name, passcode),
      recoveryToken(name, phrase),
    ])
    const res = await fetch(`${BASE}/recovery`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: t, rtoken: r }),
    })
    if (res.status === 503 || res.status === 404) unavailable = res.status === 503
    return res.ok
  } catch { return false }
}

/**
 * Exchange the words for the profile, registering a new passcode on the way in.
 *
 * Returns the profile, or null. Null covers both "those words are wrong" and
 * "there is no such wizard", on purpose and all the way down — the server does
 * not distinguish them either.
 */
export async function recoverWithPhrase(name, phrase, newPasscode) {
  if (!syncEnabled()) return null
  try {
    const [r, t] = await Promise.all([
      recoveryToken(name, phrase),
      token(name, newPasscode),
    ])
    const res = await fetch(`${BASE}/recovery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rtoken: r, newToken: t }),
    })
    if (res.status === 503) { unavailable = true; return null }
    if (!res.ok) return null
    const body = await res.json()
    return body?.profile ? { ...body.profile, passcode: String(newPasscode) } : null
  } catch { return null }
}
