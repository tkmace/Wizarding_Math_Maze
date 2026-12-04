// The quick-recall clock belongs to the door, not to the panel.
//
// Camille found the hole: open a door, copy the sum onto the scratch pad, step
// back out, work it out at leisure, walk in again and type the answer in two
// seconds for the quick bonus. The clock restarted every time the panel
// mounted, so "I thought about it for four minutes" scored as "I knew it".
//
// It was never only about points. `fast` drives SKILL_UP_FAST, the biggest
// step of the Wizard's Sense climb, so the exploit was quietly feeding the
// adaptive system answers she had taken minutes over — and the one thing that
// system must be able to do is believe what it measures.
//
// Both halves are asserted here, and the second one matters as much as the
// first: stepping out for a moment and coming straight back is still fast and
// must still count. A fix that simply refused the bonus on any second visit
// would pass half this file and punish a child for a mis-tap.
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
await new Promise(r => srv.listen(4247, r))

let fails = 0
const check = (n, ok, d) => { console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${n}${d ? ' :: ' + d : ''}`); if (!ok) fails++ }

const b = await launch()
const page = await b.newPage({ viewport: { width: 430, height: 950 }, deviceScaleFactor: 1 })
const errs = []; page.on('pageerror', e => errs.push(e.message))
await seedPage(page)
const rand = rng()

await page.goto('http://localhost:4247/', { waitUntil: 'networkidle' })
await page.fill('input[type=text]', 'Camille')
await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: 'Begin the Journey' }).click()
await takeNest(page)
await page.waitForSelector('text=WHAT SHALL WE PRACTICE', { timeout: 15000 })
await page.locator('button', { hasText: 'Enter the Maze' }).click()
await page.waitForTimeout(500)

const atDoor = () => page.locator('button', { hasText: 'Step back' }).count().then(n => n > 0)
const bonusShowing = () => page.locator('text=QUICK BONUS ACTIVE').count().then(n => n > 0)
const runDown = () => page.locator('text=/the quick bonus has run down/').count().then(n => n > 0)

/** Walk until a door opens. Seeded, so this is the same walk every run. */
async function walkToADoor(limit = 400) {
  for (let i = 0; i < limit; i++) {
    if (await clearCoach(page)) continue
    if (await atDoor()) return true
    if (await page.locator('text=SOMETHING BLOCKS THE WAY').count()) {
      await page.locator('button', { hasText: 'Back away' }).click().catch(() => {})
      await page.waitForTimeout(220); continue
    }
    const r = rand()
    await page.keyboard.press(r < 0.6 ? 'ArrowUp' : r < 0.8 ? 'ArrowLeft' : 'ArrowRight')
    await page.waitForTimeout(45)
  }
  return false
}

console.log('a door you have just walked into')
const found = await walkToADoor()
check('a door was reached', found)
if (!found) { console.log('1 FAILED'); await b.close(); srv.close(); process.exit(1) }
check('the quick bonus is running', await bonusShowing())
check('and nothing says it has run down', !(await runDown()))

// Out and straight back in. She fumbled the keypad, or wanted the scratch pad,
// or changed her mind twice — none of that is cheating and none of it should
// cost her the bonus.
console.log('out and straight back in')
await page.locator('button', { hasText: 'Step back' }).click()
await page.waitForTimeout(250)
check('the door closed', !(await atDoor()))
await page.keyboard.press('ArrowUp')
await page.waitForTimeout(300)
check('the same door opens again', await atDoor())
check('the quick bonus is still running', await bonusShowing(),
  'a second or two away must not cost her the bonus')

// Now the exploit itself: out, think about it for longer than the window, back
// in. The clock has been running the whole time.
console.log('out, a long think, and back in')
await page.locator('button', { hasText: 'Step back' }).click()
await page.waitForTimeout(250)
// Longer than any fastMs in the game (the slowest tier's window is 11s) plus
// a margin. This is the one place in the suite where waiting IS the test.
await page.waitForTimeout(13000)
await page.keyboard.press('ArrowUp')
await page.waitForTimeout(300)
check('the door opens again', await atDoor())
check('the quick bonus has gone', !(await bonusShowing()),
  'the clock restarted — the scratch-pad exploit is back')
check('and the door says so rather than going quiet', await runDown())
await page.screenshot({ path: path.join(SHOTS, 'clock-rundown.png') })

check('no page errors', errs.length === 0, errs.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await b.close(); srv.close()
process.exit(fails ? 1 : 0)
