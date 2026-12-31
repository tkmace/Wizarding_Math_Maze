/* global THREE, LIFE, WIZ, AVATAR, CURIOS, TOWER, MAGIC, ROOM */
// The castle as one long hall: the round step under the window in the middle, the shop on the right, the nests' banners
// on the left. She walks from one to the other, and the view goes with her.
import { NESTS } from '../game/nests.js'
import { drawCrest } from './nestCrest.js'
import { pieceShot, studio } from './gifts.js'

const SHOP = 7.6, NEST = -6.6, END = 11.4
const VIEWS = { hall: { x: 0, y: 1.72, half: 2.2, w: 2.35, at: 0, face: 0.28 }, gate: { x: 0, y: 1.6, half: 2.05, w: 2.5, at: 0, face: 0 }, powers: { x: 0, y: 1.62, half: 2.05, w: 1.75, at: 0, face: 0 }, shop: { x: SHOP - 0.42, y: 1.72, half: 2.02, w: 3.3, at: SHOP - 3.32, face: 0.6, z: -0.5 }, nests: { x: NEST, y: 2.2, half: 2.12, w: 2.35, at: NEST, face: 0, z: -0.6 } }
const SPELL = { oak: ['#ffe9a8', '#ffc65c'], flame: ['#ff8a2a', '#ffd76a'], snow: ['#bfeaff', '#ffffff'], bud: ['#ff9fd0', '#b8ec5a'], crystal: ['#b77bff', '#e6c8ff'], bolt: ['#ffd23a', '#8fd6ff'] }
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
const flat = (w, h, map, more) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, ...more }))
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const floorAt = (x, z) => Math.hypot(x, z) < 1.6 ? 0 : -0.24

/** Everything in the shop, shelf by shelf from the top: what opens first stands highest. */
export const SHELF = () => { const all = [...TOWER.list.map(p => ({ ...p, kind: 'tower' })), ...CURIOS.list.map(p => ({ ...p, kind: 'curio' }))].sort((a, b) => a.step - b.step || a.cost - b.cost); return [all.slice(0, 7), all.slice(7, 14), all.slice(14, 20), all.slice(20)] }

export function makeCastle(cv) {
  const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); scene.background = new THREE.Color('#0f0c2c'); scene.fog = new THREE.Fog('#0f0c2c', 9, 24)
  const sun = new THREE.DirectionalLight('#fff0d8', 2.5), rim = new THREE.DirectionalLight('#b9c4ff', 2.2), fill = new THREE.DirectionalLight('#ffe9d2', 1.15), spark = new THREE.PointLight('#fff', 0, 7, 1.6), lamp = new THREE.PointLight('#ffb35c', 10, 7, 1.6)
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.8, right: 2.8, top: 4, bottom: -2.4, near: 0.5, far: 16 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.014; sun.shadow.radius = 3
  rim.position.set(2.5, 4.5, -5); fill.position.set(0.6, 0.7, 8); lamp.position.set(SHOP - 1.2, 3.1, 0.8)
  scene.add(new THREE.HemisphereLight('#e9e6ff', '#8a7690', 1.35), sun, sun.target, rim, spark, fill, lamp)
  LIFE.setFine(0.5)
  const room = ROOM.build(scene)
  // the hall ends in a wall on either side
  let bricks; scene.traverse(o => { if (o.geometry?.type === 'ShapeGeometry' && o.material.map) bricks = o.material })
  for (const s of [-1, 1]) { const on = new THREE.Mesh(new THREE.PlaneGeometry(END - 9, 9), new THREE.MeshLambertMaterial({ map: bricks.map.clone() })); on.material.map.repeat.set((END - 9) / 4.5, 2); on.material.map.offset.set(s > 0 ? 0 : -(END - 9) / 4.5, 0.78); on.position.set(s * (END + 9) / 2, 3.5, -2.7); scene.add(on)
    const end = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), new THREE.MeshLambertMaterial({ map: bricks.map.clone() })); end.material.map.repeat.set(1.8, 2); end.position.set(s * END, 3.5, 1.2); end.rotation.y = -s * Math.PI / 2; scene.add(end) }

  { let f; scene.traverse(o => { if (o.geometry?.type === 'CircleGeometry' && o.material.type === 'MeshLambertMaterial') f = o }); const m = f.material.clone(); m.map = m.map.clone(); m.map.repeat.set(5, 2.4); const more = new THREE.Mesh(new THREE.PlaneGeometry(END * 2, 11).rotateX(-Math.PI / 2), m); more.position.set(0, -0.25, 2.8); scene.add(more) }
  // ---------- little lights ----------
  const N = 420, dust = new THREE.BufferGeometry(), at = new Float32Array(N * 3).fill(-99), tint = new Float32Array(N * 3), bits = Array.from({ length: N }, () => ({ life: 0 })); dust.setAttribute('position', new THREE.BufferAttribute(at, 3)); dust.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  const dot = paint(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgb(255 255 255/.8)'); g.addColorStop(1, 'rgb(255 255 255/0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) })
  const flies = new THREE.Points(dust, new THREE.PointsMaterial({ size: 0.15, map: dot, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending })); flies.frustumCulled = false; scene.add(flies)
  let next = 0
  function burst(p, colors, n, speed, up = 0.5, even = 0) { if (calm) n = Math.min(n, 12); for (let i = 0; i < n; i++) { const b = bits[next = (next + 1) % N], a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = speed * (even || 0.35 + Math.random() * 0.8), c = new THREE.Color(colors[i % colors.length]); Object.assign(b, { life: 1, fade: 0.55 + Math.random() * 0.7, p: [p.x, p.y, p.z], v: [Math.cos(a) * r * s, z * s + up, Math.sin(a) * r * s], c: [c.r, c.g, c.b] }) } }
  const magic = MAGIC.build(scene, burst), tower = TOWER.build(scene)

  // ---------- people ----------
  const soft = o => o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } })
  const free = o => o.traverse(m => m.geometry?.dispose())
  function person(look) {
    LIFE.setFine(0.45); const me = AVATAR.make(look), J = me.userData, joints = [...J.arms, ...J.legs, J.body, J.head, J.prop], rest = new Map(joints.map(o => [o, [0, 0, 0]])), turn = new THREE.Group(); turn.add(me); soft(me); scene.add(turn)
    let act = null, step = 0, blink = 1 + Math.random() * 3; const off = Math.random() * 6
    const pose = (name, t, ease) => { const was = joints.map(o => o.rotation.toArray()), hy = J.head.position.y; WIZ.poseWizard(me, name, t); joints.forEach((o, i) => o.rotation.set(...o.rotation.toArray().slice(0, 3).map((v, j) => was[i][j] + (v - was[i][j]) * ease), o.rotation.order)); J.head.position.y = hy + (J.head.position.y - hy) * ease }
    const add = (o, x, y, z) => { const r = rest.get(o); r[0] = x; r[1] = y; r[2] = z; o.rotation.x += x; o.rotation.y += y; o.rotation.z += z }
    pose('ready', 0, 1)
    const me3 = { look, turn, me, J, goal: null, face: 0, deep: 0,
      do(name, long, lit) { act = { name, long, t: 0, lit } },
      tick(dt, time) {
        for (const [o, r] of rest) { o.rotation.x -= r[0]; o.rotation.y -= r[1]; o.rotation.z -= r[2]; r.fill(0) }
        const k = 1 - Math.exp(-dt * 9), t = time + off, s = Math.sin(t * 1.7), p = turn.position; let want = me3.face, going = false
        if (me3.goal != null) { const dx = me3.goal - p.x; if (Math.abs(dx) > 0.02) { const v = Math.min(Math.abs(dx), dt * Math.min(3.1, 0.5 + Math.abs(dx) * 2.4)); p.x += Math.sign(dx) * v; p.z += (Math.min(1, Math.abs(dx)) * 0.95 - p.z) * Math.min(1, dt * 5); step = (step + v * 0.62) % 1; want = Math.sign(dx) * 1.35; going = true } else { p.z += (me3.deep - p.z) * Math.min(1, dt * 5) } p.y += (floorAt(p.x, p.z) - p.y) * Math.min(1, dt * 12) }
        if (act) { act.t += dt; const u = act.t / act.long, aim = act.name === 'cast'; pose(aim ? 'aim' : act.name, LIFE.sm(0.16, 0.36, act.t), aim ? Math.min(1, k * 2.4) : k); me.position.y = act.name === 'cheer' && !calm ? Math.abs(Math.sin(act.t * 6)) * 0.13 * (1 - u) : 0; if (aim && act.t > 0.4 && act.lit) { act.lit(); act.lit = null } if (u >= 1) { act = null; me.position.y = 0 } }
        else if (going) pose('march', step, Math.min(1, k * 2.2)); else pose('ready', 0, k)
        if (!calm) { add(J.arms[0], 0, 0, s * 0.022); add(J.arms[1], s * 0.035, 0, -s * 0.02); add(J.head, Math.sin(t * 0.9) * 0.022, Math.sin(t * 0.55) * 0.09, Math.sin(t * 0.7) * 0.022); J.body.scale.set(1 + s * 0.004, 1 + s * 0.005, 1 + s * 0.009); J.alive?.forEach(f => f(t)); J.twinkle?.forEach((m, i) => { m.visible = Math.sin(t * 2.6 + i * 2.1) > -0.45 }) }
        if (t > blink) { AVATAR.blink(me, true); if (t > blink + 0.13) { AVATAR.blink(me, false); blink = t + 2 + Math.random() * 3.5 } }
        const d = Math.atan2(Math.sin(want - turn.rotation.y), Math.cos(want - turn.rotation.y)); turn.rotation.y += d * (1 - Math.exp(-dt * 6))
      },
      gone() { scene.remove(turn); free(turn) } }
    return me3
  }
  let hero = null, crowd = []

  // ---------- the banners ----------
  const cloth = n => paint(384, 680, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, n.shield); g.addColorStop(1, n.trim); x.beginPath(); x.moveTo(8, 0); x.lineTo(w - 8, 0); x.lineTo(w - 8, h - 120); x.lineTo(w / 2, h - 8); x.lineTo(8, h - 120); x.closePath(); x.save(); x.clip(); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const f = x.createLinearGradient(i * w / 9, 0, (i + 1) * w / 9, 0); f.addColorStop(0, 'rgb(0 0 0/.24)'); f.addColorStop(0.45, 'rgb(255 255 255/.12)'); f.addColorStop(1, 'rgb(0 0 0/.24)'); x.fillStyle = f; x.fillRect(i * w / 9, 0, w / 9 + 1, h) } x.restore(); x.lineWidth = 15; x.strokeStyle = '#e4b04a'; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#7a5312'; x.stroke(); drawCrest(x, { x: w / 2, y: 110, w: 262, nest: n }) })
  const flags = NESTS.map((n, i) => { const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.92, 1.63, 14, 10), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: cloth(n), transparent: true, side: THREE.DoubleSide })); m.position.y = -0.815; g.add(m, LIFE.put([[new THREE.CylinderGeometry(0.03, 0.03, 1.1, 12), '#d9a13a', 'metal', [0, 0.01, 0], [0, 0, Math.PI / 2]], ...[-1, 1].map(s => [new THREE.SphereGeometry(0.06, 16, 12), '#d9a13a', 'metal', [s * 0.57, 0.01, 0]])])); g.position.set(NEST - 1.74 + i * 1.16, 4.2, -2.5); scene.add(g); return { id: n.id, g, m, geo, base: geo.attributes.position.array.slice(), i, s: 1 } })
  const own = new THREE.Group(); own.position.set(2.62, 3.72, -2.56); own.scale.setScalar(0.92); scene.add(own); let nest = null
  const wave = (f, t) => { const p = f.geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = f.base[i * 3 + 1], k = (0.815 - y) / 1.63; p.setZ(i, Math.sin(f.base[i * 3] * 5 + t * 1.6 + f.i * 1.7 + y * 2) * 0.05 * k + 0.03) } p.needsUpdate = true }

  // ---------- the shop ----------
  const cab = new THREE.Group(), SLOT = 0.74, ROWS = 4, TALL = 0.83, W = 5.3, TOP = 3.28; cab.position.set(SHOP, 0, -2.3); let slots = [], waiting = [], picked = null, stock = null
  const rowY = r => TOP - 0.76 - r * TALL
  function shop() {
    const wood = '#5a3822', rows = [[box(W + 0.1, TOP + 0.24, 0.05), '#33201a', 'wood', [0, (TOP - 0.24) / 2, -0.24]], ...[-1, 1].map(s => [box(0.1, TOP + 0.24, 0.56), wood, 'wood', [s * (W / 2 + 0.05), (TOP - 0.24) / 2, 0]]), [box(W + 0.34, 0.12, 0.66), '#6b4428', 'wood', [0, TOP + 0.06, 0]], [box(W + 0.5, 0.05, 0.72), '#d9a13a', 'metal', [0, TOP + 0.14, 0]], ...Array.from({ length: ROWS }, (_, r) => [box(W, 0.06, 0.54), '#7a4c2a', 'wood', [0, rowY(r) - 0.03, 0]])]
    const it = LIFE.put(rows); it.receiveShadow = true; cab.add(it)
    const sign = flat(2.3, 0.5, paint(920, 200, (x, w, h) => { x.fillStyle = '#2a1a4e'; x.strokeStyle = '#e4b04a'; x.lineWidth = 12; x.beginPath(); x.roundRect(10, 10, w - 20, h - 20, 46); x.fill(); x.stroke(); x.fillStyle = '#ffd98a'; x.font = '900 82px Cinzel, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Curiosity Shop', w / 2, h / 2 + 6) })); sign.position.set(0, TOP + 0.42, 0.3); cab.add(sign)
    SHELF().forEach((l, r) => l.forEach((p, i) => { const g = new THREE.Group(), x = (i - (l.length - 1) / 2) * SLOT * (l.length < 7 ? 1.14 : 1); g.position.set(x, rowY(r) + 0.34, 0.02); cab.add(g); const tag = flat(0.62, 0.194, null, { visible: false }); tag.position.set(x, rowY(r) - 0.05, 0.3); cab.add(tag); const veil = flat(0.66, 0.64, null, { visible: false, depthWrite: false }); veil.position.set(x, rowY(r) + 0.36, 0.29); cab.add(veil); const s = { ...p, g, tag, veil, home: g.position.clone(), r, i }; slots.push(s); waiting.push(s) }))
    scene.add(cab)
  }
  const lockMap = paint(128, 128, x => { x.fillStyle = 'rgb(11 9 34/.72)'; x.beginPath(); x.roundRect(0, 0, 128, 128, 16); x.fill(); x.strokeStyle = '#e4b04a'; x.lineWidth = 8; x.beginPath(); x.arc(64, 56, 15, Math.PI, 0); x.lineTo(79, 66); x.moveTo(49, 56); x.lineTo(49, 66); x.stroke(); x.fillStyle = '#e4b04a'; x.beginPath(); x.roundRect(41, 64, 46, 34, 7); x.fill(); x.fillStyle = '#2a1a06'; x.beginPath(); x.arc(64, 79, 5, 0, 7); x.fill() })
  const label = (text, ink, back) => paint(256, 80, (x, w, h) => { x.fillStyle = back; x.strokeStyle = '#e4b04a'; x.lineWidth = 6; x.beginPath(); x.roundRect(5, 5, w - 10, h - 10, 20); x.fill(); x.stroke(); x.fillStyle = ink; x.font = `900 ${text.length > 9 ? 36 : 44}px Nunito, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 3) })
  function price(s) { const [k, text] = stock?.(s) || ['shut', '']; if (s.k === k + text) return; s.k = k + text; s.tag.material.map?.dispose(); s.tag.material.map = label(text, k === 'mine' ? '#1d3a10' : k === 'can' ? '#0c2430' : '#e9defa', k === 'mine' ? '#b8ec8a' : k === 'can' ? '#8fe3ff' : '#2b2150'); s.tag.material.visible = true; s.tag.material.needsUpdate = true; s.veil.material.map = lockMap; s.veil.material.visible = k === 'shut'; s.veil.material.needsUpdate = true }
  function stockUp() { if (!waiting.length) return; const s = waiting.shift(), shot = pieceShot(s.kind, s.id), was = LIFE.setFine(0.3), o = shot.make(); LIFE.setFine(was); o.position.y -= shot.y; const spin = new THREE.Group(); spin.add(o); spin.rotation.y = shot.a || 0; spin.scale.setScalar(0.3 / shot.half); s.a = shot.a || 0; s.o = o; s.spin = spin; s.g.add(spin) }

  // ---------- powers ----------
  let orbs = []
  const star = (n, a, b, r = 0) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? b : a, t = r + i * Math.PI / n; s[i ? 'lineTo' : 'moveTo'](Math.sin(t) * q, Math.cos(t) * q) } s.closePath(); return s }
  const poly = l => { const s = new THREE.Shape(); l.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s }
  const SIGN = { fortune: () => star(5, 0.19, 0.085), mercy: () => { const s = new THREE.Shape(); s.moveTo(0, -0.17); s.bezierCurveTo(-0.3, 0.02, -0.17, 0.24, 0, 0.09); s.bezierCurveTo(0.17, 0.24, 0.3, 0.02, 0, -0.17); return s }, swift: () => poly([[0.03, 0.2], [-0.12, -0.03], [-0.02, -0.03], [-0.05, -0.2], [0.12, 0.05], [0.02, 0.05]]), stones: () => poly([[0, 0.2], [0.13, 0.04], [0, -0.2], [-0.13, 0.04]]), seer: () => { const s = new THREE.Shape(); s.moveTo(-0.2, 0); s.quadraticCurveTo(0, 0.2, 0.2, 0); s.quadraticCurveTo(0, -0.2, -0.2, 0); s.holes.push(new THREE.Path().absarc(0, 0, 0.055, 0, 7)); return s }, gate: () => { const s = poly([[-0.03, 0.02], [-0.03, -0.19], [0.09, -0.19], [0.09, -0.14], [0.03, -0.14], [0.03, -0.1], [0.07, -0.1], [0.07, -0.05], [0.03, -0.05], [0.03, 0.02]]); return s } }
  function orb({ id, color, power }, i, n) {
    const g = new THREE.Group(), list = [SIGN[power]()], glass = new THREE.Mesh(new THREE.SphereGeometry(0.34, 40, 30), new THREE.MeshPhongMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), transparent: true, opacity: 0.5, shininess: 140, specular: '#fff', depthWrite: false })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(1.25); halo.position.z = -0.3
    const sign = new THREE.Group(); list.forEach(s => sign.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, 0, -0.025), new THREE.MeshStandardMaterial({ color: '#ffe9b0', emissive: '#c98a2a', emissiveIntensity: 0.45, roughness: 0.4 })))); if (power === 'gate') sign.add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 12, 26).translate(0, 0.09, 0), sign.children[0].material))
    g.add(halo, sign, glass); g.position.set((i - (n - 1) / 2) * 1.12, 0.9, 1.5); scene.add(g); return { id, g, sign, halo, i, s: 0 }
  }

  // ---------- the view ----------
  let view = 'hall', size = [2, 2], sharp = 1, eye = { ...VIEWS.hall }, chosen = null, time = 0, last = performance.now(), slow = 0, raf, stop = false, sleeping = false, leave = null
  const V = new THREE.Vector3(), spot = o => { o.getWorldPosition(V); return V }
  function fit() { gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * sharp); gl.setSize(size[0], size[1], false); cam.aspect = size[0] / size[1]; cam.updateProjectionMatrix() }
  const reach = v => Math.max(v.half, v.w / Math.max(0.3, size[0] / size[1])) / Math.tan(Math.PI * 12 / 180)
  function frame(ms) {
    if (stop) return; raf = requestAnimationFrame(frame); const real = ms - last, dt = Math.min(0.05, Math.max(0, real / 1000)); last = ms; if (sleeping || document.hidden) return
    time += dt; slow = real > 45 && real < 400 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 40 && sharp > 0.5) { sharp -= 0.2; slow = 0; fit() }
    const v = VIEWS[view], e = calm ? 1 : 1 - Math.exp(-dt * 3.2); eye.x += (v.x - eye.x) * e; eye.y += (v.y - eye.y) * e; const D = reach(v); eye.d = eye.d == null ? D : eye.d + (D - eye.d) * e
    cam.position.set(eye.x, eye.y + eye.d * 0.05, eye.d - (leave ? leave.t * 2.2 : 0)); cam.lookAt(eye.x, eye.y, 0); sun.position.set(eye.x - 3, 5.2, 6); sun.target.position.set(eye.x, 0, 0); fill.position.x = eye.x + 0.6
    hero?.tick(dt, time); crowd.forEach(c => c.tick(dt, time)); room.tick(calm ? 0.7 : time); magic.tick(dt); tower.tick(calm ? 0.7 : time, calm ? 1 : dt)
    lamp.intensity = 10 * (1 + 0.06 * Math.sin(time * 9)); spark.intensity *= Math.exp(-dt * 4)
    if (view === 'shop' && slots.length) stockUp()
    if (eye.x < -1.2) for (const f of flags) { if (!calm) wave(f, time); f.s += ((f.id === chosen ? 1.16 : chosen ? 0.92 : 1) - f.s) * e; f.g.scale.setScalar(f.s); f.g.position.z = -2.52 + (f.id === chosen ? 0.35 : 0) }
    if (own.children.length && !calm) wave(own.children[0].userData, time)
    for (const s of slots) { if (!s.spin) continue; const on = s.id === picked, k = 1 - Math.exp(-dt * 7); s.u = (s.u || 0) + ((on ? 1 : 0) - (s.u || 0)) * k; const u = s.u; s.g.position.set(s.home.x + (0 - s.home.x) * u, s.home.y + (1.7 - s.home.y) * u, s.home.z + 3 * u); s.g.scale.setScalar(1 + u * 1.5); s.spin.rotation.y = on && !calm ? s.spin.rotation.y + dt * 0.9 : s.spin.rotation.y + (s.a - s.spin.rotation.y) * k; if (u > 0.02) s.o.userData.tick?.(time); s.veil.renderOrder = 2; if (s.veil.material.visible) s.veil.material.opacity = 1 - u }
    for (const o of orbs) { o.s += ((o.id === chosen ? 1.25 : chosen ? 0.85 : 1) - o.s) * (1 - Math.exp(-dt * 6)); o.g.scale.setScalar(Math.max(0.01, o.s)); o.g.position.y = 0.9 + (calm ? 0 : Math.sin(time * 1.5 + o.i * 2) * 0.07); if (!calm) o.sign.rotation.y = Math.sin(time * 0.9 + o.i) * 0.6; o.halo.material.opacity = o.id === chosen ? 0.5 : 0.22 }
    if (leave) { leave.t = Math.min(1, leave.t + dt / 1.05); room.circle.material.opacity = 0.45 + leave.t * 0.55; room.circle.scale.setScalar(1 + leave.t * 0.15); if (Math.random() < 0.8) burst({ x: Math.cos(time * 14) * 1.3, y: 0.1, z: Math.sin(time * 14) * 1.3 }, ['#ffd98a', '#c9a6ff', '#8ff0ff'], 5, 0.4, 2.6); if (leave.t >= 1 && leave.then) { const f = leave.then; leave.then = null; f() } }
    for (let i = 0; i < N; i++) { const b = bits[i], j = i * 3; if (b.life <= 0) { at[j + 1] = -99; continue } b.life -= dt * b.fade; b.v[1] -= dt * 0.9; for (let q = 0; q < 3; q++) { b.p[q] += b.v[q] * dt; at[j + q] = b.p[q]; tint[j + q] = b.c[q] * Math.max(0, b.life) } }
    dust.attributes.position.needsUpdate = dust.attributes.color.needsUpdate = true; gl.render(scene, cam)
  }
  raf = requestAnimationFrame(frame)

  const names = () => crowd.map(c => { V.set(c.turn.position.x, c.turn.position.y - 0.12, c.turn.position.z + 0.3).project(cam); return { id: c.id, x: (V.x + 1) / 2 * size[0], y: Math.min(size[1] - 48 * Math.max(1, size[1] / 800), (1 - V.y) / 2 * size[1]), most: size[0] / Math.max(1, crowd.length) - 6 } })
  return {
    size(w, h) { if (stop) return; size = [Math.max(2, w), Math.max(2, h)]; fit() },
    go(name, still) { view = name; const v = VIEWS[name]; if (hero) { hero.turn.visible = name !== 'gate'; hero.goal = v.at; hero.face = v.face; hero.deep = v.z || 0; if (still || name === 'gate') { hero.turn.position.set(v.at, floorAt(v.at, 0), v.z || 0); hero.turn.rotation.y = v.face } } crowd.forEach(c => { c.turn.visible = name === 'gate' }); if (still) { eye = { x: v.x, y: v.y, d: null } } if (name === 'shop' && !slots.length) shop(); if (name !== 'shop') picked = null; if (name !== 'powers') { orbs.forEach(o => { scene.remove(o.g); free(o.g) }); orbs = [] } chosen = null },
    dress(look) { const p = hero && { at: hero.turn.position.clone(), r: hero.turn.rotation.y, goal: hero.goal, face: hero.face, deep: hero.deep }; hero?.gone(); hero = person(look); if (p) { hero.turn.position.copy(p.at); hero.turn.rotation.y = p.r; hero.goal = p.goal; hero.face = p.face; hero.deep = p.deep } else { hero.face = VIEWS[view].face; hero.goal = VIEWS[view].at } hero.turn.visible = view !== 'gate' },
    people(list) { crowd.forEach(c => c.gone()); const n = list.length, gap = Math.min(1.5, 4.6 / Math.max(1, n)); crowd = list.map((p, i) => { const c = person({ ...p.look, curios: (p.look.curios || '').split(',').filter(q => ['head', 'ears'].includes(CURIOS.list.find(x => x.id === q)?.on)).join() }), x = (i - (n - 1) / 2) * gap; c.id = p.id; c.turn.position.set(x, floorAt(x, 0), 0); c.face = -x * 0.12; c.turn.visible = view === 'gate'; return c }) },
    names,
    furnish(ids, still) { tower.show(ids, still) },
    nest(id) { if (nest === id) return; nest = id; own.children.slice().forEach(o => own.remove(o)); const f = flags.find(q => q.id === id); if (!f) return; const g = f.g.children.map(c => c.clone()), geo = f.geo.clone(); g[0].geometry = geo; g[0].userData = { geo, base: f.base, i: 2 }; own.add(...g) },
    stock(f) { stock = f; slots.forEach(price) },
    pickItem(id) { picked = id },
    choose(id) { chosen = id; const o = orbs.find(q => q.id === id); if (o) burst(spot(o.g).clone(), ['#fff3cf', '#ffd98a'], 24, 1.2) },
    orbs(list) { orbs.forEach(o => { scene.remove(o.g); free(o.g) }); orbs = list.map((p, i) => orb(p, i, list.length)) },
    cheer() { hero?.do('cheer', 1.9); if (hero) burst(new THREE.Vector3(hero.turn.position.x, 1.5, 0.6), ['#ffd23a', '#fff2c0', '#8ff0ff'], 40, 1.7) },
    cast() { if (!hero) return; hero.face = 0.5; hero.do('cast', 1.7, () => { const l = hero.look, c = SPELL[l.staff] || SPELL.oak, tip = new THREE.Box3().setFromObject(hero.J.glow).getCenter(new THREE.Vector3()); spark.color.set(c[0]); spark.position.copy(tip); spark.intensity = 26; magic.cast(calm ? 'sparks' : l.spell, tip, c) }) },
    leave(then) { if (leave) return; leave = { t: 0, then }; hero?.do('cheer', 1.6) },
    // what is under a finger: a wizard, a banner, a thing on a shelf, an orb
    hit(x, y) { const L = view === 'gate' ? crowd.map(c => [c.id, c.turn, 1.5, 1]) : view === 'nests' ? flags.map(f => [f.id, f.g, -0.8, 0.75]) : view === 'powers' ? orbs.map(o => [o.id, o.g, 0, 0.45]) : view === 'shop' ? slots.map(s => [s.id, s.g, 0, 0.42]) : hero ? [['me', hero.turn, 1.4, 1.5]] : []; let best = null, bd = 1e9; for (const [id, o, up, r] of L) { const p = spot(o); p.y += up; const z = cam.position.distanceTo(p); p.project(cam); const px = (p.x + 1) / 2 * size[0], py = (1 - p.y) / 2 * size[1], d = Math.hypot(px - x, py - y), R = r * size[1] / 2 / (z * Math.tan(Math.PI * 12 / 180)); if (d < R && d < bd) { bd = d; best = id } } return best },
    snap: studio(gl),
    sleep(on) { sleeping = on; last = performance.now() },
    info: () => ({ view, slots: slots.length, waiting: waiting.length, calls: gl.info.render.calls, triangles: gl.info.render.triangles, sharp }),
    where: id => { const s = slots.find(q => q.id === id) || orbs.find(q => q.id === id) || flags.find(q => q.id === id); if (!s) return null; const p = spot(s.g); if (s.geo) p.y -= 0.8; p.project(cam); return [(p.x + 1) / 2 * size[0], (1 - p.y) / 2 * size[1]] },
    gone() { stop = true; cancelAnimationFrame(raf); free(scene); gl.dispose(); gl.forceContextLoss?.() },
  }
}
