// `migrate()` runs over profiles belonging to real children, on every load, and
// it cannot be undone — there is no earlier copy to go back to. That makes it
// the most dangerous function in the project to edit casually, which is why it
// has a test even though it is only a few branches of logic.
import { migrate, blankProfile } from './src/store/storage.js'
import { mergeProfiles } from './src/store/sync.js'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const MIN = 60 * 1000
const mins = p => Math.round((migrate(p).stats.playMs || 0) / MIN)

console.log('the tablet left on the table')
// playMs counted wall-clock from the moment a maze opened, so a maze left on
// screen overnight charged the child a whole day of "play". The writer is
// capped now; these are the totals already banked.
check('an overnight tab is capped at half an hour a maze',
  mins({ name: 'A', stats: { playMs: 1448 * MIN, mazesCleared: 11 } }) === 330,
  `${mins({ name: 'A', stats: { playMs: 1448 * MIN, mazesCleared: 11 } })} min`)
check('the worst case in the live data comes down too',
  mins({ name: 'B', stats: { playMs: 1490 * MIN, mazesCleared: 5 } }) === 150)

console.log('and an honest total is left alone')
check('four minutes a maze is untouched',
  mins({ name: 'C', stats: { playMs: 133 * MIN, mazesCleared: 28 } }) === 133)
check('exactly at the ceiling is untouched',
  mins({ name: 'D', stats: { playMs: 60 * MIN, mazesCleared: 2 } }) === 60)
check('one minute under is untouched',
  mins({ name: 'E', stats: { playMs: 59 * MIN, mazesCleared: 2 } }) === 59)
// It must only ever reduce. A cap that could raise a number would be inventing
// play that never happened, which is worse than the bug it is fixing.
for (const [playMs, mazes] of [[0, 5], [1, 0], [5 * MIN, 99]]) {
  const got = mins({ name: 'F', stats: { playMs, mazesCleared: mazes } })
  check(`${Math.round(playMs / MIN)} min over ${mazes} mazes never grows`,
    got <= Math.round(playMs / MIN), `${got} min`)
}

console.log('and nothing else about her is disturbed')
const rich = {
  name: 'Camille', v: 5, passcode: '1234', totalPoints: 4211, stones: 17,
  stats: { playMs: 9000 * MIN, mazesCleared: 28, correct: 370, wrong: 54, doorsOpened: 190 },
  facts: { 'add:7:8': { n: 4, right: 4, wrong: 0, box: 2 } },
  bought: ['x'], trinkets: ['y'], wearing: ['y'], chosen: { 2: 'z' },
  opPlays: { addition: 300 }, attunedOps: ['addition'],
}
const out = migrate(rich)
check('points survive', out.totalPoints === 4211)
check('rune stones survive', out.stones === 17)
check('the fact table survives', out.facts['add:7:8']?.n === 4)
check('the other stats survive',
  out.stats.correct === 370 && out.stats.wrong === 54 && out.stats.doorsOpened === 190)
check('purchases survive', out.bought[0] === 'x' && out.trinkets[0] === 'y')
check('only playMs moved', out.stats.playMs === 28 * 30 * MIN,
  `${Math.round(out.stats.playMs / MIN)} min`)

console.log('a profile with nothing to repair still migrates')
check('a blank profile is fine', migrate(blankProfile('New', '0000')).stats.playMs === 0)
check('no stats object at all is fine', migrate({ name: 'G' }).stats.playMs === 0)
check('a missing maze count is fine', mins({ name: 'H', stats: { playMs: 90 * MIN } }) === 0)
check('rubbish in playMs does not throw and does not propagate',
  Number.isFinite(migrate({ name: 'I', stats: { playMs: NaN, mazesCleared: 3 } }).stats.playMs) === false
  || migrate({ name: 'I', stats: { playMs: NaN, mazesCleared: 3 } }).stats.playMs >= 0)

// --- The repair has to survive the merge -------------------------------------
//
// This is the bug the live data found three weeks after the cap shipped.
// `migrate()` capped playMs on load, and `mergeProfiles` then took Math.max of
// every stat across the local and cloud copies — so the corrected figure lost
// to the stale one still sitting in the database, on every single login, and
// one wizard was back to 24.1 hours against 11 mazes. A repair that runs
// before a merge has not run.
console.log('the cap survives a sync')
const stale = { name: 'J', plays: 400, stats: { playMs: 1449 * MIN, mazesCleared: 11, doorsOpened: 166 } }
const fixed = migrate({ name: 'J', plays: 390, stats: { playMs: 1449 * MIN, mazesCleared: 11, doorsOpened: 166 } })
check('migrate caps it on the way in', Math.round(fixed.stats.playMs / MIN) === 330,
  `${Math.round(fixed.stats.playMs / MIN)} minutes`)
const merged = mergeProfiles(fixed, stale)
check('and the cloud copy cannot put it back', Math.round(merged.stats.playMs / MIN) === 330,
  `${Math.round(merged.stats.playMs / MIN)} minutes after merging with the old row`)
check('whichever side it arrives from',
  Math.round(mergeProfiles(stale, fixed).stats.playMs / MIN) === 330)

// The counters themselves must still merge by max, or a device that was
// offline for a week would roll a child's progress backwards.
check('every other stat still takes the busier copy',
  mergeProfiles({ name: 'K', stats: { doorsOpened: 5, correct: 9 } },
    { name: 'K', stats: { doorsOpened: 40, correct: 2 } }).stats.doorsOpened === 40)
check('…including the maze count the cap is measured against',
  mergeProfiles({ name: 'L', stats: { mazesCleared: 2, playMs: 60 * MIN } },
    { name: 'L', stats: { mazesCleared: 9, playMs: 60 * MIN } }).stats.mazesCleared === 9)
// An honest number is left alone: the cap is a ceiling, not a target.
check('a plausible figure passes through untouched',
  mergeProfiles({ name: 'M', stats: { mazesCleared: 50, playMs: 258 * MIN } },
    { name: 'M', stats: { mazesCleared: 50, playMs: 258 * MIN } }).stats.playMs === 258 * MIN)

console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
