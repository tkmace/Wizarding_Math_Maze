/* global THREE, LIFE, AVATAR, CURIOS, TOWER, MAGIC */
// What points open and what runes buy, as small 3D pictures. Used by the end of a maze (ui/Win3d.jsx).

const HAT = { witch: { y: 0.52, half: 0.72, x: -0.06 }, ice: { y: 0.4, half: 0.6 }, stone: { y: 0.4, half: 0.6 }, antler: { y: 0.6, half: 0.7 }, cloud: { y: 0.74, half: 0.5 } }
const ROOM = { books: { y: 1.28, half: 1.5 }, telescope: { y: 1.05, half: 1.12 }, planets: { y: 0, half: 0.95 }, chest: { y: 0.4, half: 0.58, a: -0.4 } }
// where to look at each curio, and how much of it to show
const NEAR = { pendant: [0, 1.1, 0.235, 0], circlet: [0, 0.19, 0.36, 0], spectacles: [0, 0.06, 0.3, 0.1], moth: [-0.81, 2.09, 0.3, 0], rat: [-0.5, 0.22, 0.27], crystal: [0.92, 1.78, 0.24, 0], wand: [-0.78, 1.32, 0.42, 0], toad: [0.72, 0.17, 0.29, 0.15], cat: [-1.02, 0.33, 0.41], owl: [1.08, 1.12, 0.37], snowy: [1.08, 1.12, 0.37], barn: [1.08, 1.12, 0.37], moons: [0, -0.15, 0.19, 0], feathers: [0, -0.2, 0.21, 0], cuff: [0, 0.04, 0.17, 0], studs: [0, 0, 0.17, 0], hoops: [0, -0.13, 0.19, 0], earrings: [0, -0.16, 0.19, 0], cauldron: [-1.36, 0.22, 0.29], daily: [0.74, 1.02, 0.37, 0], magicmap: [-0.8, 0.86, 0.37, 0], cloak: [0, 0.68, 0.82, 2.5] }

/** What opens on the way from one step to another: its special name, what it does, and a picture. New magic comes first. */
export function giftsBetween(from, to, look) {
  const A = AVATAR, on = l => l.filter(p => p.step > from && p.step <= to)
  const sample = { 'Second shelf': 'crystal', 'Third shelf': 'owl', 'Locked cabinet': 'cloak' }
  return [
    ...on(A.SPELLS).map(p => ({ id: p.id, name: p.full, say: p.say, make: () => MAGIC.still(p.id, ['#b77bff', '#e6c8ff']), y: 0, half: 1.05, a: 0 })),
    ...on(TOWER.list).map(p => ({ id: p.id, name: p.name, say: `${p.say}, for ${p.cost} runes`, make: () => TOWER.make(p.id), a: 0.15, ...ROOM[p.id] })),
    ...on(A.SHELVES).map(s => ({ ...curioShot(sample[s.name]), id: 'shelf' + s.step, name: s.name === 'Locked cabinet' ? 'The locked cabinet' : 'A new shop shelf', say: s.say })),
    ...on(A.STAFFS).map(p => ({ id: p.id, name: p.name, say: p.say, make: () => A.alone('staff', { staff: p.id }), y: p.id === 'bolt' ? 0.5 : 0.42, half: p.id === 'bolt' ? 0.56 : 0.46, a: 0.15 })),
    ...on(A.TRIMS).map(p => ({ id: 'trim' + p.id, name: p.full, say: p.say, make: () => A.make({ ...look, trim: p.id }, ['body']), y: 0.7, half: 0.9, a: 0.35 })),
    ...on(A.DYES).map(p => ({ id: 'dye' + p.id, name: p.full, say: p.say, make: () => A.make({ ...look, dye: p.id, trim: 'plain' }, ['body']), y: 0.73, half: 0.93, a: 0.35 })),
  ]
}
export const stepAt = points => AVATAR.stepAt(points)
export const nextStep = points => { const n = stepAt(points) + 1; return n < AVATAR.STEPS.length ? { step: n, points: AVATAR.STEPS[n], since: AVATAR.STEPS[n - 1] } : null }

/** The next thing in the shop that is on an open shelf, isn't hers yet, and that she can save up for. */
export function nextCurio(profile) {
  const has = profile.bought3d || [], open = stepAt(profile.totalPoints), can = l => l.filter(q => q.step <= open && q.cost > (profile.stones || 0) && !has.includes(q.id))
  const t = [...can(CURIOS.list).filter(q => NEAR[q.id] && q.id !== 'earrings').map(q => ({ ...q, ...curioShot(q.id) })), ...can(TOWER.list).map(q => ({ ...q, make: () => TOWER.make(q.id), a: 0.15, ...ROOM[q.id] }))].sort((a, b) => a.cost - b.cost)[0]
  return t ? { ...t, id: 'curio' + t.id } : null
}
/** How to take a picture of one thing from the shop, or stand it on a shelf. */
export const pieceShot = (kind, id) => kind === 'tower' ? { make: () => TOWER.make(id), a: 0.15, ...ROOM[id] } : curioShot(id)
function curioShot(id) {
  const [x, y, half, a = 0.3] = NEAR[id], low = ['lobe', 'rim'].includes(CURIOS.list.find(c => c.id === id).kin)
  return { y, half, a, make: () => { const g = new THREE.Group(), o = CURIOS.make(id, low ? { wide: 0.3 } : {}); o.position.x -= x; if (['moth', 'crystal', 'wand', 'daily', 'magicmap'].includes(id)) o.position.z -= 0.35; else if (CURIOS.list.find(c => c.id === id).on === 'near') o.position.z = 0; g.add(o); return g } }
}

/** A photographer for them: snap(gift, w, h) answers a canvas. */
export function studio(gl) {
  const box = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60), key = new THREE.DirectionalLight('#fff0d8', 3), rim = new THREE.DirectionalLight('#cfd8ff', 1.8)
  key.position.set(-3, 5, 7); rim.position.set(4, 4, -5); box.add(new THREE.HemisphereLight('#f4f0ff', '#8a7ca0', 1.7), key, rim)
  return ({ make, y, half, a = 0.3, x = 0 }, w, h) => {
    const was = LIFE.setFine(0.36), o = make(); LIFE.setFine(was); o.rotation.y = a; box.add(o)
    const size = gl.getSize(new THREE.Vector2()), ratio = gl.getPixelRatio(); gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h
    const D = half / Math.tan(Math.PI / 18); cam.position.set(x, y + D * 0.06, D); cam.lookAt(x, y, 0); cam.updateProjectionMatrix(); gl.setClearColor(0, 0); gl.render(box, cam)
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(gl.domElement, 0, 0); box.remove(o); o.traverse(m => m.geometry?.dispose()); gl.setPixelRatio(ratio); gl.setSize(size.x, size.y, false)
    return c
  }
}
