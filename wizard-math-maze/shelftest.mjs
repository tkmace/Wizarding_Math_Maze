// The top shelf: growing mazes, the fog, slipping past, the locked case, and
// the newspaper. Pure node — none of this needs a browser, and all of it is
// the kind of rule that is easy to break from three files away.
import {
  genMaze, mazeRooms, nextRoomAt, fogDepth, revealFrom, findMinDoorPath,
  ROOMS_MIN, ROOMS_MAX,
} from './src/game/maze.js'
import {
  sneakCost, sneakOffer, SNEAK_MIN, SNEAK_MAX, HOLD_STEPS,
  encounterAt, holdEncounter, releaseEncounter,
} from './src/game/encounters.js'
import { trinketById, buyTrinketState, TRINKETS, worn } from './src/game/trinkets.js'
import { edition, editionDay, editionNo } from './src/game/daily.js'
import { rng } from './harness.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const rand = rng()
const player = (over = {}) => ({ name: 'Test', stones: 100, totalPoints: 0, skill: {}, stats: {}, ...over })
const hours = h => ({ stats: { playMs: h * 3600000 } })

// ── The maze grows ────────────────────────────────────────────────────────────
console.log('the maze grows, slowly, on either ladder')
check('a new wizard gets the small one', mazeRooms(player()) === ROOMS_MIN)
check('hours alone grow it', mazeRooms(player(hours(5))) > ROOMS_MIN)
check('points alone grow it', mazeRooms(player({ totalPoints: 6000 })) > ROOMS_MIN)
check('it never shrinks', (() => {
  let last = 0
  for (let p = 0; p <= 30000; p += 250) {
    const r = mazeRooms(player({ totalPoints: p }))
    if (r < last) return false
    last = r
  }
  return true
})())
check('and it stops', mazeRooms(player({ totalPoints: 9e9, ...hours(9e4) })) === ROOMS_MAX)
check('the goal it names is one she has not met',
  nextRoomAt(player(hours(5))) > 0 && mazeRooms(player({ totalPoints: nextRoomAt(player(hours(5))) })) >= mazeRooms(player(hours(5))))
check('and there is no goal at the top', nextRoomAt(player({ totalPoints: 9e9 })) === null)

// Camille's actual words: "with the same amount of gates, but more space
// between. The exit will still have the same number of points needed to get
// out." Both halves of that are load-bearing and neither is obvious from the
// code, because the door count and the gate are computed a hundred lines apart.
console.log('a bigger maze is the same maze with more corridor')
const ops = ['addition']
const sample = rooms => {
  let doors = 0, cells = 0, gate = 0, avail = 0, n = 120
  for (let i = 0; i < n; i++) {
    const m = genMaze(ops, 'apprentice', player(), {}, rooms)
    doors += m.doorTotal
    gate += m.pointsRequired
    avail += m.pointsAvailable
    cells += m.grid.length * m.grid[0].length
  }
  return { doors: doors / n, gate: gate / n, avail: avail / n, cells: cells / n }
}
const small = sample(ROOMS_MIN)
const big = sample(ROOMS_MAX)
check('the grid really is bigger', big.cells > small.cells * 1.8,
  `${small.cells} → ${big.cells} cells`)
// Averaged over enough mazes that this can be tight. The thing it guards
// against is real and was found by this test: scaling the grid without
// touching anything else took a maze from thirteen doors to eighteen, and
// carried the exit gate up with it.
check('the gates are the same in number', Math.abs(big.doors - small.doors) / small.doors < 0.08,
  `${small.doors.toFixed(1)} → ${big.doors.toFixed(1)} doors`)
check('so the points on offer are the same', Math.abs(big.avail - small.avail) / small.avail < 0.1,
  `${small.avail.toFixed(0)} → ${big.avail.toFixed(0)}`)
check('and the exit asks for the same', Math.abs(big.gate - small.gate) / small.gate < 0.1,
  `${small.gate.toFixed(0)} → ${big.gate.toFixed(0)}`)
check('every maze still has a door in it', small.doors >= 6 && big.doors >= 6)
// The invariant the two-pass placement exists to protect, checked directly:
// there must be no way from the start to the exit that answers fewer than
// three questions, at any size.
let worstRoute = 99
for (const rooms of [ROOMS_MIN, 7, 8, ROOMS_MAX]) {
  for (let i = 0; i < 30; i++) {
    const m = genMaze(ops, 'apprentice', player(), {}, rooms)
    worstRoute = Math.min(worstRoute, findMinDoorPath(m.grid).minCount)
  }
}
check('and no way out that answers fewer than three questions', worstRoute >= 3,
  `cheapest route found passes ${worstRoute}`)

// ── The fog ───────────────────────────────────────────────────────────────────
console.log('the magic map pulls the fog back')
const mapper = player({ trinkets: ['magicmap'], wearing: ['magicmap'] })
check('an ordinary wizard sees the usual distance', fogDepth(player()) === 4)
check('a map sees further', fogDepth(mapper) > fogDepth(player()))
check('owning it is not enough — it has to be worn',
  fogDepth(player({ trinkets: ['magicmap'], wearing: [] })) === fogDepth(player()))
{
  const m = genMaze(ops, 'apprentice', player(), {}, 7)
  const count = depth => {
    const seen = m.grid.map(r => r.map(() => false))
    revealFrom(seen, m.grid, 1, 1, depth)
    return seen.flat().filter(Boolean).length
  }
  check('and that really is more of the maze', count(6) > count(4), `${count(4)} → ${count(6)} cells`)
}

// ── Slipping past ─────────────────────────────────────────────────────────────
console.log('slipping past: free at novice, never dear, free in the cloak')
const TIERS = ['novice', 'apprentice', 'sorcerer', 'archmage', 'legendary']
const costs = TIERS.map(t => sneakCost(t, player(), ops))
check('free at novice, as Tom asked', costs[0] === 0)
check('it starts at two', costs[1] === SNEAK_MIN, costs.join(' '))
check('it never passes ten', Math.max(...costs) === SNEAK_MAX, costs.join(' '))
check('and it only ever goes up', costs.every((c, i) => i === 0 || c >= costs[i - 1]), costs.join(' '))
const cloaked = player({ trinkets: ['cloak'], wearing: ['cloak'] })
check('the cloak makes it free at every level',
  TIERS.every(t => sneakCost(t, cloaked, ops) === 0))
check('a cloak in the drawer does not',
  sneakCost('legendary', player({ trinkets: ['cloak'], wearing: [] }), ops) === SNEAK_MAX)
{
  const broke = sneakOffer('sorcerer', player({ stones: 0 }), ops)
  check('an empty purse cannot slip past', broke.can === false)
  check('…and is told how short it is', broke.short === broke.cost)
  const rich = sneakOffer('sorcerer', player({ stones: 500 }), ops)
  check('a full one can', rich.can === true)
  check('the cloak is announced, not just applied',
    sneakOffer('legendary', cloaked, ops).cloaked === true)
}

// The thing that makes the price mean anything: backing away is free, and it
// does not quietly become a free way through.
console.log('backing away is free, and is not a way through')
{
  // count at the maximum, so nothing new can roll and the only thing that can
  // appear is the creature being held. Otherwise this test is 16% flaky.
  const st = { count: 99, lastAt: 0 }
  const enc = { kind: 'duel', creature: { name: 'Thing' } }
  holdEncounter(st, 10, '4,5', enc)
  check('the creature is still there on the next step',
    encounterAt(st, 11, '4,5')?.held === true)
  check('but only on its own square', encounterAt(st, 11, '9,9') === null)
  check('and it wanders off after a few', encounterAt(st, 10 + HOLD_STEPS, '4,5') === null)
  holdEncounter(st, 20, '4,5', enc)
  releaseEncounter(st)
  let times = 0
  const pen = { count: 99, lastAt: 0 }
  holdEncounter(pen, 30, '1,2', enc)
  for (let s = 31; s < 60; s++) { const e = encounterAt(pen, s, '1,2'); if (e) { times++; holdEncounter(pen, s, '1,2', e) } }
  check('boxed in by it, saying no is always enough in the end', times < HOLD_STEPS, `asked ${times} more times`)
  check('dealing with it clears the way', encounterAt(st, 21, '4,5') === null)
  check('a hold can never outlast the maze', HOLD_STEPS > 0 && HOLD_STEPS <= 6)
}

// ── The locked case ───────────────────────────────────────────────────────────
console.log('the cloak stays in the case until she has earned it')
const cloak = trinketById('cloak')
check('a rich beginner still cannot have it',
  buyTrinketState(player({ stones: 9999, totalPoints: 19999 }), cloak).blocked === 'locked')
check('…and is told what it is waiting for',
  buyTrinketState(player({ stones: 9999, totalPoints: 19999 }), cloak).short === 1)
check('at twenty thousand it is for sale',
  buyTrinketState(player({ stones: 9999, totalPoints: 20000 }), cloak).can === true)
check('runes are still runes',
  buyTrinketState(player({ stones: 1, totalPoints: 20000 }), cloak).blocked === 'runes')
check('once bought it stays hers',
  buyTrinketState(player({ stones: 0, totalPoints: 0, trinkets: ['cloak'] }), cloak).own === true)
check('nothing else in the shop is locked',
  TRINKETS.filter(t => t.needs).length === 1)
check('the shelf is still in price order',
  TRINKETS.every((t, i) => i === 0 || t.cost >= TRINKETS[i - 1].cost),
  TRINKETS.map(t => t.cost).join(' '))

// ── The newspaper ─────────────────────────────────────────────────────────────
console.log('the paper prints itself, differently, every day')
{
  const reader = player({
    name: 'Camille', totalPoints: 24000, stones: 180,
    trinkets: ['cat', 'owl:snowy', 'cauldron', 'magicmap', 'daily'],
    stats: { mazesCleared: 31, doorsOpened: 190, encountersWon: 9 },
  })
  const at = d => edition(reader, new Date(2026, 0, 1 + d, 9, 30))
  check('the same day twice is the same paper',
    at(40).lead === edition(reader, new Date(2026, 0, 41, 20, 5)).lead)
  check('two readers get different papers',
    at(40).lead !== edition({ ...reader, name: 'Linden' }, new Date(2026, 0, 41, 9)).lead ||
    at(40).items[0] !== edition({ ...reader, name: 'Linden' }, new Date(2026, 0, 41, 9)).items[0])

  let repeats = 0, blanks = 0
  const leads = new Set()
  for (let d = 1; d < 365; d++) {
    const today = at(d), yesterday = at(d - 1)
    if (today.lead === yesterday.lead) repeats++
    if (today.items.some(i => yesterday.items.includes(i))) repeats++
    if (!today.lead || today.items.length < 3 || !today.weather || !today.notice) blanks++
    leads.add(today.lead)
  }
  check('no morning ever repeats the morning before', repeats === 0, `${repeats} repeats`)
  check('and no edition comes out empty', blanks === 0)
  check('a year holds plenty of front pages', leads.size >= 8, `${leads.size} distinct`)
  check('the number goes up by one a day', editionNo('2026-03-02') - editionNo('2026-03-01') === 1)
  check('the day is the reader\'s own day, not UTC',
    editionDay(new Date(2026, 5, 7, 23, 30)) === '2026-06-07')

  // The whole point of the file's long warning. A paper that counts her wrong
  // answers is a report card, and no amount of serif type fixes that.
  const year = []
  for (let d = 0; d < 365; d++) {
    const e = at(d)
    year.push(e.lead, ...e.items, e.weather, e.notice)
  }
  const text = year.join(' ').toLowerCase()
  const forbidden = ['wrong', 'incorrect', 'mistake', 'accuracy', '%', 'score', 'average',
    'improv', 'better than', 'worse', 'struggl', 'failed', 'missed']
  const found = forbidden.filter(w => text.includes(w))
  check('nothing in a year of papers measures the reader', found.length === 0, found.join(', '))

  const blank = edition({ name: 'Brand New' }, new Date(2026, 0, 2, 9))
  check('a wizard on her first morning still gets a paper',
    !!blank.lead && blank.items.length === 3)
  check('…and it does not mention things she has not got',
    !/owl|cat|toad|cauldron|cloak/i.test(blank.lead))
}

console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
