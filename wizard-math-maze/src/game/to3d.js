// --- From the flat castle to the one in 3D --------------------------------------
//
// Every child who already plays keeps everything. Points, runes, facts, levels, nest, powers and passcode are the same
// fields as before, so nothing is counted again and nothing can go missing. Only two things are new on her record:
//
//   look3d     how her wizard looks in 3D, worked out once from the wizard and the robe she has
//   bought3d   what she owns, under the 3D names. away3d is what she put back on the shelf from her hall
//
// The old fields (`trinkets`, `wearing`, `wizard`, `appearance`) are kept up to date as well. The map, the cloak and the
// Daily read them, a tablet that can't draw 3D shows them, and if the 3D castle is ever taken back they are all there.
//
// No rendering and no React here, so a plain node test can turn a thousand wizards over in a moment.
import { baseId } from './trinkets.js'
import { formById } from './skins.js'

export const FIRST_LOOK = { face: 0, shape: 1, skin: 1, eyes: 2, freckles: true, lashes: false, hair: 0, tint: 2, beard: 0, robe: 0, dye: 'sky', trim: 'plain', hat: 'witch', staff: 'oak', spell: 'sparks', curios: '' }

// ---------- what she owns ----------
// the shop's names, old and new, where they differ. The witch's hat was 25 runes and is free now
const RENAMED = { 'owl:screech': 'owl', 'owl:snowy': 'snowy', 'owl:barn': 'barn', 'earrings:hoops': 'hoops', 'earrings:stars': 'earrings', 'earrings:moons': 'moons', 'earrings:feathers': 'feathers', 'earrings:cuff': 'cuff', 'earrings:studs': 'studs', owl: 'owl', earrings: 'earrings' }
const BACK = { owl: 'owl:screech', snowy: 'owl:snowy', barn: 'owl:barn', hoops: 'earrings:hoops', earrings: 'earrings:stars', moons: 'earrings:moons', feathers: 'earrings:feathers', cuff: 'earrings:cuff', studs: 'earrings:studs' }
const SAME = ['pendant', 'circlet', 'spectacles', 'moth', 'rat', 'crystal', 'toad', 'wand', 'cat', 'cauldron', 'daily', 'magicmap', 'cloak']
export const HAT_RUNES = 25
export const curioFor = id => RENAMED[id] || (SAME.includes(id) ? id : null)
export const trinketFor = id => BACK[id] || (SAME.includes(id) ? id : null)
const names = l => (l || '').split(',').filter(Boolean), once = l => [...new Set(l.filter(Boolean))]
const PERCH = { owl: 'owl', snowy: 'owl', barn: 'owl', hoops: 'lobe', earrings: 'lobe', moons: 'lobe', feathers: 'lobe', cuff: 'rim', studs: 'rim' }
// one owl on the staff and one pair in the ears: of two in the same place, the later one stays
const worn3d = l => { const out = []; for (const id of once(l.map(curioFor))) { const p = PERCH[id]; if (p) { const i = out.findIndex(x => PERCH[x] === p); if (i >= 0) out.splice(i, 1) } out.push(id) } return out }

// ---------- how she looks ----------
const HAIR = { wren: 0, kestrel: 7, rook: 6, lark: 5, finch: 3, pip: 1 }, FACE = { wren: 0, kestrel: 1, rook: 2, lark: 3, finch: 4, pip: 0 }
// each robe's color, best first. Only colors her points have opened are used, and the last of each row is open to everyone
const CLOTH = { apprentice: ['sky'], candle: ['candle', 'sun'], leaf: ['leaf'], pebble: ['earth'], frost: ['sky'], ember: ['rose'], tide: ['tide', 'sky'], storm: ['moon', 'sky'], moon: ['moon', 'sky'], thorn: ['blossom', 'rose'], starweaver: ['moon', 'sky'], flamebinder: ['rose'], mist: ['sky'], runesage: ['royal', 'moon', 'earth'], dawn: ['dawn', 'sun'], shadow: ['night', 'moon', 'earth'], astral: ['night', 'moon', 'sky'], dragon: ['dragon', 'leaf'], glass: ['tide', 'sky'], 'arch-ember': ['rose'], 'arch-tide': ['tide', 'sky'], 'arch-star': ['royal', 'night', 'moon', 'earth'], grand: ['royal', 'moon', 'earth'], eternal: ['tide', 'leaf'], keeper: ['candle', 'earth'] }
const CUT = { flame: 0, frost: 1, leaf: 3, storm: 4, star: 4, sparkle: 1 }, STICK = { flame: ['flame'], leaf: ['bud'], frost: ['snow'], storm: ['bolt'], star: ['crystal'], sparkle: ['crystal'] }
const HAT = { pointed: 'witch', wide: 'witch', horned: 'antler', crown: 'ice', hood: 'none' }
// what opens at which step. The same numbers as shared/wizards/avatar.js, and to3dtest.mjs checks that they still agree
export const STEPS = [0, 100, 200, 300, 500, 700, 1100, 1500, 2250, 3000, 4500, 6000, 8500, 11000, 15500, 20000]
export const OPENS = { dye: { rose: 0, sky: 0, earth: 0, leaf: 0, sun: 0, candle: 2, tide: 3, moon: 5, blossom: 6, dawn: 8, dragon: 10, night: 12, royal: 14 }, trim: { plain: 0, silver: 2, gold: 4, stars: 6, pearl: 7, lattice: 9, gems: 11, sparkle: 13, crown: 15 }, staff: { oak: 0, flame: 1, bud: 5, snow: 9, crystal: 12, bolt: 15 }, spell: { sparks: 0, stars: 1, butterflies: 7, fireworks: 13 } }
const best = (kind, step) => Object.entries(OPENS[kind]).filter(([, s]) => s <= step).sort((a, b) => b[1] - a[1])[0][0]

/** The wizard a child already has, in 3D: the same skin, eyes, hair and beard, and a robe in the color of the one she wears. */
export function lookFromOld(p) {
  const a = p.appearance || {}, form = formById(p.equippedSkin), points = p.totalPoints || 0, step = STEPS.findLastIndex(s => points >= s), open = (kind, l, or) => l.find(id => OPENS[kind][id] <= step) || or
  return { ...FIRST_LOOK,
    face: FACE[p.wizard] ?? 0, shape: [0, 1, 0, 2][a.eyes] ?? 1, skin: a.skin ?? 1, eyes: a.eyeColor ?? 1, freckles: false, hair: HAIR[p.wizard] ?? 0, tint: a.hairColor ?? 1, beard: [0, 1, 3, 4][a.beard] ?? 0,
    robe: (CUT[form.aura] ?? 2) || (a.beard || ['rook', 'finch'].includes(p.wizard) ? 4 : 0),     // a boy in the old castle gets the storm cape in place of the caped dress
    dye: open('dye', CLOTH[form.id] || [], 'sky'), trim: best('trim', step), staff: open('staff', STICK[form.aura] || [], 'oak'), spell: best('spell', step),
    hat: (p.wearing || []).includes('witchhat') && (p.trinkets || []).includes('witchhat') ? 'witch' : HAT[form.hat] || 'none',
    curios: worn3d((p.wearing || []).filter(id => (p.trinkets || []).includes(id))).join() }
}

/** A brand new wizard made in 3D still gets the nearest flat one, for a tablet that has no 3D. */
const near = (map, n, or) => Object.keys(map).find(k => map[k] === n) || or
export const oldFromLook = l => ({ wizard: near(HAIR, l.hair, near(FACE, l.face, 'wren')), appearance: { skin: l.skin, eyeColor: l.eyes, hairColor: l.tint > 4 ? 3 : l.tint, beard: [0, 1, 1, 2, 3, 3][l.beard] || 0 } })

// ---------- the move itself ----------
/**
 * Bring a record over. Safe to run every time she comes in: the first time it makes her look and hands back the runes for
 * the hat, and after that it only adds what another tablet may have bought in the meantime.
 */
export function to3d(p) {
  if (!p) return p
  if (!p.look3d && !p.wizard && !p.plays && !p.totalPoints) return { ...p, look3d: { ...FIRST_LOOK }, bought3d: [], away3d: [] }     // a new wizard has nothing to move
  const own = once([...(p.bought3d || []), ...(p.trinkets || []).map(curioFor)])
  if (p.look3d) return own.length === (p.bought3d || []).length ? p : { ...p, bought3d: own }
  const hat = (p.trinkets || []).includes('witchhat') ? HAT_RUNES : 0
  return { ...p, look3d: lookFromOld(p), bought3d: own, away3d: p.away3d || [], stones: (p.stones || 0) + hat, moved3d: { points: p.totalPoints || 0, runes: (p.stones || 0) + hat, hat, things: own.length, at: Date.now() } }
}

/** Keep the old fields in step with the 3D ones, so that the map, the cloak and the Daily work and nothing is lost on the way back. */
export function mirror(p) {
  if (!p?.look3d) return p
  const trinkets = once([...(p.trinkets || []), ...(p.bought3d || []).map(trinketFor)]), hat = (p.wearing || []).filter(id => baseId(id) === 'witchhat')
  return { ...p, trinkets, wearing: once([...hat, ...names(p.look3d.curios).map(trinketFor)]) }
}
