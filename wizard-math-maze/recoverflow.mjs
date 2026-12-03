// Forgetting the passcode, end to end. See docs/recovery.md.
//
// The whole point of this feature is a path nobody walks until the day it
// matters, so it gets walked here instead: make a wizard, take the card, lose
// the passcode, get back in with the words, and still be the same child with
// the same progress.
//
// It runs against a FAKE API — in-memory maps standing in for the three tables
// — because there is no Postgres in this environment and the Neon driver speaks
// HTTP. That means it proves the client crypto, the two-step flow and the wire
// contract, and it does NOT prove the SQL in api/. Said plainly in the document
// too: api/schema.sql is unexercised until it is run for real, and api/verify.sql
// is what says whether it landed.
//
// The fake implements the same RULES as the real thing, not just the same
// shapes — one card per profile, an extra credential rather than a replaced
// one, 404 for both "wrong words" and "no such wizard" — so a change that
// breaks those rules fails here rather than in a child's bedroom.
import http from 'http'; import fs from 'fs'; import path from 'path'
import { takeNest, clearCoach, seedPage } from './harness.mjs'
import { SHOTS, DIST, launch } from './testenv.mjs'

let fails = 0
const check = (name, ok, extra) => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`)
  if (!ok) fails++
}

// --- the fake cloud ----------------------------------------------------------
const db = {
  profiles: new Map(),   // id -> { name, data, plays }
  auth: new Map(),       // token -> id
  recovery: new Map(),   // rtoken -> id
  puts: [],              // every profile body that came over the wire
}
let nextId = 1
const HEX = /^[0-9a-f]{64}$/
const body = req => new Promise(r => {
  let s = ''
  req.on('data', c => { s += c })
  req.on('end', () => { try { r(JSON.parse(s || '{}')) } catch { r({}) } })
})
const send = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(obj))
}

const M = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' }
const srv = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x')

  if (u.pathname === '/api/profile') {
    if (req.method === 'GET') {
      const id = db.auth.get(u.searchParams.get('token'))
      if (!id) return send(res, 404, { error: 'not found' })
      return send(res, 200, { profile: db.profiles.get(id).data })
    }
    if (req.method === 'PUT') {
      const { token, profile } = await body(req)
      if (!HEX.test(token || '')) return send(res, 400, { error: 'bad token' })
      db.puts.push(profile)
      let id = db.auth.get(token)
      if (!id) { id = `p${nextId++}`; db.profiles.set(id, { name: profile.name, data: profile, plays: profile.plays || 0 }); db.auth.set(token, id) }
      else {
        const row = db.profiles.get(id)
        // Same guard as the real one: a stale tab must not clobber a newer device.
        if ((profile.plays || 0) >= row.plays) { row.data = profile; row.plays = profile.plays || 0; row.name = profile.name }
      }
      return send(res, 200, { profile })
    }
    return send(res, 405, {})
  }

  if (u.pathname === '/api/recovery') {
    const b = await body(req)
    if (req.method === 'PUT') {
      if (!HEX.test(b.token || '') || !HEX.test(b.rtoken || '')) return send(res, 400, { error: 'bad token' })
      const id = db.auth.get(b.token)
      if (!id) return send(res, 404, { error: 'not found' })
      for (const [k, v] of db.recovery) if (v === id) db.recovery.delete(k)   // one card per profile
      db.recovery.set(b.rtoken, id)
      return send(res, 200, { ok: true })
    }
    if (req.method === 'POST') {
      if (!HEX.test(b.rtoken || '') || !HEX.test(b.newToken || '')) return send(res, 400, { error: 'bad token' })
      const id = db.recovery.get(b.rtoken)
      if (!id) return send(res, 404, { error: 'not found' })
      if (!db.auth.has(b.newToken)) db.auth.set(b.newToken, id)   // an extra way in, not a replacement
      return send(res, 200, { profile: db.profiles.get(id).data })
    }
    return send(res, 405, {})
  }

  const f = path.join(DIST, u.pathname === '/' ? '/index.html' : u.pathname)
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise(r => srv.listen(4239, r))

// --- the walk ----------------------------------------------------------------
const b = await launch()
const errs = []
const ctx = await b.newContext({ viewport: { width: 430, height: 950 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message))
await seedPage(page)
await page.goto('http://localhost:4239/', { waitUntil: 'networkidle' })

console.log('a new wizard is offered nothing at all')
await page.fill('input[type=text]', 'Nella')
await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: 'Begin the Journey' }).click()
await takeNest(page)
await clearCoach(page)
await page.waitForSelector('text=WHAT SHALL WE PRACTICE', { timeout: 15000 })

// Nothing should have interrupted her. The words are a grown-up's backstop,
// not a thing the castle insists on, so the only way to them is the button —
// and a child who never presses it is never nagged. This asserts the absence,
// because "we removed the prompt" is exactly the kind of change that quietly
// comes back as somebody's good idea.
check('nothing interrupts the castle', await page.locator('text=A grown-up moment').count() === 0)
check('and the button says what it does',
  await page.locator('button', { hasText: 'Set up recovery words' }).count() === 1)

await page.locator('button', { hasText: 'Set up recovery words' }).click()
await page.waitForSelector('text=Your recovery words', { timeout: 10000 })

// Read the words off the screen, the way a grown-up would off the card.
const words = await page.$$eval('[data-word]', els => els.map(e => e.textContent.trim()))
check('five words are shown', words.length === 5, words.join(' '))
check('the cloud took the card', db.recovery.size === 1, `${db.recovery.size} rows`)

console.log('and the secrets stay in the browser')
check('something was synced', db.puts.length > 0, `${db.puts.length} writes`)
check('no passcode ever went over the wire', db.puts.every(p => p.passcode === undefined))
check('and neither did the phrase', db.puts.every(p => p.phrase === undefined))
check('the stored profile has neither',
  [...db.profiles.values()].every(r => !r.data.passcode && !r.data.phrase))

await page.locator('button', { hasText: 'Written down ✓' }).click()
await page.waitForTimeout(400)

// Something to recover: clear a little progress so the profile is not blank.
const pointsBefore = await page.evaluate(() => {
  const all = JSON.parse(localStorage.getItem('wmm.profiles.v3') || '{}')
  const p = all['nella']
  p.totalPoints = 240
  p.stats = { ...(p.stats || {}), mazesCleared: 3 }
  all['nella'] = p
  localStorage.setItem('wmm.profiles.v3', JSON.stringify(all))
  return p.totalPoints
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(300)
// Log in once so the edited profile is pushed to the fake cloud.
await page.locator('button', { hasText: 'Nella' }).first().click()
await page.fill('input[type=password]', '1234')
await page.locator('button', { hasText: /Enter the Realm/ }).click()
await page.waitForTimeout(900)
await clearCoach(page)

console.log('she forgets the passcode, on a device that has forgotten her too')
// A new tablet, or a cleared browser. This is the case recovery exists for, and
// the case that has no wizard card to tap — so the way in has to be on the
// new-wizard screen, not only behind an existing profile.
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(500)
check('this device knows nobody', await page.locator('text=CHOOSE YOUR WIZARD').count() === 0)
const wayIn = page.locator('button', { hasText: 'played before but forgotten the passcode?' })
check('and still offers a way back', await wayIn.count() > 0)
await wayIn.click()
await page.waitForTimeout(400)

console.log('wrong words open nothing')
await page.fill('input[type=text]', 'Nella')
await page.fill('textarea', 'otter candle ribbon maple frost')
await page.locator('button', { hasText: 'Open the castle' }).click()
await page.waitForTimeout(300)
await page.fill('input[type=password]', '9876')
await page.locator('button', { hasText: 'Into the castle!' }).click()
await page.waitForTimeout(900)
check('a wrong card is refused',
  await page.locator('text=/did not open this castle/').count() > 0)

console.log('the right words do')
await page.waitForTimeout(300)
if (await page.locator('textarea').count() === 0) {
  await page.locator('button', { hasText: /forgotten the passcode/ }).first().click()
  await page.waitForTimeout(400)
}
if (await page.locator('input[type=text]').count()) await page.fill('input[type=text]', 'Nella')
await page.fill('textarea', words.join(' '))
await page.locator('button', { hasText: 'Open the castle' }).click()
await page.waitForTimeout(400)
await page.fill('input[type=password]', '9876')
await page.locator('button', { hasText: 'Into the castle!' }).click()
await page.waitForTimeout(1500)
await clearCoach(page)

// 240 points owes her a robe pick, which stands between the login and the
// castle for any recovered wizard who had earned one. Take whatever is offered.
for (let i = 0; i < 4; i++) {
  await clearCoach(page)
  if (await page.locator('text=/YOUR POINTS HAVE EARNED/').count()) {
    // Two taps: choose a robe, then confirm it. Choosing alone leaves the
    // screen exactly where it was, which is what the first version of this
    // loop did four times in a row before giving up.
    await page.locator('button').filter({ hasText: /Mage|Whisperer|Adept|Acolyte|Keeper|Warden/ }).first().click()
    await page.waitForTimeout(350)
    const confirm = page.locator('button', { hasText: /^Become the / })
    if (await confirm.count()) await confirm.first().click()
    await page.waitForTimeout(700); continue
  }
  break
}
const inCastle = await page.locator('text=/Enter the Maze/').count() > 0
check('she is in the castle', inCastle)
const restored = await page.evaluate(() => {
  const all = JSON.parse(localStorage.getItem('wmm.profiles.v3') || '{}')
  const p = all['nella'] || {}
  return { points: p.totalPoints, mazes: p.stats?.mazesCleared, passcode: p.passcode }
})
check('with her own progress', restored.points === pointsBefore,
  `${restored.points} points, ${restored.mazes} mazes`)
check('and the new passcode', restored.passcode === '9876', String(restored.passcode))

console.log('the old way in still works')
check('both credentials point at one profile', db.auth.size === 2 && new Set(db.auth.values()).size === 1,
  `${db.auth.size} credentials, ${new Set(db.auth.values()).size} profile`)
check('which is what stops a recovery making a second child',
  db.profiles.size === 1, `${db.profiles.size} profiles`)

check('no page errors', errs.length === 0, errs.join(' | '))
await page.screenshot({ path: path.join(SHOTS, 'recoverflow.png'), fullPage: true })

await b.close(); srv.close()
console.log(fails ? `${fails} FAILED` : 'all passed')
process.exit(fails ? 1 : 0)
