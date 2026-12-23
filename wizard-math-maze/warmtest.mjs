// Easier where it was too hard, gentle after a break, and a Wizard's Sense that
// only believes what it has actually seen.
//
// The children in here are made up, but the shapes are real: one who answers
// correctly and very slowly, and one who is quick at sums far below her level.
// Both used to be carried to the top of the game.
import { genQ, SENSE, TIERS, blankSkill, factInDifficulty, senseTier } from './src/game/math.js'
import { recordAnswer, nextQuestion } from './src/game/curriculum.js'
import { genMaze, easeMaze } from './src/game/maze.js'
import { warmUp, settledSkill, warmth, gentler, WARM_MAZES } from './src/game/warmup.js'
import { migrate, blankProfile } from './src/store/storage.js'
import { duelIsTimed } from './src/game/encounters.js'
import { rng, SEED } from './harness.mjs'

Math.random = rng(SEED)
let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra !== undefined ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length
const draw = (op, dk, n = 3000) => Array.from({ length: n }, () => genQ([op], dk, {}))
const size = q => Math.max(q.a, q.ans)
const fact = (n, right, bestMs) => ({ n, right, wrong: n - right, box: 0, due: 0, bestMs })

console.log('the easy end is easier')
check('novice times stays at 15 or under', Math.max(...draw('multiplication', 'novice').map(size)) === 15)
check('and is still never times one', draw('multiplication', 'novice').every(q => q.a > 1 && q.b > 1))
check('novice sharing stays at 12 or under', Math.max(...draw('division', 'novice').map(size)) === 12)
check('apprentice stays at 24 or under, both ways round',
  ['multiplication', 'division'].every(op => Math.max(...draw(op, 'apprentice').map(size)) === 24))
check('the big factor comes first as often as second', (() => {
  const q = draw('multiplication', 'apprentice').filter(q => q.a !== q.b)
  return Math.abs(q.filter(x => x.a > x.b).length / q.length - 0.5) < 0.05 })())
check('addition is untouched', Math.max(...draw('addition', 'novice').map(q => Math.max(q.a, q.b))) === 8)
check('every sum the maze can ask may also come back for review',
  ['multiplication', 'division'].every(op => TIERS.every(t =>
    draw(op, t.key, 400).every(q => factInDifficulty(op, q.a, q.b, t.key, {})))))

console.log('the adaptive level believes only what it has seen')
const sit = (dk, ms, n = 200, skill = {}) => {
  let p = { skill: { ...blankSkill(), ...skill }, opPlays: {}, facts: {}, plays: 0 }
  for (let i = 0; i < n; i++) {
    const r = recordAnswer(p, nextQuestion(p, ['multiplication'], dk), true, ms)
    p = { ...p, skill: r.skill, opPlays: r.opPlays, facts: r.facts, plays: r.plays }
  }
  return p.skill.multiplication
}
check('200 quick Apprentice sums do not make her Legendary', sit('apprentice', 1500) <= 0.31, sit('apprentice', 1500).toFixed(2))
check('nor pull down a wizard already above it', sit('apprentice', 1500, 50, { multiplication: 0.7 }) >= 0.7)
check('quick answers on the adaptive setting still climb', sit(SENSE, 2000, 60) > 0.6, sit(SENSE, 2000, 60).toFixed(2))
const slow = sit(SENSE, 90000, 30), steady = sit(SENSE, 9000, 30)
check('a minute and a half a sum barely climbs', slow < 0.3, slow.toFixed(2))
check('but slow and right never goes DOWN', slow > blankSkill().multiplication)
check('and taking a little while is no different from before', steady > 0.45, steady.toFixed(2))

console.log('the levels already written down are put right, once')
const old = {
  name: 'A', plays: 293, skill: { addition: 0.2, subtraction: 0.1, multiplication: 1, division: 0.05 },
  facts: { 'mul:2_3': fact(9, 9, 3400), 'mul:2_4': fact(6, 6, 3000), 'mul:3_4': fact(6, 6, 4900), 'mul:2_2': fact(6, 5, 5000),
    'mul:4_6': fact(2, 2, 111000), 'mul:6_6': fact(4, 3, 60000), 'mul:13_15': fact(2, 0, null) },
}
const put = settledSkill(old)
check('someone who knows her small tables is given small tables',
  senseTier(put.multiplication, 'multiplication').ranges.mul[1] <= 6, put.multiplication.toFixed(2))
check('it never lifts a level', put.addition === 0.2 && put.division === 0.05)
const strong = { ...old, facts: Object.fromEntries([[7, 8], [9, 9], [8, 12], [11, 12], [9, 12], [12, 12]].map(([a, b]) => [`mul:${a}_${b}`, fact(4, 4, 4000)])) }
check('a child who really knows her twelves keeps them', settledSkill(strong).multiplication >= 0.7, settledSkill(strong).multiplication.toFixed(2))
check('too few answers to judge, so left alone', settledSkill({ ...old, facts: { 'mul:2_2': fact(3, 3, 900) } }).multiplication === 1)
const m1 = migrate({ ...old, passcode: '1' })
check('loading an old wizard does not claim she is settled', m1.settled === false)
const up = warmUp(m1, null)
check('the way in settles her and owes her a gentle start', up.settled && up.warm === WARM_MAZES)
check('and does it only once', warmUp({ ...up, warm: 0, skill: old.skill }, null).skill.multiplication === 1)
check('a brand new wizard is not warmed up from anything', warmUp(blankProfile('N', '1'), null).warm === 0)

console.log('a break earns a gentle start; a night does not')
const now = { ...up, warm: 0 }
check('one day away', warmUp(now, { days: 1 }).warm === 0)
check('five days away', warmUp(now, { days: 5 }).warm === WARM_MAZES)
check('the first door is easiest and the last is hers', warmth(2, 0) === 0.4 && warmth(2, 1) === 1)
check('the second maze starts nearer her level', warmth(1, 0) > warmth(2, 0) && warmth(1, 0) < 1)
check('a third is an ordinary maze', warmth(0, 0) === 1)

const ops = new Set(['multiplication'])
for (const [dk, lv] of [[SENSE, 0.6], ['sorcerer', 0.5]]) {
  const p = { ...now, warm: 2, facts: { 'mul:9_9': fact(5, 0, null) }, skill: { ...blankSkill(), multiplication: 0.6 } }
  const mazes = Array.from({ length: 120 }, () => genMaze(ops, dk, p, {}))
  const byLevel = mazes.map(m => Object.values(m.dq).sort((a, b) => a.level - b.level))
  const near = mean(byLevel.flatMap(d => d.slice(0, 3)).map(size)), far = mean(byLevel.flatMap(d => d.slice(-3)).map(size))
  check(`${dk}: it starts low and grows`, near < far * 0.6, `${near.toFixed(1)} then ${far.toFixed(1)}`)
  check(`${dk}: and ends at her level, not past it`, byLevel.every(d => Math.abs(d.at(-1).level - lv) < 1e-9))
  check(`${dk}: nobody is greeted with the sum she keeps missing`, mazes.every(m => Object.values(m.dq).every(q => !q.review)))
  check(`${dk}: the way out can always be paid for`, mazes.every(m => m.pointsRequired <= m.pointsAvailable))
}
const q0 = genQ(['multiplication'], gentler(SENSE, { skill: { multiplication: 0.8 } }, 0.4).diff, gentler(SENSE, { skill: { multiplication: 0.8 } }, 0.4).profile)
const r0 = recordAnswer({ skill: { ...blankSkill(), multiplication: 0.8 } }, q0, true, 1000)
check('a warm-up answer is not proof she is ready for more', r0.skill.multiplication === 0.8)
const vet = { skill: { ...blankSkill(), multiplication: 0.5 }, opPlays: { multiplication: 400 } }
const g = gentler('apprentice', vet, warmth(2, 0.25))
check('and a creature she meets then does not race her',
  duelIsTimed('apprentice', vet, ops) && !duelIsTimed(g.diff, g.profile, ops))

console.log('being stuck changes the maze she is in')
let harder = 0, stranded = 0, touched = 0, easier = 0, total = 0
for (let i = 0; i < 200; i++) {
  const p = { ...now, warm: 0, facts: {}, skill: { ...blankSkill(), multiplication: 0.6 } }
  const m = genMaze(ops, i % 2 ? SENSE : 'sorcerer', p, {})
  const [k, read] = Object.keys(m.dq)
  m.openedAt = { [k]: 1, [read]: 1 }
  const e = easeMaze(m, p, k)
  if (e.dq[k] !== m.dq[k] || e.dq[read] !== m.dq[read]) touched++
  for (const d of Object.keys(m.dq)) { total++; if (size(e.dq[d]) > size(m.dq[d])) harder++; if (size(e.dq[d]) < size(m.dq[d])) easier++ }
  const pays = Object.values(e.dq).reduce((s, q) => s + q.basePts, 0)
  if (e.pointsRequired > m.pointsRequired || e.pointsRequired > pays) stranded++
  if (easeMaze(e, p, k) !== e) touched++
}
check('no door ever gets harder', harder === 0)
check('a good share get easier', easier / total > 0.4, `${Math.round(100 * easier / total)}%`)
check('a sum she has already read never changes, and one door eases once', touched === 0)
check('the way out is never further off, and can be paid for', stranded === 0)

console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
