// The rules the maze view stands on. Each of these is something that would look
// like a small glitch in one corridor and is really the whole idea broken:
// sections that do not join, a camera inside a wall, an opening nobody can see.
import { launch } from './testenv.mjs'
const b = await launch()
const page = await b.newPage()
let bad = 0
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) bad++ }
const errs = []; page.on('pageerror', e => errs.push(e.message))
await page.goto('http://localhost:4241/mazesheet.html')
await page.waitForFunction(() => window.__done, { timeout: 60000 })

const r = await page.evaluate(async () => {
  const { WINGS, FACES, wallTexture, pieceAt, wingAt, TEX } = await import('/src/engine/walls.js')
  const { renderFrame, CAM_BACK } = await import('/src/engine/renderer.js')
  const { genMaze, WALL, PATH, DOOR, FACING_DELTA } = await import('/src/game/maze.js')
  const { blankProfile } = await import('/src/store/storage.js').catch(() => ({}))
  const out = {}

  // 1. The first and last columns of every section in a wing are the same.
  out.seams = []
  WINGS.forEach((w, i) => {
    const edge = p => { const { px } = wallTexture(i, p, 'golden', { left: 9 }, 1)[0]; return [px.slice(0, TEX).join(), px.slice(-TEX).join()].join('/') }
    const plain = edge('plain')
    for (const p of ['worn', ...w.pieces.map(p => p === 'portrait' ? 'portrait1' : p)]) if (edge(p) !== plain) out.seams.push(`${w.id} ${p}`)
  })

  // 2–4. Over real mazes, small and large.
  out.inWall = 0; out.repeats = 0; out.pieces = new Set(); out.dressed = 0; out.frontal = 0
  const profile = blankProfile ? blankProfile('T') : {}
  for (const rooms of [6, 9]) {
    const { grid } = genMaze(['addition'], 'apprentice', profile, {}, rooms)
    const solid = (x, y) => (grid[Math.floor(y)]?.[Math.floor(x)] ?? WALL) === WALL
    grid.forEach((line, r) => line.forEach((cell, c) => {
      if (cell === WALL) return
      for (let a = 0; a < 64; a++) {
        const t = (a / 64) * Math.PI * 2
        if (solid(c + 0.5 - Math.cos(t) * CAM_BACK, r + 0.5 - Math.sin(t) * CAM_BACK)) out.inWall++
      }
      FACING_DELTA.forEach(([dr, dc]) => {
        if ((grid[r + dr]?.[c + dc] ?? WALL) === WALL) return
        // Walking that way, and walking backwards out of it.
        for (let k = 0; k <= 10; k++) for (const s of [-1, 1])
          if (solid(c + 0.5 + dc * (k / 10 + s * CAM_BACK), r + 0.5 + dr * (k / 10 + s * CAM_BACK))) out.inWall++
      })
      const wing = wingAt(grid, r, c), here = []
      FACES.forEach(([dr, dc], f) => {
        if ((grid[r + dr]?.[c + dc] ?? WALL) !== WALL) return
        const p = pieceAt(wing, r, c, f)
        out.pieces.add(`${wing} ${p.replace(/\d$/, '')}`)
        if (r % 2 && c % 2) { out.frontal++; if (p !== 'plain' && p !== 'worn') out.dressed++ }
        if (p !== 'plain' && p !== 'worn') here.push(p.replace(/\d$/, ''))
      })
      if (new Set(here).size !== here.length) out.repeats++
    }))
  }
  out.kinds = out.pieces.size; out.share = out.dressed / out.frontal

  // 5. Stand facing a wall with a way through on both sides. Then hang a door in
  // one of them, and see how much of that side of the picture is door. (Against
  // an opening, not against a wall: closing it also moves the shadow in the
  // corner, and the first version of this passed on the shadow.)
  const W = 960, H = 538, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const look = (left, right) => {
    const grid = Array.from({ length: 7 }, () => Array(7).fill(WALL))
    grid[3][3] = grid[3][2] = PATH                     // she faces east, into a wall
    grid[2][3] = left ? DOOR : PATH; grid[4][3] = right ? DOOR : PATH
    grid[1][3] = grid[5][3] = PATH
    const s = { ...window.scene(3, 3, 0), grid, dq: {}, stones: {} }
    for (let i = 0; i < 12; i++) renderFrame(ctx, s)
    return ctx.getImageData(0, 0, W, H).data
  }
  const changed = (a, c, x0, x1) => { let n = 0, all = 0; for (let y = 0; y < H; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * W + x) * 4; all++; if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 24) n++ } return n / all }
  const shut = look(0, 0)
  out.left = changed(shut, look(1, 0), 0, W * 0.25); out.right = changed(shut, look(0, 1), W * 0.75, W)
  // 6. Facing a wall, there is floor to see. Its foot is EYE's other half down.
  out.foot = (0.42 + (0.62 * 0.48) / (0.5 + CAM_BACK))
  delete out.pieces
  return out
})

check(!errs.length, `nothing threw${errs.length ? ' — ' + errs[0] : ''}`)
check(!r.seams.length, `every section joins every other in its wing${r.seams.length ? ' — not ' + r.seams.join(', ') : ''}`)
check(r.inWall === 0, `the camera is never inside a wall, turning or walking (${r.inWall})`)
check(r.repeats === 0, `no square has the same thing on two of its walls (${r.repeats})`)
check(r.kinds >= 20, `there is something different to see (${r.kinds} of 24 sections across two mazes)`)
check(r.share > 0.6, `most of the walls she turns to face have something on them (${Math.round(r.share * 100)}%)`)
check(r.left > 0.6, `an opening on her left can be seen without turning (${Math.round(r.left * 100)}% of that quarter of the screen)`)
check(r.right > 0.6, `and on her right (${Math.round(r.right * 100)}%)`)
check(r.foot < 0.85, `a wall right in front of her stands on a floor she can see (${Math.round(r.foot * 100)}% down)`)
// ── The portraits' eyes ──
// They are drawn apart from the paintings, over eyes painted blank, so the ways
// this goes wrong are a stare with nothing in it and pupils that slide off.
await page.goto('http://localhost:4241/gazesheet.html')
await page.waitForFunction(() => window.__done, { timeout: 60000 })
const g = await page.evaluate(async () => {
  const { eyelids, sitterEyes } = await import('/src/engine/walls.js')
  const { FOV } = await import('/src/engine/raycaster.js')
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 538
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  // How much of the eyes is white, how much is pupil, and which way it leans.
  // (Not the horns or the teeth: only what is level with the eyes themselves.)
  const eyes = (k, dx) => {
    const { v, rv, u, ru } = sitterEyes(`portrait${k}`, 960 / (2 * Math.tan(FOV / 2)) / (538 * 0.62))
    const size = (538 * 0.62) / 0.92, wide = 960 / (2 * Math.tan(FOV / 2)) / 0.92
    const y = Math.round(538 * 0.42 - size * 0.52 + size * v), h = Math.round(rv * size * 0.8)
    let white = 0, ink = 0, lean = 0
    for (const at of u) {
      const x = 480 + (at - 0.5 - dx) * wide, w = ru * wide * 0.92
      const d = ctx.getImageData(Math.round(x - w), y - h, Math.round(w * 2), h * 2)
      for (let i = 0; i < d.data.length; i += 4) {
        const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]]
        if (r > 205 && g > 200 && b > 165) white++
        if (r + g + b < 95) { ink++; lean += ((i / 4) % d.width) / d.width - 0.5 }
      }
    }
    return { white, ink, lean: lean / ink }
  }
  const out = { found: 0, lean: [], blank: 0, shut: 0 }
  for (let k = 0; k < 4; k++) {
    const at = window.find(k); if (!at) continue
    out.found++
    const n = [2, 2, 3, 1][k], open = window.when(at, n, false, l => l.every(v => !v))
    for (let i = 0; i < 12; i++) window.view(ctx, at, -0.42, 3, open)
    const left = eyes(k, -0.42); window.view(ctx, at, 0.42, 3, open); const right = eyes(k, 0.42)
    out.lean.push([left.lean, right.lean])
    // Twelve seconds of standing in front of it.
    for (let t = 0; t < 12000; t += 90) { window.view(ctx, at, 0, 3, t); const e = eyes(k, 0); if (e.white > 40 && e.ink < e.white * 0.12) out.blank++; if (e.white < left.white * 0.3) out.shut++ }
  }
  // A row of twelve, for a minute: how often do most of them blink at once?
  let together = 0
  for (let t = 0; t < 60000; t += 50) { let s = 0; for (let i = 0; i < 12; i++) if (eyelids(i * 7919 + 13, 2, t, false)[0] > 0.5) s++; if (s > 6) together++ }
  out.together = together
  out.winks = { stopped: 0, passing: 0 }
  for (let t = 0; t < 60000; t += 50) for (const [k, met] of [['stopped', true], ['passing', false]]) { const l = eyelids(4242, 2, t, met); if (l[1] > 0.5 && !l[0]) out.winks[k]++ }
  return out
})
check(g.found === 4, `all four sitters hang somewhere (${g.found})`)
check(g.lean.every(([l, r]) => l < -0.02 && r > 0.02), `their eyes follow her from left to right (${g.lean.map(p => p.map(v => v.toFixed(2)).join('→')).join(', ')})`)
check(g.blank === 0, `an open eye always has something in it (${g.blank} blank stares)`)
check(g.shut > 0, 'and they do blink')
check(g.together === 0, 'but not all at once')
check(g.winks.stopped > 0 && g.winks.passing === 0, 'a wink is for somebody who stopped to look')

console.log(bad ? `${bad} FAILED` : 'all good')
await b.close()
process.exit(bad ? 1 : 0)
