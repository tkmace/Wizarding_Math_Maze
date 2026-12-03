// Curios that come in kinds — see the Collectibles section of game/trinkets.js.
//
// The thing this is really guarding is that kinds were added WITHOUT changing
// the shape of a profile. `trinkets` is still a flat list of ids and `wearing`
// is still a flat list of ids; an owl just writes its kind into the id after a
// colon. So every assertion about old flat ids below matters as much as the new
// ones: live children's profiles are full of `['pendant','circlet']` and none
// of them has ever heard of a variant.
import {
  TRINKETS, trinketById, baseId, variantKey, ownsTrinket, ownedVariants,
  missingVariants, rollVariant, variantCost, buyTrinketState, wearList,
  wornTrinkets, ROLL_DISCOUNT,
} from './src/game/trinkets.js'
import { rng } from './harness.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const owl = TRINKETS.find(t => t.id === 'owl')
const KINDS = owl.variants.map(v => v.key)
const prof = (over = {}) => ({ stones: 500, trinkets: [], wearing: [], ...over })

console.log('an id carries its kind')
check('a plain id has no kind', baseId('cat') === 'cat' && variantKey('cat') === null)
check('a compound id splits', baseId('owl:snowy') === 'owl' && variantKey('owl:snowy') === 'snowy')
check('rubbish does not throw', baseId(null) === '' && variantKey(undefined) === null)

console.log('looking one up')
check('a kind resolves to its own name', trinketById('owl:barn').name === 'Barn Owl')
check('and keeps the curio underneath it', trinketById('owl:barn').slot === owl.slot)
check('the bare curio resolves too', trinketById('owl').name === owl.name)
// A kind that no longer exists should cost her the feather, not the owl.
check('an unknown kind falls back to the curio', trinketById('owl:dodo').name === owl.name)
check('an unknown curio is still null', trinketById('griffin') === null)
check('old flat ids are untouched', trinketById('pendant').name === 'Moonstone Pendant')

console.log('owning one, and owning which')
const one = prof({ trinkets: ['owl:snowy'] })
check('"any owl" is true', ownsTrinket(one, 'owl'))
check('"that owl" is true for the one she has', ownsTrinket(one, 'owl:snowy'))
check('…and false for one she has not', !ownsTrinket(one, 'owl:barn'))
check('collected list is right', ownedVariants(one, 'owl').join() === 'snowy')
check('missing list is the rest', missingVariants(one, 'owl').sort().join() === 'barn,screech')
check('a curio with no kinds has no kinds', ownedVariants(one, 'cat').length === 0)
check('an old flat trinket still reads as owned',
  ownsTrinket(prof({ trinkets: ['pendant'] }), 'pendant'))

console.log('the castle never sends a duplicate')
// The whole reason "surprise me" is allowed to be cheaper: it cannot waste her
// runes. A gamble that can hand a child a second copy of what she has is a tax.
const rand = rng()
const everyKind = new Set()
let duplicates = 0, nullsWhenIncomplete = 0, rolls = 0
for (let i = 0; i < 300; i++) {
  const have = KINDS.filter(() => rand() < 0.5)
  const p = prof({ trinkets: have.map(k => `owl:${k}`) })
  const got = rollVariant(p, 'owl', rand)
  if (got === null) { if (have.length !== KINDS.length) nullsWhenIncomplete++; continue }
  rolls++
  if (have.includes(got)) duplicates++
  everyKind.add(got)
}
check(`never rolls one she owns (${rolls} rolls)`, duplicates === 0, `${duplicates} duplicates`)
check('and never comes back empty while kinds remain', nullsWhenIncomplete === 0)
check('and every kind is reachable', everyKind.size === KINDS.length, [...everyKind].join())
check('a complete collection rolls nothing',
  rollVariant(prof({ trinkets: KINDS.map(k => `owl:${k}`) }), 'owl') === null)

console.log('what it costs')
check('choosing costs full price', variantCost(owl, true) === owl.cost)
check('the surprise is cheaper', variantCost(owl, false) < owl.cost)
check('and the discount is the one on the tin',
  variantCost(owl, false) === Math.round(owl.cost * ROLL_DISCOUNT))

console.log('what the shop may offer')
check('a new wizard can call one', buyTrinketState(prof(), owl, false).can === true)
check('with three still out there', buyTrinketState(prof(), owl, false).left === 3)
check('one owl in, two to go', buyTrinketState(one, owl, false).left === 2)
check('short of runes is blocked, with the gap',
  buyTrinketState(prof({ stones: 10 }), owl, false).short === variantCost(owl, false) - 10)
const all = prof({ trinkets: KINDS.map(k => `owl:${k}`) })
check('a finished collection is not for sale', buyTrinketState(all, owl, false).complete === true)
check('…and reads as owned', buyTrinketState(all, owl, false).own === true)
check('a plain curio is unaffected', buyTrinketState(prof(), trinketById('cat')).can === true)
check('…and once bought, reads as owned',
  buyTrinketState(prof({ trinkets: ['cat'] }), trinketById('cat')).own === true)

console.log('one perch, one owl')
const two = prof({ trinkets: ['owl:snowy', 'owl:barn', 'cat'], wearing: ['owl:snowy', 'cat'] })
check('putting on the barn owl takes off the snowy',
  wearList(two, 'owl:barn', true).sort().join() === 'cat,owl:barn')
check('and leaves everything else alone',
  wearList(two, 'owl:barn', true).includes('cat'))
check('taking one off removes it', !wearList(two, 'owl:snowy', false).includes('owl:snowy'))
check('wearing a plain curio still swaps nothing else',
  wearList(two, 'cat', true).sort().join() === 'cat,owl:snowy')

console.log('and the figure only draws what she owns')
check('a worn kind she owns is drawn',
  wornTrinkets(two).includes('owl:snowy'))
check('a worn kind she does NOT own is not',
  !wornTrinkets(prof({ trinkets: [], wearing: ['owl:barn'] })).length)
check('an old profile still draws its flat trinkets',
  wornTrinkets(prof({ trinkets: ['pendant'], wearing: ['pendant'] })).join() === 'pendant')

console.log('the shelf is still in price order')
const costs = TRINKETS.map(t => t.cost)
check('increasing, as Camille asked', costs.every((c, i) => i === 0 || c >= costs[i - 1]),
  costs.join(' '))

console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
