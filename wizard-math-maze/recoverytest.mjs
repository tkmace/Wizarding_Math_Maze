// The words on the card. See docs/recovery.md.
//
// Most of this guards one property that has no other alarm on it: a card
// written on paper months ago must still open the castle. That makes the
// wordlist something closer to a published format than to source code — a word
// that is removed, respelled or reordered out of existence turns somebody's
// card into a dead end, silently, and only for the child who needed it.
//
// So the list is pinned by size, by shape, and by a fingerprint.
import { WORDS } from './src/game/words.js'
import {
  PHRASE_WORDS, phraseBits, makePhrase, normalisePhrase, checkPhrase, isWord, suggest,
} from './src/game/recovery.js'
import { createHash } from 'crypto'
import { rng } from './harness.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}

console.log('the wordlist is a format, not a preference')
check('exactly 1024 words', WORDS.length === 1024, String(WORDS.length))
check('which is a power of two', (WORDS.length & (WORDS.length - 1)) === 0)
check('no duplicates', new Set(WORDS).size === WORDS.length)
check('no two share their first four letters',
  new Set(WORDS.map(w => w.slice(0, 4))).size === WORDS.length)
check('three to seven lowercase letters, nothing else',
  WORDS.every(w => /^[a-z]{3,7}$/.test(w)),
  WORDS.filter(w => !/^[a-z]{3,7}$/.test(w)).slice(0, 5).join(' '))
check('sorted, so a human can find a word in it',
  WORDS.every((w, i) => i === 0 || w > WORDS[i - 1]))
check('frozen, so nothing can push to it at runtime', Object.isFrozen(WORDS))

// A fingerprint over the whole list. If this changes, every card ever written
// is suspect, and whoever changed it has to say why in the commit message.
// Updating this line to match is NOT a fix — see "Fix the right side".
const FINGERPRINT = createHash('sha256').update(WORDS.join(' ')).digest('hex').slice(0, 16)
console.log(`  (wordlist fingerprint: ${FINGERPRINT})`)
check('the list is the one the cards were written from',
  FINGERPRINT === '12cb5b1c6ecf8254', FINGERPRINT)

console.log('a phrase is worth what the document says it is')
check(`${PHRASE_WORDS} words`, PHRASE_WORDS >= 4, String(PHRASE_WORDS))
check('fifty bits', Math.round(phraseBits()) === 50, phraseBits().toFixed(1))
check('comfortably more than the passcode it backs up',
  phraseBits() > Math.log2(10000) * 2, `${phraseBits()} vs ${(Math.log2(10000)).toFixed(1)}`)

console.log('generating one')
const rand = rng()
const phrases = Array.from({ length: 400 }, () => makePhrase(rand))
check('right length', phrases.every(p => p.length === PHRASE_WORDS))
check('only real words', phrases.every(p => p.every(isWord)))
check('not the same phrase twice', new Set(phrases.map(p => p.join(' '))).size === phrases.length)
// Both ends of the list have to be reachable: an off-by-one in the index maths
// would quietly drop the last word and nothing else would notice.
//
// The threshold is the coupon-collector expectation rather than a round number
// someone liked the look of. Drawing N times from a list of K, the expected
// number of distinct words is K(1 - (1 - 1/K)^N) — about 879 of 1024 here, not
// the 900 this test first demanded. A uniform generator failing that assertion
// was the assertion being wrong, which is the whole reason to write down where
// a number came from.
const draws = phrases.flat()
const seen = new Set(draws)
const expect = WORDS.length * (1 - (1 - 1 / WORDS.length) ** draws.length)
check('draws from across the whole list', Math.abs(seen.size - expect) / expect < 0.05,
  `${seen.size} distinct in ${draws.length} draws, expected about ${expect.toFixed(0)}`)
check('a generator that always returns 0 gives the first word',
  makePhrase(() => 0)[0] === WORDS[0])
check('one that returns just under 1 gives the last',
  makePhrase(() => 0.9999999)[0] === WORDS[WORDS.length - 1])

console.log('reading a card back, in the state a card comes back in')
const card = 'otter candle ribbon maple frost'
const same = s => normalisePhrase(s) === card
check('as written', same('otter candle ribbon maple frost'))
check('shouted', same('OTTER CANDLE RIBBON MAPLE FROST'))
check('capitalised, the way a phone will', same('Otter Candle Ribbon Maple Frost'))
check('with a trailing space from autocorrect', same('otter candle ribbon maple frost '))
check('with commas, because it is a list', same('otter, candle, ribbon, maple, frost'))
check('with newlines, because it was pasted from a note',
  same('otter\ncandle\nribbon\nmaple\nfrost'))
check('double-spaced', same('otter  candle   ribbon maple frost'))
check('but NOT reordered', normalisePhrase('candle otter ribbon maple frost') !== card)

console.log('what the box says before anything is sent')
check('a good phrase passes', checkPhrase(card).ok)
check('and comes back normalised', checkPhrase(' OTTER  candle ribbon maple frost').phrase === card)
check('nothing typed yet', checkPhrase('').reason === 'empty')
check('too few words', checkPhrase('otter candle').reason === 'length')
check('too many words', checkPhrase(card + ' acorn').reason === 'length')
const bad = checkPhrase('otter candle ribbon maple frosty')
check('a misspelling is caught here, not by the server', bad.reason === 'unknown')
check('and it says which word', bad.unknown.join() === 'frosty', JSON.stringify(bad.unknown))

console.log('hints under the box')
check('two letters is enough to suggest', suggest('ot').includes('otter'))
check('one letter suggests nothing', suggest('o').length === 0)
check('a suggestion list is short', suggest('ca').length <= 5)
check('nonsense suggests nothing', suggest('zzz').length === 0)

console.log('nothing in here is a secret store')
const src = (await import('fs')).readFileSync('./src/game/recovery.js', 'utf8')
check('the pure module never touches storage or the network',
  !/localStorage|fetch\(|crypto\.subtle/.test(src))

console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
