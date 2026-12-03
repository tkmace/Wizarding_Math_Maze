// Recovery phrases — the words on the card. See docs/recovery.md.
//
// Pure: no React, no crypto, no network. The derivation that turns a phrase
// into a credential lives in src/store/sync.js next to the passcode one, since
// both need WebCrypto; everything about the WORDS themselves is here, where
// `recoverytest.mjs` can reach it in plain node.
import { WORDS } from './words.js'

const WORD_SET = new Set(WORDS)

/**
 * Words per phrase.
 *
 * 1024 words is exactly ten bits each, so five words is fifty bits — about a
 * quadrillion phrases, and each guess costs an attacker a 100,000-iteration
 * PBKDF2 derivation. For comparison the four-digit passcode this backs up is
 * thirteen bits.
 *
 * Raising this to 6 is the whole change needed for sixty bits; it costs one
 * more word on the card and nothing else. Lowering it below 4 is not sensible
 * and `recoverytest.mjs` says so.
 */
export const PHRASE_WORDS = 5

/** Bits of entropy in a phrase, derived rather than asserted. */
export const phraseBits = () => PHRASE_WORDS * Math.log2(WORDS.length)

/**
 * Five words, uniformly chosen, repeats allowed.
 *
 * Repeats are allowed on purpose: forbidding them would make the phrase very
 * slightly harder to guess to reason about and very slightly weaker in fact,
 * and "otter candle otter maple frost" is no harder to write down. The odds of
 * seeing one at all are about one in a hundred.
 *
 * `rand` is injectable so the tests can seed it. In the app it is
 * `crypto.getRandomValues`, NOT Math.random — see `freshPhrase` in
 * src/store/sync.js. A phrase from a predictable generator is not a secret, and
 * this is the one place in the game where that distinction matters.
 */
export function makePhrase(rand = Math.random) {
  const out = []
  for (let i = 0; i < PHRASE_WORDS; i++) {
    out.push(WORDS[Math.min(WORDS.length - 1, Math.floor(rand() * WORDS.length))])
  }
  return out
}

/**
 * Put a typed phrase into the one form the derivation will ever see.
 *
 * A grown-up reading a card back will capitalise, double-space, add commas, and
 * on a tablet will collect a trailing space from autocorrect. All of that has
 * to normalise away or recovery fails for reasons nobody can see. What is NOT
 * forgiven is word order or spelling: order carries the entropy, and a
 * misspelling is caught by `checkPhrase` before any of this runs.
 */
export function normalisePhrase(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}

/**
 * Is this a phrase we could derive from? Returns { ok } or { ok: false, … }
 * with enough detail for the UI to say something useful — which word is wrong
 * matters a great deal when someone is reading their own handwriting.
 */
export function checkPhrase(input) {
  const words = normalisePhrase(input).split(' ').filter(Boolean)
  if (!words.length) return { ok: false, reason: 'empty' }
  if (words.length !== PHRASE_WORDS) {
    return { ok: false, reason: 'length', got: words.length, want: PHRASE_WORDS }
  }
  const unknown = words.filter(w => !WORD_SET.has(w))
  if (unknown.length) return { ok: false, reason: 'unknown', unknown }
  return { ok: true, phrase: words.join(' ') }
}

/** Is this one of the words? For as-you-type hints. */
export const isWord = w => WORD_SET.has(String(w || '').toLowerCase())

/**
 * The words that could still be meant by a partial one, for a hint under the
 * box. Capped, because a single letter matches hundreds and a wall of
 * suggestions helps nobody.
 */
export function suggest(partial, limit = 5) {
  const p = String(partial || '').toLowerCase().replace(/[^a-z]/g, '')
  if (p.length < 2) return []
  return WORDS.filter(w => w.startsWith(p)).slice(0, limit)
}
