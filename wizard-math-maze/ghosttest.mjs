// A tap must finish where it began.
//
// Walking into a door is a press on the arrow pad, and the door opens the moment
// the finger goes DOWN. The finger is still on the glass. When it lifts, an
// iPhone sends the click to whatever is under it by then, and on a phone held
// upright the arrow sits right behind the 8: she typed 12 and was told that 812
// was wrong. Found by Tom on his own phone.
//
// Chromium does it too for a short press. The second, made-up click here is for
// the long one, which Safari sends and Chromium does not.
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
await new Promise(r => srv.listen(4251, r))
const b = await launch()
// An iPhone 13 mini, upright, with Safari's bars taken off the height. Every
// iPhone has an 8 or a 0 behind the arrow; this one has the 8.
const ctx = await b.newContext({ viewport: { width: 375, height: 628 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
const page = await ctx.newPage()
const errs = []
page.on('pageerror', e => errs.push(e.message))
await seedPage(page)
const rand = rng()
const cdp = await ctx.newCDPSession(page)
let fails = 0
const check = (name, ok, extra) => {
  console.log(`   ${ok ? 'PASS' : 'FAIL'} — ${name}${extra !== undefined ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}
await page.goto('http://localhost:4251/', { waitUntil: 'networkidle' })
await page.fill('input[type=text]', 'Camille'); await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: 'Begin the Journey' }).click()
await takeNest(page); await clearCoach(page)
await page.locator('button', { hasText: 'Enter the Maze' }).click(); await page.waitForTimeout(900)

const box = () => page.evaluate(() => document.querySelector('[title="Tap to clear"]')?.textContent.trim() ?? null)
const ready = () => page.locator('text=PRESS ▲ TO UNLOCK').count()
let i = 0
for (; i < 500; i++) {
  if (await clearCoach(page)) continue
  if (await page.locator('text=SOMETHING BLOCKS THE WAY').count()) {
    await page.locator('button', { hasText: /back away|slip past/i }).last().click(); await page.waitForTimeout(350); continue
  }
  if (await ready()) break
  const r = rand()
  await page.keyboard.press(r < 0.62 ? 'ArrowUp' : r < 0.81 ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(60)
}
check('standing at a door', await ready() === 1, `${i} steps`)

const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
/** What Safari does when the finger lifts: a click on whatever is there now. */
const lateClick = (x, y) => page.evaluate(([x, y]) => {
  const el = document.elementFromPoint(x, y)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: x, clientY: y }))
  return el.closest('button')?.textContent || el.tagName
}, [x, y])

const up = page.locator('button[aria-label="Walk forward"]')
const press = async () => {
  await up.scrollIntoViewIfNeeded()
  const r = await up.boundingBox()
  const x = r.x + r.width / 2, y = r.y + r.height * 0.3
  await touch('touchStart', x, y); await page.waitForTimeout(120)
  await touch('touchEnd', x, y); await page.waitForTimeout(30)
  return [x, y]
}
// The first door explains itself on top of the keypad. Get that said.
await press(); await page.waitForTimeout(300)
await clearCoach(page)
await page.locator('button', { hasText: 'Step back' }).tap(); await page.waitForTimeout(400)

console.log('1. the finger that opened the door')
const at = await press()
check('the door is open', await box() !== null)
const under = await lateClick(...at)
await page.waitForTimeout(80)
check('there is an 8 under it', under === '8', JSON.stringify(under))
check('its late click types nothing', await box() === '?', await box())
await page.screenshot({ path: `${SHOTS}/ghost.png` })

console.log('2. and every real tap still works')
await page.waitForTimeout(100)
const digit = n => page.locator('button', { hasText: new RegExp(`^${n}$`) })
if (await box() !== '?') await page.locator('[title="Tap to clear"]').tap()
for (const d of '812') await digit(d).tap()
check('three quick taps are three digits', await box() === '812', await box())
await page.locator('button', { hasText: '⌫' }).tap()
check('the rub-out rubs one out', await box() === '81', await box())
await page.locator('[title="Tap to clear"]').tap()
check('tapping the box clears it', await box() === '?')
await digit(4).click()
check('a mouse works', await box() === '4')
await digit(5).evaluate(el => el.click())
check('and so does a screen reader pressing a key for her', await box() === '45', await box())
check('no page errors', errs.length === 0, errs.join(' | ') || undefined)
await b.close(); srv.close()
console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
