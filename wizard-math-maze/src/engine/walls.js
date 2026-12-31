import { grain } from './portrait.js'
import { drawCreature, eyesOf, CREATURES } from './creatureSprite.js'
import { drawCrest } from './nestCrest.js'
import { nestById } from '../game/nests.js'

// --- The castle's walls ---------------------------------------------------------
// The maze used to be one wall, drawn a pixel-column at a time out of twenty
// little rectangles: flat violet, dark lines, a coloured strip along the top so
// two sections could be told apart. This is the wall as a KIT instead. Each
// section is painted once onto its own canvas, properly, and the renderer
// stretches one column of it at a time. Painting it well costs nothing per
// frame. What is kept is not the canvas but its pixels, column by column, for
// drawWallColumn below to stretch.
//
// EVERY SECTION FITS EVERY OTHER. That is a rule about what is allowed to touch
// the edges, not something each section has to be careful about:
//
//   the stone courses   the same eight rows, wrapping round at the sides
//   plinth and cornice  the same height on all of them
//   half a pillar       at each side, so any two make one whole pillar
//
// Whatever makes a section itself lives between PANEL.l and PANEL.r and never
// reaches the edge. A new one can be added without looking at the others.
//
// The pillars are doing a second job. There is exactly one per square, so the
// distance along a corridor is something she can count.

export const TEX = 384

const PANEL = { l: 0.15, r: 0.85, t: 0.13, b: 0.87 }
const PILLAR = 0.062
const COURSES = 8
const TAU = Math.PI * 2

/**
 * The four wings of the castle, a quarter of the maze each.
 *
 * Diversity on its own would only be busier. Diversity that MEANS somewhere is
 * how anybody finds their way round a real building: "I have been in the
 * library" is a thing a child can think, and "I have been at (7, 12)" is not.
 *
 * They stay close in brightness, and all of them are cool or dim enough that a
 * gold door is still the loudest thing in any corridor.
 */
export const WINGS = [
  { id: 'hall', map: '#1a1145', stone: '#5a4bab', mortar: '#231b52', trim: '#8f80dc', carpet: '#6b2f6f', edge: '#c79a4e', floor: '#3a2f74',
    pieces: ['banner', 'torch', 'portrait', 'window'] },
  { id: 'library', map: '#3a1530', stone: '#74507c', mortar: '#2c1a38', trim: '#b98f86', carpet: '#7a3140', edge: '#c79a4e', floor: '#46304f',
    pieces: ['shelf', 'torch', 'niche', 'portrait'] },
  { id: 'garden', map: '#0b3530', stone: '#3f7180', mortar: '#15303c', trim: '#7fb6a8', carpet: '#2f6a4c', edge: '#8fc98a', floor: '#264a57',
    pieces: ['ivy', 'mushrooms', 'window', 'torch'] },
  { id: 'observatory', map: '#0d2560', stone: '#3f5cac', mortar: '#151f50', trim: '#8aa8ec', carpet: '#26407e', edge: '#a9c0ea', floor: '#26386e',
    pieces: ['chart', 'niche', 'window', 'banner'] },
]

/** Which wing a square is in: quarters of the grid, meeting in the middle. */
export function wingAt(grid, row, col) {
  const south = row >= grid.length / 2 ? 2 : 0
  return south + (col >= grid[0].length / 2 ? 1 : 0)
}

/** Scrambled properly: neighbouring squares must not give neighbouring numbers. */
export function hash(a, b, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * What hangs on this face of this wall. Always the same answer for the same
 * place, or she could not recognise it on the way back.
 *
 * `row`,`col` is the open square looking at it and `face` which side of that
 * square it is on. Each wing has four pieces and a square has four sides, so
 * counting round from a different start in each square means no two walls of
 * one square ever carry the same thing.
 *
 * Squares with one odd and one even coordinate are the ones BETWEEN rooms,
 * which makes them the wall she faces whenever she turns to look at one. Those
 * get the set pieces, and the corner posts beside them stay plain, so there is
 * always a rest between two and never a run of the same.
 */
export function pieceAt(wing, row, col, face) {
  const h = hash(col, row, face)
  const [dr, dc] = FACES[face]
  if ((row + dr + col + dc) % 2 === 0 || h % 100 >= 82) return h & 256 ? 'plain' : 'worn'
  // Its own number (the 9), not h again. Face 0 made the two the same, so which
  // piece it was settled who the sitter was, and a north wall only ever had two.
  const piece = WINGS[wing].pieces[(hash(col, row, 9) + face) % 4]
  return piece === 'portrait' ? `portrait${h % 4}` : piece
}

/** The four sides of a square, as steps to the wall: north, south, west, east. */
export const FACES = [[-1, 0], [1, 0], [0, -1], [0, 1]]

/** Light a piece throws on the floor in front of it. */
export const SPILL = { torch: '255,150,60', window: '150,190,255', mushrooms: '110,240,190', niche: '255,190,110', secret: '255,214,120' }

const textures = new Map()

/**
 * The painted section, or null if there is no time left this frame.
 *
 * Painting one takes a few milliseconds and a corridor can bring four new ones
 * into view at once, so after the first frame they arrive one per frame and
 * the caller shows bare stone until then. At a run that is one frame of bare
 * stone at the far end of a corridor.
 *
 * `aspect` is how much wider than tall a square of wall comes out on this
 * screen: about 1.3 on a laptop and 0.8 on a phone held upright. Bricks do not
 * mind that. A moon does, so the set pieces are painted squeezed the other way.
 */
export function wallTexture(wing, piece, nest, budget, aspect = 1) {
  const shape = Math.round(aspect * 10) / 10
  if (shape !== textures.shape) { textures.clear(); textures.shape = shape }
  const key = `${wing}|${piece}|${piece === 'banner' ? nest || '' : ''}`
  const got = textures.get(key)
  if (got) return got
  if (budget.left <= 0) return null
  budget.left--
  const cv = document.createElement('canvas')
  cv.width = cv.height = TEX
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  paint(ctx, WINGS[wing], wing, piece, nest, shape)
  // Turned on its side, because a wall is read a column at a time and memory is
  // read a row at a time. Then halved and halved again: a far wall is taken from
  // a small copy, or its bricks crawl as she walks.
  const flat = new Uint32Array(ctx.getImageData(0, 0, TEX, TEX).data.buffer)
  const first = new Uint32Array(TEX * TEX)
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) first[x * TEX + y] = flat[y * TEX + x]
  const sizes = [{ n: TEX, px: first }]
  while (sizes.length < 5) sizes.push(halve(sizes[sizes.length - 1]))
  textures.set(key, sizes)
  return sizes
}

function halve({ n, px }) {
  const m = n / 2, out = new Uint32Array(m * m)
  for (let x = 0; x < m; x++) for (let y = 0; y < m; y++) {
    const i = x * 2 * n + y * 2, q = [px[i], px[i + 1], px[i + n], px[i + n + 1]]
    let v = 0xff000000
    for (const s of [0, 8, 16]) v |= ((q[0] >>> s & 255) + (q[1] >>> s & 255) + (q[2] >>> s & 255) + (q[3] >>> s & 255)) >> 2 << s
    out[x * m + y] = v >>> 0
  }
  return { n: m, px: out }
}

/** `k`/256 of the way from colour a to colour b, two channels at a time. */
const blend = (a, b, k) => {
  const ab = a & 0xff00ff, ag = a >>> 8 & 0xff
  return (ab + ((((b & 0xff00ff) - ab) * k) >> 8) & 0xff00ff) | (ag + ((((b >>> 8 & 0xff) - ag) * k) >> 8)) << 8
}
const strip = new Uint32Array(TEX + 1)

/**
 * One column of wall, straight into the frame's pixels.
 *
 * This was one drawImage per column, and stretching nine hundred slivers of
 * canvas was three-quarters of the cost of the whole picture. Doing the sum
 * here is a few times quicker, costs the same on every machine, and can round
 * off the top edge, which a sliver cannot.
 *
 * @param out   the frame, one 32-bit number a pixel
 * @param sizes from wallTexture
 * @param u     0..1 across the section
 * @param span  how much of the section this column covers, for picking a size
 * @param fog   0..256 of the way to `fogCol`
 */
export function drawWallColumn(out, W, H, x, top, wallH, sizes, u, span, fog, fogCol) {
  let lod = 0
  while (lod < sizes.length - 1 && (sizes[lod].n > wallH * 1.5 || sizes[lod].n * span > 1.8)) lod++
  const { n, px } = sizes[lod]
  // Between which two columns of paint, and how far…
  const at = Math.max(0, Math.min(n - 1.001, u * n - 0.5)), c = at | 0, k = ((at - c) * 256) | 0
  const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(H, Math.ceil(top + wallH)), step = n / wallH
  const from = Math.max(0, ((y0 - top) * step | 0) - 1), to = Math.min(n - 1, ((y1 - top) * step | 0) + 1)
  for (let i = from, a = c * n + from, b = a + n; i <= to; i++, a++, b++) strip[i] = blend(blend(px[a], px[b], k), fogCol, fog)
  strip[to + 1] = strip[to]
  // …and then the same down the column.
  const last = n - 1.001
  for (let y = y0, o = y0 * W + x, v = (y0 + 0.5 - top) * step - 0.5; y < y1; y++, o += W, v += step) {
    const p = v < 0 ? 0 : v > last ? last : v, i = p | 0
    out[o] = (blend(strip[i], strip[i + 1], ((p - i) * 256) | 0) | 0xff000000) >>> 0
  }
  // The top edge falls part-way through a pixel. Let that much of the sky show.
  if (top > 0) out[y0 * W + x] = ((out[y0 * W + x] & 0xffffff) | Math.round(255 * (1 - (top - y0))) << 24) >>> 0
}

/** A section laid out flat, for the sheet. */
export function sectionCanvas(sizes) {
  const { n, px } = sizes[0], cv = document.createElement('canvas'), im = new ImageData(n, n), d = new Uint32Array(im.data.buffer)
  cv.width = cv.height = n
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = px[x * n + y]
  cv.getContext('2d').putImageData(im, 0, 0)
  return cv
}

// --- Colour -----------------------------------------------------------------------
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
function tone(hex, amt, a = 1) {
  const c = rgb(hex).map(v => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))
  return `rgba(${c.join()},${a})`
}
function ramp(ctx, x0, y0, x1, y1, ...stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
  return g
}
function glow(ctx, x, y, r, col, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${col},${alpha})`)
  g.addColorStop(1, `rgba(${col},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// --- The portraits' eyes ------------------------------------------------------------
// The paintings are painted once, like everything else on a wall, but without
// pupils. Those are drawn live on top, so a creature can blink and can follow
// her with its eyes as she goes by.
//
// They only ever watch and blink, and now and then wink at somebody who has
// stopped to look. They must never react to an ANSWER. A picture that looks
// pleased when she is right is a picture that looks disappointed when she is not.

/** The sitter: how tall, and where its feet are, in fractions of a section. */
const SITTER = { h: 0.54 * 0.86, foot: 0.2 + 0.54 * 1.02 }

/** The same sitters as 3D figures, once stage3d.js has painted them: { img, eyes: [{ x, y, r }], glow, lid }, places in fractions of the canvas in the frame. */
export const SITTERS = {}
const FRAME = { x: 0.255 + 0.042, y: 0.2 + 0.042, w: 0.49 - 0.084, h: 0.54 - 0.084 }

/** Which creature a portrait is of, and its eyes as places on the section. */
export function sitterEyes(piece, aspect = 1) {
  const creature = CREATURES[+piece.slice(-1) % CREATURES.length], e = eyesOf(creature)
  const { sx, sy } = squeeze(Math.round(aspect * 10) / 10)
  const deep = SITTERS[creature.id]
  if (deep) return { creature, deep, eyes: deep.eyes.map(q => ({ u: 0.5 + (FRAME.x + q.x * FRAME.w - 0.5) * sx, v: MIDDLE + (FRAME.y + q.y * FRAME.h - MIDDLE) * sy, ru: q.r * FRAME.w * sx, rv: q.r * FRAME.w * sy })) }
  const v = SITTER.foot - SITTER.h * e.y
  return {
    creature, v: MIDDLE + (v - MIDDLE) * sy, ru: SITTER.h * e.r * sx, rv: SITTER.h * e.r * 1.06 * sy,
    u: e.x.map(x => 0.5 + x * SITTER.h * sx),
  }
}

/**
 * How shut each eye is, 0 to 1. Every sitter keeps its own time, so a corridor
 * of them never blinks together, and a short one so that it is seen.
 *
 * @param met whether she has stopped in front of it and is looking at it. Then
 *   every third blink is a wink: one eye, and slower, so it cannot be missed.
 */
export function eyelids(seed, eyes, time, met) {
  const every = 2600 + (seed % 7) * 420, at = time + (seed % 5000), n = Math.floor(at / every), k = at % every
  const wink = met && eyes > 1 && n % 3 === 0, lasts = wink ? 620 : 190
  // Quickly down, held for a moment, quickly up.
  const shut = k < lasts ? Math.min(1, Math.sin((Math.PI * k) / lasts) * 1.7) : 0
  return Array.from({ length: eyes }, (_, i) => (wink && i !== eyes - 1 ? 0 : shut))
}

/**
 * One live eye, over the blank one in the painting.
 *
 * @param rx,ry  its size on the screen, narrower down a side wall
 * @param gx,gy  where it is looking, -1..1 each way
 * @param shut   0..1
 * @param ink    turns a colour into that colour at this distance
 */
export function drawEye(ctx, x, y, rx, ry, gx, gy, shut, body, ink, glow) {
  if (glow) {
    // The 3D sitters have eyes that shine: a bright ring round a slit, under a heavy lid.
    const px = x + gx * rx * 0.2, py = y + gy * ry * 0.12, g = ctx.createRadialGradient(px, py, 0, px, py, Math.max(rx, ry))
    g.addColorStop(0, ink('#fff6d8')); g.addColorStop(0.45, ink(glow)); g.addColorStop(1, ink('#1a1020'))
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = ink('#08040c'); ctx.beginPath(); ctx.ellipse(px, py, rx * 0.2, ry * 0.6, 0, 0, TAU); ctx.fill()
    if (ry > 3) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - rx * 0.32, y - ry * 0.34, rx * 0.15, ry * 0.15, 0, 0, TAU); ctx.fill() }
    shut = Math.max(0.2, shut)
  }
  const dot = (dx, dy, r) => { ctx.beginPath(); ctx.ellipse(x + dx * rx, y + dy * ry, rx * r, ry * r, 0, 0, TAU); ctx.fill() }
  if (shut < 0.97 && !glow) {
    const px = gx * 0.36, py = 0.06 + gy * 0.3
    ctx.fillStyle = ink('#1a0e08'); dot(px, py, 0.55)
    ctx.fillStyle = ink('#ffffff'); dot(px - 0.18, py - 0.22, 0.19)
    if (ry > 5) dot(px + 0.22, py + 0.22, 0.09)
  }
  if (shut <= 0.03) return
  ctx.save()
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.clip()
  // The edge of the lid is a curve that starts arched over the eye and ends
  // bowed under it, like a real one going round a ball.
  const edge = y - ry * 1.05 + ry * 1.25 * shut, bow = ry * (shut * 1.35 - 0.5)
  const lid = () => { ctx.moveTo(x - rx * 1.1, edge); ctx.quadraticCurveTo(x, edge + bow, x + rx * 1.1, edge) }
  ctx.beginPath(); lid(); ctx.lineTo(x + rx * 1.1, y - ry * 1.2); ctx.lineTo(x - rx * 1.1, y - ry * 1.2); ctx.closePath()
  ctx.fillStyle = ink(body); ctx.fill()
  ctx.beginPath(); lid()
  ctx.strokeStyle = ink('#1a0e08'); ctx.lineWidth = Math.max(0.8, ry * 0.15); ctx.stroke()
  ctx.restore()
}

// --- Painting a section -------------------------------------------------------------
const MIDDLE = 0.47
/** Where the glowing book stands in the secret bookcase. Second shelf down. */
export const SECRET_BOOK = { x: 0.6, y: 0.44 }
const FIXED = { shelf: 0.905, secret: 0.905, ivy: 0.05, mushrooms: 0.905, torch: 0.385 }
const squeeze = shape => ({ sx: Math.min(1, 1 / shape), sy: Math.min(1, shape) })

function paint(ctx, w, wing, piece, nest, shape) {
  const S = TEX
  // One stream of numbers per section, so it is painted the same every time.
  let n = 0
  const rnd = () => hash(++n, wing * 31 + piece.length, piece.charCodeAt(0)) / 4294967296

  stones(ctx, S, w, rnd, piece === 'worn')
  // Darker towards the floor, where light does not reach.
  ctx.fillStyle = ramp(ctx, 0, 0, 0, S, 'rgba(255,255,255,0.07)', 'rgba(0,0,0,0)', 'rgba(8,4,24,0.34)')
  ctx.fillRect(0, 0, S, S)

  const kind = piece.replace(/\d$/, '')
  ctx.save()
  // Narrower on a wide screen, shorter on a tall one, about whatever the piece
  // is fixed by: a bookcase stands on the plinth and ivy hangs from the cornice.
  const fix = S * (FIXED[kind] ?? MIDDLE), { sx, sy } = squeeze(shape)
  ctx.translate(S / 2, fix)
  ctx.scale(sx, sy)
  ctx.translate(-S / 2, -fix)
  PIECES[kind]?.(ctx, S, w, rnd, { wing, nest, sitter: +piece.slice(-1) })
  ctx.restore()
  furniture(ctx, S, w)
  grain(ctx, 0, 0, S, S, 17 + wing, 0.05)
}

/** Blocks laid in courses: each lit from the upper left, no two quite alike. */
function stones(ctx, S, w, rnd, worn) {
  ctx.fillStyle = w.mortar
  ctx.fillRect(0, 0, S, S)
  const ch = S / COURSES, gap = S * 0.011
  for (let row = 0; row < COURSES; row++) {
    // Half a block along on alternate rows. Three to a row, wrapping, so the
    // block that leaves on the right comes back on the left.
    const bw = S / 3, off = row % 2 ? -bw / 2 : 0
    for (let i = 0; i < 4; i++) {
      const same = i === 3 && off            // the wrapped one is the first one
      const t = same ? row * 0.37 % 1 : i === 0 && off ? row * 0.37 % 1 : rnd()
      const x = off + i * bw + gap / 2, y = row * ch + gap / 2, bW = bw - gap, bH = ch - gap
      const block = () => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bW, bH, S * 0.014) : ctx.rect(x, y, bW, bH) }
      block()
      const base = (t - 0.5) * 0.26
      ctx.fillStyle = ramp(ctx, x, y, x + bW * 0.4, y + bH, tone(w.stone, base + 0.16), tone(w.stone, base), tone(w.stone, base - 0.2))
      ctx.fill()
      ctx.save(); block(); ctx.clip()
      ctx.lineWidth = S * 0.011
      ctx.strokeStyle = 'rgba(255,255,255,0.17)'
      ctx.beginPath(); ctx.moveTo(x, y + bH); ctx.lineTo(x, y); ctx.lineTo(x + bW, y); ctx.stroke()
      ctx.strokeStyle = 'rgba(8,4,28,0.36)'
      ctx.beginPath(); ctx.moveTo(x + bW, y); ctx.lineTo(x + bW, y + bH); ctx.lineTo(x, y + bH); ctx.stroke()
      if (worn && !same && !(i === 0 && off) && rnd() < 0.5) crack(ctx, x + bW * rnd(), y, bH, rnd)
      ctx.restore()
    }
  }
}

function crack(ctx, x, y, h, rnd) {
  ctx.strokeStyle = 'rgba(10,5,30,0.55)'
  ctx.lineWidth = TEX * 0.005
  ctx.beginPath(); ctx.moveTo(x, y)
  for (let i = 1; i <= 4; i++) ctx.lineTo(x += (rnd() - 0.5) * h * 0.5, y + (h * i) / 4)
  ctx.stroke()
}

/** Cornice, plinth and the two half pillars: the parts every section shares. */
function furniture(ctx, S, w) {
  const top = S * 0.062, foot = S * 0.905
  // Shadow the pillars throw on the wall between them.
  const p = S * PILLAR
  ctx.fillStyle = ramp(ctx, p, 0, p + S * 0.05, 0, 'rgba(6,3,20,0.5)', 'rgba(6,3,20,0)')
  ctx.fillRect(p, 0, S * 0.05, S)
  ctx.fillStyle = ramp(ctx, S - p - S * 0.03, 0, S - p, 0, 'rgba(6,3,20,0)', 'rgba(6,3,20,0.4)')
  ctx.fillRect(S - p - S * 0.03, 0, S * 0.03, S)
  // …and the cornice throws downwards.
  ctx.fillStyle = ramp(ctx, 0, top, 0, top + S * 0.05, 'rgba(6,3,20,0.5)', 'rgba(6,3,20,0)')
  ctx.fillRect(0, top, S, S * 0.05)

  ctx.fillStyle = ramp(ctx, 0, foot, 0, S, tone(w.trim, -0.12), tone(w.stone, -0.2), tone(w.stone, -0.5))
  ctx.fillRect(0, foot, S, S - foot)
  ctx.fillStyle = tone(w.trim, 0.25)
  ctx.fillRect(0, foot, S, S * 0.008)
  ctx.fillStyle = ramp(ctx, 0, 0, 0, top, tone(w.trim, 0.3), w.trim, tone(w.trim, -0.45))
  ctx.fillRect(0, 0, S, top)
  ctx.fillStyle = 'rgba(8,4,28,0.4)'
  ctx.fillRect(0, top * 0.62, S, S * 0.006)

  // Two halves of one round pillar: the right half of it at our left edge, and
  // the left half at our right, meeting at the brightest part.
  const half = (x, flip, width, y0, y1) => {
    ctx.fillStyle = flip
      ? ramp(ctx, x, 0, x + width, 0, tone(w.trim, -0.3), tone(w.trim, 0.12), tone(w.trim, 0.2))
      : ramp(ctx, x, 0, x + width, 0, tone(w.trim, 0.2), tone(w.trim, -0.2), tone(w.trim, -0.66))
    ctx.fillRect(x, y0, width, y1 - y0)
  }
  for (const [wide, y0, y1] of [[1, 0, S], [1.34, S * 0.05, S * 0.1], [1.34, foot - S * 0.02, S]]) {
    half(0, false, p * wide, y0, y1)
    half(S - p * wide, true, p * wide, y0, y1)
  }
  ctx.fillStyle = 'rgba(8,4,28,0.35)'
  for (const y of [S * 0.1, foot - S * 0.026]) {
    ctx.fillRect(0, y, p * 1.34, S * 0.006)
    ctx.fillRect(S - p * 1.34, y, p * 1.34, S * 0.006)
  }
}

/** A round-topped opening, in panel units. */
function arch(ctx, S, x0, x1, yTop, yBot) {
  const r = (x1 - x0) / 2
  ctx.beginPath()
  ctx.moveTo(x0 * S, yBot * S)
  ctx.lineTo(x0 * S, (yTop + r) * S)
  ctx.arc((x0 + r) * S, (yTop + r) * S, r * S, Math.PI, 0)
  ctx.lineTo(x1 * S, yBot * S)
  ctx.closePath()
}

function star(ctx, x, y, r, col) {
  ctx.fillStyle = col
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2, q = i % 2 ? r * 0.36 : r
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  ctx.fill()
}

const PIECES = {
  /** Her own nest's colours. Before she has one, a plain star. */
  banner(ctx, S, w, rnd, { nest }) {
    const n = nest && nestById(nest)
    const x0 = S * 0.27, x1 = S * 0.73, y0 = S * 0.17, y1 = S * 0.76, mid = S / 2
    const cloth = n?.shield || w.carpet
    const shape = () => {
      ctx.beginPath()
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1 - S * 0.09)
      ctx.lineTo(mid, y1); ctx.lineTo(x0, y1 - S * 0.09); ctx.closePath()
    }
    ctx.save(); ctx.translate(S * 0.014, S * 0.018); shape(); ctx.fillStyle = 'rgba(6,3,20,0.45)'; ctx.fill(); ctx.restore()
    shape(); ctx.fillStyle = tone(cloth, -0.1); ctx.fill()
    ctx.save(); shape(); ctx.clip()
    // Folds: cloth hung from a rod falls in soft columns.
    for (let i = 0; i < 5; i++) {
      const x = x0 + ((x1 - x0) * i) / 5
      ctx.fillStyle = ramp(ctx, x, 0, x + (x1 - x0) / 5, 0, 'rgba(255,255,255,0.13)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.26)')
      ctx.fillRect(x, y0, (x1 - x0) / 5, y1 - y0)
    }
    ctx.restore()
    ctx.strokeStyle = '#d9b05e'; ctx.lineWidth = S * 0.012; shape(); ctx.stroke()
    if (n) drawCrest(ctx, { x: mid, y: S * 0.27, w: S * 0.27, nest: n })
    else star(ctx, mid, S * 0.42, S * 0.12, '#e9c879')
    ctx.fillStyle = ramp(ctx, 0, y0 - S * 0.025, 0, y0 + S * 0.01, '#ffe7ae', '#c8953f', '#6a4718')
    ctx.fillRect(x0 - S * 0.045, y0 - S * 0.02, x1 - x0 + S * 0.09, S * 0.026)
    for (const x of [x0 - S * 0.045, x1 + S * 0.045]) { ctx.beginPath(); ctx.arc(x, y0 - S * 0.007, S * 0.02, 0, TAU); ctx.fill() }
  },

  /** The bracket. The flame is alive, so the renderer draws it: see FLAME_V. */
  torch(ctx, S) {
    glow(ctx, S / 2, S * 0.34, S * 0.36, '255,160,70', 0.55)
    ctx.fillStyle = 'rgba(6,3,20,0.4)'
    ctx.fillRect(S * 0.487, S * 0.45, S * 0.055, S * 0.2)
    const iron = ramp(ctx, S * 0.46, 0, S * 0.54, 0, '#6d6480', '#3a3350', '#1c1730')
    ctx.fillStyle = iron
    ctx.fillRect(S * 0.475, S * 0.44, S * 0.05, S * 0.19)
    ctx.beginPath()
    ctx.moveTo(S * 0.43, S * 0.4); ctx.lineTo(S * 0.57, S * 0.4)
    ctx.lineTo(S * 0.535, S * 0.47); ctx.lineTo(S * 0.465, S * 0.47); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#c8953f'
    ctx.fillRect(S * 0.425, S * 0.394, S * 0.15, S * 0.014)
    ctx.beginPath(); ctx.arc(S / 2, S * 0.635, S * 0.022, 0, TAU); ctx.fill()
  },

  /** A creature sat for its picture. */
  portrait(ctx, S, w, rnd, { sitter }) {
    const x = S * 0.255, y = S * 0.2, W = S * 0.49, H = S * 0.54, f = S * 0.042
    ctx.fillStyle = 'rgba(6,3,20,0.5)'
    ctx.fillRect(x + S * 0.016, y + S * 0.022, W, H)
    ctx.fillStyle = ramp(ctx, x, y, x + W, y + H, '#ffe7ae', '#c8953f', '#7a531d')
    ctx.fillRect(x, y, W, H)
    ctx.strokeStyle = 'rgba(70,40,8,0.6)'; ctx.lineWidth = S * 0.006
    ctx.strokeRect(x + f * 0.45, y + f * 0.45, W - f * 0.9, H - f * 0.9)
    ctx.save()
    ctx.beginPath(); ctx.rect(x + f, y + f, W - f * 2, H - f * 2); ctx.clip()
    ctx.fillStyle = ramp(ctx, 0, y, 0, y + H, '#3f5b6e', '#6d6a62', '#2d2436')
    ctx.fillRect(x, y, W, H)
    glow(ctx, x + W * 0.36, y + H * 0.3, W * 0.6, '255,240,200', 0.35)
    const deep = SITTERS[CREATURES[sitter % CREATURES.length].id]
    if (deep) {
      ctx.fillStyle = ramp(ctx, 0, y, 0, y + H, '#1d2a38', '#3a3344', '#15101c'); ctx.fillRect(x, y, W, H)
      glow(ctx, x + W * 0.5, y + H * 0.42, W * 0.62, '190,170,220', 0.32)
      ctx.drawImage(deep.img, S * FRAME.x, S * FRAME.y, S * FRAME.w, S * FRAME.h)
    } else drawCreature(ctx, { x: S / 2, y: S * SITTER.foot, h: S * SITTER.h, creature: CREATURES[sitter % CREATURES.length], t: 0, blank: true })
    ctx.fillStyle = ramp(ctx, x, y, x + W, y + H, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)', 'rgba(20,8,0,0.3)')
    ctx.fillRect(x, y, W, H)
    ctx.restore()
    ctx.fillStyle = '#d9b05e'
    ctx.fillRect(S * 0.43, y + H + S * 0.015, S * 0.14, S * 0.03)
  },

  /** Night, through a pointed window, with the moon in it. */
  window(ctx, S, w, rnd) {
    const [x0, x1, t, b] = [0.29, 0.71, 0.16, 0.76]
    glow(ctx, S / 2, S * 0.44, S * 0.42, '150,190,255', 0.3)
    arch(ctx, S, x0 - 0.045, x1 + 0.045, t - 0.045, b + 0.03)
    ctx.fillStyle = ramp(ctx, S * 0.25, 0, S * 0.75, 0, tone(w.trim, 0.3), w.trim, tone(w.trim, -0.4)); ctx.fill()
    ctx.save(); arch(ctx, S, x0, x1, t, b); ctx.clip()
    ctx.fillStyle = ramp(ctx, 0, S * t, 0, S * b, '#0c1440', '#2b3f94', '#7d8fd8')
    ctx.fillRect(0, 0, S, S)
    for (let i = 0; i < 22; i++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + rnd() * 0.6})`; const r = S * (0.002 + rnd() * 0.004); ctx.beginPath(); ctx.arc(S * (x0 + rnd() * 0.42), S * (t + rnd() * 0.45), r, 0, TAU); ctx.fill() }
    glow(ctx, S * 0.57, S * 0.33, S * 0.17, '255,250,225', 0.6)
    ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(S * 0.57, S * 0.33, S * 0.062, 0, TAU); ctx.fill()
    ctx.fillStyle = 'rgba(190,180,200,0.35)'
    for (const [cx, cy, r] of [[0.55, 0.315, 0.014], [0.59, 0.35, 0.018], [0.575, 0.3, 0.008]]) { ctx.beginPath(); ctx.arc(S * cx, S * cy, S * r, 0, TAU); ctx.fill() }
    // Hills, then the leading across the glass.
    ctx.fillStyle = '#1a2358'
    ctx.beginPath(); ctx.moveTo(S * x0, S * 0.7); ctx.quadraticCurveTo(S * 0.42, S * 0.58, S * 0.55, S * 0.68); ctx.quadraticCurveTo(S * 0.65, S * 0.61, S * x1, S * 0.67); ctx.lineTo(S * x1, S); ctx.lineTo(S * x0, S); ctx.fill()
    ctx.strokeStyle = tone(w.mortar, -0.2); ctx.lineWidth = S * 0.013
    ctx.beginPath(); ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); ctx.moveTo(0, S * 0.46); ctx.lineTo(S, S * 0.46); ctx.stroke()
    ctx.restore()
    ctx.strokeStyle = 'rgba(8,4,28,0.55)'; ctx.lineWidth = S * 0.012; arch(ctx, S, x0, x1, t, b); ctx.stroke()
    ctx.fillStyle = tone(w.trim, 0.2); ctx.fillRect(S * 0.225, S * 0.765, S * 0.55, S * 0.035)
  },

  /** Books, and the two or three things that end up on a shelf of books. */
  shelf(ctx, S, w, rnd) {
    const x = S * 0.17, y = S * 0.15, W = S * 0.66, H = S * 0.755
    ctx.fillStyle = 'rgba(6,3,20,0.5)'; ctx.fillRect(x + S * 0.012, y + S * 0.016, W, H)
    ctx.fillStyle = ramp(ctx, x, 0, x + W, 0, '#94623a', '#6b4428', '#432815'); ctx.fillRect(x, y, W, H)
    const cols = ['#a8433f', '#3f7a6a', '#c8953f', '#4a5cae', '#7a4a94', '#b86a3a', '#5a8a48', '#cbb890']
    const f = S * 0.03, rows = 4, rh = (H - f) / rows
    for (let r = 0; r < rows; r++) {
      const top = y + f + r * rh, h = rh - f, base = top + h
      ctx.fillStyle = ramp(ctx, 0, top, 0, base, '#150a14', '#2c1720'); ctx.fillRect(x + f, top, W - f * 2, h)
      let bx = x + f + S * 0.004
      const end = x + W - f
      const extra = r === 1 ? 'globe' : r === 2 ? 'potion' : null, at = 0.3 + rnd() * 0.35
      let done = false
      while (bx < end - S * 0.02) {
        if (extra && !done && bx > x + W * at) {
          done = true
          const cx = bx + S * 0.055
          if (extra === 'globe') {
            ctx.fillStyle = '#c8953f'; ctx.fillRect(cx - S * 0.028, base - S * 0.012, S * 0.056, S * 0.012)
            const g = ctx.createRadialGradient(cx - S * 0.016, base - S * 0.075, 0, cx, base - S * 0.058, S * 0.046)
            g.addColorStop(0, '#bfe8ff'); g.addColorStop(0.5, '#3f86b8'); g.addColorStop(1, '#173a5e')
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, base - S * 0.056, S * 0.044, 0, TAU); ctx.fill()
          } else {
            glow(ctx, cx, base - S * 0.04, S * 0.07, '130,255,190', 0.5)
            ctx.fillStyle = '#6fe0a8'; ctx.beginPath(); ctx.arc(cx, base - S * 0.036, S * 0.034, 0, TAU); ctx.fill()
            ctx.fillStyle = '#bff5dc'; ctx.fillRect(cx - S * 0.01, base - S * 0.095, S * 0.02, S * 0.035)
            ctx.fillStyle = '#94623a'; ctx.fillRect(cx - S * 0.013, base - S * 0.108, S * 0.026, S * 0.016)
          }
          bx += S * 0.115
          continue
        }
        const bw = Math.min(S * (0.022 + rnd() * 0.022), end - bx), bh = h * (0.68 + rnd() * 0.26), c = cols[Math.floor(rnd() * cols.length)]
        ctx.fillStyle = ramp(ctx, bx, 0, bx + bw, 0, tone(c, 0.12), c, tone(c, -0.45))
        ctx.fillRect(bx, base - bh, bw - 1, bh)
        ctx.fillStyle = 'rgba(255,226,160,0.6)'
        ctx.fillRect(bx, base - bh * 0.82, bw - 1, S * 0.006)
        if (rnd() < 0.5) ctx.fillRect(bx, base - bh * 0.22, bw - 1, S * 0.006)
        bx += bw
      }
      ctx.fillStyle = 'rgba(8,3,10,0.45)'; ctx.fillRect(x + f, top, W - f * 2, S * 0.016)
      ctx.fillStyle = '#a87446'; ctx.fillRect(x + f * 0.5, base, W - f, S * 0.008)
    }
  },

  /**
   * The bookcase that is a door. The same shelves with light behind them: it
   * gets out all round the frame, and one of the books is glowing.
   */
  secret(ctx, S, w, rnd, more) {
    const x = S * 0.17, y = S * 0.15, W = S * 0.66, H = S * 0.755
    glow(ctx, S / 2, S * 0.5, S * 0.52, '255,206,110', 0.55)
    PIECES.shelf(ctx, S, w, rnd, more)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,226,150,0.95)'; ctx.lineWidth = S * 0.011
    ctx.shadowColor = '#ffd070'; ctx.shadowBlur = S * 0.05
    for (let i = 0; i < 2; i++) ctx.strokeRect(x - S * 0.004, y - S * 0.004, W + S * 0.008, H + S * 0.004)
    ctx.restore()
    const { x: bx, y: by } = SECRET_BOOK
    glow(ctx, S * bx, S * by, S * 0.13, '255,226,150', 0.85)
    ctx.fillStyle = ramp(ctx, S * (bx - 0.024), 0, S * (bx + 0.024), 0, '#fff6d0', '#ffd668', '#d18f24')
    ctx.fillRect(S * (bx - 0.024), S * (by - 0.07), S * 0.048, S * 0.14)
    ctx.fillStyle = '#8a4f10'
    ctx.fillRect(S * (bx - 0.024), S * (by - 0.045), S * 0.048, S * 0.008); ctx.fillRect(S * (bx - 0.024), S * (by + 0.036), S * 0.048, S * 0.008)
  },

  /** An alcove. Candles in the library, a crystal under the stars. */
  niche(ctx, S, w, rnd, { wing }) {
    const [x0, x1, t, b] = [0.28, 0.72, 0.2, 0.78]
    arch(ctx, S, x0 - 0.04, x1 + 0.04, t - 0.04, b + 0.02)
    ctx.fillStyle = ramp(ctx, S * 0.25, 0, S * 0.75, 0, tone(w.trim, 0.25), w.trim, tone(w.trim, -0.4)); ctx.fill()
    ctx.save(); arch(ctx, S, x0, x1, t, b); ctx.clip()
    ctx.fillStyle = ramp(ctx, S * x0, 0, S * x1, 0, '#0e0822', '#241a44', '#30235a'); ctx.fillRect(0, 0, S, S)
    const crystal = WINGS[wing].id === 'observatory'
    glow(ctx, S / 2, S * 0.56, S * 0.34, crystal ? '140,190,255' : '255,180,90', 0.6)
    ctx.fillStyle = tone(w.stone, -0.1); ctx.fillRect(0, S * 0.72, S, S)
    if (crystal) {
      for (const [cx, hh, ww, lean] of [[0.42, 0.17, 0.045, -0.03], [0.59, 0.21, 0.05, 0.035], [0.5, 0.34, 0.07, 0]]) {
        const tip = [S * (cx + lean), S * (0.73 - hh)], sh = S * (0.73 - hh * 0.72)
        ctx.fillStyle = '#dff0ff'; ctx.beginPath(); ctx.moveTo(...tip); ctx.lineTo(S * (cx - ww / 2 + lean), sh); ctx.lineTo(S * (cx - ww / 2), S * 0.73); ctx.lineTo(S * cx, S * 0.73); ctx.fill()
        ctx.fillStyle = '#5a8fe6'; ctx.beginPath(); ctx.moveTo(...tip); ctx.lineTo(S * (cx + ww / 2 + lean), sh); ctx.lineTo(S * (cx + ww / 2), S * 0.73); ctx.lineTo(S * cx, S * 0.73); ctx.fill()
      }
    } else {
      for (const [cx, hh] of [[0.4, 0.13], [0.5, 0.22], [0.6, 0.16]]) {
        ctx.fillStyle = ramp(ctx, S * (cx - 0.03), 0, S * (cx + 0.03), 0, '#fff6dc', '#e9cf9e', '#a07c50')
        ctx.fillRect(S * (cx - 0.028), S * (0.73 - hh), S * 0.056, S * hh)
        glow(ctx, S * cx, S * (0.7 - hh), S * 0.09, '255,200,110', 0.8)
        ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(S * cx, S * (0.7 - hh), S * 0.011, S * 0.026, 0, 0, TAU); ctx.fill()
      }
    }
    ctx.fillStyle = ramp(ctx, S * x0, 0, S * (x0 + 0.1), 0, 'rgba(4,2,16,0.7)', 'rgba(4,2,16,0)'); ctx.fillRect(S * x0, 0, S * 0.1, S)
    ctx.restore()
  },

  /** It got in through the cornice and nobody has had the heart. */
  ivy(ctx, S, w, rnd) {
    for (let v = 0; v < 7; v++) {
      let x = S * (0.2 + v * 0.1 + (rnd() - 0.5) * 0.05), y = S * 0.05
      const len = S * (0.35 + rnd() * 0.42), steps = 16
      const pts = [[x, y]]
      for (let i = 0; i < steps; i++) { x += (rnd() - 0.5) * S * 0.04; x = Math.max(S * PANEL.l, Math.min(S * PANEL.r, x)); y += len / steps; pts.push([x, y]) }
      ctx.strokeStyle = '#2c4a2a'; ctx.lineWidth = S * 0.008
      ctx.beginPath(); pts.forEach(p => ctx.lineTo(...p)); ctx.stroke()
      pts.forEach(([px, py], i) => {
        for (const s of [-1, 1]) {
          const lx = px + s * S * (0.018 + rnd() * 0.016), ly = py + S * rnd() * 0.02, r = S * (0.017 + rnd() * 0.013) * (1.15 - i / steps / 2)
          ctx.fillStyle = 'rgba(4,12,16,0.35)'; ctx.beginPath(); ctx.ellipse(lx + r * 0.3, ly + r * 0.5, r, r * 0.8, s * 0.7, 0, TAU); ctx.fill()
          ctx.fillStyle = tone(['#3f8f55', '#5aa860', '#2f7a50', '#7cc06a'][Math.floor(rnd() * 4)], (rnd() - 0.5) * 0.2)
          ctx.beginPath(); ctx.ellipse(lx, ly, r * 1.1, r * 0.72, s * 0.7, 0, TAU); ctx.fill()
          ctx.strokeStyle = 'rgba(230,255,210,0.35)'; ctx.lineWidth = S * 0.003
          ctx.beginPath(); ctx.moveTo(lx - r * 0.7, ly - s * r * 0.5); ctx.lineTo(lx + r * 0.7, ly + s * r * 0.5); ctx.stroke()
        }
        if (rnd() < 0.17) {
          const c = rnd() < 0.5 ? '#f4c6e4' : '#fff1c0'
          for (let k = 0; k < 5; k++) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px + Math.cos((k * TAU) / 5) * S * 0.012, py + Math.sin((k * TAU) / 5) * S * 0.012, S * 0.01, 0, TAU); ctx.fill() }
          ctx.fillStyle = '#e8a93f'; ctx.beginPath(); ctx.arc(px, py, S * 0.007, 0, TAU); ctx.fill()
        }
      })
    }
  },

  /** Shelf fungus, faintly alight, up a damp corner of the garden wall. */
  mushrooms(ctx, S, w, rnd) {
    glow(ctx, S / 2, S * 0.66, S * 0.4, '110,240,190', 0.34)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = tone('#3f8a58', (rnd() - 0.5) * 0.4, 0.55)
      const a = rnd() * 0.66 + 0.17
      ctx.beginPath(); ctx.ellipse(S * a, S * (0.9 - rnd() * rnd() * 0.24), S * (0.012 + rnd() * 0.02), S * 0.01, 0, 0, TAU); ctx.fill()
    }
    for (const [cx, cy, r] of [[0.36, 0.42, 0.05], [0.62, 0.36, 0.045], [0.5, 0.52, 0.075], [0.3, 0.6, 0.07], [0.68, 0.58, 0.08], [0.44, 0.7, 0.09], [0.62, 0.77, 0.07]]) {
      const X = S * cx, Y = S * cy, q = S * r
      ctx.fillStyle = 'rgba(4,12,18,0.4)'; ctx.beginPath(); ctx.ellipse(X + q * 0.12, Y + q * 0.34, q, q * 0.4, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = '#e8fff2'; ctx.beginPath(); ctx.ellipse(X, Y, q, q * 0.3, 0, 0, Math.PI); ctx.fill()
      ctx.strokeStyle = 'rgba(70,160,130,0.6)'; ctx.lineWidth = S * 0.003
      for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + (k / 3.4) * q, Y + q * 0.26 * Math.sqrt(1 - (k / 3.6) ** 2)); ctx.stroke() }
      const g = ctx.createRadialGradient(X - q * 0.35, Y - q * 0.45, 0, X, Y, q * 1.1)
      g.addColorStop(0, '#d8ffe8'); g.addColorStop(0.45, '#59d0a4'); g.addColorStop(1, '#1f7a70')
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y, q, q * 0.72, 0, Math.PI, TAU); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      for (const [a, c, d] of [[-0.4, -0.3, 0.1], [0.15, -0.46, 0.13], [0.5, -0.2, 0.08]]) { ctx.beginPath(); ctx.arc(X + a * q, Y + c * q, d * q, 0, TAU); ctx.fill() }
    }
  },

  /** A brass chart of the sky, with somebody's constellations ruled on it. */
  chart(ctx, S, w, rnd) {
    const cx = S / 2, cy = S * 0.46, R = S * 0.27
    ctx.fillStyle = 'rgba(6,3,20,0.5)'; ctx.beginPath(); ctx.arc(cx + S * 0.014, cy + S * 0.018, R, 0, TAU); ctx.fill()
    ctx.fillStyle = ramp(ctx, cx - R, cy - R, cx + R, cy + R, '#ffe7ae', '#c8953f', '#6a4718')
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill()
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R)
    g.addColorStop(0, '#2c4290'); g.addColorStop(1, '#0c1338')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 0.84, 0, TAU); ctx.fill()
    ctx.strokeStyle = 'rgba(255,226,160,0.45)'; ctx.lineWidth = S * 0.004
    for (const q of [0.3, 0.58]) { ctx.beginPath(); ctx.arc(cx, cy, R * q, 0, TAU); ctx.stroke() }
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.8, R * 0.34, 0.5, 0, TAU); ctx.stroke()
    ctx.strokeStyle = 'rgba(90,50,10,0.8)'; ctx.lineWidth = S * 0.005
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.87, cy + Math.sin(a) * R * 0.87); ctx.lineTo(cx + Math.cos(a) * R * (i % 6 ? 0.92 : 0.97), cy + Math.sin(a) * R * (i % 6 ? 0.92 : 0.97)); ctx.stroke() }
    for (const path of [[[-0.55, -0.2], [-0.3, -0.45], [-0.02, -0.36], [0.2, -0.56]], [[0.5, -0.1], [0.3, 0.18], [0.46, 0.44], [0.12, 0.5], [0.3, 0.18]], [[-0.5, 0.22], [-0.3, 0.42], [-0.12, 0.16], [-0.5, 0.22]]]) {
      ctx.strokeStyle = 'rgba(190,215,255,0.75)'; ctx.lineWidth = S * 0.005
      ctx.beginPath(); path.forEach(([a, b]) => ctx.lineTo(cx + a * R, cy + b * R)); ctx.stroke()
      path.forEach(([a, b]) => star(ctx, cx + a * R, cy + b * R, S * 0.017, '#fff6d8'))
    }
    glow(ctx, cx, cy, R * 0.3, '255,220,140', 0.7)
    ctx.fillStyle = '#ffdf92'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.11, 0, TAU); ctx.fill()
  },
}
