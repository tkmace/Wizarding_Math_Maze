// The first screen says to write the name and passcode down, and saying so must
// not cost a child the button. The app draws its own keypad on a touch screen,
// so a few lines of text there are enough to push BEGIN below the fold.
//
// Looks at both first screens (a device that knows nobody, and one that does)
// at phone, tablet and computer sizes, and leaves a picture of each.
import http from 'http'; import fs from 'fs'; import path from 'path'
import { SHOTS, DIST, launch } from './testenv.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}

const M = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' }
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/api/profile') { r.writeHead(503); return r.end('{}') }
  const f = path.join(DIST, u.pathname === '/' ? '/index.html' : u.pathname)
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end() }
  r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(r)
})
await new Promise(r => srv.listen(4263, r))

// The two phones are the sizes a page really gets: a small one, and a current
// one with the browser's own bars showing.
const SIZES = [
  { name: 'phone-small', width: 375, height: 667, touch: true },
  { name: 'phone', width: 390, height: 664, touch: true },
  { name: 'phone-tall', width: 390, height: 844, touch: true },
  { name: 'tablet', width: 820, height: 1106, touch: true },
  { name: 'tablet-wide', width: 1180, height: 746, touch: true },
  { name: 'computer', width: 1440, height: 800, touch: false },
]

const b = await launch()
const errs = []
for (const s of SIZES) {
  console.log(`${s.name} ${s.width}x${s.height}`)
  const ctx = await b.newContext({
    viewport: { width: s.width, height: s.height }, deviceScaleFactor: 2,
    hasTouch: s.touch, isMobile: s.touch, reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  page.on('pageerror', e => errs.push(e.message))
  await page.goto('http://localhost:4263/', { waitUntil: 'networkidle' })

  const note = page.locator('[data-note="write-it-down"]')
  // On screen without scrolling, all of it.
  const seen = async loc => {
    await loc.waitFor({ state: 'visible', timeout: 8000 })
    await page.waitForTimeout(600)          // the entrance animation moves it
    const r = await loc.boundingBox()
    return { ok: r.y >= 0 && r.x >= 0 && r.y + r.height <= s.height && r.x + r.width <= s.width,
      at: `${Math.round(r.y)} to ${Math.round(r.y + r.height)} of ${s.height}` }
  }

  let r = await seen(note)
  check('a new player sees the reminder', r.ok, r.at)
  check('and it asks for a parent, and says there is no email',
    /parent.*write down your wizard name and passcode.*no email password recovery/i.test(await note.innerText().then(t => t.replace(/\s+/g, ' '))))
  // The keypad's own key on a touch screen, the big button otherwise.
  r = await seen(page.locator('button', { hasText: s.touch ? /^BEGIN ›$/ : /^Begin the Journey/ }))
  check('and can still reach the way in without scrolling', r.ok, r.at)
  // Where there was room for the big button as well, there still has to be.
  if (s.touch && s.height > 800) {
    r = await seen(page.locator('button', { hasText: /^Begin the Journey/ }))
    check('and the big button is all there too', r.ok, r.at)
  }
  await page.screenshot({ path: `${SHOTS}/signin-new-${s.name}.jpg`, type: 'jpeg', quality: 82 })

  await page.evaluate(() => {
    const p = (name, totalPoints) => ({ v: 4, name, passcode: '1234', totalPoints, equippedSkin: 'apprentice',
      facts: {}, stats: {}, settings: {}, createdAt: Date.now(), lastPlayed: Date.now() })
    localStorage.setItem('wmm.profiles.v3', JSON.stringify({ ada: p('Ada', 240), max: p('Max', 90) }))
    localStorage.setItem('wmm.lastPlayer', 'Ada')
  })
  await page.reload({ waitUntil: 'networkidle' })
  r = await seen(note)
  check('a returning player sees it too', r.ok, r.at)
  r = await seen(page.locator('button', { hasText: 'Ada' }))
  check('above her own wizard', r.ok, r.at)
  r = await seen(page.locator('button', { hasText: 'New Wizard' }))
  check('with the button for a new one still on screen', r.ok, r.at)
  await page.screenshot({ path: `${SHOTS}/signin-pick-${s.name}.jpg`, type: 'jpeg', quality: 82 })

  // It is said once, on the way in, and is out of the way for the passcode.
  await page.locator('button', { hasText: 'Ada' }).click()
  await page.locator('text=SECRET PASSCODE').waitFor()
  check('and it is gone once she has picked', await note.count() === 0)
  await ctx.close()
}

check('no errors on the page', errs.length === 0, errs.join(' | '))
await b.close(); srv.close()
for (const f of fs.readdirSync(SHOTS).filter(f => f.startsWith('signin-') && f.endsWith('.jpg'))) {
  const t = fs.readFileSync(path.join(SHOTS, f)).toString('base64')
  for (let i = 0; i * 8000 < t.length; i++) console.log(`PIC ${f} ${i} ${t.slice(i * 8000, (i + 1) * 8000)}`)
}
console.log(fails ? `\n${fails} FAILED` : '\nall good')
process.exitCode = fails ? 1 : 0
