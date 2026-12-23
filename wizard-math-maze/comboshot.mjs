// Curios worn together: a sheet to look at, and a table of who lands on whom.
// Needs `npx vite --port 4241`. A shot, not a test: some overlaps are wanted
// (the rat and the toad share a shoulder), so there is no number to assert.
import { SHOTS, launch } from './testenv.mjs'
const b = await launch()
const page = await b.newPage({ viewport: { width: 1390, height: 1100 }, deviceScaleFactor: 2 })
const errs = []; page.on('pageerror', e => errs.push(e.message))
await page.goto('http://localhost:4241/combosheet.html', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__done, { timeout: 15000 })
await page.screenshot({ path: `${SHOTS}/combos-${process.argv[2] || '1'}.png`, fullPage: true })
for (const r of await page.evaluate(() => window.overlaps())) {
  if (Math.max(r.ofA, r.ofB) >= 10) console.log(`${r.a.padEnd(16)} ${String(r.ofA).padStart(3)}%   ${r.b.padEnd(16)} ${String(r.ofB).padStart(3)}%`)
}
console.log('errors:', errs.length ? errs.join('|') : 'none')
await b.close()
