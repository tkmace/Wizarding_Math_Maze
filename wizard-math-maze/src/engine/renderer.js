import { castRay, FOV } from './raycaster.js'
import { WALL, DOOR, END, GREAT_RUNE, cellKey } from '../game/maze.js'
import { WINGS, SPILL, FACES, wallTexture, drawWallColumn, sitterEyes, eyelids, drawEye, wingAt, pieceAt, sectionCanvas, hash } from './walls.js'
import { drawWizard } from './wizardSprite.js'
import { drawCreature } from './creatureSprite.js'

// ─── Look & feel ──────────────────────────────────────────────────────────────
const HORIZON = 0.42        // horizon above centre → more floor, reads as looking slightly down
// Vertical scale of a wall one cell tall. Lower than 1 so a wall you're pressed
// against doesn't overflow the frame — the old trick of adding a constant to the
// DISTANCE did the same job but bent every straight edge, which is what made the
// side walls kink where they met the wall ahead.
const WALL_SCALE = 0.62
const RAY_STEP = 1

/**
 * How far behind the middle of her square the camera stands.
 *
 * It used to stand in the middle, and that was the whole reason nobody could
 * tell where they were. A wall one square ahead was half a square from the lens:
 * it ran off the top and the bottom of the picture, so facing one was a sheet of
 * brick with no floor to say how near it was. And the turnings of the square she
 * was standing in were out past the edge of any sane field of view, which is why
 * they had to be written on the screen as signs.
 *
 * From back here a wall ahead stands on a floor with her in front of it, and the
 * openings either side of her are in the picture. It is a real step backwards,
 * not a number added to the distance: that was tried once, and it bent every
 * straight edge in the maze. Kept under half a square, so that whichever way she
 * turns the camera swings round inside the square and never goes into a wall.
 */
export const CAM_BACK = 0.42
// Where her feet are on the screen: on the floor, in the middle of her square.
const FEET = 0.95
const EYE = 0.52            // of a wall's height, above the horizon; the rest is below

const PAL = {
  ceilTop: '#050418', ceilHorizon: '#2a1f6a',
  fog: '11,8,38',
  gold: '#f9ca74', goldHi: '#ffeec2', goldDark: '#8a6420',
  exit: '#8affd4',
}

const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v

/** Set a clip region covering only the contiguous runs of the given columns. */
function clipColumns(ctx, cols, yTop, yBot) {
  if (!cols.length) return false
  ctx.beginPath()
  let runStart = cols[0], prevCol = cols[0]
  for (let i = 1; i <= cols.length; i++) {
    const c = cols[i]
    if (c !== prevCol + RAY_STEP) {
      ctx.rect(runStart, yTop, prevCol - runStart + RAY_STEP, yBot - yTop)
      runStart = c
    }
    prevCol = c
  }
  ctx.clip()
  return true
}

// ══════════════════════════════════════════════════════════════════════════════
//  Main frame
// ══════════════════════════════════════════════════════════════════════════════
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} s  scene: { grid, dq, stones, px, py, angle, playerRow,
 *                             playerCol, facing, time, form, appearance, face,
 *                             trinkets, nest, moving, effects }
 *
 * `px`,`py` is where SHE is. The camera is behind her: see CAM_BACK.
 */
let painted = 0

export function renderFrame(ctx, scene) {
  const s = {
    ...scene,
    her: { x: scene.px, y: scene.py },
    px: scene.px - Math.cos(scene.angle) * CAM_BACK,
    py: scene.py - Math.sin(scene.angle) * CAM_BACK,
  }
  const W = ctx.canvas.width, H = ctx.canvas.height
  const horizonY = H * HORIZON
  const { grid, dq, px, py, angle, time } = s
  const fov = s.fov || FOV

  drawSky(ctx, W, H, horizonY, time)
  drawFloor(ctx, W, H, horizonY, s, fov)

  // ── Wall pass ───────────────────────────────────────────────────────────────
  const zbuf = new Float32Array(Math.ceil(W / RAY_STEP))
  const doors = new Map()

  // Rectilinear (camera-plane) projection: screen x maps to the TANGENT of the
  // ray angle, not the angle itself.
  //
  // Stepping the angle linearly instead is a cylindrical projection, and under it
  // a straight horizontal edge in the world projects to a curve — so the top of a
  // side wall bowed, and met the top of the wall ahead at a kink instead of
  // running into the corner cleanly. Mapping through tan() is what Wolfenstein and
  // Doom did, and it keeps flat surfaces flat: a wall beside you now draws as a
  // true trapezoid whose edges continue the lines of the wall in front.
  const halfPlane = Math.tan(fov / 2)
  s.aspect = W / (2 * halfPlane) / (H * WALL_SCALE)

  // The first picture paints whatever is in it; after that, one new section a
  // frame, so turning a corner never costs more than one.
  const budget = { left: painted++ ? 1 : 99 }
  const faces = new Map()
  let face = null
  const walls = wallSheet(W, H)

  for (let x = 0; x < W; x += RAY_STEP) {
    // Through the middle of the pixel, not its edge. Aimed at the edge, the one
    // ray at the centre of the screen ran exactly into the corner of a wall
    // whenever she was half-way through a turn, and drew a dark line there.
    const cameraX = (2 * (x + 0.5)) / W - 1
    const rayAngle = angle + Math.atan(cameraX * halfPlane)
    const hit = castRay(grid, px, py, rayAngle)
    // Perpendicular distance to the camera plane — this is what makes the
    // projection linear, and removes the fish-eye bulge of raw ray length.
    const perp = hit.dist * Math.cos(rayAngle - angle)
    zbuf[x / RAY_STEP] = perp

    const wallH = (H * WALL_SCALE) / perp
    const top = horizonY - wallH * EYE

    const id = hit.mapX * 4096 + hit.mapY * 4 + hit.side * 2 + (hit.side ? hit.mapY > s.py : hit.mapX > s.px)
    if (face?.id !== id) {
      face = faces.get(id)
      if (!face) faces.set(id, face = lookAtFace(s, hit, id, budget))
      face.last = null
    }
    if (perp < face.near) face.near = perp
    drawWallSlice(walls.px, W, H, x, top, wallH, hit, perp, face)

    if (hit.hitCell === DOOR) {
      // Doors are drawn as whole shapes after this pass — text, arches and
      // gradients are impossible to draw one pixel-column at a time. What is
      // here already is the stone the doorway is cut into.
      const k = cellKey(hit.mapY, hit.mapX)
      let d = doors.get(k)
      if (!d) {
        d = { mapX: hit.mapX, mapY: hit.mapY, cols: [], minX: x, maxX: x, leftDist: perp, rightDist: perp, near: perp }
        doors.set(k, d)
      }
      d.cols.push(x)
      if (x < d.minX) { d.minX = x; d.leftDist = perp }
      if (x > d.maxX) { d.maxX = x; d.rightDist = perp }
      d.near = Math.min(d.near, perp)
    }
  }

  walls.ctx.putImageData(walls.im, 0, 0)
  ctx.drawImage(walls.cv, 0, 0)

  // ── Doors ───────────────────────────────────────────────────────────────────
  const aheadKey = s.doorAhead ? cellKey(s.doorAhead.row, s.doorAhead.col) : null
  const sorted = [...doors.values()].sort((a, b) => b.near - a.near)   // far → near
  for (const d of sorted) {
    const q = dq?.[cellKey(d.mapY, d.mapX)]
    const dis = s.effects?.find(e => e.kind === 'dissolve' && e.mapX === d.mapX && e.mapY === d.mapY)
    const fade = dis ? clamp(1 - (time - dis.start) / dis.dur, 0, 1) : 1
    drawDoor(ctx, d, W, H, horizonY, time, q, aheadKey === cellKey(d.mapY, d.mapX), fade)
  }

  drawFlames(ctx, s, W, H, horizonY, zbuf, fov, faces)
  drawShelfLight(ctx, s, W, H, horizonY, zbuf, fov, faces)
  drawGazes(ctx, s, W, H, horizonY, zbuf, fov, faces)

  // ── Sprites, far to near ────────────────────────────────────────────────────
  // Everything here is occlusion-tested against the WALLS, which is why a stone
  // behind a corner is hidden — but nothing was testing the sprites against
  // each other, and the exit was simply painted last. So a Great Rune sitting
  // in the corridor in front of the way out disappeared behind a doorway ten
  // squares further off. Splitting the stones either side of the exit's own
  // depth costs one extra pass and puts them in the right order.
  const exitZ = exitDepth(s, W, H, horizonY, fov)
  if (!s.three) drawStones(ctx, s, W, H, horizonY, zbuf, fov, exitZ, Infinity)
  drawExitGlow(ctx, s, W, H, horizonY, zbuf, s.gateMet !== false, fov)
  if (!s.three) drawStones(ctx, s, W, H, horizonY, zbuf, fov, 0, exitZ)
  if (!s.three) drawSpellbook(ctx, s, W, H, horizonY, zbuf, fov)      // in 3D it is a real book: see stage3d.js
  drawSinking(ctx, s, W, H, horizonY, fov)

  // ── The ambush ──────────────────────────────────────────────────────────────
  // Something leaping into the corridor, a beat before the pop-up takes over.
  const amb = s.effects?.find(e => e.kind === 'ambush')
  if (amb && !s.three) drawAmbush(ctx, W, H, horizonY, amb, time)

  // ── Foreground ──────────────────────────────────────────────────────────────
  drawVignette(ctx, W, H)
  if (!s.three) drawPlayerWizard(ctx, W, H, s, time)     // in 3D she is on her own canvas: see stage3d.js
}

// ─── Ceiling & floor ──────────────────────────────────────────────────────────
function drawSky(ctx, W, H, horizonY, time) {
  const ceil = ctx.createLinearGradient(0, 0, 0, horizonY)
  ceil.addColorStop(0, PAL.ceilTop)
  ceil.addColorStop(1, PAL.ceilHorizon)
  ctx.fillStyle = ceil
  ctx.fillRect(0, 0, W, horizonY)

  // A handful of twinkling ceiling stars, seeded so they hold still.
  ctx.save()
  for (let i = 0; i < 26; i++) {
    const sx = ((i * 2654435761) % 1000) / 1000 * W
    const sy = ((i * 40503) % 1000) / 1000 * horizonY * 0.85
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time / 900 + i))
    ctx.globalAlpha = tw * 0.7
    ctx.fillStyle = i % 5 === 0 ? PAL.gold : '#cfd6ff'
    ctx.fillRect(sx, sy, 1.6, 1.6)
  }
  ctx.restore()

}

// ─── The floor ────────────────────────────────────────────────────────────────
/**
 * The floor, laid square by square on the same grid as the walls.
 *
 * It was a gradient with a few level lines across it: a floor that did not move
 * when she did, so it said nothing about where she stood. Everything here is a
 * fact about the maze instead. Flags are laid four to a square; they darken
 * where they meet a wall; and a carpet runs down the middle of wherever she can
 * walk and turns off into every opening, so a way through shows on the floor
 * before it shows in the walls.
 *
 * Straight lines in the world are straight on the screen, so all of it is
 * four-cornered shapes with their corners projected. No per-pixel work.
 */
function drawFloor(ctx, W, H, horizonY, s, fov) {
  const { grid, px, py, angle, time } = s
  const cos = Math.cos(angle), sin = Math.sin(angle), half = Math.tan(fov / 2)
  const K = H * WALL_SCALE * (1 - EYE)
  const NEAR = 0.2

  ctx.fillStyle = `rgb(${PAL.fog})`
  ctx.fillRect(0, horizonY, W, H - horizonY)

  /** A flat shape on the ground, given as x,y pairs, cut off at the lens. */
  const lay = (pts, fill) => {
    const cam = []
    for (let i = 0; i < pts.length; i += 2) {
      const dx = pts[i] - px, dy = pts[i + 1] - py
      cam.push([dx * cos + dy * sin, dy * cos - dx * sin])
    }
    ctx.beginPath()
    let any = false
    const put = (z, l) => { any = true; ctx.lineTo((W / 2) * (1 + l / z / half), horizonY + K / z) }
    for (let i = 0; i < cam.length; i++) {
      const a = cam[i], b = cam[(i + 1) % cam.length]
      if (a[0] >= NEAR) put(a[0], a[1])
      if ((a[0] >= NEAR) !== (b[0] >= NEAR)) {
        const k = (NEAR - a[0]) / (b[0] - a[0])
        put(NEAR, a[1] + (b[1] - a[1]) * k)
      }
    }
    if (!any) return
    ctx.fillStyle = fill
    ctx.fill()
  }
  const rect = (x0, y0, x1, y1, fill) => lay([x0, y0, x1, y0, x1, y1, x0, y1], fill)

  // Squares in front of the lens and near enough to matter, nearest last.
  const cells = []
  const r0 = Math.floor(py), c0 = Math.floor(px)
  for (let r = Math.max(0, r0 - 9); r <= Math.min(grid.length - 1, r0 + 9); r++) {
    for (let c = Math.max(0, c0 - 9); c <= Math.min(grid[0].length - 1, c0 + 9); c++) {
      if (grid[r][c] === WALL) continue
      const dx = c + 0.5 - px, dy = r + 0.5 - py
      const z = dx * cos + dy * sin, side = Math.abs(dy * cos - dx * sin)
      if (z < -0.8 || side > (z + 1) * half + 1) continue
      cells.push({ r, c, z, wing: WINGS[wingAt(grid, r, c)], fog: clamp((z - 0.5) / 9, 0, 0.94) })
    }
  }
  cells.sort((a, b) => b.z - a.z)
  const open = (r, c) => (grid[r]?.[c] ?? WALL) !== WALL

  for (const { r, c, z, wing } of cells) {
    rect(c, r, c + 1, r + 1, wing.floor)
    if (z > 6) continue
    rect(c, r, c + 1, r + 1, 'rgba(4,2,18,0.42)')
    // The gaps between flags are the square showing through.
    const g = 0.011
    for (let i = 0; i < 4; i++) {
      const x = c + (i % 2) * 0.5, y = r + (i >> 1) * 0.5, t = hash(c, r, i) % 7
      rect(x + g, y + g, x + 0.5 - g, y + 0.5 - g, wing.floor)
      rect(x + g, y + g, x + 0.5 - g, y + 0.5 - g, t < 3 ? `rgba(255,255,255,${0.03 + t * 0.02})` : `rgba(4,2,18,${(t - 3) * 0.04})`)
    }
  }
  // All the borders first and then all the middles, so that where two pieces of
  // carpet meet there is no seam.
  for (const inner of [false, true]) {
    for (const { r, c, wing } of cells) {
      const q = inner ? 0.2 : 0.235, fill = inner ? wing.carpet : wing.edge
      const x0 = open(r, c - 1) ? 0 : 0.5 - q, x1 = open(r, c + 1) ? 1 : 0.5 + q
      const y0 = open(r - 1, c) ? 0 : 0.5 - q, y1 = open(r + 1, c) ? 1 : 0.5 + q
      rect(c + x0, r + 0.5 - q, c + x1, r + 0.5 + q, fill)
      rect(c + 0.5 - q, r + y0, c + 0.5 + q, r + y1, fill)
    }
  }
  for (const { r, c, z, fog } of cells) {
    // The dark where a floor meets a wall. More than anything else here, this
    // is what says how far away the wall beside her is.
    if (z < 7) for (const [w, a] of [[0.2, 0.2], [0.1, 0.26]]) {
      const dark = `rgba(4,2,18,${a})`
      if (!open(r - 1, c)) rect(c, r, c + 1, r + w, dark)
      if (!open(r + 1, c)) rect(c, r + 1 - w, c + 1, r + 1, dark)
      if (!open(r, c - 1)) rect(c, r, c + w, r + 1, dark)
      if (!open(r, c + 1)) rect(c + 1 - w, r, c + 1, r + 1, dark)
      // Whatever is on that wall may be throwing light.
      for (let f = 0; f < 4; f++) {
        const [dr, dc] = FACES[f]
        if (w < 0.2 || (grid[r + dr]?.[c + dc] ?? WALL) !== WALL) continue
        const piece = hangs(s, wingAt(grid, r, c), r, c, f), col = SPILL[piece]
        if (!col) continue
        const lit = piece === 'torch' ? flicker(time, c + dc, r + dr) : 0.8
        // Many thin layers, so that it fades instead of having a shape.
        for (let k = 1; k <= 7; k++) {
          const d = 0.1 + k * 0.085, wide = 0.1 + k * 0.045
          const mx = c + 0.5 + dc * 0.5, my = r + 0.5 + dr * 0.5
          lay([mx - dr * wide * 0.5, my - dc * wide * 0.5, mx + dr * wide * 0.5, my + dc * wide * 0.5,
            mx + dr * wide - dc * d, my + dc * wide - dr * d, mx - dr * wide - dc * d, my - dc * wide - dr * d],
          `rgba(${col},${0.042 * lit})`)
        }
      }
    }
    if (fog > 0.02) rect(c - 0.01, r - 0.01, c + 1.01, r + 1.01, `rgba(${PAL.fog},${fog})`)
  }

  // She carries a light: a warm pool where she is standing.
  const y = H * FEET
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.24)
  pool.addColorStop(0, 'rgba(255,214,150,0.3)')
  pool.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.save()
  ctx.translate(W / 2, y)
  ctx.scale(1, 0.36)
  ctx.fillStyle = pool
  ctx.fillRect(-W * 0.24, -W * 0.24, W * 0.48, W * 0.48)
  ctx.restore()
}

const flicker = (time, a, b) => 0.8 + 0.2 * Math.sin(time / 110 + a * 7) * Math.sin(time / 47 + b * 3)

/** What is on this face: the secret bookcase if it is here, or the usual thing. */
function hangs(s, wing, row, col, face) {
  const [dr, dc] = FACES[face]
  if (s.secret && !s.secret.open && s.secret.shelf === cellKey(row + dr, col + dc)) return 'secret'
  return pieceAt(wing, row, col, face)
}

// ─── One wall column ──────────────────────────────────────────────────────────
/** What is true of a whole wall face, worked out once a frame, not per column. */
function lookAtFace(s, hit, id, budget) {
  const { grid, px, py } = s
  const fwd = hit.side ? (hit.mapY > py ? 1 : -1) : (hit.mapX > px ? 1 : -1)
  // The open square in front of it says which wing it belongs to, so a wall
  // between two wings is papered differently on its two sides.
  const row = hit.mapY - (hit.side ? fwd : 0), col = hit.mapX - (hit.side ? 0 : fwd)
  const which = hit.side ? (fwd > 0 ? 1 : 0) : (fwd > 0 ? 3 : 2)
  const wing = wingAt(grid, clamp(row, 0, grid.length - 1), clamp(col, 0, grid[0].length - 1))
  const piece = hit.hitCell === DOOR ? 'plain' : hangs(s, wing, row, col, which)
  const own = wallTexture(wing, piece, s.nest, budget, s.aspect)
  const tex = own || wallTexture(wing, 'plain', s.nest, { left: 1 }, s.aspect)
  // wallX runs with the axis, so on two of the four faces it runs right to left.
  const flip = hit.side ? fwd > 0 : fwd < 0
  // Is there a wall coming towards us at either end? Then that end is a corner.
  const solid = d => {
    const r = hit.side ? row : row + d, c = hit.side ? col + d : col
    return (grid[r]?.[c] ?? WALL) === WALL
  }
  const lo = solid(-1), hi = solid(1)
  return {
    // `piece` is what is SHOWING, so nothing live is drawn on bare stone.
    id, tex, flip, piece: own ? piece : 'plain', near: Infinity, last: null,
    cornerL: flip ? hi : lo, cornerR: flip ? lo : hi,
    dim: hit.side ? 0.13 : 0,
    x: hit.mapX + (hit.side ? 0.5 : fwd > 0 ? 0 : 1),
    y: hit.mapY + (hit.side ? (fwd > 0 ? 0 : 1) : 0.5),
    a: hit.mapX, b: hit.mapY, vertical: !hit.side,
  }
}

/** The frame's walls, as pixels. One buffer, kept, resized with the screen. */
let sheet = null
function wallSheet(W, H) {
  if (sheet?.cv.width !== W || sheet?.cv.height !== H) {
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d'), im = ctx.createImageData(W, H)
    sheet = { cv, ctx, im, px: new Uint32Array(im.data.buffer) }
  }
  sheet.px.fill(0)
  return sheet
}

// The same colour as PAL.fog, the way round that pixels are stored.
const FOG_PX = 38 << 16 | 8 << 8 | 11

function drawWallSlice(out, W, H, x, top, wallH, hit, perp, f) {
  const u = f.flip ? 1 - hit.wallX : hit.wallX
  const span = f.last === null ? 0 : Math.abs(u - f.last)
  f.last = u
  // Distance, which way it faces, and the dark that gathers in a corner.
  let light = lightAt(perp, f)
  if (f.cornerL && u < 0.22) light *= 1 - 0.42 * (1 - u / 0.22)
  if (f.cornerR && u > 0.78) light *= 1 - 0.42 * (1 - (1 - u) / 0.22)
  drawWallColumn(out, W, H, x, top, wallH, f.tex, u, span, ((1 - light) * 256) | 0, FOG_PX)
}

/** How bright a wall is at this distance: shared by the paint and what is drawn over it. */
const lightAt = (perp, f) => (1 - clamp((perp - 0.8) / 8.5, 0, 0.9)) * (1 - f.dim)

/** The live part of a portrait: its eyes. See walls.js. */
function drawGazes(ctx, s, W, H, horizonY, zbuf, fov, faces) {
  const fog = PAL.fog.split(',').map(Number)
  for (const f of faces.values()) {
    if (!f.piece.startsWith('portrait')) continue
    const { creature, deep, u: us, v: vs, ru: rus, rv: rvs, eyes } = sitterEyes(f.piece, s.aspect)
    const u = eyes ? eyes.map(e => e.u) : us
    const way = f.flip ? -1 : 1
    const spot = across => project(s, W, H, horizonY,
      f.x + (f.vertical ? 0 : (across - 0.5) * way), f.y + (f.vertical ? (across - 0.5) * way : 0), fov)

    // Where she is as the sitter sees it: along the wall, and out from it.
    const along = (f.vertical ? s.her.y - f.y : s.her.x - f.x) * way
    const out = Math.abs(f.vertical ? s.her.x - f.x : s.her.y - f.y)
    const gx = clamp((along / (out + 0.35)) * 1.3, -1, 1)
    const gy = clamp(0.75 - Math.hypot(along, out) * 0.16, 0.1, 0.7)      // she is a good deal shorter
    const facing = f.vertical ? Math.abs(Math.cos(s.angle)) : Math.abs(Math.sin(s.angle))
    const lids = eyelids(hash(f.a, f.b, f.vertical ? 1 : 2), u.length, s.time, out < 0.75 && Math.abs(along) < 0.3 && facing > 0.96)

    u.forEach((at, i) => {
      const v = eyes ? eyes[i].v : vs, ru = eyes ? eyes[i].ru : rus, rv = eyes ? eyes[i].rv : rvs
      const p = spot(at), l = spot(at - ru), r = spot(at + ru)
      if (!p || !l || !r) return
      const rx = (r.x - l.x) / 2, ry = rv * p.size
      if (rx < 0.4) return
      const cols = []
      for (let x = Math.max(0, Math.floor(l.x)); x <= Math.min(W - 1, Math.ceil(r.x)); x++) if (p.perp < zbuf[x] + 0.12) cols.push(x)
      const light = lightAt(p.perp, f)
      const ink = hex => `rgb(${[1, 3, 5].map((k, c) => Math.round(fog[c] + (parseInt(hex.slice(k, k + 2), 16) - fog[c]) * light)).join()})`
      const y = horizonY - p.size * EYE + p.size * v
      ctx.save()
      if (clipColumns(ctx, cols, y - ry * 1.5, y + ry * 1.5)) drawEye(ctx, (l.x + r.x) / 2, y, rx, ry, gx, gy, lids[i], deep ? deep.lid : creature.body, ink, deep?.glow)
      ctx.restore()
    })
  }
}

/** The live part of the secret bookcase: light breathing round it, and motes. */
function drawShelfLight(ctx, s, W, H, horizonY, zbuf, fov, faces) {
  for (const f of faces.values()) {
    if (f.piece !== 'secret' || f.near > 7) continue
    const p = project(s, W, H, horizonY, f.x, f.y, fov)
    if (!p) continue
    const R = p.size * 0.5, y = horizonY - p.size * EYE + p.size * 0.5, cols = []
    for (let x = Math.max(0, Math.floor(p.x - R)); x <= Math.min(W - 1, Math.ceil(p.x + R)); x += RAY_STEP) {
      if (p.perp < zbuf[x] + 0.45) cols.push(x)
    }
    if (!cols.length) continue
    const dim = clamp(1.25 - p.perp / 7, 0.1, 1)
    ctx.save()
    clipColumns(ctx, cols, y - R, y + R)
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(p.x, y, 0, p.x, y, R)
    g.addColorStop(0, `rgba(255,205,110,${(0.2 + 0.1 * Math.sin(s.time / 480)) * dim})`)
    g.addColorStop(1, 'rgba(255,190,90,0)')
    ctx.fillStyle = g
    ctx.fillRect(p.x - R, y - R, R * 2, R * 2)
    ctx.fillStyle = '#ffe9a8'
    for (let i = 0; i < 7; i++) {
      const up = (s.time / 2600 + i * 0.37) % 1
      ctx.globalAlpha = Math.sin(up * Math.PI) * 0.9 * dim
      const x = p.x + Math.sin(i * 2.4 + s.time / 900) * p.size * 0.24
      ctx.beginPath(); ctx.arc(x, y + p.size * (0.36 - up * 0.74), Math.max(0.7, p.size * 0.007), 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }
}

/**
 * The bookcase going down into the floor.
 *
 * The square is already open behind it, so this is only the front, laid back
 * over the gap and let down past the floor line. She is standing square in front
 * of it, because pushing it is what started this.
 */
function drawSinking(ctx, s, W, H, horizonY, fov) {
  const e = s.effects?.find(x => x.kind === 'sink')
  if (!e) return
  const f = e.facing, east = f === 0, south = f === 1, west = f === 2
  const x = e.mapX + (east ? 0 : west ? 1 : 0.5), y = e.mapY + (south ? 0 : f === 3 ? 1 : 0.5)
  const p = project(s, W, H, horizonY, x, y, fov)
  if (!p) return
  const t = clamp((s.time - e.start) / e.dur, 0, 1), down = t * t * (3 - 2 * t)
  const row = e.mapY - (south ? 1 : f === 3 ? -1 : 0), col = e.mapX - (east ? 1 : west ? -1 : 0)
  const sizes = wallTexture(wingAt(s.grid, row, col), 'secret', s.nest, { left: 1 }, s.aspect)
  const cv = sizes.canvas || (sizes.canvas = sectionCanvas(sizes))
  const h = p.size, w = p.size * s.aspect, top = horizonY - h * EYE
  const shake = t > 0 && t < 1 ? Math.sin(s.time / 23) * p.size * 0.004 : 0
  ctx.save()
  ctx.beginPath(); ctx.rect(p.x - w / 2, top, w, h); ctx.clip()
  ctx.drawImage(cv, p.x - w / 2 + shake, top + h * down, w, h)
  ctx.fillStyle = `rgba(${PAL.fog},${clamp(1 - lightAt(p.perp, { dim: 0 }), 0, 1)})`
  ctx.fillRect(p.x - w / 2, top + h * down, w, h)
  // Dust along the floor where it goes in.
  for (let i = 0; i < 12; i++) {
    const k = (i * 0.618) % 1, puff = (s.time / 500 + k) % 1
    ctx.fillStyle = `rgba(255,232,190,${0.3 * (1 - puff) * (1 - t)})`
    ctx.beginPath(); ctx.arc(p.x + (k - 0.5) * w, top + h - puff * h * 0.08, h * (0.012 + puff * 0.03), 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/** The spellbook: open, hanging in the air in the middle of its room. */
function drawSpellbook(ctx, s, W, H, horizonY, zbuf, fov) {
  if (!s.secret?.open || !s.dq?.[s.secret.room]) return
  const [r, c] = s.secret.room.split(',').map(Number)
  const p = project(s, W, H, horizonY, c + 0.5, r + 0.5, fov)
  if (!p) return
  const gone = s.effects?.find(e => e.kind === 'dissolve' && e.mapX === c && e.mapY === r)
  const k = gone ? clamp((s.time - gone.start) / gone.dur, 0, 1) : 0
  const sz = p.size * 0.2 * (1 + k * 0.6), R = sz * 2.6
  const y = horizonY + p.size * (0.1 - k * 0.2) + Math.sin(s.time / 620) * p.size * 0.018
  const cols = []
  for (let x = Math.max(0, Math.floor(p.x - R)); x <= Math.min(W - 1, Math.ceil(p.x + R)); x += RAY_STEP) if (p.perp < zbuf[x]) cols.push(x)
  if (!cols.length) return
  ctx.save()
  clipColumns(ctx, cols, y - R * 1.4, y + R * 1.4)
  ctx.globalAlpha = 1 - k
  const g = ctx.createRadialGradient(p.x, y, 0, p.x, y, R)
  g.addColorStop(0, `rgba(255,236,170,${0.75 + 0.15 * Math.sin(s.time / 400)})`)
  g.addColorStop(0.4, 'rgba(255,196,90,0.28)'); g.addColorStop(1, 'rgba(255,180,70,0)')
  ctx.fillStyle = g; ctx.fillRect(p.x - R, y - R, R * 2, R * 2)
  ctx.translate(p.x, y)
  for (const side of [-1, 1]) {
    // Cover, then the block of pages curving up from the spine.
    const page = (out, lift) => {
      ctx.beginPath()
      ctx.moveTo(0, -sz * 0.42 + lift)
      ctx.quadraticCurveTo(side * sz * 0.5, -sz * 0.78 + lift, side * out, -sz * 0.5 + lift)
      ctx.lineTo(side * out, sz * 0.36 + lift)
      ctx.quadraticCurveTo(side * sz * 0.5, sz * 0.1 + lift, 0, sz * 0.46 + lift)
      ctx.closePath()
    }
    page(sz * 1.08, sz * 0.07); ctx.fillStyle = '#7a2f4c'; ctx.fill()
    page(sz, 0)
    const pg = ctx.createLinearGradient(0, 0, side * sz, 0)
    pg.addColorStop(0, '#c9ae78'); pg.addColorStop(0.18, '#fff3cf'); pg.addColorStop(1, '#f1dcab')
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = Math.max(0.7, sz * 0.03); ctx.stroke()
    ctx.strokeStyle = 'rgba(120,80,40,0.55)'; ctx.lineWidth = Math.max(0.5, sz * 0.03)
    for (let i = 0; i < 4; i++) {
      const ly = -sz * 0.36 + i * sz * 0.17
      ctx.beginPath(); ctx.moveTo(side * sz * 0.2, ly - sz * 0.06); ctx.quadraticCurveTo(side * sz * 0.5, ly - sz * 0.2, side * sz * 0.84, ly - sz * 0.07); ctx.stroke()
    }
  }
  ctx.fillStyle = '#fff4c4'
  for (let i = 0; i < 6; i++) {
    const up = (s.time / 1900 + i / 6) % 1
    ctx.globalAlpha = (1 - k) * (1 - up)
    ctx.beginPath(); ctx.arc(Math.sin(i * 2.1 + s.time / 700) * sz * 0.8, -sz * 0.4 - up * sz * 1.3, Math.max(0.7, sz * 0.045), 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/** The live part of a torch: its flame, and the light round it. */
function drawFlames(ctx, s, W, H, horizonY, zbuf, fov, faces) {
  for (const f of faces.values()) {
    if (f.piece !== 'torch' || f.near > 7) continue
    const p = project(s, W, H, horizonY, f.x, f.y, fov)
    if (!p) continue
    const lit = flicker(s.time, f.a, f.b), dim = clamp(1.2 - p.perp / 7, 0.1, 1)
    const y = horizonY - p.size * EYE + p.size * 0.385        // the mouth of the bracket
    // How square-on it is, so a flame down a side wall is as narrow as its wall.
    const toX = f.x - s.px, toY = f.y - s.py
    const face = Math.abs(f.vertical ? toX : toY) / Math.hypot(toX, toY)
    const R = p.size * 0.34, cols = []
    for (let x = Math.max(0, Math.floor(p.x - R)); x <= Math.min(W - 1, Math.ceil(p.x + R)); x += RAY_STEP) {
      if (p.perp < zbuf[x] + 0.45) cols.push(x)
    }
    if (!cols.length) continue
    ctx.save()
    clipColumns(ctx, cols, y - R, y + R)
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(p.x, y - p.size * 0.05, 0, p.x, y - p.size * 0.05, R)
    g.addColorStop(0, `rgba(255,150,60,${0.5 * lit * dim})`)
    g.addColorStop(1, 'rgba(255,120,40,0)')
    ctx.fillStyle = g
    ctx.fillRect(p.x - R, y - R - p.size * 0.05, R * 2, R * 2)
    ctx.globalCompositeOperation = 'source-over'
    const lean = Math.sin(s.time / 170 + f.a * 5) * p.size * 0.014
    for (const [w, h, c] of [[0.052, 0.17, '#ff8a2e'], [0.036, 0.125, '#ffc24a'], [0.018, 0.075, '#fff4c8']]) {
      const hw = p.size * w * (0.35 + 0.65 * face), hh = p.size * h * (0.84 + 0.2 * lit)
      ctx.globalAlpha = dim
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.moveTo(p.x + lean, y - hh)
      ctx.bezierCurveTo(p.x + hw * 0.5, y - hh * 0.6, p.x + hw * 1.3, y - hh * 0.25, p.x, y)
      ctx.bezierCurveTo(p.x - hw * 1.3, y - hh * 0.25, p.x - hw * 0.5, y - hh * 0.6, p.x + lean, y - hh)
      ctx.fill()
    }
    ctx.restore()
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  Doors — the headline feature. A door must be obviously a door from the far
//  end of a corridor, and its problem must be readable before you reach it.
// ══════════════════════════════════════════════════════════════════════════════
function drawDoor(ctx, d, W, H, horizonY, time, q, isAhead, fade) {
  const x0 = d.minX, x1 = d.maxX + RAY_STEP
  const span = x1 - x0
  if (span < 2) return

  // Perspective-correct interpolation across the door's face.
  //
  // A door is a flat panel in the world, so on screen it is a TRAPEZOID: the
  // near edge is tall, the far edge is short, and the top and bottom edges are
  // straight lines running to the same vanishing point as the wall it sits in.
  // Interpolating DISTANCE linearly across the span (which is what this used to
  // do) gets that wrong — and drawing the surround, pillars and sill with
  // fillRect got it wronger still, which is why a door down a side wall read as
  // a flat rectangle pasted onto the corridor instead of part of it.
  //
  // The fix is the standard one: interpolate 1/distance, not distance. Wall
  // height is (k / distance), so height then varies LINEARLY across the span,
  // every horizontal feature becomes a straight sloping edge, and the door lies
  // down into the wall the way the masonry beside it does.
  const invL = 1 / d.leftDist, invR = 1 / d.rightDist
  const K = H * WALL_SCALE
  const at = x => span <= RAY_STEP ? 0 : clamp((x - x0) / span, 0, 1)
  const hAt   = x => K * (invL + (invR - invL) * at(x))
  const topAt = x => horizonY - hAt(x) * 0.52
  const botAt = x => horizonY + hAt(x) * 0.48
  // Where the arch springs from, and its highest point — both follow the slope.
  const springAt = x => topAt(x) + hAt(x) * 0.40
  const apexAt   = x => topAt(x) + hAt(x) * 0.09

  const yTop = Math.min(topAt(x0), topAt(x1)) - 4
  const yBot = Math.max(botAt(x0), botAt(x1)) + 4
  const col = q?.color || PAL.gold
  const pulse = 0.62 + 0.38 * Math.sin(time / 380 + (d.mapX + d.mapY))

  ctx.save()
  if (!clipColumns(ctx, d.cols, yTop, yBot)) { ctx.restore(); return }
  ctx.globalAlpha = fade

  const cx = (x0 + x1) / 2
  const wallHmid = hAt(cx)
  const frameW = clamp(span * 0.11, 2, 26)
  const inL = x0 + frameW, inR = x1 - frameW
  const archBase = springAt(cx)
  const archApex = apexAt(cx)
  const sill = botAt(cx)
  const openH = sill - archBase
  // The curve reaches half-way to its control point, so for its crown to be AT
  // the apex the control point has to be as far again beyond it. It used not to
  // be, and the keystone hung in the air above every arch in the maze.
  const archCtl = 2 * archApex - archBase

  /** A four-corner band between two y-functions, drawn as the trapezoid it is. */
  const band = (ax, bx, yA0, yA1, yB0, yB1) => {
    ctx.beginPath()
    ctx.moveTo(ax, yA0)
    ctx.lineTo(bx, yB0)
    ctx.lineTo(bx, yB1)
    ctx.lineTo(ax, yA1)
    ctx.closePath()
    ctx.fill()
  }

  // ── The opening (arched) ──
  const opening = new Path2D()
  opening.moveTo(inL, botAt(inL))
  opening.lineTo(inL, springAt(inL))
  opening.quadraticCurveTo(cx, archCtl, inR, springAt(inR))
  opening.lineTo(inR, botAt(inR))
  opening.closePath()
  // Dark behind it at full strength even while the door is fading away, or a
  // dissolving door would show the bricks it was cut through.
  ctx.globalAlpha = 1
  ctx.fillStyle = '#0a0722'
  ctx.fill(opening)
  ctx.globalAlpha = fade

  ctx.save()
  ctx.clip(opening)
  // Portal: a deep well of colour that leans on the operation's hue.
  const pg = ctx.createRadialGradient(cx, (archBase + sill) / 2, wallHmid * 0.04,
                                      cx, (archBase + sill) / 2, wallHmid * 0.55)
  pg.addColorStop(0, col)
  pg.addColorStop(0.35, '#5b3fa8')
  pg.addColorStop(0.75, '#241a52')
  pg.addColorStop(1, '#0d0926')
  ctx.fillStyle = pg
  ctx.fillRect(x0, yTop, span, yBot - yTop)   // clipped to the opening above

  // Swirling arcs
  ctx.strokeStyle = col
  ctx.lineWidth = Math.max(1, wallHmid * 0.012)
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = fade * (0.16 + 0.1 * i) * pulse
    ctx.beginPath()
    ctx.ellipse(cx, (archBase + sill) / 2, wallHmid * (0.10 + i * 0.09), wallHmid * (0.16 + i * 0.11),
                time / (1400 + i * 500) + i, 0, Math.PI * 2)
    ctx.stroke()
  }
  // Star flecks drifting in the portal
  ctx.globalAlpha = fade
  for (let i = 0; i < 7; i++) {
    const a = time / 1600 + i * 1.9
    const rr = wallHmid * (0.06 + (i % 3) * 0.06)
    ctx.fillStyle = i % 2 ? PAL.goldHi : '#ffffff'
    ctx.globalAlpha = fade * (0.3 + 0.5 * Math.abs(Math.sin(a * 1.7)))
    ctx.fillRect(cx + Math.cos(a) * rr - 1, (archBase + sill) / 2 + Math.sin(a * 1.3) * rr - 1, 2, 2)
  }
  ctx.globalAlpha = fade
  ctx.restore()

  // ── Gold frame: pillars, arch rim, keystone ──
  // The pillars are vertical in the world, so they stay vertical on screen —
  // but their tops and feet ride the same slope as the wall.
  const pillarTop = x => springAt(x) - hAt(x) * 0.02
  const gg = ctx.createLinearGradient(x0, 0, x0 + frameW, 0)
  gg.addColorStop(0, PAL.goldDark); gg.addColorStop(0.45, PAL.gold); gg.addColorStop(1, PAL.goldHi)
  ctx.fillStyle = gg
  band(x0, inL, pillarTop(x0), botAt(x0), pillarTop(inL), botAt(inL))
  const gg2 = ctx.createLinearGradient(inR, 0, x1, 0)
  gg2.addColorStop(0, PAL.goldHi); gg2.addColorStop(0.55, PAL.gold); gg2.addColorStop(1, PAL.goldDark)
  ctx.fillStyle = gg2
  band(inR, x1, pillarTop(inR), botAt(inR), pillarTop(x1), botAt(x1))

  ctx.strokeStyle = PAL.gold
  ctx.lineWidth = Math.max(1.5, frameW * 0.5)
  ctx.shadowColor = col
  ctx.shadowBlur = isAhead ? 22 * pulse : 8
  ctx.beginPath()
  ctx.moveTo(inL, springAt(inL))
  ctx.quadraticCurveTo(cx, archCtl, inR, springAt(inR))
  ctx.stroke()
  ctx.shadowBlur = 0

  // Keystone
  const ks = Math.max(2, wallHmid * 0.05)
  ctx.fillStyle = PAL.goldHi
  ctx.fillRect(cx - ks / 2, archApex - ks * 0.6, ks, ks * 1.5)

  // Threshold, lying along the foot of the wall rather than across the screen.
  const thick = x => Math.max(1.5, hAt(x) * 0.02)
  ctx.fillStyle = PAL.goldDark
  band(x0, x1, botAt(x0) - thick(x0), botAt(x0), botAt(x1) - thick(x1), botAt(x1))

  // ── Rune + problem text ──
  if (q && span > 22 && wallHmid > 46) {
    const runeSize = clamp(wallHmid * 0.13, 10, 46)
    const probSize = clamp(wallHmid * 0.125, 9, 44)
    const runeY = archBase - (archBase - archApex) * 0.30
    const probY = archBase + openH * 0.30
    const qmY   = archBase + openH * 0.58

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Operation rune, floating above the problem
    ctx.font = `900 ${runeSize}px Cinzel, Georgia, serif`
    ctx.shadowColor = col
    ctx.shadowBlur = 14 * pulse
    ctx.fillStyle = PAL.goldHi
    ctx.fillText(q.rune, cx, runeY)
    ctx.shadowBlur = 0

    // The numbers, deliberately unreadable.
    //
    // Showing the sum on the door let her solve it from down the corridor and
    // walk through already knowing the answer, which skips the whole point. The
    // operation rune above stays sharp, so she can still see whether it's a
    // times door or a plus door and choose her route — only the digits are
    // withheld until she's standing at the door and the puzzle opens.
    //
    // The True Sight perk sets `clear` on a few doors, which is where this
    // becomes a reward rather than a restriction.
    ctx.font = `900 ${probSize}px Nunito, system-ui, sans-serif`
    ctx.lineWidth = Math.max(2, probSize * 0.16)
    ctx.strokeStyle = '#0b0824'

    if (q.clear) {
      ctx.strokeText(q.disp, cx, probY)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(q.disp, cx, probY)
      ctx.globalAlpha = fade * 0.9
      ctx.font = `900 ${probSize * 0.4}px Cinzel, Georgia, serif`
      ctx.fillStyle = PAL.goldHi
      ctx.fillText('TRUE SIGHT', cx, probY - openH * 0.16)
      ctx.globalAlpha = fade
    } else if (typeof ctx.filter === 'string') {
      ctx.filter = `blur(${Math.max(3, probSize * 0.28)}px)`
      ctx.fillStyle = '#ffffff'
      ctx.fillText(q.disp, cx, probY)
      ctx.filter = 'none'
    } else {
      // No filter support: smear several offset copies instead.
      const r = Math.max(2, probSize * 0.16)
      ctx.fillStyle = '#ffffff'
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.globalAlpha = fade * 0.16
        ctx.fillText(q.disp, cx + Math.cos(a) * r, probY + Math.sin(a) * r)
      }
      ctx.globalAlpha = fade
    }

    if (wallHmid > 120) {
      ctx.font = `800 ${probSize * 0.58}px Nunito, system-ui, sans-serif`
      ctx.lineWidth = Math.max(1.5, probSize * 0.1)
      ctx.strokeText('= ?', cx, qmY)
      ctx.fillStyle = PAL.gold
      ctx.fillText('= ?', cx, qmY)
    }
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  } else if (q && span > 8) {
    // Too far to read the sum — still show the coloured rune so she knows the
    // door's flavour and that it needs answering.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `900 ${clamp(wallHmid * 0.2, 7, 22)}px Cinzel, Georgia, serif`
    ctx.fillStyle = PAL.goldHi
    ctx.shadowColor = col; ctx.shadowBlur = 10
    ctx.fillText(q.rune, cx, (archBase + sill) / 2)
    ctx.shadowBlur = 0
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  }

  // ── Lock, and the outer bloom when you're standing in front of it ──
  if (wallHmid > 90) {
    const lw = Math.min(wallHmid * 0.05, openH * 0.14), ly = sill - openH * 0.16
    ctx.strokeStyle = PAL.goldHi
    ctx.lineWidth = Math.max(1.2, lw * 0.2)
    ctx.beginPath(); ctx.arc(cx + span * 0.28, ly, lw * 0.5, Math.PI, 0); ctx.stroke()
    ctx.fillStyle = PAL.gold
    ctx.fillRect(cx + span * 0.28 - lw * 0.62, ly, lw * 1.24, lw * 0.95)
  }
  ctx.restore()

  if (isAhead) {
    // Outline the door's actual trapezoid, not a box around it.
    ctx.save()
    ctx.globalAlpha = fade * 0.5 * pulse
    ctx.strokeStyle = col
    ctx.lineWidth = 4
    ctx.shadowColor = col
    ctx.shadowBlur = 26
    ctx.beginPath()
    ctx.moveTo(x0 - 2, topAt(x0) - 2)
    ctx.lineTo(x1 + 2, topAt(x1) - 2)
    ctx.lineTo(x1 + 2, botAt(x1) + 2)
    ctx.lineTo(x0 - 2, botAt(x0) + 2)
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  Billboarded sprites
// ══════════════════════════════════════════════════════════════════════════════
/** Screen placement for a world point, matching the wall pass's angular projection. */
function project(s, W, H, horizonY, wx, wy, fov = FOV) {
  let delta = Math.atan2(wy - s.py, wx - s.px) - s.angle
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  if (Math.abs(delta) > fov / 2 + 0.3) return null
  const raw = Math.hypot(wx - s.px, wy - s.py)
  const perp = raw * Math.cos(delta)
  if (perp < 0.12) return null
  // Same tangent mapping as the wall pass, so sprites sit where the walls say.
  const cameraX = Math.tan(delta) / Math.tan(fov / 2)
  return {
    x: (W * (cameraX + 1)) / 2,
    perp,
    size: (H * WALL_SCALE) / perp,
  }
}

/** How far off the way out is, so the stones can be sorted around it. */
function exitDepth(s, W, H, horizonY, fov) {
  const grid = s.grid
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (grid[r][c] !== END) continue
      const p = project(s, W, H, horizonY, c + 0.5, r + 0.5, fov)
      return p ? p.perp : Infinity
    }
  }
  return Infinity
}

/** `minZ`/`maxZ` restrict the pass to stones in a slice of depth. */
function drawStones(ctx, s, W, H, horizonY, zbuf, fov, minZ = 0, maxZ = Infinity) {
  if (!s.stones) return
  const items = Object.keys(s.stones).map(k => {
    const [r, c] = k.split(',').map(Number)
    const v = s.stones[k]
    return { r, c, k, great: v !== true && v >= GREAT_RUNE }
  })
  for (const it of items) {
    const p = project(s, W, H, horizonY, it.c + 0.5, it.r + 0.5, fov)
    if (!p) continue
    if (p.perp < minZ || p.perp >= maxZ) continue
    const sz = p.size * (it.great ? 0.27 : 0.17)
    const bob = Math.sin(s.time / 520 + it.r + it.c) * p.size * 0.03
    const cxp = p.x, cyp = horizonY + p.size * 0.26 + bob
    const half = sz * 0.9

    // Occlusion: only keep the columns where the stone is nearer than the wall.
    const cols = []
    for (let x = Math.max(0, Math.floor(cxp - half)); x <= Math.min(W - 1, Math.ceil(cxp + half)); x += RAY_STEP)
      if (p.perp < (zbuf[Math.floor(x / RAY_STEP)] ?? Infinity)) cols.push(x)
    if (!cols.length) continue

    ctx.save()
    clipColumns(ctx, cols, cyp - sz * 2.4, cyp + sz * 2.4)

    // The Great Rune wears its worth: bigger, gold instead of blue, turning on
    // the spot, and throwing a halo you can see from two corridors away. A
    // detour has to be visible from where the decision to take it is made.
    const halo = it.great ? sz * 2.6 : sz * 1.9
    const gl = ctx.createRadialGradient(cxp, cyp, 0, cxp, cyp, halo)
    if (it.great) {
      const pulse = 0.65 + 0.35 * Math.abs(Math.sin(s.time / 460))
      gl.addColorStop(0, `rgba(255,236,170,${0.95 * pulse})`)
      gl.addColorStop(0.35, `rgba(255,186,64,${0.45 * pulse})`)
      gl.addColorStop(1, 'rgba(255,170,40,0)')
    } else {
      gl.addColorStop(0, 'rgba(140,255,230,0.85)')
      gl.addColorStop(0.4, 'rgba(90,200,255,0.35)')
      gl.addColorStop(1, 'rgba(90,200,255,0)')
    }
    ctx.fillStyle = gl
    ctx.fillRect(cxp - halo, cyp - halo, halo * 2, halo * 2)

    // Faceted gem. The great one narrows and widens as it turns.
    const wob = it.great ? 0.30 + 0.34 * Math.abs(Math.cos(s.time / 900)) : 0.62
    ctx.beginPath()
    ctx.moveTo(cxp, cyp - sz)
    ctx.lineTo(cxp + sz * wob, cyp)
    ctx.lineTo(cxp, cyp + sz)
    ctx.lineTo(cxp - sz * wob, cyp)
    ctx.closePath()
    const gg = ctx.createLinearGradient(cxp - sz, cyp - sz, cxp + sz, cyp + sz)
    if (it.great) {
      gg.addColorStop(0, '#fffbe8'); gg.addColorStop(0.5, '#ffcb45'); gg.addColorStop(1, '#b06a10')
    } else {
      gg.addColorStop(0, '#e6fffb'); gg.addColorStop(0.5, '#5ad9ff'); gg.addColorStop(1, '#1f6fb8')
    }
    ctx.fillStyle = gg
    ctx.fill()
    ctx.strokeStyle = it.great ? '#fff3cc' : '#dffaff'
    ctx.lineWidth = Math.max(0.8, sz * 0.08)
    ctx.stroke()
    ctx.restore()
  }
}

/**
 * The way out.
 *
 * This used to be a coloured glow with a ★ floating in it, which reads as
 * "something nice here" rather than "this is the door out" — and the sealed
 * version was the same glow with a padlock, which reads as another maths door.
 * It's an actual doorway now: a tall stone arch with a keystone, either barred
 * and chained or standing open with daylight coming through it. A child should
 * be able to point at it and say that's the exit, without being told.
 */
function drawExitGlow(ctx, s, W, H, horizonY, zbuf, gateMet, fov) {
  const grid = s.grid
  let er = -1, ec = -1
  for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[0].length; c++) if (grid[r][c] === END) { er = r; ec = c }
  if (er < 0) return
  const p = project(s, W, H, horizonY, ec + 0.5, er + 0.5, fov)
  if (!p) return
  const cols = []
  for (let x = Math.max(0, Math.floor(p.x - p.size * 0.5)); x <= Math.min(W - 1, Math.ceil(p.x + p.size * 0.5)); x += RAY_STEP)
    if (p.perp < (zbuf[Math.floor(x / RAY_STEP)] ?? Infinity)) cols.push(x)
  if (!cols.length) return

  const tint = gateMet ? '138,255,212' : '249,202,116'
  const floorY = horizonY + p.size * 0.48          // where the wall meets the floor
  const dh = p.size * 0.88                         // door height
  const dw = p.size * 0.46                         // door width
  const cx = p.x
  const springY = floorY - dh * 0.60               // where the arch starts to curve

  ctx.save()
  clipColumns(ctx, cols, horizonY - p.size, horizonY + p.size)

  // Halo, so it's visible from the far end of a corridor.
  const g = ctx.createRadialGradient(cx, floorY - dh * 0.45, 0, cx, floorY - dh * 0.45, p.size * 0.62)
  g.addColorStop(0, `rgba(${tint},0.55)`)
  g.addColorStop(0.55, `rgba(${tint},0.18)`)
  g.addColorStop(1, `rgba(${tint},0)`)
  ctx.fillStyle = g
  ctx.fillRect(cx - p.size * 0.7, horizonY - p.size * 0.8, p.size * 1.4, p.size * 1.5)

  /** The archway opening, as a path. `inset` shrinks it for the inner leaf. */
  const arch = (inset = 0) => {
    const w = dw - inset * 2, y0 = floorY - inset
    ctx.beginPath()
    ctx.moveTo(cx - w, y0)
    ctx.lineTo(cx - w, springY + inset * 0.6)
    ctx.quadraticCurveTo(cx - w, floorY - dh + inset, cx, floorY - dh + inset)
    ctx.quadraticCurveTo(cx + w, floorY - dh + inset, cx + w, springY + inset * 0.6)
    ctx.lineTo(cx + w, y0)
    ctx.closePath()
  }

  // Stone surround.
  arch()
  const stone = ctx.createLinearGradient(cx - dw, 0, cx + dw, 0)
  stone.addColorStop(0, '#6b5fa8')
  stone.addColorStop(0.5, '#8a7cc8')
  stone.addColorStop(1, '#5a4f92')
  ctx.fillStyle = stone
  ctx.fill()
  ctx.strokeStyle = gateMet ? PAL.exit : PAL.gold
  ctx.lineWidth = Math.max(1, p.size * 0.022)
  ctx.stroke()

  // The opening itself.
  const jamb = p.size * 0.055
  arch(jamb)
  if (gateMet) {
    // Open: light pouring in from somewhere else entirely.
    const lit = ctx.createLinearGradient(0, floorY - dh, 0, floorY)
    lit.addColorStop(0, '#ffffff')
    lit.addColorStop(0.45, '#d8fff0')
    lit.addColorStop(1, `rgba(${tint},0.65)`)
    ctx.fillStyle = lit
    ctx.fill()
  } else {
    ctx.fillStyle = '#120d2c'
    ctx.fill()
    // Barred, with a crossed chain and a lock on it.
    ctx.save()
    arch(jamb); ctx.clip()
    ctx.strokeStyle = '#4a4270'
    ctx.lineWidth = Math.max(1, p.size * 0.02)
    for (let i = 1; i <= 3; i++) {
      const bx = cx - dw + (dw * 2) * (i / 4)
      ctx.beginPath(); ctx.moveTo(bx, floorY); ctx.lineTo(bx, floorY - dh * 0.92); ctx.stroke()
    }
    ctx.strokeStyle = PAL.goldDark
    ctx.lineWidth = Math.max(1.5, p.size * 0.035)
    ctx.beginPath()
    ctx.moveTo(cx - dw, floorY - dh * 0.46)
    ctx.lineTo(cx + dw, floorY - dh * 0.34)
    ctx.moveTo(cx - dw, floorY - dh * 0.34)
    ctx.lineTo(cx + dw, floorY - dh * 0.46)
    ctx.stroke()
    ctx.restore()
  }

  // Keystone at the crown — the one detail that says "arch" at any distance.
  ctx.beginPath()
  ctx.moveTo(cx - dw * 0.22, floorY - dh + p.size * 0.015)
  ctx.lineTo(cx + dw * 0.22, floorY - dh + p.size * 0.015)
  ctx.lineTo(cx + dw * 0.15, floorY - dh - p.size * 0.075)
  ctx.lineTo(cx - dw * 0.15, floorY - dh - p.size * 0.075)
  ctx.closePath()
  ctx.fillStyle = gateMet ? PAL.exit : PAL.gold
  ctx.globalAlpha = 0.9
  ctx.fill()
  ctx.globalAlpha = 1

  // Close enough to read? Then say it in words as well as in stone. The label
  // goes INSIDE the arch, under the keystone — above it would need headroom the
  // corridor doesn't always have, and it would be the first thing clipped.
  if (p.size > H * 0.26) {
    const ty = floorY - dh * 0.76
    const label = gateMet ? 'WAY OUT' : 'SEALED'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `900 ${clamp(p.size * 0.095, 8, 24)}px Nunito, sans-serif`
    const tw = ctx.measureText(label).width
    ctx.fillStyle = gateMet ? 'rgba(6,30,24,.55)' : 'rgba(0,0,0,.45)'
    ctx.fillRect(cx - tw * 0.62, ty - p.size * 0.075, tw * 1.24, p.size * 0.15)
    ctx.fillStyle = gateMet ? '#eafff7' : PAL.goldHi
    ctx.fillText(label, cx, ty)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  }
  ctx.restore()
}

// ─── Foreground furniture ─────────────────────────────────────────────────────
/**
 * The moment before an encounter.
 *
 * A pop-up that simply appears mid-corridor reads as a glitch: nothing in the
 * maze caused it, so there is nothing to connect it to. So the creature is
 * shown doing the interrupting — it drops into the hallway ahead, lands with a
 * ring of dust and a flash of its own colour, and only then does the pop-up
 * open. Half a second, but it turns "why is this here" into "it jumped out".
 */
function drawAmbush(ctx, W, H, horizonY, amb, time) {
  const p = clamp((time - amb.start) / amb.dur, 0, 1)
  const groundY = horizonY + H * 0.30

  // Drop in from above the top of the frame, with a squash on landing.
  const land = clamp(p / 0.55, 0, 1)
  const ease = 1 - Math.pow(1 - land, 3)
  const y = groundY - (1 - ease) * H * 0.85
  const bounce = land >= 1 ? Math.sin((p - 0.55) / 0.45 * Math.PI) : 0
  const h = H * (0.30 + 0.20 * ease)

  // Shadow on the floor, tightening as it comes down.
  ctx.save()
  ctx.globalAlpha = 0.22 + 0.38 * ease
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.ellipse(W / 2, groundY, h * 0.34 * (1.7 - 0.7 * ease), h * 0.09, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // The landing shock: an expanding ring in the creature's own colour.
  if (land >= 1) {
    const r = (p - 0.55) / 0.45
    ctx.save()
    ctx.globalAlpha = (1 - r) * 0.6
    ctx.strokeStyle = amb.creature?.accent || PAL.gold
    ctx.lineWidth = Math.max(1.5, H * 0.008 * (1 - r))
    ctx.beginPath()
    ctx.ellipse(W / 2, groundY, h * (0.3 + r * 1.5), h * (0.08 + r * 0.4), 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(W / 2, y)
  ctx.scale(1 + bounce * 0.10, 1 - bounce * 0.10)     // squash as it hits
  ctx.translate(-W / 2, -y)
  drawCreature(ctx, { x: W / 2, y, h, creature: amb.creature, t: time, charge: 0.25 + p * 0.5 })
  ctx.restore()

  // A short flash of the creature's colour over the whole frame as it lands.
  if (p > 0.5 && p < 0.78) {
    const f = 1 - Math.abs(p - 0.62) / 0.16
    ctx.save()
    ctx.globalAlpha = Math.max(0, f) * 0.3
    ctx.fillStyle = amb.creature?.accent || PAL.gold
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }
}

function drawVignette(ctx, W, H) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

/**
 * The player's wizard, walking ahead of the camera.
 *
 * Sized and placed so the head sits just below the horizon: the wizard is
 * unmistakably there and being guided, while the corridor and doors ahead stay
 * unobstructed. Any larger and she'd be steering a wizard she couldn't see past.
 */
function drawPlayerWizard(ctx, W, H, { form, appearance, face, trinkets, moving, lean = 0 }, time) {
  if (!form) return
  drawWizard(ctx, {
    x: W / 2,
    yBase: H * FEET,
    h: H * 0.25,
    form, appearance, face, trinkets, t: time, moving, lean,
    view: 'back',
  })
}
