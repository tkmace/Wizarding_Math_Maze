// In the real app: she has been away ten days, taps the big button without
// reading anything, and gets stuck at her first door. See warmtest.mjs for the
// arithmetic; this is whether the app is wired to it.
import http from 'http'; import fs from 'fs'; import path from 'path'
import { takeNest, clearCoach, seedPage, rng } from './harness.mjs'
import { SHOTS, DIST, launch } from './testenv.mjs'
const M = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' }
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/api/profile') { r.writeHead(503); return r.end('{}') }
  const f = path.join(DIST, u.pathname === '/' ? '/index.html' : u.pathname)
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(r)
})
await new Promise(r => srv.listen(4249, r))
const b = await launch()
const page = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage()
const errs = []
page.on('pageerror', e => errs.push(e.message))
await seedPage(page)
const rand = rng()
let fails = 0
const check = (name, ok, extra) => {
  console.log(`   ${ok ? 'PASS' : 'FAIL'} — ${name}${extra !== undefined ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('wmm.profiles.v3')).wren)

await page.goto('http://localhost:4249/', { waitUntil: 'networkidle' })
await page.evaluate(() => {
  const fact = (n, right, bestMs) => ({ n, right, wrong: n - right, box: 0, due: 0, bestMs })
  localStorage.setItem('wmm.profiles.v3', JSON.stringify({ wren: {
    v: 4, name: 'Wren', passcode: '1234', totalPoints: 520, equippedSkin: 'candle',
    chosen: { 1: 'candle', 2: 'frost' }, nest: 'sea', bought: [], wizard: 'wren', stones: 3, plays: 60,
    appearance: { skin: 1, hairColor: 1, hairStyle: 2 }, attuned: true, attunedOps: ['multiplication'],
    skill: { addition: 0.3, subtraction: 0.1, multiplication: 1, division: 0.05 }, opPlays: { multiplication: 60 },
    facts: { 'mul:2_3': fact(9, 9, 3400), 'mul:3_4': fact(6, 6, 4900) },
    stats: { mazesCleared: 8, doorsOpened: 60 }, settings: { ops: ['multiplication'], diff: 'sorcerer' },
    lastPlayed: Date.now() - 10 * 86400000 } }))
  localStorage.setItem('wmm.lastPlayer', 'Wren')
})
await page.reload({ waitUntil: 'networkidle' })
await page.locator('button', { hasText: 'Wren' }).click()
await page.locator('input[type=password]').fill('1234')
await page.locator('button', { hasText: 'Enter the Realm' }).click()
await page.waitForTimeout(900)
const card = page.locator('text=tap anywhere to carry on')
check('she is welcomed back', await card.count() === 1)
if (await card.count()) await card.click()
await takeNest(page)

console.log('1. the way in')
const p0 = await saved()
check('two gentle mazes are owed', p0.warm === 2, p0.warm)
check('her stored level is put right', p0.settled === true && p0.skill.multiplication < 0.4, p0.skill.multiplication)
const go = page.locator('button', { hasText: 'Enter the Maze' })
check('the button shows what is behind it', (await go.locator('[aria-label="Multiplication"]').count()) === 1)
check('and nothing that is switched off', (await go.locator('[aria-label="Addition"]').count()) === 0)
check('nothing on the page says it is being made easier', !/easier|gentl|warm.?up/i.test(await page.locator('body').innerText()))
await page.screenshot({ path: `${SHOTS}/stuck-hub.png` })
await go.click(); await page.waitForTimeout(1200)

const gate = async () => {
  const t = await page.locator('body').innerText()
  const m = t.match(/(\d+)\s*\/\s*(\d+)/)
  return m ? +m[2] : null
}
const doorOpen = async () => await page.locator('text=/^◆ (SEALED DOOR|RUNE OF RETURN)$/').count() > 0
let i = 0
for (; i < 400; i++) {
  if (await clearCoach(page)) continue
  if (await doorOpen()) break
  if (await page.locator('text=SOMETHING BLOCKS THE WAY').count()) {
    await page.locator('button', { hasText: /back away|slip past/i }).last().click(); await page.waitForTimeout(350); continue
  }
  const r = rand()
  await page.keyboard.press(r < 0.62 ? 'ArrowUp' : r < 0.81 ? 'ArrowLeft' : 'ArrowRight')
  await page.waitForTimeout(60)
}
await clearCoach(page)
console.log('2. stuck at a door')
check('reached a door', await doorOpen(), `${i} steps`)
const g0 = await gate()
const miss = async () => {
  for (const d of '999') await page.keyboard.press(d)
  await page.keyboard.press('Enter'); await page.waitForTimeout(700)
}
await page.waitForTimeout(250)
await miss()
const g1 = await gate()
check('one miss changes nothing', g1 === g0, `${g0} then ${g1}`)
await miss()
const g2 = await gate()
check('two misses bring the way out nearer', g2 < g0, `${g0} then ${g2}`)
await miss()
check('and it does that once for this door', await gate() === g2)
await page.screenshot({ path: `${SHOTS}/stuck-door.png` })
await page.locator('button', { hasText: 'Step back' }).click(); await page.waitForTimeout(300)
check('she can still walk away', !(await doorOpen()))
check('no gentle maze is used up by leaving it', (await saved()).warm === 2)
check('no page errors', errs.length === 0, errs.join(' | ') || undefined)
await b.close(); srv.close()
console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
