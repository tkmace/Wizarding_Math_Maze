// The top shelf, as a child actually meets it: the shop with the cloak still
// locked, the shop with it unlocked, the paper, and the castle button that
// opens the paper.
//
// A shot, not a test — it produces pictures for a human to look at. The things
// it is for are the ones no assertion catches: whether a cream newspaper
// inside a violet castle looks like a newspaper or like a mistake, and whether
// "The case stays shut" reads as a promise or as a refusal.
import http from 'http'; import fs from 'fs'; import path from 'path'
import { takeNest, clearCoach } from './harness.mjs'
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
await new Promise(r => srv.listen(4236, r))

const b = await launch()
const page = await b.newPage({ viewport: { width: 430, height: 960 }, deviceScaleFactor: 2 })
const errs = []; page.on('pageerror', e => errs.push(e.message))

await page.goto('http://localhost:4236/', { waitUntil: 'networkidle' })
await page.fill('input[type=text]', 'Camille')
await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: 'Begin the Journey' }).click()
await takeNest(page)
await page.waitForSelector('text=WHAT SHALL WE PRACTICE', { timeout: 15000 })

/** Rewrite the saved profile and reload, so the app reads it the way it would any save. */
async function become(over) {
  await page.evaluate(o => {
    const KEY = 'wmm.profiles.v3'
    const all = JSON.parse(localStorage.getItem(KEY) || '{}')
    const k = Object.keys(all)[0]
    // Every rank already picked. Handing her twenty thousand points without
    // this drops the app straight into the robe chooser, which is correct
    // behaviour and not what these pictures are of.
    const chosen = {}
    for (let r = 1; r <= 8; r++) chosen[r] = 'apprentice'
    all[k] = { ...all[k], chosen, ...o, stats: { ...all[k].stats, ...(o.stats || {}) } }
    localStorage.setItem(KEY, JSON.stringify(all))
  }, over)
  await page.reload({ waitUntil: 'networkidle' })
  // A reload lands on the wizard chooser, which is the right thing for a
  // shared tablet and a nuisance here. Sign back in.
  await page.locator('button').filter({ hasText: 'Camille' }).first().click()
  await page.waitForTimeout(300)
  const code = page.locator('input[type=password]')
  if (await code.count()) {
    await code.fill('1234')
    await page.locator('button').filter({ hasText: /Enter|Begin|Continue/ }).first().click()
  }
  await page.waitForSelector('text=WHAT SHALL WE PRACTICE', { timeout: 15000 })
}

const SHELF = ['witchhat', 'rat', 'toad', 'cat', 'owl:snowy', 'earrings:hoops', 'cauldron', 'daily', 'magicmap']

// 1. Most of the shelf bought, 19,000 points: the cloak is in the case and
//    the case is shut.
await become({
  totalPoints: 19000, stones: 420, trinkets: SHELF, wearing: SHELF,
  stats: { mazesCleared: 31, doorsOpened: 190, encountersWon: 9, playMs: 5.5 * 3600000 },
})
await page.locator('button').filter({ hasText: 'RUNES' }).click()
await page.waitForSelector('text=The Curiosity Shop', { timeout: 8000 })
await page.waitForTimeout(700)
await page.screenshot({ path: `${SHOTS}/90-shop-topshelf.png`, fullPage: true })

// 2. Twenty thousand, and it opens.
await become({
  totalPoints: 20400, stones: 420, trinkets: SHELF, wearing: SHELF,
  stats: { mazesCleared: 31, doorsOpened: 190, encountersWon: 9, playMs: 5.5 * 3600000 },
})
await page.locator('button').filter({ hasText: 'RUNES' }).click()
await page.waitForSelector('text=The Curiosity Shop', { timeout: 8000 })
await page.waitForTimeout(700)
await page.screenshot({ path: `${SHOTS}/91-shop-unlocked.png`, fullPage: true })

// 3. The castle, wearing everything, and the paper it hands her.
await become({
  totalPoints: 24000, stones: 180,
  trinkets: [...SHELF, 'cloak'], wearing: [...SHELF, 'cloak'],
  stats: { mazesCleared: 31, doorsOpened: 190, encountersWon: 9, playMs: 5.5 * 3600000 },
})
await page.waitForTimeout(600)
await page.screenshot({ path: `${SHOTS}/92-hub-everything.png`, fullPage: true })
await page.locator('button', { hasText: 'Magician' }).click()
await page.waitForSelector('text=PRINTED IN THE CASTLE', { timeout: 8000 })
await page.waitForTimeout(400)
await page.screenshot({ path: `${SHOTS}/93-daily.png`, fullPage: true })

// 4. The encounter card, three ways: free at novice, priced above it, and
//    free again under the cloak. Walking into a creature is the only way to
//    see this card, so it walks.
async function meetACreature(label) {
  await page.locator('button', { hasText: 'Enter the Maze' }).click()
  await page.waitForTimeout(500)
  // The same drunkard's walk enctest2 uses, and for the same reason: an
  // encounter fires on one newly-entered square in six, so the way to see one
  // is to enter a lot of squares. Doors are backed away from rather than
  // answered — this is a picture of the creature card, not of the maths.
  for (let step = 0; step < 600; step++) {
    if (await clearCoach(page)) continue
    if (await page.locator('text=SOMETHING BLOCKS THE WAY').count()) {
      await page.waitForTimeout(600)
      await page.screenshot({ path: `${SHOTS}/${label}`, fullPage: true })
      return true
    }
    const back = page.locator('button', { hasText: 'Step back' })
    if (await back.count()) {
      await back.click({ timeout: 3000 }).catch(() => {})
      await page.waitForTimeout(130); continue
    }
    const r = Math.random()
    await page.keyboard.press(r < 0.6 ? 'ArrowUp' : r < 0.8 ? 'ArrowLeft' : 'ArrowRight')
    await page.waitForTimeout(45)
  }
  console.log('never met a creature for', label)
  return false
}

const PLAYED = { mazesCleared: 31, doorsOpened: 190, encountersWon: 9, playMs: 5.5 * 3600000 }
await become({ totalPoints: 300, stones: 40, trinkets: [], wearing: [], settings: { ops: ['addition'], diff: 'novice', showCompass: true, bigKeypad: true, sound: false } })
await meetACreature('94-encounter-novice.png')

await become({ totalPoints: 9000, stones: 40, trinkets: SHELF, wearing: SHELF, stats: PLAYED, settings: { ops: ['addition'], diff: 'archmage', showCompass: true, bigKeypad: true, sound: false } })
await meetACreature('95-encounter-priced.png')

await become({ totalPoints: 24000, stones: 40, trinkets: [...SHELF, 'cloak'], wearing: [...SHELF, 'cloak'], stats: PLAYED, settings: { ops: ['addition'], diff: 'archmage', showCompass: true, bigKeypad: true, sound: false } })
await meetACreature('96-encounter-cloaked.png')

console.log('page errors:', errs.length ? errs.join('|') : 'none')
await b.close(); srv.close()
