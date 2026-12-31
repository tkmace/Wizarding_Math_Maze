/* global THREE, LIFE, WIZ, CURIOS, AVATAR, BEAST */
// The things in the maze that are really 3D: the child's wizard, her spells and the rune stones.
//
// The walls stay as they are. They are already drawn in true perspective, from a camera that stands behind her
// (see CAM_BACK in renderer.js), so a second, see-through canvas on top with exactly the same camera puts 3D
// figures on the same floor. Boxes that only fill the depth, and paint nothing, stand where the walls are: that
// is what hides a stone behind a corner.
import { WALL, DOOR, END, GREAT_RUNE } from '../game/maze.js'
import { FOV } from './raycaster.js'
import { CAM_BACK } from './renderer.js'
import { SITTERS } from './walls.js'

const HORIZON = 0.42, WALL_SCALE = 0.62, EYE = 0.52      // the same three numbers as renderer.js
const FEET = 0.94, TALL = 0.42                           // where her feet are on the screen, and how much of it she fills, hat and all
const HALF = Math.tan(FOV / 2)
const AHEAD = WALL_SCALE * (1 - EYE) / (FEET - HORIZON)  // how far in front of the camera she walks
const N = 420                                            // little lights
const SPELL = { oak: ['#ffe9a8', '#ffc65c'], flame: ['#ff8a2a', '#ffd76a'], snow: ['#bfeaff', '#ffffff'], bud: ['#ff9fd0', '#b8ec5a'], crystal: ['#b77bff', '#e6c8ff'], bolt: ['#ffd23a', '#8fd6ff'] }

export const ready3d = () => typeof THREE !== 'undefined' && typeof AVATAR !== 'undefined'
// light that is only ever added: it brightens the painted walls behind this canvas and never darkens them
const glows = () => ({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
const lerp = (a, b, t) => a + (b - a) * t
const way = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

/** The stage that is up now, for the battle panel to talk to. */
export let stageNow = null

export function makeStage(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  gl.setClearColor(0, 0)
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera()
  scene.fog = new THREE.Fog('#0b0826', 1.2, 9)
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // light from over her shoulder and a cool edge from ahead, so she stands out from the stone
  const rig = new THREE.Group(), key = new THREE.DirectionalLight('#ffe2b4', 2.5), rim = new THREE.DirectionalLight('#aebcff', 2.6), spark = new THREE.PointLight('#fff', 0, 3, 1.4)
  key.position.set(-1.6, 2.6, 2.4); rim.position.set(1.4, 2.4, -2.6); rig.add(key, rim, key.target, rim.target)
  scene.add(new THREE.HemisphereLight('#d9d4ff', '#7c6a96', 1.25), rig, spark)

  // ---------- her ----------
  const turn = new THREE.Group(); let me = null, J = null, look = null, s = 0.09, joints = [], rest = new Map()
  scene.add(turn)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, opacity: 0.55, fog: false })); turn.add(shadow); shadow.position.y = 0.02
  function dress(next) {
    const id = JSON.stringify(next); if (id === look) return; look = id
    if (me) { turn.remove(me); me.traverse(o => o.geometry?.dispose()) }
    LIFE.setFine(0.42); me = AVATAR.make(next); J = me.userData; turn.add(me)
    joints = [...J.arms, ...J.legs, J.body, J.head, J.prop]; rest = new Map(joints.map(o => [o, [0, 0, 0]]))
    // On a walk the owl leaves its perch behind, and whatever stands on the floor comes trotting along.
    pals = J.near.children.map(o => { const id = (next.curios || '').split(',').filter(x => CURIOS.list.some(c => c.id === x && c.on !== 'head'))[J.near.children.indexOf(o)], owl = ['owl', 'snowy', 'barn'].includes(id); if (owl) { o.children[0].visible = false; o.children[1].position.y = 1.75 } return { o, id: owl ? 'owl' : id, y: o.position.y } })
  }
  let pals = []

  // ---------- walls, for hiding what is behind them ----------
  let solid = null, laid = null
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false }), cube = new THREE.BoxGeometry(1, 4, 1)
  function lay(grid) {
    if (grid === laid) return; laid = grid; if (solid) { scene.remove(solid); solid.dispose() }
    const at = []; grid.forEach((row, r) => row.forEach((c, i) => { if (c === WALL || c === DOOR) at.push([i + 0.5, r + 0.5]) }))
    solid = new THREE.InstancedMesh(cube, ghost, at.length); const m = new THREE.Matrix4(); at.forEach(([x, z], i) => solid.setMatrixAt(i, m.makeTranslation(x, 1.9, z)))
    solid.renderOrder = -1; solid.frustumCulled = false; scene.add(solid)
  }

  // ---------- rune stones ----------
  const gems = new Map(), gemGeo = new THREE.OctahedronGeometry(1), stone = c => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.05, clearcoat: 1, flatShading: true })
  const small = stone('#43c8f5'), great = stone('#ffb92e'), haloMap = blob('rgba(150,240,255,.9)', 'rgba(80,190,255,0)'), goldMap = blob('rgba(255,226,140,.95)', 'rgba(255,170,40,0)')
  function stones(list, time, wall) {
    for (const [k, g] of gems) if (!list?.[k]) { scene.remove(g); gems.delete(k); const p = g.position; burst(p, g.userData.big ? ['#ffe28a', '#ffb92e'] : ['#8ff0ff', '#e6fffb'], g.userData.big ? 60 : 26, wall * 0.5, wall * 0.35); hop = 1 }
    for (const k in list || {}) { let g = gems.get(k); const v = list[k], big = v !== true && v >= GREAT_RUNE
      if (!g) { const [r, c] = k.split(',').map(Number); g = new THREE.Group(); const m = new THREE.Mesh(gemGeo, big ? great : small), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: big ? goldMap : haloMap, transparent: true, depthWrite: false, ...glows(), opacity: 0.8 })); m.scale.set(0.62, 1, 0.62); h.scale.setScalar(4.4); g.add(h, m); g.position.set(c + 0.5, 0, r + 0.5); g.userData = { big, m, h, n: r + c }; scene.add(g); gems.set(k, g) }
      const u = g.userData, z = wall * (u.big ? 0.2 : 0.105); g.scale.setScalar(z); g.position.y = wall * 0.24 + Math.sin(time / 520 + u.n) * wall * 0.03; u.m.rotation.y = time / (u.big ? 900 : 1300) + u.n; u.h.material.opacity = 0.6 + 0.25 * Math.sin(time / 460 + u.n) }
  }

  // ---------- little lights ----------
  const dust = new THREE.BufferGeometry(), at = new Float32Array(N * 3).fill(-99), tint = new Float32Array(N * 3), bits = Array.from({ length: N }, () => ({ life: 0 })); let nextBit = 0
  dust.setAttribute('position', new THREE.BufferAttribute(at, 3)); dust.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  const dots = new THREE.Points(dust, new THREE.PointsMaterial({ size: 0.02, map: blob('#fff', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, vertexColors: true, ...glows(), fog: false })); dots.frustumCulled = false; scene.add(dots)
  function light(p, v, color, fade, fall = 0.4) { const b = bits[nextBit = (nextBit + 1) % N], c = new THREE.Color(color); b.life = 1; b.fade = fade; b.fall = fall; b.p = [p.x, p.y, p.z]; b.v = v; b.c = [c.r, c.g, c.b] }
  function burst(p, colors, n, speed, up = 0) { if (calm) n = Math.min(n, 12); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), q = speed * (0.35 + Math.random() * 0.8); light(p, [Math.cos(a) * r * q, z * q + up, Math.sin(a) * r * q], colors[i % colors.length], 0.8 + Math.random() * 0.8, speed * 0.5) } }

  // ---------- spells that fly to where they are sent ----------
  const live = [], fly = o => { live.push(o); if (o.o) scene.add(o.o) }
  const starMat = (() => { const cache = {}; return c => cache[c] ||= LIFE.put([[CURIOS.starShape(0.1), c, 'spark', [0, 0, -0.01]]]).geometry })()
  const mesh = g => new THREE.Mesh(g, LIFE.MAT)
  const CAST = {
    sparks(p, to, c, w) { for (let i = 0; i < 54; i++) { const k = 0.3 + Math.random() * 0.25, j = () => (Math.random() - 0.5) * w * 0.35; light(p, [(to.x - p.x + j()) / k * 0.8, (to.y - p.y + j()) / k * 0.8, (to.z - p.z + j()) / k * 0.8], c[i % 2], 1.5 + Math.random() * 0.6, 0) } fly({ t: -0.34, long: 0.01, step() {}, done: () => burst(to, c, 60, w * 0.9, w * 0.25) }) },
    stars(p, to, c, w) { for (let i = 0; i < 7; i++) { const o = mesh(starMat(i % 3 ? '#ffd23a' : c[1])), a = i / 7 * 6.283, end = to.clone().add(new THREE.Vector3(Math.cos(a) * w * 0.02, Math.sin(a) * w * 0.2, Math.cos(a) * w * 0.02)), top = p.clone().lerp(to, 0.4).add(new THREE.Vector3(0, w * (0.35 + (i % 3) * 0.12), 0)).addScaledVector(side(p, to), Math.cos(a) * w * 0.4)
      fly({ o, t: -i * 0.06, long: 0.5, n: 0, step(u) { const q = 1 - u; o.position.set(0, 0, 0).addScaledVector(p, q * q).addScaledVector(top, 2 * q * u).addScaledVector(end, u * u); o.rotation.set(0, u * 6, u * 9); o.scale.setScalar(w * 0.8 * Math.min(1, u * 6)); if (++this.n % 2) light(o.position, [0, 0, 0], this.n % 4 === 1 ? '#ffe9a0' : c[0], 2) }, done: () => burst(end, ['#ffe9a0', c[0], c[1]], 14, w * 0.6, w * 0.2) }) } },
    butterflies(p, to, c, w) { for (let i = 0; i < 9; i++) { const q = i % 3 === 0 ? c : i % 3 === 1 ? [c[1], c[0]] : ['#ffd76a', c[0]], o = CURIOS.butterfly(q[0], '#' + LIFE.hue(q[0], '#2a1240', 0.45).getHexString(), q[1], '#' + LIFE.hue(q[1], '#5a2a80', 0.4).getHexString()), sd = side(p, to), a = i / 9 * 6.283
      fly({ o, t: -i * 0.05, long: 1.7, step(u) { const e = Math.min(1, u * 2.6), out = Math.max(0, u - 0.38) * 1.6; o.position.copy(p).lerp(to, e * 0.94).addScaledVector(sd, Math.cos(a) * w * (0.12 * e + out * 0.5) + Math.sin(u * 18 + i) * w * 0.02); o.position.y += Math.sin(a) * w * 0.16 * e + out * w * 0.7 + Math.sin(u * 22 + i) * w * 0.02; o.lookAt(cam.position); o.rotateZ(Math.sin(u * 9 + i * 2) * 0.4); o.scale.setScalar(w * 0.62 * Math.min(1, u * 9) * Math.min(1, (1 - u) * 6)); o.userData.flap(u * 13 + i); if (Math.random() < 0.15) light(o.position, [0, 0, 0], c[0], 1.6) } }) } fly({ t: -0.5, long: 0.01, step() {}, done: () => burst(to, c, 40, w * 0.7, w * 0.2) }) },
    fireworks(p, to, c, w) { [[0, 0.02], [-0.26, 0.16], [0.26, 0.2], [0, 0.34]].forEach(([x, y], i) => { const end = to.clone().addScaledVector(side(p, to), x * w); end.y += y * w; const two = [c, ['#ff8fc8', '#ffe28a'], ['#8fd6ff', '#ffffff'], ['#b8ec5a', '#fff2b0']][i], q = new THREE.Vector3(); fly({ t: -i * 0.13, long: 0.36, step(u) { q.copy(p).lerp(end, 1 - (1 - u) ** 2); q.y += Math.sin(u * Math.PI) * w * 0.1; light(q, [0, 0, 0], '#fff2c0', 2.6); light(q, [0, 0, 0], two[0], 2.2) }, done: () => { burst(end, two, 62, w * 0.75, w * 0.08); burst(end, ['#ffffff'], 10, w * 0.3) } }) }) },
  }
  const side = (p, to) => new THREE.Vector3(-(to.z - p.z), 0, to.x - p.x).normalize()

  // ---------- something blocks the way ----------
  // A creature stands on the square ahead of her, or, where the corridor ends, on her own square while she steps back.
  // For the fight she stands to the right and it to the left: neither hides the other, and her staff, which is in her left hand, points right at it.
  const WIDE = { imp: 1.9, slime: 1.75, batling: 3.3, golem: 2.4 }
  let foe = null, m = 0, shake = 0, wards = null
  const shieldGeo = new THREE.IcosahedronGeometry(1, 1), shield = group3(new THREE.Mesh(shieldGeo, new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.12, depthWrite: false, ...glows(), fog: false })), new THREE.LineSegments(new THREE.EdgesGeometry(shieldGeo), new THREE.LineBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.6, depthWrite: false, ...glows(), fog: false })))
  shield.visible = false; scene.add(shield)
  let guard = 0
  const chest = () => foe.g.position.clone().setY(foe.g.position.y + foe.size * foe.info.tall * 0.5 + foe.size * foe.info.sky)
  const open = c => c !== WALL && c !== DOOR && c !== END && c !== undefined
  function drop() { if (!foe) return; scene.remove(foe.g); foe = null }
  /** A creature turns up on the square she has just walked onto. */
  function meet(id, pos, grid) {
    const cell = pos.row + ',' + pos.col
    if (foe && foe.id === id && foe.cell === cell && !foe.off) { foe.came = 0.75; foe.back = 0; place(pos, grid); return }
    drop(); const g = BEAST.make(id), info = g.userData.info; scene.add(g)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, opacity: 0.6, fog: false })); sh.position.y = 0.012; g.add(sh)
    foe = { id, g, info, sh, cell, came: 0, charge: 0, seen: 0, hit: 0, throwing: 0, off: 0, fight: true }; place(pos, grid)
  }
  function place(pos, grid) {
    const [dr, dc] = [[0, 1], [1, 0], [0, -1], [-1, 0]][pos.facing], free = open(grid[pos.row + dr]?.[pos.col + dc])
    foe.size = Math.min(s * 2, (foe.info.sky ? 0.84 : 0.6) / WIDE[foe.id]); const half = WIDE[foe.id] * foe.size / 2, x = Math.max(0.02, Math.min(0.17, 0.47 - half)), d = free ? 0.62 : 0.24
    foe.shift = free || !open(grid[pos.row - dr]?.[pos.col - dc]) ? 0 : 0.44; foe.dir = [dc, dr]; foe.fight = true; foe.off = 0
    foe.home = new THREE.Vector3(pos.col + 0.5 + dc * d + dr * x, 0, pos.row + 0.5 + dr * d - dc * x); foe.face = Math.atan2(-dc, -dr) + 0.24
  }
  function live3(dt) {
    m += ((foe?.fight && !foe.off ? 1 : 0) - m) * (1 - Math.exp(-dt * 5)); if (m < 0.002) m = 0
    shake = Math.max(0, shake - dt * 3); guard = Math.max(0, guard - dt * 1.5); shield.visible = guard > 0
    if (guard > 0) { shield.position.copy(turn.position).setY(s * 1.6); shield.scale.setScalar(s * 2.2 * (1 + (1 - guard) * 0.25)); shield.rotation.y = time * 1.4; shield.children[0].material.opacity = guard * 0.3; shield.children[1].material.opacity = guard * 0.9 }
    if (!foe) return
    const f = foe, G = f.g, was = f.came; f.came = Math.min(1, f.came + dt / 0.62); f.seen += (f.charge - f.seen) * (1 - Math.exp(-dt * 6)); f.hit = Math.max(0, f.hit - dt * 2.6); f.throwing = Math.max(0, f.throwing - dt * 1.6)
    const e = 1 - (1 - f.came) ** 3, gl = f.g.userData.sparks; G.position.copy(f.home); G.rotation.set(0, f.face, 0); G.scale.setScalar(f.size)
    if (f.came < 1) { if (f.id === 'slime') G.scale.set(f.size * (1.5 - e * 0.5), f.size * e, f.size * (1.5 - e * 0.5)); else if (f.id === 'batling') { G.position.x += f.dir[0] * (1 - e) * 2.4; G.position.z += f.dir[1] * (1 - e) * 2.4; G.position.y = Math.sin(e * Math.PI) * wall * 0.4 } else G.position.y = (1 - f.came ** 2) * wall * 1.3 }
    else if (was < 1 && was > 0.7 || (was < 1 && f.came === 1)) { shake = f.g.userData.heavy ? 1 : 0.35; burst(G.position.clone().setY(0.05), gl, 34, wall * 0.5, wall * 0.25) }
    if (f.off) { f.off += dt; const u = Math.min(1, f.off / (f.won ? 1.15 : 1.0)), k = u * u
      // beaten or bored, it turns tail and scampers off down the corridor, or up over the wall if it has wings
      const run = f.shift ? 0.12 : 1.6; G.rotation.y = f.face + Math.PI * Math.min(1, u * 3.2); G.position.x += f.dir[0] * run * k; G.position.z += f.dir[1] * run * k; G.position.y = f.id === 'batling' ? k * wall * 1.6 : Math.abs(Math.sin(u * 14)) * wall * 0.05; if (f.shift && f.id !== 'batling') { G.scale.multiplyScalar(1 - k); if (Math.random() < 0.6) light(chest(), [0, wall * 0.2, 0], gl[0], 2) } else G.scale.multiplyScalar(1 - k * 0.35)
      if (u >= 1) { burst(chest(), gl, 26, wall * 0.3, wall * 0.1); drop(); return } }
    BEAST.pose(G, { t: time + 3, charge: f.seen, hit: f.hit, gone: f.off ? 1 : 0, cast: Math.sin(f.throwing * Math.PI), look: [0.5, -0.1] })
    f.sh.scale.setScalar(f.info.tall * 1.05 * (1 + f.seen * 0.2)); f.sh.position.y = 0.012 - (G.position.y) / f.size; f.sh.material.opacity = 0.62 * (f.came < 1 ? e : 1)
    if (f.seen > 0.25 && Math.random() < f.seen * 0.5) { const p = chest(), a = Math.random() * 6.283; p.x += Math.cos(a) * 0.16; p.z += Math.sin(a) * 0.16; p.y -= 0.08; light(p, [0, wall * 0.35, 0], gl[Math.random() < 0.5 ? 0 : 1], 1.6, 0) }
  }

  // ---------- the runes it scatters, each with an answer on it ----------
  let catchers = []
  const face = (v, off) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = `900 ${String(v).length > 2 ? 54 : 74}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 13; x.lineJoin = 'round'; x.strokeStyle = off ? '#26243c' : '#062a4a'; x.strokeText(v, 64, 68); x.fillStyle = off ? '#8d8aa6' : '#ffffff'; x.fillText(v, 64, 68); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; return q }
  const dull = new THREE.MeshPhysicalMaterial({ color: '#4a4860', roughness: 0.8, flatShading: true })
  function scatter(vals) { catchers.forEach(k => scene.remove(k.g)); catchers = vals.map((v, i) => { const g = new THREE.Group(), gem = new THREE.Mesh(gemGeo, small), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, transparent: true, depthWrite: false, ...glows(), opacity: 0.6, fog: false })), n = new THREE.Sprite(new THREE.SpriteMaterial({ map: face(v), transparent: true, depthTest: false, depthWrite: false, fog: false })); gem.scale.set(0.92, 1.12, 0.6); h.scale.setScalar(3.4); n.scale.setScalar(1.75); n.renderOrder = 9; g.add(h, gem, n); scene.add(g); return { v, g, gem, n, h, i, x: 0.5, y: 0.3, t: -i * 0.07, a: Math.random() * 6, on: true } }) }
  function drift(dt) {
    const fx = size[0] / 2 / HALF, r = Math.max(27, Math.min(size[0] * 0.085, size[1] * 0.115)), d = 0.5, v = new THREE.Vector3(); let gone = false
    for (const k of catchers) { k.t += dt; if (k.t < 0) { k.g.visible = false; continue } k.g.visible = true; const come = Math.min(1, k.t / 0.5), w = size[0], h = size[1]
      const hx = [0.13, 0.36, 0.63, 0.87][k.i], hy = [0.47, 0.33, 0.31, 0.45][k.i]; k.x = hx + (calm ? 0 : Math.sin(time * 0.62 + k.a) * 0.03); k.y = hy + (calm ? 0 : Math.sin(time * 0.9 + k.a * 2) * 0.035)
      v.set((k.x * w - w / 2) / fx * d, -(k.y - HORIZON) * h / fx * d, -d).applyMatrix4(cam.matrixWorld); if (come < 1 && foe) v.lerp(chest(), (1 - come) ** 2)
      k.g.position.copy(v); k.r = r; let z = r * d / fx * (0.4 + come * 0.6); k.gem.rotation.y = Math.sin(time * 0.8 + k.a) * 0.45; k.gem.rotation.x = Math.sin(time * 0.6 + k.a) * 0.15
      if (k.got) { k.got += dt * 2.2; const u = Math.min(1, k.got - 1); k.g.position.lerp(turn.position.clone().setY(s * 2.2), u * u); z *= 1 - u * 0.75; light(k.g.position, [0, 0, 0], '#c9f4ff', 2.4); if (u >= 1) { burst(k.g.position, ['#8ff0ff', '#ffffff'], 24, wall * 0.4, wall * 0.1); k.dead = gone = true } }
      if (k.fade) { k.fade -= dt * 2; z *= Math.max(0.01, k.fade); if (k.fade <= 0) k.dead = gone = true }
      k.g.scale.setScalar(z) }
    if (gone) { catchers.filter(k => k.dead).forEach(k => scene.remove(k.g)); catchers = catchers.filter(k => !k.dead) }
  }

  // ---------- how she moves ----------
  // ---------- the spellbook behind the secret bookcase ----------
  let book = null, bookAt = null
  function tome() {
    const put = LIFE.put, page = sd => LIFE.grid((u, v) => [sd * u * 0.95, 0.09 * Math.sin(u * 2.7) * (1 - u * 0.35) + 0.02, (v - 0.5) * 1.3], 16, 4, { closed: false, fixed: true }), under = sd => LIFE.grid((u, v) => [sd * u * 0.95, 0.09 * Math.sin(u * 2.7) * (1 - u * 0.35) * (1 - v) + 0.02 - v * 0.09, 0.65], 16, 3, { closed: false, fixed: true })
    const lines = sd => Array.from({ length: 6 }, (_, i) => [new THREE.BoxGeometry(i === 5 ? 0.32 : 0.6, 0.004, 0.022), i % 3 ? '#8a5a2a' : '#7a3fd0', i % 3 ? 'plain' : 'glow', [sd * 0.48, 0.118, -0.42 + i * 0.16], [0, 0, -sd * 0.02]])
    const g = put([...[1, -1].flatMap(sd => [[page(sd), (x, y, z, u) => LIFE.hue('#c9a86a', '#fff3cf', LIFE.sm(0, 0.3, u)), 'plain'], [under(sd), '#e6cf9a', 'plain'], [new THREE.BoxGeometry(1.04, 0.045, 1.42), '#5a1f3c', 'leather', [sd * 0.53, -0.09, 0]], ...[-1, 1].map(q => [new THREE.BoxGeometry(0.16, 0.06, 0.16), '#e0ab3c', 'metal', [sd * 0.98, -0.09, q * 0.65]]), ...lines(sd)]), [new THREE.CylinderGeometry(0.07, 0.07, 1.42, 10), '#43152c', 'leather', [0, -0.09, 0], [Math.PI / 2, 0, 0]]])
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: goldMap, transparent: true, depthWrite: false, ...glows(), opacity: 0.75 })); h.scale.setScalar(3.6); h.position.y = 0.1; return group3(h, g)
  }
  function reading(at, dt) {
    if (at !== bookAt) { if (book) { burst(book.position, ['#ffe28a', '#b77bff', '#ffffff'], 70, wall * 0.6, wall * 0.35); hop = 1; scene.remove(book); book = null } bookAt = at; if (at) { const [r, c] = at.split(',').map(Number); book ||= tome(); book.position.set(c + 0.5, 0, r + 0.5); scene.add(book) } }
    if (!book) return
    book.scale.setScalar(wall * 0.2); book.position.y = wall * 0.4 + Math.sin(time * 1.6) * wall * 0.02; book.lookAt(cam.position.x, book.position.y, cam.position.z); book.children[1].rotation.set(0.85, Math.sin(time * 0.7) * 0.12, 0)
    if (Math.random() < dt * 14) light(book.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * wall * 0.3, wall * 0.03, (Math.random() - 0.5) * wall * 0.3)), [0, wall * 0.16, 0], Math.random() < 0.5 ? '#ffe28a' : '#c79bff', 0.9, 0)
  }

  // ---------- the creatures' own portraits, for the frames on the walls ----------
  // Painted once from the 3D figures, without their eyes: those are drawn live, so that the pictures go on watching her.
  if (!Object.keys(SITTERS).length && typeof BEAST !== 'undefined') {
    const W = 330, H = 370, room = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, W / H, 0.1, 50), k = new THREE.DirectionalLight('#ffe9c8', 3), r = new THREE.DirectionalLight('#9fb0ff', 2.6), v = new THREE.Vector3()
    k.position.set(-3, 5, 6); r.position.set(4, 4, -4); room.add(new THREE.HemisphereLight('#d9d4ff', '#5c4a76', 1.2), k, r); gl.setPixelRatio(1); gl.setSize(W, H, false)
    const SIT = { imp: [1.42, 0.98], slime: [0.98, 1.0], batling: [0.86, 0.92], golem: [1.62, 1.12] }
    for (const { id } of BEAST.list) {
      const g = BEAST.make(id), [y, half] = SIT[id], d = half / Math.tan(Math.PI / 18), at = []; BEAST.pose(g, { t: 0.4 }); g.userData.hull.position.y = 0; room.add(g); c.position.set(d * 0.16, y + d * 0.02, d); c.lookAt(0, y, 0); c.updateMatrixWorld(); g.updateWorldMatrix(true, true)
      for (const e of g.userData.eyes) { e.getWorldPosition(v); const far = v.distanceTo(c.position); v.project(c); at.push({ x: (v.x + 1) / 2, y: (1 - v.y) / 2, r: e.userData.r * 1.04 / (far * Math.tan(Math.PI / 18) * 2 * W / H) }); e.visible = false }
      gl.render(room, c); const img = document.createElement('canvas'); img.width = W; img.height = H; img.getContext('2d').drawImage(canvas, 0, 0)
      SITTERS[id] = { img, eyes: at, glow: g.userData.eyes[0].userData.glow, lid: g.userData.eyes[0].userData.skin }; room.remove(g)
    }
  }

  let twist = 0, act = null, hop = 0, step = 0, time = 0, idle = 0, peek = 0, size = [1, 1], wall = 0.7, seenFx = new Set()
  let lastShift = 0
  const tip = new THREE.Vector3()
  const pose = (name, t, ease) => { const was = joints.map(o => o.rotation.toArray()), hy = J.head.position.y; WIZ.poseWizard(me, name, t); joints.forEach((o, i) => o.rotation.set(...o.rotation.toArray().slice(0, 3).map((v, j) => was[i][j] + (v - was[i][j]) * ease), o.rotation.order)); J.head.position.y = hy + (J.head.position.y - hy) * ease }
  const add = (o, x, y, z) => { const r = rest.get(o); r[0] = x; r[1] = y; r[2] = z; o.rotation.x += x; o.rotation.y += y; o.rotation.z += z }

  return stageNow = {
    size(w, h, ratio) { size = [w, h]; gl.setPixelRatio(ratio); gl.setSize(w, h, false)
      // the same lens as the walls: 95 degrees across, and a horizon a little above the middle
      const fx = w / 2 / HALF, n = 0.05, f = 40; cam.projectionMatrix.makePerspective(-HALF * n, HALF * n, h * HORIZON / fx * n, -h * (1 - HORIZON) / fx * n, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
      wall = h * WALL_SCALE / fx; cam.position.y = wall * (1 - EYE); s = TALL * h * AHEAD / fx / 3.25; dots.material.size = wall * 0.055; spark.distance = wall * 4 },
    dress,
    /** Send a spell at a place in the maze, or straight ahead. */
    cast(to, then) { if (!me) return; act = { name: 'cast', t: 0, long: 1.25, to, then }; idle = peek = 0 },
    meet, info: () => `${gl.info.render.calls} calls, ${gl.info.render.triangles} triangles, ${gl.info.programs.length} programs`, wall: () => wall, foe: () => foe, shake: () => calm ? 0 : shake,
    /** How far the fight has pulled the view back, 0 or a bit of a square. */
    step: () => foe || m ? m * (foe ? foe.shift : lastShift) : 0,
    charge(v) { if (foe) foe.charge = v },
    /** Her spell, at the creature. `then` runs as it lands. */
    strike(then) { if (!foe) { then?.(); return } this.cast(chest(), () => { if (foe) { foe.hit = 1; burst(chest(), foe.g.userData.sparks, 30, wall * 0.5, wall * 0.15) } then?.() }) },
    /** Its own spell, which breaks on her ward. */
    foeCast(then) { if (!foe) { then?.(); return } foe.throwing = 1; const from = chest(), to = turn.position.clone().setY(s * 1.7), c = foe.g.userData.sparks, q = new THREE.Vector3(); setTimeout(() => fly({ t: 0, long: 0.42, step(u) { q.copy(from).lerp(to, u * 0.84); for (let i = 0; i < 3; i++) light(q.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05)), [0, 0, 0], c[i % 2], 2.6) }, done() { guard = 1; burst(q, [...c, '#cfe6ff'], 50, wall * 0.5, wall * 0.1); then?.() } }), 200) },
    /** It is over. Beaten, it leaves its rune behind, which comes to her. */
    farewell(won) { if (!foe) return; foe.charge = 0; foe.won = won; if (won) { const p = chest(); foe.hit = 1; const g = new THREE.Group(), gm = new THREE.Mesh(gemGeo, small), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, transparent: true, depthWrite: false, ...glows() })); gm.scale.set(0.62, 1, 0.62); h.scale.setScalar(4.4); g.add(h, gm); fly({ o: g, t: -0.25, long: 1.25, step(u) { const e = u * u * (3 - 2 * u); g.position.copy(p).lerp(turn.position.clone().setY(s * 2.6), e); g.position.y += Math.sin(u * Math.PI) * wall * 0.22; g.scale.setScalar(wall * 0.09 * Math.min(1, u * 8) * (1 - e * 0.45)); gm.rotation.y = u * 14; light(g.position, [0, 0, 0], '#8ff0ff', 2) }, done() { burst(turn.position.clone().setY(s * 2.6), ['#8ff0ff', '#ffffff'], 30, wall * 0.4, wall * 0.2) } }); setTimeout(() => this.cheer(), 500) } foe.off = 0.001; foe.fight = false; lastShift = foe.shift },
    /** She backed away. It stays where it is and watches. */
    wait() { if (foe) { foe.fight = false; foe.charge = 0; lastShift = foe.shift } },
    leave() { if (foe && !foe.off) { foe.off = 0.001; foe.fight = false; lastShift = foe.shift } },
    runes: scatter,
    runeAt(x, y) { let best = null, d = 1e9; for (const k of catchers) if (k.on && k.t > 0.2) { const q = Math.hypot(k.x * size[0] - x, k.y * size[1] - y); if (q < d) { d = q; best = k } } return best && d < best.r * 1.45 ? best.v : null },
    runeRow: () => catchers.map(k => k.v),
    runeTaken(v, right) { for (const k of catchers) { if (k.v === v) { k.on = false; if (right) k.got = 1; else { k.gem.material = dull; k.n.material.map = face(v, true); k.h.visible = false } } else if (right) { k.on = false; k.fade = 1 } } },
    clearRunes() { catchers.forEach(k => { k.on = false; if (!k.got) k.fade ||= 1 }) },
    cheer() { if (me) act = { name: 'cheer', t: 0, long: 1.5 } },
    draw({ dt, px, py, angle, body, walked, turned, grid, stones: list, effects, ms, secret }) {
      if (!me) return; time += dt; lay(grid); live3(dt)
      const fwd = [Math.cos(angle), Math.sin(angle)]
      cam.position.x = px - fwd[0] * CAM_BACK; cam.position.z = py - fwd[1] * CAM_BACK; cam.rotation.set(0, -Math.PI / 2 - angle, 0); rig.position.set(px, 0, py); rig.rotation.y = -Math.PI / 2 - angle

      // a door that has just been answered gets her spell
      for (const e of effects || []) if (e.kind === 'dissolve' && !seenFx.has(e.start)) { seenFx.add(e.start); const c = new THREE.Vector3(e.mapX + 0.5, wall * 0.42, e.mapY + 0.5), b = new THREE.Vector3(px, c.y, py); this.cast(c.sub(b).multiplyScalar(0.7).add(b)) }

      // ---- body ----
      for (const [o, r] of rest) { o.rotation.x -= r[0]; o.rotation.y -= r[1]; o.rotation.z -= r[2]; r.fill(0) }
      const k = 1 - Math.exp(-dt * 11), going = walked > dt * 0.12, w = Math.sin(time * 1.7)
      if (going || turned > dt * 0.5 || act) { idle = 0 } else idle += dt
      if (act) { act.t += dt; const u = act.t / act.long, aim = act.name === 'cast'
        // drawn back, thrust forward so that the spell leaves the tip, held, and lowered
        pose(aim ? 'aim' : act.name, aim ? LIFE.sm(0.13, 0.3, act.t) : 0, aim ? 1 - Math.exp(-dt * 26) : Math.min(1, k * 1.5))
        if (aim && act.t > 0.31 && !act.lit) { act.lit = true; me.updateWorldMatrix(true, true); new THREE.Box3().setFromObject(J.glow).getCenter(tip); const l = JSON.parse(look), c = SPELL[l.staff] || SPELL.oak, to = act.to || new THREE.Vector3(px + Math.cos(body) * 1.4, wall * 0.42, py + Math.sin(body) * 1.4); spark.color.set(c[0]); spark.position.copy(tip); spark.intensity = wall * 5; CAST[calm ? 'sparks' : l.spell || 'sparks'](tip.clone(), to, c, Math.min(wall, 0.72)); if (act.then) { const f = act.then; setTimeout(f, l.spell === 'butterflies' && !calm ? 520 : 380) } }
        if (u >= 1) act = null }
      else if (going) { step = (step + walked * 1.35) % 1; pose('march', step, Math.min(1, k * 2.4)) }
      else if (turned > dt * 0.5) { step = (step + turned * 0.32) % 1; pose('march', step, Math.min(1, k * 2)) }
      else pose('ready', 0, k)
      if (!calm) { add(J.arms[0], 0, 0, w * 0.022); add(J.arms[1], w * 0.035, 0, -w * 0.02); add(J.head, Math.sin(time * 0.9) * 0.022, Math.sin(time * 0.55) * 0.12, Math.sin(time * 0.7) * 0.022); J.body.scale.set(1 + w * 0.004, 1 + w * 0.005, 1 + w * 0.009); J.glow?.scale.setScalar(1 + 0.03 * Math.sin(time * 5) + spark.intensity * 0.04)
        J.twinkle?.forEach((m, i) => { m.visible = Math.sin(time * 2.6 + i * 2.1) > -0.45 }); J.alive?.forEach(f => f(time)) }
      // left alone for a while, she looks round to see where you are
      const want = idle > 6 && idle % 11 < 3.4 + 6 && idle % 11 > 6 ? 1 : 0; peek += (want - peek) * (1 - Math.exp(-dt * 4.5))
      const shut = Math.sin(time * 1.1) > 0.985; AVATAR.blink(me, shut)
      hop = Math.max(0, hop - dt * 2.6); me.position.y = Math.sin(hop * Math.PI) * 0.42 + (act?.name === 'cheer' ? Math.abs(Math.sin(act.t * 7)) * 0.2 : 0)
      // she turns a little side-on to cast, or her hair would hide the staff
      twist += ((act?.name === 'cast' && act.t < 0.95 ? -0.42 * (1 - m) : 0) - twist) * (1 - Math.exp(-dt * 12))
      const lead = way(body - angle), ax = Math.cos(angle + lead * 0.55), az = Math.sin(angle + lead * 0.55), reach = AHEAD - CAM_BACK
      turn.position.set(px + ax * reach, 0, py + az * reach); if (m) { const q = m * m * (3 - 2 * m); turn.position.x += (-Math.sin(angle) * 0.2 + Math.cos(angle) * 0.03) * q; turn.position.z += (Math.cos(angle) * 0.2 + Math.sin(angle) * 0.03) * q; body -= 0.5 * q }
      turn.scale.setScalar(s); turn.rotation.y = Math.PI / 2 - body - twist + peek * 2.55; turn.rotation.z = 0
      pals.forEach(({ o, id, y }, i) => { if (['rat', 'toad', 'cat'].includes(id)) o.position.y = going ? Math.abs(Math.sin(time * 11 + i * 2)) * 0.16 : 0; if (id === 'cauldron') o.position.y = 0.3 + Math.sin(time * 2) * 0.06; if (id === 'owl') { o.children[1].position.y = 1.75 + Math.sin(time * 2.4) * 0.1 } })

      stones(list, ms, wall); reading(secret, dt); drift(dt)
      for (let i = live.length - 1; i >= 0; i--) { const q = live[i]; q.t += dt; if (q.o) q.o.visible = q.t > 0; if (q.t < 0) continue; const u = Math.min(1, q.t / q.long); q.step(u); if (q.o) q.o.visible = q.o.position.distanceTo(cam.position) > 0.5; if (u >= 1) { q.done?.(); if (q.o) { scene.remove(q.o); if (q.o.userData.flap) q.o.traverse(m => m.geometry?.dispose()) } live.splice(live.indexOf(q), 1) } }
      bits.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt * b.fade; const near = LIFE.sm(0.16, 0.42, Math.hypot(b.p[0] - cam.position.x, b.p[1] - cam.position.y, b.p[2] - cam.position.z)); for (let j = 0; j < 3; j++) { b.p[j] += b.v[j] * dt; b.v[j] *= 1 - dt * 1.3; at[i * 3 + j] = b.life > 0 ? b.p[j] : -99; tint[i * 3 + j] = b.c[j] * Math.max(0, b.life) * near } b.v[1] -= dt * b.fall }); dust.attributes.position.needsUpdate = dust.attributes.color.needsUpdate = true
      spark.intensity *= Math.exp(-dt * 3.4)
      gl.render(scene, cam); if (window.__sync) { const c = gl.getContext(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4)) }
    },
    end() { stageNow = null; gl.dispose(); gl.forceContextLoss?.() },
  }
}

const group3 = (...o) => { const g = new THREE.Group(); g.add(...o); return g }

function blob(a = 'rgba(4,2,18,.95)', b = 'rgba(4,2,18,0)') { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
