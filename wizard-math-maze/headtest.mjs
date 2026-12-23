// Every wizard, at every hair length, from both sides, with and without curios.
//
// Written after Kestrel turned out to have no hair and no hat at any length but
// her own. Drawing her threw, the throw happened inside an animation frame, and
// nothing in the suite had ever asked for that pair. There are only forty-eight
// of them, so this asks for all of them.
//
// The second half is about the maze. She spends the whole game with her back to
// us, and for months nothing she bought showed there. What must show from behind
// is listed here by hand, so a new curio has to be put on one side or the other.
import { launch } from './testenv.mjs'

const b = await launch()
const page = await b.newPage()
let bad = 0
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) bad++ }

await page.goto('http://localhost:4241/combosheet.html')
await page.waitForFunction(() => window.__done, { timeout: 20000 })

const r = await page.evaluate(async () => {
  const { drawWizard } = await import('/src/engine/wizardSprite.js')
  const { WIZARDS, lookFor } = await import('/src/game/wizards.js')
  const { TRINKETS } = await import('/src/game/trinkets.js')
  const { formById } = await import('/src/game/skins.js')
  const ids = TRINKETS.map(t => t.variants ? `${t.id}:${t.variants[0].key}` : t.id)
  const S = 400, H = 360, cv = document.createElement('canvas')
  cv.width = cv.height = S
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const draw = (wizard, len, view, trinkets, form = 'apprentice') => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'
    ctx.clearRect(0, 0, S, S)
    const appearance = { hairStyle: len }
    drawWizard(ctx, { x: S / 2, yBase: S * 0.96, h: H, form: formById(form), t: 5000, moving: false,
      view, appearance, face: lookFor({ wizard, appearance }), trinkets })
    return ctx.getImageData(0, 0, S, S).data
  }
  const differ = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) + Math.abs(a[i + 3] - c[i + 3]) > 60) n++; return n }

  const threw = [], same = []
  for (const w of WIZARDS) for (const view of ['front', 'back']) {
    const seen = []
    for (let len = 0; len < 4; len++) {
      for (const worn of [[], ids]) {
        try { const px = draw(w.id, len, view, worn); if (!worn.length) seen.push(px) }
        catch (e) { threw.push(`${w.id} length ${len} ${view}: ${e.message}`) }
      }
    }
    // Shortest against longest. Rook is cropped, and from behind stays cropped.
    if (seen.length === 4 && !(w.id === 'rook' && view === 'back') && differ(seen[0], seen[3]) < 60) same.push(`${w.id} ${view}`)
  }
  const bare = draw('rook', 1, 'back', [])
  const shows = {}
  for (const id of ids) shows[id.split(':')[0]] = differ(bare, draw('rook', 1, 'back', [id]))
  const backs = WIZARDS.map(w => draw(w.id, 2, 'back', []))
  let closest = Infinity
  backs.forEach((a, i) => backs.slice(i + 1).forEach(c => { closest = Math.min(closest, differ(a, c)) }))
  return { threw, same, shows, closest }
})

check(!r.threw.length, `all 6 wizards draw at all 4 lengths, front and back${r.threw.length ? ' — ' + r.threw.slice(0, 3).join('; ') : ''}`)
check(!r.same.length, `changing the length changes the picture${r.same.length ? ' — not for ' + r.same.join(', ') : ''}`)
check(r.closest > 400, `no two wizards look alike from behind (closest pair differ by ${r.closest} px)`)

// On her front, so honestly out of sight.
const HIDDEN = ['spectacles', 'pendant', 'cauldron']
for (const [id, n] of Object.entries(r.shows)) {
  if (HIDDEN.includes(id)) check(n === 0, `${id} is on her front, and does not show through her`)
  else check(n >= 12, `${id} shows in the maze (${n} px)`)
}
console.log(bad ? `${bad} FAILED` : 'all good')
await b.close()
process.exit(bad ? 1 : 0)
