// Camille's bookcase: that hiding a room never breaks a maze, and that in the
// real app a child can push it, walk in, and be paid double. Along the way, the
// creature switch, because a walk that long is a good place to not meet any.
import http from 'http'; import fs from 'fs'; import path from 'path'
import { genMaze, easeMaze, openSecret, isShelf, findMinDoorPath, WALL, DOOR, SECRET_RUNES, SECRET_PAYS } from './src/game/maze.js'
import { SENSE, buildQuestion } from './src/game/math.js'
import { creaturesOn, encounterReward } from './src/game/encounters.js'
import { takeNest, clearCoach, seedPage, rng, SEED } from './harness.mjs'
import { SHOTS, DIST, launch } from './testenv.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`   ${ok ? 'PASS' : 'FAIL'} — ${name}${extra !== undefined ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const flood = g => {
  const seen = new Set(['1,1']), q = [[1, 1]]
  while (q.length) { const [r, c] = q.shift(); for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const k = `${r + a},${c + b}`; if ((g[r + a]?.[c + b] ?? WALL) !== WALL && !seen.has(k)) { seen.add(k); q.push([r + a, c + b]) } } }
  return seen
}
const real = Math.random
Math.random = rng(SEED)
console.log('1. hiding a room does not break a maze')
const ops = new Set(['multiplication']), bad = {}
const no = what => { bad[what] = (bad[what] || 0) + 1 }
let n = 0, hidden = 0, facing = 0
for (const rooms of [6, 7, 8, 9]) for (let i = 0; i < 150; i++) {
  const p = { skill: { multiplication: 0.4 }, warm: i % 3 }
  const m = genMaze(ops, i % 2 ? SENSE : 'sorcerer', p, {}, rooms); n++
  const before = flood(m.grid)
  const cells = m.grid.flatMap((r, y) => r.map((v, x) => (v === WALL ? null : `${y},${x}`))).filter(Boolean)
  if (!m.secret) { if (before.size !== cells.length) no('unreachable'); continue }
  hidden++
  const { shelf, room } = m.secret
  if (cells.length - before.size !== 1 || before.has(room)) no('something besides the room was cut off')
  if (findMinDoorPath(m.grid).minCount < 3) no('a way out with under three doors')
  if (m.stones[room] || m.stones[shelf]) no('a stone nobody can get')
  const pays = Object.values(m.dq).filter(q => !q.secret).reduce((s, q) => s + q.basePts, 0)
  if (m.pointsRequired > pays) no('the way out needs the spellbook')
  if (m.seen[+room.split(',')[0]][+room.split(',')[1]]) no('the map gave it away')
  const o = openSecret(m), after = flood(o.grid)
  if (after.size !== cells.length + 1) no('opening it did more than open it')
  if (o.stones[shelf] !== SECRET_RUNES || m.stones[shelf] || m.grid === o.grid) no('the doorway stones')
  if (!isShelf(m, ...shelf.split(',').map(Number)) || isShelf(o, ...shelf.split(',').map(Number))) no('isShelf')
  const q = m.dq[room], plain = q.basePts / SECRET_PAYS
  if (!q.secret || q.curPts !== q.basePts || plain < 3) no('the pay')
  if (easeMaze(m, p, Object.keys(m.dq)[0]).dq[room] !== q) no('easing rewrote the spellbook')
  if (Object.values(m.dq).filter(x => x.secret).length !== 1) no('one spellbook')
}
check(`${n} mazes, ${hidden} with a room, nothing wrong with any`, !Object.keys(bad).length, JSON.stringify(bad))
check('a child who has never found one nearly always gets one', hidden / n > 0.9, `${Math.round(100 * hidden / n)}%`)
const again = Array.from({ length: 400 }, () => genMaze(ops, SENSE, { seen: { secret: true } }, {})).filter(m => m.secret).length / 400
check('and after that about every other maze', again > 0.4 && again < 0.65, `${Math.round(100 * again)}%`)
check('creatures are on unless she says otherwise', creaturesOn({}) && creaturesOn({ settings: { creatures: true } }) && !creaturesOn({ settings: { creatures: false } }))
check('and one that is beaten always leaves a rune', Array.from({ length: 50 }, () => encounterReward(20, {}).stone).every(s => s === 1))
Math.random = real

const M = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' }
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/api/profile') { r.writeHead(503); return r.end('{}') }
  const f = path.join(DIST, u.pathname === '/' ? '/index.html' : u.pathname)
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(r)
})
await new Promise(r => srv.listen(4253, r))
const b = await launch()
const page = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage()
const errs = []
page.on('pageerror', e => errs.push(e.message))
await seedPage(page)
await page.goto('http://localhost:4253/', { waitUntil: 'networkidle' })
await page.fill('input[type=text]', 'Camille'); await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: 'Begin the Journey' }).click()
await takeNest(page); await clearCoach(page)

console.log('2. the creature switch')
const sw = page.locator('button', { hasText: /Creatures on|Quiet maze/ })
check('it starts on, and says what they bring', /Creatures on.*rune/.test(await sw.innerText()), await sw.innerText())
await sw.click(); await page.waitForTimeout(200)
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('wmm.profiles.v3')).camille)
check('one tap makes it a quiet maze', /Quiet maze/.test(await sw.innerText()) && (await saved()).settings.creatures === false)
await sw.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/secret-switch.png` })
await page.locator('button', { hasText: 'Addition' }).last().scrollIntoViewIfNeeded()
await page.locator('button', { hasText: 'Enter the Maze' }).click(); await page.waitForTimeout(700)
await clearCoach(page)
check('changing nothing else on the way in', (await saved()).settings.creatures === false)

console.log('3. walking to the bookcase')
/** Where everything is, read off the component that is drawing it. */
const look = () => page.evaluate(() => {
  const el = document.querySelector('canvas'), k = Object.keys(el).find(k => k.startsWith('__reactFiber'))
  // React keeps two copies of the tree and the element may point at the old one,
  // so go up to the root and come down the copy that is on screen.
  let top = el[k]
  while (top.return) top = top.return
  const find = x => { for (; x; x = x.sibling) { if (x.memoizedProps?.maze && x.memoizedProps?.pos) return x; const y = find(x.child); if (y) return y } }
  const f = find(top.stateNode.current.child)
  const { maze, pos, runPoints, stones, doorsLeft } = f.memoizedProps
  return { grid: maze.grid, secret: maze.secret, pos, runPoints, stones, doorsLeft, dq: Object.keys(maze.dq).length, book: maze.dq[maze.secret?.room] }
})
const D = [[0, 1], [1, 0], [0, -1], [-1, 0]]
const route = (g, from, to) => {
  const prev = new Map([[from, null]]), q = [from]
  while (q.length) { const k = q.shift(); if (k === to) break; const [r, c] = k.split(',').map(Number)
    for (const [a, b] of D) { const n = `${r + a},${c + b}`; if (!prev.has(n) && ((g[r + a]?.[c + b] ?? WALL) !== WALL || n === to)) { prev.set(n, k); q.push(n) } } }
  const out = []; for (let k = to; k; k = prev.get(k)) out.unshift(k)
  return out
}
const doorText = () => page.evaluate(() => { const t = document.body.innerText.match(/(\d+)\s*([+−×÷])\s*(\d+)/); return t && [+t[1], t[2], +t[3]] })
const isDoor = () => page.locator('[title="Tap to clear"]').count()
const answer = async () => {
  const [a, o, c] = await doorText()
  for (const d of String({ '+': a + c, '−': a - c, '×': a * c, '÷': a / c }[o])) await page.keyboard.press(d)
  await page.waitForTimeout(160); await page.keyboard.press('Enter'); await page.waitForTimeout(800)
}
const s0 = await look()
check('there is one in her first maze', !!s0.secret)
let steps = 0, met = 0, s
for (; steps < 260; steps++) {
  if (await clearCoach(page)) continue
  if (await page.locator('text=SOMETHING BLOCKS THE WAY').count()) { met++; break }
  if (await isDoor()) { await answer(); continue }
  s = await look()
  const here = `${s.pos.row},${s.pos.col}`, next = route(s.grid, here, s.secret.shelf)[1]
  const [r, c] = next.split(',').map(Number), want = D.findIndex(([a, b]) => a === r - s.pos.row && b === c - s.pos.col)
  if (want !== s.pos.facing) { await page.keyboard.press((want - s.pos.facing + 4) % 4 === 3 ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(70); continue }
  if (next === s.secret.shelf) break
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(90)
}
check('and no creature on the way to it', met === 0, `${steps} moves`)
check('the books are humming', await page.locator('text=THE BOOKS ARE HUMMING').count() === 1)
check('and the door count does not give it away', s.doorsLeft === s.dq - 1)
await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/secret-1.png` })

console.log('4. in')
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500)
await page.screenshot({ path: `${SHOTS}/secret-2.png` })
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150)
check('she waits for it to go down', (await look()).pos.row === s.pos.row && (await look()).pos.col === s.pos.col)
await page.waitForTimeout(1000)
const rich = (await look()).stones
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500); await clearCoach(page)
check('three rune stones in the doorway', (await look()).stones === rich + SECRET_RUNES, `${rich} then ${(await look()).stones}`)
check('the spellbook says what it pays', await page.locator('text=DOUBLE POINTS').count() === 1)
await page.screenshot({ path: `${SHOTS}/secret-3.png` })
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(400); await clearCoach(page)
check('it opens like a door', await page.locator('text=THE SPELLBOOK').count() === 1 && await isDoor() === 1)
await page.screenshot({ path: `${SHOTS}/secret-4.png` })
await page.locator('button', { hasText: 'Step back' }).click(); await page.waitForTimeout(300)
check('she can leave it', await isDoor() === 0)
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(400)
check('and come back to it', await isDoor() === 1)
const { runPoints: was, book } = await look()
const [a, o, c] = await doorText()
// Priced at the level it was made for. She has been answering doors on the way
// here and is worth more by now, and so would the same sum be.
const single = buildQuestion(book.op, a, c, SENSE, { skill: { [book.op]: book.level } }).basePts
await answer()
const got = (await look()).runPoints - was
check('it pays double', book.basePts === single * 2 && got >= single * 2, `${a} ${o} ${c} is worth ${single}, and she got ${got}`)
const end = await look()
check('she is standing in the room', `${end.pos.row},${end.pos.col}` === end.secret.room)
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150)
await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(300)
const out = await look()
check('and can walk out again', out.pos.row === s.pos.row && out.pos.col === s.pos.col, JSON.stringify(out.pos))
check('the next one can be a surprise', (await saved()).seen.secret === true)
check('no page errors', errs.length === 0, errs.join(' | ') || undefined)
await b.close(); srv.close()
console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
