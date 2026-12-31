// The wizards of the private copy, all on this device. Each one keeps their own look, points, runes, nest and powers.
//
// Everything about a child sits on the profile itself, the 3D look too (`look3d`), so in the real game the same record
// travels to the cloud with the rest and a second tablet shows the same wizard.
import { blankProfile, migrate } from './storage.js'
import { NESTS } from '../game/nests.js'
import { allSeen } from '../game/tips.js'
import { FIRST_LOOK, mirror } from '../game/to3d.js'

const KEY = 'wmm.try.players'
const FIRST = { ...FIRST_LOOK, hair: 4, hat: 'ice' }
const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const store = () => read(KEY) || { last: null, all: {} }
const put = s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* only for this visit, then */ } }

function fresh(name, more) {
  const p = blankProfile(name, '')
  return { ...p, id: Math.random().toString(36).slice(2, 9), wizard: 'try', attuned: true, attunedOps: ['addition', 'subtraction', 'multiplication', 'division'], seen: allSeen(), settings: { ...p.settings, creatures: true }, stones: 30, bought3d: [], look3d: { ...FIRST, hat: 'witch', hair: 0 }, ...more }
}

export const players = () => Object.values(store().all).sort((a, b) => a.createdAt - b.createdAt)
export function savePlayer(p) { const s = store(); s.all[p.id] = p; s.last = p.id; put(s) }
export function dropPlayer(id) { const s = store(); delete s.all[id]; if (s.last === id) s.last = Object.keys(s.all)[0] || null; put(s) }
export function newPlayer(name) { const p = fresh(name); savePlayer(p); return p }

/** Whoever played last. The first time, the wizard from the earlier try carries on, with their points and runes. */
export function lastPlayer() {
  const s = store(), p = s.all[s.last] || players()[0]
  if (p) return mirror({ ...migrate(p), id: p.id })
  const one = fresh('My wizard', { ...(read('wmm.try.purse') || {}), look3d: { ...FIRST, ...(read('wmm.try.look') || {}) } })
  savePlayer(one); return one
}

// Three made-up wizards exactly as today's game saves them, to try the move on: early days, some weeks in, and a year in.
const OPS4 = ['addition', 'subtraction', 'multiplication', 'division']
export const SAMPLES = [
  { name: 'Juniper', wizard: 'pip', appearance: { skin: 0, hairColor: 3, eyeColor: 3, eyes: 0 }, totalPoints: 420, stones: 34, trinkets: ['pendant'], wearing: ['pendant'], equippedSkin: 'frost', chosen: { 1: 'candle', 2: 'frost' }, nest: 0, plays: 160 },
  { name: 'Barnaby', wizard: 'rook', appearance: { skin: 3, hairColor: 1, eyeColor: 2, eyes: 3 }, totalPoints: 2380, stones: 71, trinkets: ['spectacles', 'witchhat', 'rat', 'owl:snowy'], wearing: ['spectacles', 'witchhat', 'owl:snowy'], equippedSkin: 'flamebinder', chosen: { 1: 'leaf', 2: 'tide', 3: 'moon', 4: 'flamebinder' }, nest: 1, plays: 900 },
  { name: 'Ottilie', wizard: 'lark', appearance: { skin: 2, hairColor: 2, eyeColor: 4, eyes: 1 }, totalPoints: 9150, stones: 188, trinkets: ['pendant', 'circlet', 'cat', 'earrings:moons', 'owl:barn', 'cauldron', 'magicmap', 'daily'], wearing: ['circlet', 'cat', 'earrings:moons', 'owl:barn', 'daily'], equippedSkin: 'dragon', chosen: { 1: 'pebble', 2: 'ember', 3: 'thorn', 4: 'starweaver', 5: 'runesage', 6: 'dragon' }, nest: 2, plays: 4200 },
]
export function samplePlayer(i) {
  const s = SAMPLES[i], p = migrate({ ...blankProfile(s.name, ''), ...s, nest: NESTS[s.nest].id, v: 4, seen: allSeen(), attuned: true, attunedOps: OPS4, skill: { addition: 0.2 + i * 0.25, subtraction: 0.15 + i * 0.25, multiplication: i * 0.3, division: i * 0.25 }, settings: { ops: OPS4.slice(0, 1 + i), diff: 'sense', creatures: true } })
  return { ...p, id: Math.random().toString(36).slice(2, 9) }
}
