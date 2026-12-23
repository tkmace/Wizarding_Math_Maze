// --- Drawing the trinkets -----------------------------------------------------
// Everything here is drawn in the PORTRAIT's coordinate space: origin at the
// centre of the head, +y downwards, one unit = the head radius R. That is the
// same space engine/portrait.js works in, so a trinket placed on the brow stays
// on the brow whether the wizard is 200px tall on the castle screen or 40px
// tall on a wardrobe tile — and it follows her head tilt for free, because the
// caller has already rotated the canvas.
//
// Each trinket owns a different part of the figure, so every combination can be
// worn at once without two of them landing in the same place.
//
//   circlet     the brow — drawn in portrait.js, before the hat goes on
//   spectacles  the eyes
//   pendant     the throat, above the collar
//   moth        the air above her left shoulder
//   crystal     the air beside her right arm
//   wand        held up on her left
//   witchhat    the head — handled in portrait.js, see drawHat('witch')
//   rat         perched on her right shoulder, inboard
//   toad        squatting on her right shoulder, outboard and lower
//   cat         draped over her left shoulder, tail over the edge
//   cloak       over both shoulders, under everything that perches on them
//   magicmap    floating out beyond her left cheek
//   daily       rolled, tucked under her right arm
//   cauldron    carried at her front, below the collar
//   earrings    the ear lobes, or the upper ear — see below
//   owl         aloft, beside her head on the right
//
// WHERE THE SHOULDER ACTUALLY IS. drawShoulders() puts the top of the robe at
// y = 1.95R and the neck opening between x = ±0.52R, so the shoulder slope runs
// from about (±0.6R, 1.72R) outwards and downwards. The first version of these
// three sat at y = 1.0R, which is not her shoulder — it is beside her jaw, and
// they read as floating next to her face rather than riding on her. Anything
// that perches belongs in the band y = 1.55R to 1.9R.
//
// The rat and the toad share the right shoulder, at different heights and very
// different sizes. Worn together they crowd a little, which reads as two
// creatures on one shoulder rather than as a mistake; there are three
// companions and two shoulders, and a wizard carrying a menagerie should look
// like one.
//
// Drawn AFTER the hair and the hat, because a headband goes over hair and a
// pendant hangs over a collar. The two floating ones are drawn last of all so
// their glow lies over everything.

const TAU = Math.PI * 2

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v)

function parse(hex) {
  const n = parseInt(String(hex).slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgba(hex, a) {
  const [r, g, b] = parse(hex)
  return `rgba(${r},${g},${b},${a})`
}

function shade(hex, amt) {
  const [r, g, b] = parse(hex)
  const f = c => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)
  return `#${[f(r), f(g), f(b)].map(v => clamp01(v / 255) * 255 | 0)
    .map(v => v.toString(16).padStart(2, '0')).join('')}`
}

/** A soft round glow — the thing that makes a gem look lit rather than painted. */
function glow(ctx, x, y, r, hex, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, rgba(hex, alpha))
  g.addColorStop(0.45, rgba(hex, alpha * 0.35))
  g.addColorStop(1, rgba(hex, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

/** A cut stone: two lit facets, two dark, and a specular chip. */
function gem(ctx, x, y, rx, ry, hex, rot = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.beginPath()
  ctx.moveTo(0, -ry)
  ctx.lineTo(rx, -ry * 0.18)
  ctx.lineTo(0, ry)
  ctx.lineTo(-rx, -ry * 0.18)
  ctx.closePath()
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry)
  g.addColorStop(0, shade(hex, 0.55))
  g.addColorStop(0.45, hex)
  g.addColorStop(1, shade(hex, -0.45))
  ctx.fillStyle = g
  ctx.fill()
  // The near facet, catching the light.
  ctx.beginPath()
  ctx.moveTo(0, -ry)
  ctx.lineTo(-rx, -ry * 0.18)
  ctx.lineTo(0, ry * 0.2)
  ctx.closePath()
  ctx.fillStyle = rgba('#ffffff', 0.3)
  ctx.fill()
  ctx.strokeStyle = rgba('#ffffff', 0.55)
  ctx.lineWidth = Math.max(0.4, rx * 0.12)
  ctx.beginPath()
  ctx.moveTo(0, -ry)
  ctx.lineTo(rx, -ry * 0.18)
  ctx.lineTo(0, ry)
  ctx.lineTo(-rx, -ry * 0.18)
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

/**
 * @param o.R    head radius in pixels
 * @param o.ids  trinket ids being worn
 * @param o.wiz  the WIZARDS entry, for where her eyes actually are
 * @param o.form the worn form, for the trim colour
 * @param o.t    milliseconds
 */
export function drawTrinkets(ctx, o) {
  const { R, ids, wiz, form, t = 0 } = o
  if (!ids?.length || !R) return
  const trim = form?.trim || '#cfcff0'
  const has = id => ids.includes(id)

  // The cloak goes on before anything that sits on a shoulder, because a cat
  // under a cloak is a lump.
  if (has('cloak')) drawCloak(ctx, R, t)
  if (has('spectacles')) drawSpectacles(ctx, R, wiz)
  if (has('pendant')) drawPendant(ctx, R, t)
  if (has('wand')) drawWand(ctx, R, trim, t)
  if (has('magicmap')) drawMap(ctx, R, t)
  if (has('daily')) drawDaily(ctx, R, t)
  if (has('crystal')) drawCrystal(ctx, R, t)
  if (has('moth')) drawMoth(ctx, R, t)
  // The companions last, over everything: they sit in FRONT of her shoulders,
  // and a rat drawn under the collar is a rat inside her robe.
  if (has('cat')) drawCat(ctx, R, t)
  if (has('rat')) drawRat(ctx, R, t)
  if (has('toad')) drawToad(ctx, R, t)
  // Kinds are written into the id after a colon — see game/trinkets.js. The
  // drawing takes the kind; everything else about an owl is the same owl.
  // Before the owl and the earrings, because its light should fall UNDER the
  // things that float in front of her, not wash over them.
  if (has('cauldron')) drawCauldron(ctx, R, t)
  const owl = ids.find(id => id.split(':')[0] === 'owl')
  if (owl) drawOwl(ctx, R, t, owl.split(':')[1] || 'screech')
  // Both ear slots can be filled at once, so this is every earring she is
  // wearing rather than the first one found.
  for (const id of ids) {
    if (id.split(':')[0] === 'earrings') drawEarrings(ctx, R, id.split(':')[1] || 'hoops', t)
  }
}

/**
 * The same curios seen from behind her, for the maze.
 *
 * Three are left out because they are honestly not visible from here: the
 * spectacles, the pendant and the cauldron are all on her front. (The witch's
 * hat and the circlet are drawn with the head, as they are from the front.)
 *
 * The canvas is flipped, because her left is now on our left. The animals still
 * look at the camera: a cat that has turned round to see who is following is a
 * cat, and three furry backs would be three lumps.
 *
 * In three parts, because what moves all the time cannot be kept and reused with
 * what does not (see the head cache in wizardSprite.js), and the wand has to go
 * on before the cat it is behind:
 *
 *   'under'  the wand, whose tip is alight
 *   'still'  whatever can be drawn once and stamped
 *   'over'   the crystal and the moth, in the air on this side of her
 */
export function drawTrinketsBehind(ctx, { R, ids, form, t = 0, part }) {
  if (!ids?.length || !R) return
  const has = id => ids.includes(id)
  ctx.save()
  ctx.scale(-1, 1)
  if (part === 'under') {
    if (has('wand')) drawWand(ctx, R, form?.trim || '#cfcff0', t)
  } else if (part === 'over') {
    if (has('crystal')) drawCrystal(ctx, R, t)
    if (has('moth')) drawMoth(ctx, R, t)
  } else {
    if (has('magicmap')) drawMap(ctx, R, t)
    if (has('daily')) drawDaily(ctx, R, t)
    if (has('cat')) drawCat(ctx, R, t)
    if (has('rat')) drawRat(ctx, R, t)
    if (has('toad')) drawToad(ctx, R, t)
    for (const id of ids) {
      const [base, kind] = id.split(':')
      if (base === 'owl') drawOwl(ctx, R, t, kind || 'screech')
    }
  }
  ctx.restore()
}

/** Her earrings, for the caller to put on before her hair. */
export function drawEarringsBehind(ctx, { R, ids, t = 0 }) {
  if (!ids?.length) return
  ctx.save()
  ctx.scale(-1, 1)
  for (const id of ids) {
    const [base, kind] = id.split(':')
    if (base === 'earrings') drawEarrings(ctx, R, kind || 'hoops', t)
  }
  ctx.restore()
}

/**
 * The Invisibility Cloak, from the side that is mostly cloak.
 *
 * In a portrait it is a collar. From behind it is the whole garment, shoulder
 * to floor, so it gets its own shape: thin and cold like the other one, with
 * the robe showing through, and lit along its edges because on something you
 * can see through the edges are all there is. The figure stands about five head
 * radii below the middle of her head, and the cloth stops just short of that.
 */
export function drawCloakBehind(ctx, R, t) {
  const TOP = R * 1.32, HEM = R * 4.72
  const drape = () => {
    ctx.beginPath()
    ctx.moveTo(-R * 1.16, TOP + R * 0.2)
    ctx.quadraticCurveTo(0, TOP - R * 0.24, R * 1.16, TOP + R * 0.2)
    ctx.bezierCurveTo(R * 1.62, R * 2.5, R * 1.86, R * 3.6, R * 2.02, HEM - R * 0.1)
    ctx.quadraticCurveTo(R * 1.35, HEM + R * 0.22, R * 0.68, HEM)
    ctx.quadraticCurveTo(0, HEM + R * 0.24, -R * 0.68, HEM)
    ctx.quadraticCurveTo(-R * 1.35, HEM + R * 0.22, -R * 2.02, HEM - R * 0.1)
    ctx.bezierCurveTo(-R * 1.86, R * 3.6, -R * 1.62, R * 2.5, -R * 1.16, TOP + R * 0.2)
    ctx.closePath()
  }
  ctx.save()
  drape()
  const g = ctx.createLinearGradient(0, TOP, 0, HEM)
  g.addColorStop(0, 'rgba(210,228,255,0.5)')
  g.addColorStop(0.5, 'rgba(170,198,248,0.3)')
  g.addColorStop(1, 'rgba(150,184,244,0.2)')
  ctx.fillStyle = g
  ctx.fill()

  ctx.save()
  drape(); ctx.clip()
  const sx = (((t / 2600) % 1) * 6 - 3) * R
  const sh = ctx.createLinearGradient(sx - R * 0.6, TOP, sx + R * 0.6, TOP + R)
  sh.addColorStop(0, 'rgba(255,255,255,0)')
  sh.addColorStop(0.5, 'rgba(255,255,255,0.34)')
  sh.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sh
  ctx.fillRect(-R * 2.4, TOP - R * 0.3, R * 4.8, R * 4)
  ctx.strokeStyle = 'rgba(226,238,255,0.3)'
  ctx.lineWidth = Math.max(0.5, R * 0.04)
  for (const i of [-3, -2, -1, 1, 2, 3]) {
    ctx.beginPath()
    ctx.moveTo(i * R * 0.24, TOP + R * 0.1)
    ctx.quadraticCurveTo(i * R * 0.4, R * 2.8, i * R * 0.58, HEM + R * 0.2)
    ctx.stroke()
  }
  for (let i = 0; i < 14; i++) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t / 900 + i * 1.7))
    ctx.fillStyle = rgba('#ffffff', 0.75 * tw)
    ctx.beginPath()
    ctx.arc((((i * 7) % 19) / 19 - 0.47) * R * 3, TOP + (0.15 + ((i * 5) % 13) / 15) * (HEM - TOP), R * 0.04, 0, TAU)
    ctx.fill()
  }
  ctx.restore()

  drape()
  ctx.strokeStyle = 'rgba(236,246,255,0.6)'
  ctx.lineWidth = Math.max(0.6, R * 0.045)
  ctx.stroke()
  ctx.restore()
}

/**
 * The Invisibility Cloak.
 *
 * The joke is that you can see it. A cloak that actually hid her would be a
 * two-hundred-and-forty-rune purchase that makes her picture worse, so this one
 * is drawn the way an illustrator draws invisible: thin, cold, half-there, with
 * the robe and the night sky showing straight through it and a shimmer running
 * across it every few seconds.
 *
 * Drawn FIRST of the trinkets that touch the shoulders, so the cat and the rat
 * sit on top of it. A companion under the cloak is a lump.
 */
function drawCloak(ctx, R, t) {
  const TOP = R * 1.86

  // The robe's own silhouette, copied from drawShoulders in portrait.js. The
  // cloak is clipped to it, which is what stops it from being a poncho: the
  // first version drew a mantle that stuck out past her shoulders into the
  // night, and no amount of shimmer rescues a shape that is outside the body
  // it is supposed to be on. If the robe's shoulders ever change shape, these
  // numbers have to change with them.
  const ROBE_TOP = R * 1.95, ROBE_HALF = R * 2.05
  const robe = () => {
    ctx.beginPath()
    ctx.moveTo(-ROBE_HALF, R * 3.4)
    ctx.bezierCurveTo(-ROBE_HALF * 0.96, ROBE_TOP + R * 0.22, -R * 1.0, ROBE_TOP - R * 0.16, -R * 0.52, ROBE_TOP - R * 0.2)
    ctx.quadraticCurveTo(0, ROBE_TOP + R * 0.12, R * 0.52, ROBE_TOP - R * 0.2)
    ctx.bezierCurveTo(R * 1.0, ROBE_TOP - R * 0.16, ROBE_HALF * 0.96, ROBE_TOP + R * 0.22, ROBE_HALF, R * 3.4)
    ctx.closePath()
  }

  // The collar line: where the cloth crosses her, and the only edge of the
  // cloak that is drawn. Everything else runs off under the robe's outline.
  const collar = () => {
    ctx.beginPath()
    ctx.moveTo(-R * 2.3, R * 2.78)
    ctx.bezierCurveTo(-R * 1.7, R * 2.1, -R * 1.2, TOP + R * 0.04, -R * 0.5, TOP)
    ctx.quadraticCurveTo(0, TOP + R * 0.12, R * 0.5, TOP)
    ctx.bezierCurveTo(R * 1.2, TOP + R * 0.04, R * 1.7, R * 2.1, R * 2.3, R * 2.78)
  }
  const mantle = () => {
    collar()
    ctx.lineTo(R * 2.3, R * 3.5)
    ctx.lineTo(-R * 2.3, R * 3.5)
    ctx.closePath()
  }

  ctx.save()
  robe(); ctx.clip()

  mantle()
  const g = ctx.createLinearGradient(0, TOP, 0, R * 3.1)
  g.addColorStop(0, 'rgba(210,228,255,0.5)')
  g.addColorStop(0.45, 'rgba(170,198,248,0.26)')
  g.addColorStop(1, 'rgba(140,174,236,0.05)')
  ctx.fillStyle = g
  ctx.fill()

  ctx.save()
  mantle(); ctx.clip()

  // The shimmer: one pale diagonal band, travelling. This is the whole of the
  // animation, and it is what stops the cloak reading as a pane of blue glass.
  const sx = (((t / 2600) % 1) * 4.6 - 2.3) * R
  const sh = ctx.createLinearGradient(sx - R * 0.55, TOP, sx + R * 0.55, R * 3)
  sh.addColorStop(0, 'rgba(255,255,255,0)')
  sh.addColorStop(0.5, 'rgba(255,255,255,0.28)')
  sh.addColorStop(1, 'rgba(255,255,255,0)')
  // Fading as it falls. In a portrait the frame ends before the cloth does, but
  // on the full figure it stopped dead at her waist in a straight line.
  ctx.fillStyle = sh
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = 1 - i / 14
    ctx.fillRect(-R * 2.4, TOP + (R * 1.5 * i) / 14, R * 4.8, (R * 1.5) / 14)
  }
  ctx.globalAlpha = 1

  // Stars showing through, on a fixed lattice so they do not crawl. The two
  // multipliers were 37 and 53, which is one step back and one step on: every
  // star in the cloak stood in a single diagonal line.
  for (let i = 0; i < 11; i++) {
    const px = (((i * 7) % 19) / 19 - 0.5) * R * 4
    const py = TOP + (((i * 5) % 13) / 13) * R * 0.95
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t / 900 + i * 1.7))
    ctx.fillStyle = rgba('#ffffff', 0.6 * tw)
    ctx.beginPath(); ctx.arc(px, py, R * 0.017, 0, TAU); ctx.fill()
  }

  // The folds, fanning outwards and downwards from the throat.
  ctx.strokeStyle = 'rgba(226,238,255,0.2)'
  ctx.lineWidth = Math.max(0.4, R * 0.014)
  for (let i = -4; i <= 4; i++) {
    if (!i) continue
    ctx.beginPath()
    ctx.moveTo(i * R * 0.15, TOP + R * 0.08)
    ctx.quadraticCurveTo(i * R * 0.42, R * 2.4, i * R * 0.56, R * 3.1)
    ctx.stroke()
  }
  ctx.restore()

  // The collar catches the light along its whole sweep — a stroke on the open
  // curve, never on the closed shape, so the cloth has a top and no sides.
  ctx.strokeStyle = 'rgba(236,246,255,0.62)'
  ctx.lineWidth = Math.max(0.6, R * 0.03)
  ctx.lineCap = 'round'
  collar(); ctx.stroke()
  ctx.restore()

  // The clasp, at the throat. A cloak needs one solid thing, or the eye reads
  // the whole shape as a smear of light rather than as cloth.
  const cy = TOP + R * 0.1
  ctx.fillStyle = metal(ctx, -R * 0.1, cy - R * 0.1, R * 0.1, cy + R * 0.1, SILVER)
  ctx.beginPath(); ctx.ellipse(0, cy, R * 0.095, R * 0.08, 0, 0, TAU); ctx.fill()
  gem(ctx, 0, cy, R * 0.042, R * 0.058, '#9fd8ff')
  glow(ctx, 0, cy, R * 0.24, '#cfe9ff', 0.3)
}

/**
 * The Magic Map: a little scroll, open, floating out beyond her cheek.
 *
 * What it does is make the fog pull back two squares further — see `fogDepth`
 * in game/maze.js. That is invisible on the figure, so the drawing has to do
 * the saying: a map with the fog visibly peeling off it.
 */
function drawMap(ctx, R, t) {
  const x = -R * 1.6, y = R * 0.74 + Math.sin(t / 1700) * R * 0.07
  const W = R * 0.34, H = R * 0.27
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.1 + Math.sin(t / 2600) * 0.04)
  glow(ctx, 0, 0, R * 0.62, '#ffdf9a', 0.3)

  // The sheet, sagging a little between its rollers the way paper does.
  const sheet = () => {
    ctx.beginPath()
    ctx.moveTo(-W, -H)
    ctx.quadraticCurveTo(0, -H * 1.22, W, -H)
    ctx.lineTo(W, H)
    ctx.quadraticCurveTo(0, H * 1.22, -W, H)
    ctx.closePath()
  }
  sheet()
  const pg = ctx.createLinearGradient(-W, -H, W, H)
  pg.addColorStop(0, '#f2e6c4')
  pg.addColorStop(0.55, '#dfcfa4')
  pg.addColorStop(1, '#bda87c')
  ctx.fillStyle = pg
  ctx.fill()

  ctx.save()
  sheet(); ctx.clip()
  // A coastline, a road, and the cross that is the only thing anybody looks at.
  ctx.strokeStyle = 'rgba(96,70,42,0.55)'
  ctx.lineWidth = Math.max(0.4, R * 0.016)
  ctx.beginPath()
  ctx.moveTo(-W * 0.8, H * 0.5)
  ctx.bezierCurveTo(-W * 0.2, H * 0.1, -W * 0.1, -H * 0.5, W * 0.7, -H * 0.6)
  ctx.stroke()
  ctx.setLineDash([R * 0.03, R * 0.03])
  ctx.beginPath()
  ctx.moveTo(-W * 0.75, -H * 0.35)
  ctx.quadraticCurveTo(0, -H * 0.1, W * 0.55, H * 0.45)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(150,48,48,0.8)'
  ctx.lineWidth = Math.max(0.5, R * 0.022)
  const kx = W * 0.5, ky = H * 0.42, k = R * 0.045
  ctx.beginPath()
  ctx.moveTo(kx - k, ky - k); ctx.lineTo(kx + k, ky + k)
  ctx.moveTo(kx + k, ky - k); ctx.lineTo(kx - k, ky + k)
  ctx.stroke()
  // The fog, lifting off the left-hand edge — the thing the map is FOR.
  const fade = ctx.createLinearGradient(-W, 0, -W * 0.1, 0)
  fade.addColorStop(0, 'rgba(78,92,140,0.75)')
  fade.addColorStop(1, 'rgba(78,92,140,0)')
  ctx.fillStyle = fade
  ctx.fillRect(-W, -H * 1.3, W, H * 2.6)
  ctx.restore()

  // The rollers.
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = metal(ctx, sgn * W - R * 0.03, -H, sgn * W + R * 0.03, H, '#8a6a46')
    ctx.beginPath()
    ctx.roundRect(sgn * W - R * 0.028, -H * 1.16, R * 0.056, H * 2.32, R * 0.028)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * The Magician's Daily, rolled and tucked under her arm.
 *
 * The paper itself is read in the castle — see ui/Daily.jsx. This is just the
 * copy she is carrying, and it exists so that the most expensive thing on the
 * middle shelf is not invisible on her picture.
 */
function drawDaily(ctx, R, t) {
  // Low, under the arm. At 1.86R it was the same height as the toad and stuck
  // out from behind him like a tail.
  const x = R * 1.58, y = R * 2.2
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.58)
  const L = R * 0.5, W = R * 0.145
  // The roll.
  ctx.beginPath()
  ctx.roundRect(-L, -W, L * 2, W * 2, W * 0.85)
  const g = ctx.createLinearGradient(0, -W, 0, W)
  g.addColorStop(0, '#fbf6e8')
  g.addColorStop(0.45, '#e2d8bf')
  g.addColorStop(1, '#9c907a')
  ctx.fillStyle = g
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(-L, -W, L * 2, W * 2, W * 0.85)
  ctx.clip()
  // What makes it a NEWSPAPER and not a rolled mat: a masthead in heavy black
  // letterforms, a rule under it, and columns of grey type. None of it is
  // legible at this size and none of it needs to be — the eye reads "print"
  // from the contrast between a dense dark band and a field of fine grey.
  ctx.fillStyle = 'rgba(32,26,20,0.82)'
  for (let i = 0; i < 7; i++) {
    const bw = W * (0.2 + 0.16 * ((i * 7) % 3))
    ctx.fillRect(-L * 0.52 + i * W * 0.42, -W * 0.82, bw, W * 0.4)
  }
  ctx.strokeStyle = 'rgba(40,32,22,0.7)'
  ctx.lineWidth = Math.max(0.4, R * 0.011)
  ctx.beginPath(); ctx.moveTo(-L * 0.6, -W * 0.3); ctx.lineTo(L * 0.92, -W * 0.3); ctx.stroke()
  ctx.strokeStyle = 'rgba(70,60,44,0.45)'
  ctx.lineWidth = Math.max(0.3, R * 0.008)
  for (let i = 0; i < 4; i++) {
    const yy = -W * 0.05 + i * W * 0.3
    ctx.beginPath()
    ctx.moveTo(-L * 0.55, yy)
    ctx.lineTo(L * (0.45 + 0.18 * (i % 2)), yy)
    ctx.stroke()
  }
  // The shadow where the sheet wraps under itself.
  const wrap = ctx.createLinearGradient(0, W * 0.2, 0, W)
  wrap.addColorStop(0, 'rgba(60,50,36,0)')
  wrap.addColorStop(1, 'rgba(60,50,36,0.5)')
  ctx.fillStyle = wrap
  ctx.fillRect(-L, W * 0.2, L * 2, W)
  ctx.restore()

  // The cut end, with the spiral of the rolled sheet showing in it.
  ctx.fillStyle = '#d8ceb4'
  ctx.beginPath(); ctx.ellipse(-L, 0, W * 0.4, W * 0.98, 0, 0, TAU); ctx.fill()
  ctx.strokeStyle = 'rgba(110,96,70,0.8)'
  ctx.lineWidth = Math.max(0.3, R * 0.009)
  ctx.beginPath()
  for (let i = 0; i < 30; i++) {
    const a = i * 0.42, rr = W * (0.06 + i * 0.031)
    const px = -L + Math.cos(a) * rr * 0.4, py = Math.sin(a) * rr
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
  }
  ctx.stroke()

  // It is magical, so one headline keeps catching the light.
  const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t / 700))
  glow(ctx, L * 0.05, -W * 0.6, R * 0.2, '#ffe9a8', 0.55 * tw)
  ctx.restore()
}

/**
 * The Little Cauldron.
 *
 * Carried at her front, in the place the toad used to be held. The pot itself
 * is simple — black iron is a gradient and two ellipses — and almost all of the
 * work is in the LIGHT, because a cauldron is the only thing in this game that
 * is its own light source.
 *
 * That is why it is worth drawing at all. Everything else on the figure is lit
 * from above and to her right, the way the face is; the brew throws green up
 * from below, so the underside of the rim is bright where every other underside
 * in the picture is dark. A child reads that as "it is glowing" without being
 * able to say why, and a flat green disc inside a black pot reads as a sticker.
 *
 * It is also the one trinket with a real animation: the brew turns, bubbles
 * rise and pop, steam curls. All of it is driven by `t` through sines, so it
 * costs nothing and never boils between frames.
 */
function drawCauldron(ctx, R, t) {
  // Low and large on purpose. The first version sat at 1.78R and was 0.72R
  // across, which put a neat green disc in the middle of her chest: it read as
  // a bowl built into her robe, or a bib. Dropped to the foot of the frame and
  // widened, it reads as a pot she is standing behind — and the part that gets
  // cut off by the edge of the picture is the part nobody needs to see.
  const CY = R * 1.98                   // the mouth, at the foot of the portrait
  const RW = R * 0.88                   // half the width of the rim
  const RH = R * 0.24                   // how open the mouth looks — the tilt
  const IRON = '#262033'
  // The brew drifts between green and teal over about twelve seconds. One
  // colour is a prop; a colour that moves is a liquid.
  const drift = (Math.sin(t / 3900) + 1) / 2
  const BREW = drift > 0.5 ? '#6fe08a' : '#63dcae'
  const pulse = 0.82 + 0.18 * Math.sin(t / 620)

  ctx.save()

  // 1. It sits against her, so it darkens what is behind it.
  //
  // The fade has to reach nothing INSIDE the shape it fills. It used to be a
  // round gradient poured into a flatter ellipse, so the top of the ellipse cut
  // it off part-way down and drew a hard line straight across her mouth: a grey
  // chin, on every portrait with a cauldron in it. It also reached her face at
  // all, which a pot at her waist has no business doing.
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.translate(0, CY + R * 0.14)
  ctx.scale(1, 0.62)
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, RW * 1.7)
  sg.addColorStop(0, 'rgba(10,4,14,0.6)')
  sg.addColorStop(1, 'rgba(10,4,14,0)')
  ctx.fillStyle = sg
  ctx.beginPath()
  ctx.arc(0, 0, RW * 1.7, 0, TAU)
  ctx.fill()
  ctx.restore()

  // 2. The belly. Wider than the mouth and rounded under, which is what makes
  //    a pot a pot rather than a bucket.
  const belly = () => {
    ctx.beginPath()
    ctx.moveTo(-RW, CY)
    ctx.bezierCurveTo(-RW * 1.34, CY + R * 0.26, -RW * 1.1, CY + R * 0.84, 0, CY + R * 0.9)
    ctx.bezierCurveTo(RW * 1.1, CY + R * 0.84, RW * 1.34, CY + R * 0.26, RW, CY)
    ctx.closePath()
  }
  belly()
  const bg = ctx.createLinearGradient(-RW, CY, RW * 0.9, CY + R * 0.9)
  bg.addColorStop(0, shade(IRON, -0.35))
  bg.addColorStop(0.42, IRON)
  bg.addColorStop(1, shade(IRON, -0.55))
  ctx.fillStyle = bg
  ctx.fill()

  // Iron is specular: without one bright edge the belly is a hole cut in the
  // picture. This is the same rim light the creatures get, run round the
  // inside of the silhouette so it brightens the edge and nothing else.
  ctx.save()
  belly(); ctx.clip()
  ctx.strokeStyle = rgba('#b9b4d6', 0.45)
  ctx.lineWidth = Math.max(0.7, R * 0.05)
  belly(); ctx.stroke()
  ctx.restore()

  // The brew lights the iron from inside at the very top of the belly, and the
  // light falls off fast — it is a thick pot.
  ctx.save()
  belly(); ctx.clip()
  const inner = ctx.createLinearGradient(0, CY - R * 0.04, 0, CY + R * 0.26)
  inner.addColorStop(0, rgba(BREW, 0.5 * pulse))
  inner.addColorStop(1, rgba(BREW, 0))
  ctx.fillStyle = inner
  ctx.fillRect(-RW * 1.4, CY - R * 0.1, RW * 2.8, R * 0.5)
  ctx.restore()

  // 3. The rim: a ring seen from slightly above. Dark on top, where nothing
  //    lights it, and bright underneath, where the brew does.
  ctx.beginPath()
  ctx.ellipse(0, CY, RW * 1.12, RH * 1.18, 0, 0, TAU)
  ctx.fillStyle = shade(IRON, -0.08)
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(0, CY, RW * 1.12, RH * 1.18, 0, 0, TAU)
  ctx.clip()
  ctx.strokeStyle = rgba(BREW, 0.55 * pulse)
  ctx.lineWidth = Math.max(0.6, R * 0.03)
  ctx.beginPath()
  ctx.ellipse(0, CY - RH * 0.1, RW * 0.92, RH * 0.95, 0, 0.25, Math.PI - 0.25)
  ctx.stroke()
  ctx.restore()

  // 4. The brew. Darker at the far edge, bright at the near one, because we
  //    are looking down into a bowl of light.
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(0, CY + RH * 0.08, RW * 0.84, RH * 0.84, 0, 0, TAU)
  ctx.clip()
  const lg = ctx.createRadialGradient(0, CY + RH * 0.4, 0, 0, CY + RH * 0.4, RW)
  lg.addColorStop(0, shade(BREW, 0.45))
  lg.addColorStop(0.55, BREW)
  lg.addColorStop(1, shade(BREW, -0.55))
  ctx.fillStyle = lg
  ctx.fillRect(-RW, CY - RH * 2, RW * 2, RH * 4)
  // A slow swirl across the surface — two faint arcs turning at different
  // speeds, which is enough to stop it reading as a painted disc.
  ctx.strokeStyle = rgba('#ffffff', 0.16)
  ctx.lineWidth = Math.max(0.4, R * 0.016)
  for (let i = 0; i < 2; i++) {
    const a = t / (1400 + i * 900)
    ctx.beginPath()
    ctx.ellipse(Math.cos(a) * RW * 0.22, CY + RH * 0.1 + Math.sin(a) * RH * 0.2,
      RW * (0.4 + i * 0.2), RH * (0.35 + i * 0.2), 0, 0, TAU)
    ctx.stroke()
  }
  // 5. Bubbles. Each one rises through the surface, swells, and is gone — the
  //    phase is its id, so they are never in step.
  for (let i = 0; i < 5; i++) {
    const period = 1500 + i * 430
    const u = ((t + i * 611) % period) / period          // 0 → 1, its whole life
    if (u > 0.82) continue                               // popped
    const bx = (i - 2) * RW * 0.3 + Math.sin(t / 900 + i) * RW * 0.07
    const by = CY + RH * 0.45 - u * RH * 0.75
    const br = R * 0.055 * (0.4 + u) * (1 - u * 0.25)
    ctx.fillStyle = rgba(shade(BREW, 0.6), 0.75 * (1 - u))
    ctx.beginPath(); ctx.ellipse(bx, by, br, br * 0.8, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = rgba('#ffffff', 0.6 * (1 - u))
    ctx.beginPath(); ctx.ellipse(bx - br * 0.3, by - br * 0.3, br * 0.3, br * 0.24, 0, 0, TAU); ctx.fill()
  }
  ctx.restore()

  // 6. The light it throws. This is the point of the whole trinket: a soft
  //    green wash going UP, over her collar and her chin, opposite to every
  //    other light in the picture.
  // Falls off fast. Light from a pot a foot below her chin reaches the
  // underside of her jaw and very little else; a wash that stays even all the
  // way up reads as green paint rather than as a lamp.
  const up = ctx.createRadialGradient(0, CY, 0, 0, CY, R * 1.45)
  up.addColorStop(0, rgba(BREW, 0.44 * pulse))
  up.addColorStop(0.22, rgba(BREW, 0.17 * pulse))
  up.addColorStop(0.5, rgba(BREW, 0.055 * pulse))
  up.addColorStop(1, rgba(BREW, 0))
  ctx.fillStyle = up
  ctx.beginPath()
  ctx.ellipse(0, CY - R * 0.3, R * 1.45, R * 1.4, 0, 0, TAU)
  ctx.fill()

  // 7. The bail, arcing over the mouth. It is what says "carried", and it
  //    crosses the glow, which gives the steam something to pass in front of.
  ctx.strokeStyle = shade(IRON, 0.42)
  ctx.lineWidth = Math.max(0.8, R * 0.038)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-RW * 1.0, CY - RH * 0.1)
  ctx.quadraticCurveTo(0, CY - R * 0.62, RW * 1.0, CY - RH * 0.1)
  ctx.stroke()
  ctx.strokeStyle = rgba('#d3cdf0', 0.6)
  ctx.lineWidth = Math.max(0.4, R * 0.013)
  ctx.beginPath()
  ctx.moveTo(-RW * 0.92, CY - RH * 0.22)
  ctx.quadraticCurveTo(0, CY - R * 0.64, RW * 0.92, CY - RH * 0.22)
  ctx.stroke()

  // 8. Steam. Three wisps on different clocks, blurred, fading as they rise —
  //    drawn last so they pass in front of the bail.
  ctx.save()
  if (ctx.filter !== undefined) ctx.filter = `blur(${Math.max(0.6, R * 0.035)}px)`
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const period = 3200 + i * 760
    const u = ((t + i * 1100) % period) / period
    const rise = u * R * 1.35
    const x0 = (i - 1) * RW * 0.42
    ctx.globalAlpha = Math.min(1, u * 3) * (1 - u) * 0.85
    ctx.strokeStyle = rgba('#dff6e6', 0.9)
    ctx.lineWidth = Math.max(0.8, R * 0.075 * (0.5 + u))
    ctx.beginPath()
    ctx.moveTo(x0, CY - RH * 0.4 - rise * 0.1)
    ctx.bezierCurveTo(
      x0 + Math.sin(u * 5 + i) * R * 0.16, CY - rise * 0.45,
      x0 - Math.sin(u * 4 + i) * R * 0.18, CY - rise * 0.75,
      x0 + Math.sin(u * 3 + i) * R * 0.1, CY - rise)
    ctx.stroke()
  }
  ctx.restore()

  ctx.restore()
}

/**
 * Earrings.
 *
 * drawFace puts the ear at (±0.93R, 0.12R) with radii 0.17R by 0.27R, tilted
 * out by 0.2 radians — so the lobe is just under (±0.95R, 0.38R) and the top of
 * the helix is around (±1.0R, -0.1R). Those two are the piercing positions, and
 * they are different slots in game/trinkets.js, so a hoop and a cuff can be
 * worn together.
 *
 * Drawn after the hair, like everything else here, so an earring reads as being
 * in FRONT of hair that falls over the ear rather than being swallowed by it.
 * That is also how an illustrator would draw it; hiding jewellery behind a
 * fringe is accurate and useless.
 */
const GOLD = '#f0c860', SILVER = '#dde3f0'

function metal(ctx, x0, y0, x1, y1, hex) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, shade(hex, 0.55))
  g.addColorStop(0.4, hex)
  g.addColorStop(0.72, shade(hex, -0.45))
  g.addColorStop(1, shade(hex, 0.12))
  return g
}

function drawEarrings(ctx, R, kind, t) {
  const sway = Math.sin(t / 1100) * 0.06          // a hanging thing is never still
  for (const sgn of [-1, 1]) {
    ctx.save()
    if (kind === 'cuff' || kind === 'studs') {
      // The upper ear. Nothing hangs, so nothing sways.
      // The rolled outer edge of the ear — the helix — worked out from the
      // ellipse drawFace uses: centre (±0.93R, 0.12R), radii 0.17R by 0.27R,
      // tilted 0.2. Its upper-rear edge lands near (±1.03R, -0.07R), and a cuff
      // that is not ON that line reads as a letter C floating beside a head.
      const hx = sgn * R * 1.02, hy = -R * 0.07
      if (kind === 'cuff') {
        ctx.save()
        ctx.translate(hx, hy)
        // The ear is a few millimetres thick, so a cuff round it is a ring seen
        // almost edge-on: squashed across, and nearly closed. The gap faces in
        // towards the head, where the ear actually is.
        ctx.rotate(sgn * 0.35)
        ctx.scale(sgn * 0.62, 1)
        ctx.strokeStyle = metal(ctx, -R * 0.09, -R * 0.09, R * 0.09, R * 0.09, SILVER)
        ctx.lineWidth = R * 0.036
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(0, 0, R * 0.085, -2.5, 2.1, false)
        ctx.stroke()
        // A second, thinner band below it — one band is a washer, two is a cuff.
        ctx.lineWidth = R * 0.019
        ctx.beginPath()
        ctx.arc(0, R * 0.08, R * 0.062, -2.3, 1.9, false)
        ctx.stroke()
        ctx.strokeStyle = rgba('#ffffff', 0.75)
        ctx.lineWidth = R * 0.011
        ctx.beginPath()
        ctx.arc(0, 0, R * 0.085, -1.5, -0.3, false)
        ctx.stroke()
        ctx.restore()
      } else {
        // Three studs up the edge, smallest at the top.
        const spots = [[-0.04, 0.17, 0.032], [0.0, 0.04, 0.026], [0.015, -0.08, 0.021]]
        for (const [dx, dy, r] of spots) {
          const x = hx + sgn * R * dx, y = hy + R * dy
          ctx.fillStyle = metal(ctx, x - R * r, y - R * r, x + R * r, y + R * r, SILVER)
          ctx.beginPath(); ctx.arc(x, y, R * r, 0, TAU); ctx.fill()
          ctx.fillStyle = rgba('#ffffff', 0.85)
          ctx.beginPath(); ctx.arc(x - R * r * 0.3, y - R * r * 0.35, R * r * 0.33, 0, TAU); ctx.fill()
        }
      }
      ctx.restore()
      continue
    }

    // The lobe. Everything here hangs from one point and swings together.
    const lx = sgn * R * 0.96, ly = R * 0.36
    ctx.translate(lx, ly)
    ctx.rotate(sway * sgn)
    // The post: a bead at the piercing, which is what stops jewellery looking
    // glued to the side of a head.
    ctx.fillStyle = metal(ctx, -R * 0.02, -R * 0.02, R * 0.02, R * 0.02, GOLD)
    ctx.beginPath(); ctx.arc(0, 0, R * 0.022, 0, TAU); ctx.fill()

    if (kind === 'hoops') {
      ctx.strokeStyle = metal(ctx, -R * 0.12, 0, R * 0.12, R * 0.24, GOLD)
      ctx.lineWidth = R * 0.028
      ctx.beginPath(); ctx.arc(0, R * 0.12, R * 0.115, 0, TAU); ctx.stroke()
      ctx.strokeStyle = rgba('#fff6d8', 0.75)
      ctx.lineWidth = R * 0.009
      ctx.beginPath(); ctx.arc(0, R * 0.12, R * 0.115, 2.4, 3.9); ctx.stroke()
    } else if (kind === 'stars') {
      ctx.strokeStyle = shade(SILVER, -0.2)
      ctx.lineWidth = R * 0.012
      ctx.beginPath(); ctx.moveTo(0, R * 0.02); ctx.lineTo(0, R * 0.13); ctx.stroke()
      const cy = R * 0.21, rr = R * 0.088
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5
        const rad = i % 2 ? rr * 0.42 : rr
        const px = Math.cos(a) * rad, py = cy + Math.sin(a) * rad
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
      }
      ctx.closePath()
      ctx.fillStyle = metal(ctx, -rr, cy - rr, rr, cy + rr, SILVER)
      ctx.fill()
      glow(ctx, 0, cy, rr * 1.6, '#eaf0ff', 0.35)
    } else if (kind === 'moons') {
      const cy = R * 0.2, rr = R * 0.097
      ctx.strokeStyle = shade(GOLD, -0.2)
      ctx.lineWidth = R * 0.011
      ctx.beginPath(); ctx.moveTo(0, R * 0.02); ctx.lineTo(0, cy - rr * 0.8); ctx.stroke()
      // A crescent is one disc with another bitten out of it, and the bite
      // comes from the side the light is NOT on.
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, cy, rr, 0, TAU)
      ctx.arc(sgn * rr * 0.62, cy - rr * 0.1, rr * 0.86, 0, TAU, true)
      ctx.fillStyle = metal(ctx, -rr, cy - rr, rr, cy + rr, GOLD)
      ctx.fill('evenodd')
      ctx.restore()
    } else {
      // Feathers: a shaft and two vanes, tapering. Long, so they catch the sway.
      const len = R * 0.34
      ctx.strokeStyle = shade(GOLD, -0.3)
      ctx.lineWidth = R * 0.01
      ctx.beginPath(); ctx.moveTo(0, R * 0.02); ctx.lineTo(0, R * 0.08); ctx.stroke()
      ctx.save()
      ctx.translate(0, R * 0.08)
      const vane = (side) => {
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(side * R * 0.075, len * 0.42, side * R * 0.028, len)
        ctx.quadraticCurveTo(0, len * 0.6, 0, 0)
        ctx.closePath()
      }
      for (const side of [-1, 1]) {
        vane(side)
        const g = ctx.createLinearGradient(0, 0, side * R * 0.08, len)
        g.addColorStop(0, '#e8dcc4')
        g.addColorStop(0.55, '#c3ae8c')
        g.addColorStop(1, '#9b8768')
        ctx.fillStyle = g
        ctx.fill()
      }
      ctx.strokeStyle = shade('#6b5a44', 0)
      ctx.lineWidth = R * 0.013
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke()
      // Barbs: the strokes that stop a feather being a leaf.
      ctx.strokeStyle = rgba('#5e4f3c', 0.45)
      ctx.lineWidth = R * 0.005
      for (let i = 1; i < 7; i++) {
        const u = i / 7
        for (const side of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(0, len * u)
          ctx.lineTo(side * R * 0.055 * (1 - u * 0.6), len * u + R * 0.03)
          ctx.stroke()
        }
      }
      ctx.restore()
    }
    ctx.restore()
  }
}

/**
 * An owl, aloft beside her head.
 *
 * Three kinds, and they have to be tellable apart in an 84px shop thumbnail,
 * so each one leads with the single feature a child would name: the screech
 * owl has ear tufts, the snowy is white and round, the barn owl has that
 * heart-shaped face. Colour alone would not do it — two brown owls at
 * thumbnail size are one brown owl.
 *
 * Aloft rather than perched, so it needs no contact shadow and sits clear of
 * the shoulders, where the rat and the cat already live.
 */
const OWLS = {
  screech: { coat: '#9a6f4e', belly: '#d8c3a6', face: '#c6a985', eye: '#f2c84b', tufts: true,  heart: false, fleck: '#6b4a32' },
  snowy:   { coat: '#e9e6ee', belly: '#fbfaff', face: '#ffffff', eye: '#f6d24a', tufts: false, heart: false, fleck: '#8e8aa0' },
  barn:    { coat: '#c9a06a', belly: '#f6ead8', face: '#fdf6ec', eye: '#2a2030', tufts: false, heart: true,  fleck: '#9c7a4e' },
}

function drawOwl(ctx, R, t, kind) {
  const o = OWLS[kind] || OWLS.screech
  const bob = Math.sin(t / 1250) * R * 0.045
  const flap = Math.sin(t / 420)                 // slow, and never fully folded
  const x = R * 1.32, y = -R * 0.42 + bob
  const W = R * 0.34, H = R * 0.4

  ctx.save()
  ctx.translate(x, y)

  const coatFill = (x0, y0, x1, y1, hex) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, shade(hex, 0.26))
    g.addColorStop(0.45, hex)
    g.addColorStop(1, shade(hex, -0.38))
    return g
  }

  // Wings, behind the body, opening and closing by WIDTH rather than flapping
  // up and down — the same reasoning as the moth, and for the same reason: a
  // wing seen from the side changes how much of itself it shows you.
  for (const sgn of [-1, 1]) {
    ctx.save()
    ctx.scale(sgn * (0.72 + 0.28 * Math.abs(flap)), 1)
    ctx.beginPath()
    ctx.moveTo(W * 0.1, -H * 0.42)
    ctx.quadraticCurveTo(W * 1.5, -H * 0.3, W * 1.25, H * 0.5)
    ctx.quadraticCurveTo(W * 0.7, H * 0.3, W * 0.12, H * 0.34)
    ctx.closePath()
    ctx.fillStyle = coatFill(0, -H, W * 1.4, H, shade(o.coat, -0.1))
    ctx.fill()
    // Flight feathers: three strokes, which is all that is needed to stop a
    // wing being a leaf.
    ctx.strokeStyle = rgba(o.fleck, 0.6)
    ctx.lineWidth = R * 0.012
    for (const f of [0.25, 0.5, 0.75]) {
      ctx.beginPath()
      ctx.moveTo(W * (0.25 + f * 0.3), -H * 0.2 + f * H * 0.3)
      ctx.lineTo(W * (1.0 + f * 0.2), H * (0.1 + f * 0.3))
      ctx.stroke()
    }
    ctx.restore()
  }

  // Body
  const bodyPath = () => {
    ctx.beginPath()
    ctx.ellipse(0, H * 0.22, W * 0.78, H * 0.72, 0, 0, TAU)
  }
  bodyPath(); ctx.fillStyle = coatFill(-W, -H, W * 0.6, H, o.coat); ctx.fill()
  // Breast, paler, set low and narrow so the bird keeps its shoulders.
  ctx.fillStyle = rgba(o.belly, 0.85)
  ctx.beginPath()
  ctx.ellipse(0, H * 0.34, W * 0.46, H * 0.52, 0, 0, TAU)
  ctx.fill()
  // Streaks down the breast — what makes plumage read as feathers rather than
  // a painted panel. Fixed positions, so it does not boil between frames.
  ctx.strokeStyle = rgba(o.fleck, 0.45)
  ctx.lineWidth = R * 0.011
  for (const [sx, sy] of [[-0.22, 0.1], [0.05, 0.05], [0.24, 0.16], [-0.1, 0.34], [0.16, 0.42]]) {
    ctx.beginPath()
    ctx.moveTo(W * sx, H * (0.2 + sy))
    ctx.lineTo(W * sx, H * (0.42 + sy))
    ctx.stroke()
  }

  // Head: wide, low and joined to the body, because an owl has no neck to speak
  // of and a gap there turns it into a snowman.
  const headPath = () => {
    ctx.beginPath()
    ctx.ellipse(0, -H * 0.5, W * 0.72, H * 0.58, 0, 0, TAU)
  }
  if (o.tufts) {
    // Ear tufts: the screech owl's whole signature, and the only thing that
    // separates it from a small brown anything.
    ctx.fillStyle = shade(o.coat, -0.15)
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(sgn * W * 0.24, -H * 0.82)
      ctx.lineTo(sgn * W * 0.62, -H * 1.42)
      ctx.lineTo(sgn * W * 0.62, -H * 0.72)
      ctx.closePath()
      ctx.fill()
    }
  }
  headPath(); ctx.fillStyle = coatFill(-W, -H, W * 0.5, 0, o.coat); ctx.fill()

  // The facial disc. On a barn owl it is a heart; on the others it is two soft
  // rings round the eyes. That shape is the single most recognisable thing
  // about a barn owl, so it is drawn as a shape and not as a colour.
  if (o.heart) {
    ctx.beginPath()
    ctx.moveTo(0, -H * 0.1)
    ctx.quadraticCurveTo(-W * 0.72, -H * 0.3, -W * 0.5, -H * 0.86)
    ctx.quadraticCurveTo(-W * 0.2, -H * 1.1, 0, -H * 0.78)
    ctx.quadraticCurveTo(W * 0.2, -H * 1.1, W * 0.5, -H * 0.86)
    ctx.quadraticCurveTo(W * 0.72, -H * 0.3, 0, -H * 0.1)
    ctx.closePath()
    ctx.fillStyle = o.face
    ctx.fill()
    ctx.strokeStyle = rgba(o.fleck, 0.45)
    ctx.lineWidth = R * 0.013
    ctx.stroke()
  } else {
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = rgba(o.face, 0.9)
      ctx.beginPath()
      ctx.ellipse(sgn * W * 0.27, -H * 0.54, W * 0.33, H * 0.42, 0, 0, TAU)
      ctx.fill()
    }
  }

  // Eyes. Big, forward, and close together — an owl looks AT you, which is
  // most of why people like them.
  for (const sgn of [-1, 1]) {
    const ex = sgn * W * 0.27, ey = -H * 0.56
    ctx.fillStyle = o.eye
    ctx.beginPath(); ctx.arc(ex, ey, W * 0.19, 0, TAU); ctx.fill()
    ctx.fillStyle = '#140f1a'
    ctx.beginPath(); ctx.arc(ex, ey, W * 0.105, 0, TAU); ctx.fill()
    ctx.fillStyle = rgba('#ffffff', 0.9)
    ctx.beginPath(); ctx.arc(ex - W * 0.05, ey - W * 0.06, W * 0.04, 0, TAU); ctx.fill()
  }
  // Beak: small, hooked, and mostly hidden. An owl's beak is a detail, not a
  // feature — drawn big it becomes a parrot.
  ctx.fillStyle = shade(o.eye, -0.35)
  ctx.beginPath()
  ctx.moveTo(-W * 0.07, -H * 0.4)
  ctx.lineTo(W * 0.07, -H * 0.4)
  ctx.lineTo(0, -H * 0.12)
  ctx.closePath()
  ctx.fill()

  // A rim of light down the lit side, the same as everything else here.
  ctx.save()
  headPath(); ctx.clip()
  ctx.strokeStyle = rgba('#fff6e4', 0.5)
  ctx.lineWidth = R * 0.03
  headPath(); ctx.stroke()
  ctx.restore()
  ctx.save()
  bodyPath(); ctx.clip()
  ctx.strokeStyle = rgba('#fff6e4', 0.4)
  ctx.lineWidth = R * 0.03
  bodyPath(); ctx.stroke()
  ctx.restore()

  ctx.restore()
}

/**
 * The three companions share one body of technique, kept here rather than
 * repeated three times.
 *
 * `fur` is the whole trick. A creature drawn as a flat shape with two eyes on
 * it reads as a sticker at any size — the same failure the wizards had before
 * they were modelled. So each one gets, in order: a contact shadow where it
 * meets her, a body in a gradient lit from the same upper-left the rest of the
 * portrait is lit from, an ambient darkening underneath, and a rim of light
 * along its top edge. The rim is what separates it from the robe behind it.
 */
function creature(ctx, R, { x, y, w, h, hex, rot = 0 }, body) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  // Contact shadow: it is resting ON her, and anything that touches casts.
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  const sg = ctx.createRadialGradient(0, h * 0.72, 0, 0, h * 0.72, w * 1.05)
  sg.addColorStop(0, 'rgba(40,28,48,0.5)')
  sg.addColorStop(1, 'rgba(40,28,48,0)')
  ctx.fillStyle = sg
  ctx.beginPath()
  ctx.ellipse(0, h * 0.72, w * 1.05, h * 0.42, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
  body({
    /** The lit gradient every part of a creature is filled with. */
    coat: (x0, y0, x1, y1) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, shade(hex, 0.3))
      g.addColorStop(0.45, hex)
      g.addColorStop(1, shade(hex, -0.42))
      return g
    },
    /** A rim of light along a path's upper edge. */
    rim: (path, alpha = 0.5, width = 0.06) => {
      ctx.save()
      path(); ctx.clip()
      ctx.strokeStyle = rgba('#fff4e0', alpha)
      ctx.lineWidth = Math.max(0.5, w * width * 2)
      path(); ctx.stroke()
      ctx.restore()
    },
    /**
     * Fur: short strokes lying along the body, inside whatever shape is given.
     *
     * This is the single biggest difference between a creature and a coloured
     * shape with eyes. A flat fill says "vector"; a hundred faint strokes in
     * the direction the coat lies says "animal". Clipped, so nothing escapes
     * the silhouette, and seeded by position so it does not boil between
     * frames — the same reason the grain tile is cached rather than redrawn.
     */
    fur: (path, { n = 90, len = 0.22, dir = 0.3, light = 0.3, dark = 0.3, spread = 1 } = {}) => {
      ctx.save()
      path(); ctx.clip()
      ctx.lineCap = 'round'
      for (let i = 0; i < n; i++) {
        // A fixed lattice rather than Math.random: same strokes every frame.
        const a = (i * 2.399963) % TAU
        const r = Math.sqrt(((i * 0.6180339887) % 1)) * spread
        const fx = Math.cos(a) * r * w, fy = Math.sin(a) * r * h * 1.25
        const pale = ((i * 7) % 5) < 2
        ctx.strokeStyle = rgba(pale ? '#ffffff' : '#000000', pale ? light * 0.5 : dark * 0.32)
        ctx.lineWidth = Math.max(0.35, w * 0.035)
        ctx.beginPath()
        ctx.moveTo(fx, fy)
        ctx.lineTo(fx + Math.cos(dir) * w * len, fy + Math.sin(dir) * w * len)
        ctx.stroke()
      }
      ctx.restore()
    },
    /** A living eye: dark ball, bright catchlight, no outline. */
    eye: (ex, ey, er, iris = '#f6d98a') => {
      ctx.fillStyle = iris
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill()
      ctx.fillStyle = '#17121c'
      ctx.beginPath(); ctx.ellipse(ex, ey, er * 0.42, er * 0.82, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = rgba('#ffffff', 0.9)
      ctx.beginPath(); ctx.arc(ex - er * 0.3, ey - er * 0.34, er * 0.26, 0, TAU); ctx.fill()
    },
  })
  ctx.restore()
}

/**
 * A rat on her right shoulder, facing out, tail hanging.
 *
 * Small on purpose — about a third of the cat. A rat the size of a cat is a
 * capybara, and the three companions have to be tellable apart in a 40px
 * wardrobe tile where all anyone sees is the silhouette.
 */
function drawRat(ctx, R, t) {
  const breathe = Math.sin(t / 900) * R * 0.012
  // Inboard on her right shoulder, close to the neck, where a small animal
  // that wants to be near your ear actually sits.
  creature(ctx, R, { x: R * 0.72, y: R * 1.58 + breathe, w: R * 0.3, h: R * 0.22, hex: '#8d8597' },
    ({ coat, rim, eye, fur }) => {
    const W = R * 0.3, H = R * 0.22

    // Tail first, behind everything: thick at the root, thinning to a point,
    // and faintly ringed. A smooth taper reads as a wire.
    ctx.strokeStyle = '#a98fa0'
    ctx.lineCap = 'round'
    ctx.lineWidth = R * 0.034
    ctx.beginPath()
    ctx.moveTo(W * 0.55, H * 0.45)
    ctx.quadraticCurveTo(W * 2.0, H * 1.1, W * 1.72, H * 2.9)
    ctx.stroke()
    ctx.strokeStyle = '#c4a6b4'
    ctx.lineWidth = R * 0.016
    ctx.beginPath()
    ctx.moveTo(W * 1.75, H * 1.9)
    ctx.quadraticCurveTo(W * 1.82, H * 2.7, W * 1.6, H * 3.3)
    ctx.stroke()
    ctx.strokeStyle = rgba('#6d5a66', 0.5)
    ctx.lineWidth = R * 0.008
    for (let k = 0; k < 7; k++) {
      const u = 0.15 + k * 0.12
      const tx = W * (0.55 + 1.3 * u), ty = H * (0.45 + 2.4 * u * u + 0.5 * u)
      ctx.beginPath(); ctx.moveTo(tx - W * 0.1, ty); ctx.lineTo(tx + W * 0.1, ty + H * 0.06); ctx.stroke()
    }

    // The body: haunch high at the back, shoulder low at the front. A rat is a
    // wedge, not an egg — the first version was an ellipse and read as a mouse
    // balloon.
    const bodyPath = () => {
      ctx.beginPath()
      ctx.moveTo(-W * 0.72, H * 0.5)
      ctx.quadraticCurveTo(-W * 0.95, -H * 0.5, -W * 0.3, -H * 0.72)
      ctx.quadraticCurveTo(W * 0.55, -H * 1.0, W * 0.86, -H * 0.1)
      ctx.quadraticCurveTo(W * 1.0, H * 0.72, W * 0.2, H * 0.92)
      ctx.quadraticCurveTo(-W * 0.4, H * 1.0, -W * 0.72, H * 0.5)
      ctx.closePath()
    }
    bodyPath(); ctx.fillStyle = coat(-W, -H, W, H); ctx.fill()
    fur(bodyPath, { n: 70, len: 0.3, dir: 2.6, light: 0.5, dark: 0.45 })
    rim(bodyPath, 0.5, 0.05)

    // A forepaw on the cloth, which is what makes it rest rather than hover.
    ctx.fillStyle = shade('#8d8597', -0.25)
    ctx.beginPath(); ctx.ellipse(-W * 0.52, H * 0.86, W * 0.17, H * 0.16, 0.2, 0, TAU); ctx.fill()

    // Ears: thin discs set high and well back, pink inside.
    for (const sgn of [-1, 1]) {
      const ex = -W * 0.28 + sgn * W * 0.2, ey = -H * 0.92 - Math.abs(sgn) * 0
      ctx.fillStyle = shade('#8d8597', sgn < 0 ? 0.1 : -0.25)
      ctx.beginPath(); ctx.ellipse(ex, ey, W * 0.27, W * 0.27, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = '#cf9bab'
      ctx.beginPath(); ctx.ellipse(ex, ey + H * 0.04, W * 0.15, W * 0.16, 0, 0, TAU); ctx.fill()
    }

    // Snout: long, low, and tapering to a pink nose.
    const snout = () => {
      ctx.beginPath()
      ctx.moveTo(-W * 0.22, -H * 0.45)
      ctx.quadraticCurveTo(-W * 1.45, -H * 0.1, -W * 1.02, H * 0.42)
      ctx.quadraticCurveTo(-W * 0.65, H * 0.6, -W * 0.22, H * 0.4)
      ctx.closePath()
    }
    snout(); ctx.fillStyle = coat(-W * 1.2, -H * 0.5, -W * 0.2, H * 0.5); ctx.fill()
    fur(snout, { n: 24, len: 0.2, dir: 3.0, light: 0.4, dark: 0.3, spread: 0.6 })
    rim(snout, 0.35)
    ctx.fillStyle = '#e0a9b6'
    ctx.beginPath(); ctx.arc(-W * 1.04, H * 0.3, W * 0.1, 0, TAU); ctx.fill()
    ctx.fillStyle = rgba('#ffffff', 0.5)
    ctx.beginPath(); ctx.arc(-W * 1.07, H * 0.26, W * 0.035, 0, TAU); ctx.fill()

    eye(-W * 0.4, -H * 0.18, W * 0.135, '#3a2030')
    ctx.strokeStyle = rgba('#ffffff', 0.32)
    ctx.lineWidth = R * 0.008
    for (const a of [-0.34, -0.06, 0.26]) {
      ctx.beginPath()
      ctx.moveTo(-W * 0.98, H * 0.26)
      ctx.quadraticCurveTo(-W * 1.5, H * 0.26 + a * H, -W * 2.0, H * 0.3 + a * H * 2)
      ctx.stroke()
    }
  })
}

function drawCat(ctx, R, t) {
  const breathe = Math.sin(t / 1500) * R * 0.016
  // Draped over her left shoulder, with the tail hanging over the outside
  // edge. A cat on a shoulder has poured itself over it.
  creature(ctx, R, { x: -R * 1.05, y: R * 1.62 + breathe, w: R * 0.52, h: R * 0.3, hex: '#5d5272' },
    ({ coat, rim, eye, fur }) => {
    const W = R * 0.52, H = R * 0.3

    // Tail over the shoulder edge, with a lifted tip.
    ctx.strokeStyle = '#4b4160'
    ctx.lineCap = 'round'
    ctx.lineWidth = R * 0.08
    ctx.beginPath()
    ctx.moveTo(W * 0.6, H * 0.1)
    ctx.quadraticCurveTo(W * 1.35, H * 1.3, W * 0.95, H * 2.6)
    ctx.stroke()
    ctx.strokeStyle = '#6f6189'
    ctx.lineWidth = R * 0.03
    ctx.beginPath()
    ctx.moveTo(W * 0.66, H * 0.2)
    ctx.quadraticCurveTo(W * 1.26, H * 1.28, W * 0.97, H * 2.4)
    ctx.stroke()

    // The body: a haunch at the back, a dip at the waist, shoulders at the
    // front. One smooth arc is a loaf of bread; a cat has corners.
    const bodyPath = () => {
      ctx.beginPath()
      ctx.moveTo(-W * 0.95, H * 0.55)
      ctx.quadraticCurveTo(-W * 1.0, -H * 0.62, -W * 0.3, -H * 0.72)
      ctx.quadraticCurveTo(W * 0.1, -H * 0.8, W * 0.34, -H * 0.5)   // the dip
      ctx.quadraticCurveTo(W * 0.78, -H * 1.0, W * 0.86, -H * 0.1)  // the haunch
      ctx.quadraticCurveTo(W * 0.92, H * 0.8, W * 0.2, H * 0.92)
      ctx.quadraticCurveTo(-W * 0.5, H * 1.0, -W * 0.95, H * 0.55)
      ctx.closePath()
    }
    bodyPath(); ctx.fillStyle = coat(-W, -H, W * 0.6, H); ctx.fill()
    fur(bodyPath, { n: 120, len: 0.16, dir: 2.75, light: 0.45, dark: 0.4 })
    rim(bodyPath, 0.7, 0.045)

    // A tucked foreleg and two paws. A cat with no legs at all is a draught
    // excluder, which is what the first one looked like.
    ctx.fillStyle = shade('#5d5272', -0.3)
    ctx.beginPath()
    ctx.moveTo(-W * 0.62, H * 0.35)
    ctx.quadraticCurveTo(-W * 0.72, H * 0.95, -W * 0.3, H * 0.95)
    ctx.quadraticCurveTo(-W * 0.2, H * 0.6, -W * 0.3, H * 0.3)
    ctx.closePath()
    ctx.fill()
    for (const px of [-0.42, -0.08]) {
      ctx.fillStyle = shade('#5d5272', 0.12)
      ctx.beginPath(); ctx.ellipse(W * px, H * 0.92, W * 0.16, H * 0.17, 0, 0, TAU); ctx.fill()
    }

    // Head, forward and low, overlapping the shoulders.
    const headPath = () => {
      ctx.beginPath()
      ctx.ellipse(-W * 0.9, -H * 0.2, W * 0.46, H * 0.68, -0.1, 0, TAU)
    }
    for (const sgn of [-1, 1]) {
      const ox = -W * 0.9 + sgn * W * 0.28
      const earPath = () => {
        ctx.beginPath()
        ctx.moveTo(ox - sgn * W * 0.16, -H * 0.64)
        ctx.lineTo(ox + sgn * W * 0.09, -H * 1.92)
        ctx.lineTo(ox + sgn * W * 0.26, -H * 0.52)
        ctx.closePath()
      }
      earPath()
      ctx.fillStyle = sgn < 0 ? '#6a5d81' : '#4e4463'
      ctx.fill()
      ctx.fillStyle = rgba('#d8a0b4', 0.55)
      ctx.beginPath()
      ctx.moveTo(ox - sgn * W * 0.06, -H * 0.68)
      ctx.lineTo(ox + sgn * W * 0.07, -H * 1.5)
      ctx.lineTo(ox + sgn * W * 0.15, -H * 0.6)
      ctx.closePath()
      ctx.fill()
      rim(earPath, 0.7, 0.045)
      // Tufts inside the ear — three strokes, and suddenly it is a real ear.
      ctx.strokeStyle = rgba('#ffffff', 0.4)
      ctx.lineWidth = R * 0.008
      for (const k of [-1, 0, 1]) {
        ctx.beginPath()
        ctx.moveTo(ox + sgn * W * 0.02, -H * 0.7)
        ctx.lineTo(ox + sgn * W * (0.06 + k * 0.03), -H * 1.25)
        ctx.stroke()
      }
    }
    headPath(); ctx.fillStyle = coat(-W * 1.3, -H, -W * 0.4, H * 0.6); ctx.fill()
    fur(headPath, { n: 50, len: 0.14, dir: 3.0, light: 0.45, dark: 0.35, spread: 0.7 })
    rim(headPath, 0.8, 0.05)

    // Cheek fluff, muzzle, nose. The fluff is what makes the head read round
    // from the front and wedge-shaped from the side.
    ctx.fillStyle = rgba('#b9a9cf', 0.3)
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(-W * 1.0 + sgn * W * 0.1, H * 0.18, W * 0.22, H * 0.26, sgn * 0.3, 0, TAU); ctx.fill()
    }
    ctx.fillStyle = rgba('#cdbfdf', 0.5)
    ctx.beginPath(); ctx.ellipse(-W * 1.02, H * 0.2, W * 0.2, H * 0.22, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = '#e3aebf'
    ctx.beginPath()
    ctx.moveTo(-W * 1.1, H * 0.04)
    ctx.lineTo(-W * 0.95, H * 0.04)
    ctx.lineTo(-W * 1.02, H * 0.2)
    ctx.closePath()
    ctx.fill()
    // Half-shut eyes. A cat with round open eyes is alarmed; this one is not.
    for (const sgn of [-1, 1]) {
      const ex = -W * 0.94 + sgn * W * 0.23, ey = -H * 0.24
      ctx.fillStyle = '#d6ef7a'
      ctx.beginPath(); ctx.ellipse(ex, ey, W * 0.13, H * 0.14, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = '#17121f'
      ctx.beginPath(); ctx.ellipse(ex, ey, W * 0.038, H * 0.13, 0, 0, TAU); ctx.fill()
      // The upper lid, dropped. Half-shut is a LID, not a smaller eye.
      ctx.fillStyle = shade('#5d5272', -0.2)
      ctx.beginPath()
      ctx.ellipse(ex, ey - H * 0.12, W * 0.15, H * 0.1, 0, 0, TAU)
      ctx.fill()
    }
    ctx.strokeStyle = rgba('#ffffff', 0.33)
    ctx.lineWidth = R * 0.009
    for (const sgn of [-1, 1]) {
      for (const a of [-0.3, 0.05, 0.4]) {
        ctx.beginPath()
        ctx.moveTo(-W * 1.0, H * 0.12)
        ctx.quadraticCurveTo(-W * 1.0 + sgn * W * 0.3, H * 0.12 + a * H * 0.5,
          -W * 1.0 + sgn * W * 0.62, H * 0.1 + a * H * 1.1)
        ctx.stroke()
      }
    }
  })
}

function drawToad(ctx, R, t) {
  const puff = 1 + Math.sin(t / 700) * 0.045      // the throat, working
  // Outboard on her right shoulder and lower than the rat, sitting where the
  // slope starts to fall away. A toad squats on a surface; it does not perch.
  creature(ctx, R, { x: R * 1.32, y: R * 1.86, w: R * 0.37, h: R * 0.24, hex: '#5f7f49' },
    ({ coat, rim, eye }) => {
    const W = R * 0.37, H = R * 0.24

    // Back legs folded alongside, front feet planted. A toad is mostly legs
    // pretending not to be.
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = shade('#5f7f49', -0.2)
      ctx.beginPath()
      ctx.ellipse(sgn * W * 0.86, H * 0.42, W * 0.34, H * 0.3, sgn * 0.35, 0, TAU)
      ctx.fill()
      ctx.fillStyle = shade('#5f7f49', -0.34)
      ctx.beginPath()
      ctx.ellipse(sgn * W * 1.04, H * 0.86, W * 0.26, H * 0.16, sgn * 0.2, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = '#3f5730'
      ctx.lineWidth = R * 0.011
      for (const d of [-0.35, 0, 0.35]) {
        ctx.beginPath()
        ctx.moveTo(sgn * W * 1.04, H * 0.88)
        ctx.lineTo(sgn * W * (1.04 + 0.42), H * 0.88 + d * H * 0.6)
        ctx.stroke()
      }
    }

    // Body: a dome, higher at the back, with a flat underside. An ellipse sits
    // like a pebble; a toad humps.
    const bodyPath = () => {
      ctx.beginPath()
      ctx.moveTo(-W, H * 0.5)
      ctx.quadraticCurveTo(-W * 0.92, -H * 0.95 * puff, 0, -H * 1.0 * puff)
      ctx.quadraticCurveTo(W * 0.95, -H * 1.05 * puff, W, H * 0.45)
      ctx.quadraticCurveTo(0, H * 0.95, -W, H * 0.5)
      ctx.closePath()
    }
    bodyPath(); ctx.fillStyle = coat(-W, -H, W * 0.5, H); ctx.fill()
    rim(bodyPath, 0.5, 0.05)
    // A paler throat and belly line.
    ctx.fillStyle = rgba('#c9d7a2', 0.35)
    ctx.beginPath(); ctx.ellipse(0, H * 0.42, W * 0.52, H * 0.3, 0, 0, TAU); ctx.fill()

    // Warts: dabs with a lit top edge, so they sit ON the skin rather than in
    // it. Fixed positions — a toad that boils between frames is a disco ball.
    for (const [wx, wy, wr] of [[-0.52, -0.22, 0.09], [-0.12, 0.2, 0.075], [0.44, -0.12, 0.095],
                                [0.16, -0.5, 0.07], [-0.74, 0.22, 0.065], [0.72, 0.2, 0.075],
                                [-0.3, -0.52, 0.06], [0.0, -0.1, 0.07]]) {
      ctx.fillStyle = rgba('#38502a', 0.5)
      ctx.beginPath(); ctx.ellipse(W * wx, H * wy, W * wr, H * wr * 1.4, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = rgba('#b9d490', 0.3)
      ctx.beginPath(); ctx.ellipse(W * wx - W * wr * 0.2, H * wy - H * wr * 0.7, W * wr * 0.5, H * wr * 0.6, 0, 0, TAU); ctx.fill()
    }

    // Front feet, planted on the cloth in front — the contact that says "sitting".
    ctx.fillStyle = shade('#5f7f49', -0.28)
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sgn * W * 0.34, H * 0.78, W * 0.18, H * 0.14, 0, 0, TAU); ctx.fill()
    }

    // The mouth: wide, flat, and entirely unimpressed.
    ctx.strokeStyle = '#3a4f2b'
    ctx.lineWidth = R * 0.022
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-W * 0.66, H * 0.02)
    ctx.quadraticCurveTo(0, H * 0.34, W * 0.66, H * 0.02)
    ctx.stroke()

    // Eyes in their own domes, on TOP of the head. That is the whole difference
    // between a toad and a green lump.
    for (const sgn of [-1, 1]) {
      const ex = sgn * W * 0.42, ey = -H * (0.92 * puff)
      ctx.fillStyle = shade('#6d8d53', 0.1)
      ctx.beginPath(); ctx.ellipse(ex, ey, W * 0.26, H * 0.44, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = rgba('#b9d490', 0.3)
      ctx.beginPath(); ctx.ellipse(ex - W * 0.06, ey - H * 0.14, W * 0.12, H * 0.16, 0, 0, TAU); ctx.fill()
      eye(ex, ey - H * 0.04, W * 0.155, '#e8c45f')
      // A heavy upper lid, which is where "grumpy" lives.
      ctx.fillStyle = shade('#6d8d53', -0.12)
      ctx.beginPath(); ctx.ellipse(ex, ey - H * 0.3, W * 0.27, H * 0.22, 0, 0, TAU); ctx.fill()
    }
  })
}

/**
 * A band across the brow.
 *
 * Bowed DOWNWARDS at the centre, because it is wrapped round a forehead and the
 * near part of a band round a curved surface dips towards you. Drawn straight,
 * it reads as a sticker across her face — the same mistake the hat band used to
 * make, for the same reason.
 */
export function drawCirclet(ctx, R, trim, t, hatKind, stone = true) {
  // Called from drawHead, before the hat goes on. A wide brim comes down as far
  // as -0.5R, over the place a circlet normally sits, so under one of those it
  // rides lower on the brow and shows just beneath the brim.
  const wide = hatKind === 'witch' || hatKind === 'wide'
  const y = wide ? -R * 0.47 : -R * 0.58, w = R * 0.86
  ctx.save()
  const band = (off = 0) => {
    ctx.beginPath()
    ctx.moveTo(-w, y - R * 0.04 + off)
    ctx.quadraticCurveTo(0, y + R * 0.14 + off, w, y - R * 0.04 + off)
  }
  // The shadow it casts on the hair just below it.
  ctx.strokeStyle = 'rgba(20,8,24,0.42)'
  ctx.lineWidth = R * 0.085
  band(R * 0.045)
  ctx.stroke()

  band()
  const g = ctx.createLinearGradient(-w, 0, w, 0)
  g.addColorStop(0, shade(trim, 0.35))
  g.addColorStop(0.4, trim)
  g.addColorStop(1, shade(trim, -0.5))
  ctx.strokeStyle = g
  ctx.lineWidth = R * 0.062
  ctx.lineCap = 'round'
  ctx.stroke()
  // A highlight along the top of the band: metal, not ribbon.
  band(-R * 0.014)
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = R * 0.016
  ctx.stroke()

  // From behind it is a plain band: the stone is on her brow.
  if (!stone) { ctx.restore(); return }
  const gy = y + R * 0.09
  glow(ctx, 0, gy, R * 0.3, '#ff9a4a', 0.5 + 0.18 * Math.sin(t / 700))
  gem(ctx, 0, gy, R * 0.09, R * 0.13, '#ff7b3a')
  ctx.restore()
}

/** Round lenses, on her eyes wherever her eyes happen to be. */
function drawSpectacles(ctx, R, wiz) {
  const e = wiz?.eyes || { out: 0.39, y: 0.07, rx: 0.19 }
  const ex = e.out * R, ey = e.y * R
  const r = Math.max(R * 0.2, e.rx * R * 1.28)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of [-1, 1]) {
    // The lens itself: glass, so barely anything — a wash and one streak.
    ctx.beginPath()
    ctx.arc(s * ex, ey, r, 0, TAU)
    ctx.fillStyle = 'rgba(210,235,255,0.17)'
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = r * 0.16
    ctx.beginPath()
    ctx.moveTo(s * ex - r * 0.7, ey + r * 0.5)
    ctx.lineTo(s * ex + r * 0.1, ey - r * 0.6)
    ctx.stroke()
    ctx.restore()
    // The rim, brighter on top where the light lands.
    ctx.beginPath()
    ctx.arc(s * ex, ey, r, 0, TAU)
    const g = ctx.createLinearGradient(0, ey - r, 0, ey + r)
    g.addColorStop(0, '#d9c27a')
    g.addColorStop(1, '#6b5320')
    ctx.strokeStyle = g
    ctx.lineWidth = R * 0.045
    ctx.stroke()
    // Arm, back towards the ear.
    ctx.beginPath()
    ctx.moveTo(s * (ex + r * 0.94), ey - r * 0.2)
    ctx.quadraticCurveTo(s * (ex + r * 1.7), ey - r * 0.3, s * R * 0.99, ey + r * 0.08)
    ctx.strokeStyle = '#8a6d2c'
    ctx.lineWidth = R * 0.033
    ctx.stroke()
  }
  // The bridge, sitting across the nose rather than floating in front of it.
  ctx.beginPath()
  ctx.moveTo(-ex + r * 0.9, ey + r * 0.06)
  ctx.quadraticCurveTo(0, ey + r * 0.34, ex - r * 0.9, ey + r * 0.06)
  ctx.strokeStyle = '#b8a05c'
  ctx.lineWidth = R * 0.036
  ctx.stroke()
  ctx.restore()
}

/** A cord round the throat with a pale stone hanging in the collar's V. */
function drawPendant(ctx, R, t) {
  const y0 = R * 1.5, yStone = R * 1.8
  ctx.save()
  ctx.strokeStyle = 'rgba(28,18,34,0.85)'
  ctx.lineWidth = R * 0.03
  ctx.beginPath()
  ctx.moveTo(-R * 0.46, y0)
  ctx.quadraticCurveTo(0, yStone + R * 0.02, R * 0.46, y0)
  ctx.stroke()
  // A second, lighter pass along the top of the cord so it reads as round.
  ctx.strokeStyle = 'rgba(200,190,210,0.4)'
  ctx.lineWidth = R * 0.012
  ctx.beginPath()
  ctx.moveTo(-R * 0.44, y0 + R * 0.01)
  ctx.quadraticCurveTo(0, yStone - R * 0.01, R * 0.44, y0 + R * 0.01)
  ctx.stroke()

  const pulse = 0.55 + 0.22 * Math.sin(t / 1100)
  glow(ctx, 0, yStone + R * 0.14, R * 0.46, '#bfe6ff', pulse * 0.6)
  // Moonstone: not faceted — a smooth dome with the light inside it rather than
  // on it, which is what makes a moonstone look like a moonstone.
  const g = ctx.createRadialGradient(-R * 0.03, yStone + R * 0.09, R * 0.01, 0, yStone + R * 0.14, R * 0.17)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.45, '#dff0ff')
  g.addColorStop(1, '#7f9ec4')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, yStone + R * 0.14, R * 0.13, R * 0.16, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = R * 0.014
  ctx.stroke()
  ctx.restore()
}

/**
 * Held up on her left, tip first.
 *
 * Left, not right, because the full-figure sprite already carries the form's
 * staff on the right — two sticks on the same side is a bundle of kindling.
 */
function drawWand(ctx, R, trim, t) {
  const x0 = -R * 1.32, y0 = R * 2.3       // down by the hand, off the bottom
  // The tip, out past her hair. It was at (-1.02R, 0.34R), which is her ear
  // lobe to within a fifteenth of a head: every earring hung on the wand.
  const x1 = -R * 1.24, y1 = R * 0.06
  ctx.save()
  ctx.lineCap = 'round'
  // Shaft, tapering: drawn as two strokes rather than one, because a wand is
  // thicker at the grip and a single line width says "stick".
  ctx.strokeStyle = '#4a3320'
  ctx.lineWidth = R * 0.075
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(x0 + R * 0.1, (y0 + y1) / 2, x1, y1)
  ctx.stroke()
  ctx.strokeStyle = '#7a5836'
  ctx.lineWidth = R * 0.038
  ctx.beginPath()
  ctx.moveTo(x0 + R * 0.012, y0)
  ctx.quadraticCurveTo(x0 + R * 0.11, (y0 + y1) / 2, x1 + R * 0.01, y1)
  ctx.stroke()
  // The binding at the grip.
  ctx.strokeStyle = shade(trim, -0.2)
  ctx.lineWidth = R * 0.085
  ctx.beginPath()
  ctx.moveTo(x0 + R * 0.03, y0 - R * 0.28)
  ctx.lineTo(x0 + R * 0.06, y0 - R * 0.06)
  ctx.stroke()

  // The tip: a bright core, a bloom, and three sparks that drift and fade.
  const f = t / 520
  glow(ctx, x1, y1, R * 0.62, '#fff2c4', 0.62 + 0.2 * Math.sin(f))
  glow(ctx, x1, y1, R * 0.34, trim, 0.7)
  ctx.fillStyle = '#fffdf2'
  ctx.beginPath()
  ctx.arc(x1, y1, R * 0.062, 0, TAU)
  ctx.fill()
  for (let i = 0; i < 3; i++) {
    const p = ((t / 1400) + i / 3) % 1
    const a = -1.5 + i * 1.1
    const d = R * (0.12 + p * 0.5)
    ctx.globalAlpha = (1 - p) * 0.8
    ctx.fillStyle = trim
    ctx.beginPath()
    ctx.arc(x1 + Math.cos(a) * d, y1 + Math.sin(a) * d - p * R * 0.2, R * 0.026, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** A shard turning slowly in the air beside her. */
function drawCrystal(ctx, R, t) {
  const x = R * 1.42, y = R * 1.0 + Math.sin(t / 1600) * R * 0.09
  const spin = Math.sin(t / 2200) * 0.5
  // The width swings as it turns, so it reads as a solid turning in space
  // rather than a diamond rocking on a page.
  const k = 0.55 + 0.45 * Math.abs(Math.cos(t / 2200))
  ctx.save()
  glow(ctx, x, y, R * 0.66, '#b48cff', 0.42)
  gem(ctx, x, y, R * 0.17 * k, R * 0.34, '#9a6bff', spin)
  ctx.globalAlpha = 0.5
  glow(ctx, x, y + R * 0.5, R * 0.3, '#b48cff', 0.3)
  ctx.restore()
}

/** A small luminous moth, over her shoulder. */
function drawMoth(ctx, R, t) {
  const bx = -R * 1.3 + Math.sin(t / 1900) * R * 0.14
  const by = -R * 0.88 + Math.sin(t / 1300 + 1) * R * 0.11
  const flap = Math.sin(t / 150)
  ctx.save()
  ctx.translate(bx, by)
  ctx.scale(1.45, 1.45)
  glow(ctx, 0, 0, R * 0.42, '#ffe6a8', 0.4)
  for (const s of [-1, 1]) {
    ctx.save()
    // The near wing is wide, the far wing foreshortened — the flap is a change
    // of WIDTH, not an up-and-down wobble, which is what a wing actually does.
    ctx.scale(s * (0.55 + 0.45 * Math.abs(flap)), 1)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(R * 0.2, -R * 0.24, R * 0.26, -R * 0.05)
    ctx.quadraticCurveTo(R * 0.24, R * 0.12, 0, R * 0.06)
    ctx.closePath()
    const g = ctx.createLinearGradient(0, -R * 0.2, R * 0.26, R * 0.1)
    g.addColorStop(0, 'rgba(255,246,214,0.92)')
    g.addColorStop(1, 'rgba(255,196,120,0.5)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#5e4526'
  ctx.beginPath()
  ctx.ellipse(0, R * 0.01, R * 0.032, R * 0.075, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}
