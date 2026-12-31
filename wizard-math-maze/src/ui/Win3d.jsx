/* global THREE, LIFE, WIZ, AVATAR */
import { useEffect, useRef, useState } from 'react'
import { rankFor } from '../game/skins.js'
import { giftsBetween, nextCurio, nextStep, stepAt, studio } from '../engine/gifts.js'
import { C, sans, serif, btn, panel } from './theme.js'

/**
 * The end of a maze, with her own 3D wizard.
 *
 * It answers one question before any other: what did my effort get me? Two or three things at most, each with its special
 * name and what it does. When nothing opened, the next two stand there with the distance to them.
 */
export default function Win3d({ profile, run, newRank, look, owed, onAgain, onCastle }) {
  const cv = useRef(null), [pics, setPics] = useState({}), risen = newRank != null, points = profile.totalPoints
  const here = rankFor(points), next = nextStep(points), step = stepAt(points), all = giftsBetween(stepAt(Math.max(0, points - run.points)), step, look), opened = all.slice(0, 3), up = opened.length > 0, more = all.length - opened.length
  const ahead = next && !up ? giftsBetween(step, next.step, look).slice(0, 3) : [], curio = up ? null : nextCurio(profile)
  const part = next ? (points - next.since) / (next.points - next.since) : 1

  useEffect(() => {
    let gl, raf, off = false
    try { gl = new THREE.WebGLRenderer({ canvas: cv.current, alpha: true, antialias: true }) } catch { return }
    const W = cv.current.clientWidth, H = cv.current.clientHeight, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 40)
    const snap = studio(gl), got = {}; for (const g of [...opened, ...ahead, ...(curio ? [curio] : [])]) got[g.id] = snap(g, 200, 160).toDataURL(); setPics(got)
    gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); gl.setSize(W, H, false); gl.setClearColor(0, 0)
    const key = new THREE.DirectionalLight('#fff0d8', 2.7), rim = new THREE.DirectionalLight('#b9c4ff', 2.4); key.position.set(-3, 5, 6); rim.position.set(3, 4, -5); scene.add(new THREE.HemisphereLight('#e9e6ff', '#8a7690', 1.4), key, rim)
    LIFE.setFine(0.45); const me = AVATAR.make(look), turn = new THREE.Group(); turn.add(me); scene.add(turn)
    const D = 1.82 / Math.tan(Math.PI * 11 / 180); cam.position.set(0, 1.9, D); cam.lookAt(0, 1.62, 0)
    const N = 90, at = new Float32Array(N * 3), tint = new Float32Array(N * 3), v = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); geo.setAttribute('color', new THREE.BufferAttribute(tint, 3))
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const x = dot.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32)
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; scene.add(pts)
    const cols = (up ? ['#ffe28a', '#ff9fd0', '#8ff0ff', '#b8ec5a'] : ['#ffe28a', '#b9c4ff']).map(c => new THREE.Color(c)), calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const start = performance.now(), J = me.userData
    const loop = now => {
      if (off) return
      const t = (now - start) / 1000, glad = !calm && (t < 3.2 || t % 7 < 1.6)
      WIZ.poseWizard(me, glad ? 'cheer' : 'stand', 0); me.position.y = glad ? Math.abs(Math.sin(t * 5)) * 0.14 : 0; turn.rotation.y = calm ? 0.25 : 0.25 + Math.sin(t * 0.7) * 0.35; J.alive?.forEach(f => f(t)); AVATAR.blink(me, Math.sin(t * 1.1) > 0.985)
      for (let i = 0; i < N; i++) { const [a, b, c] = v[i], k = (t * (0.12 + b * 0.16) + a) % 1; at[i * 3] = (c - 0.5) * 5 + Math.sin(t + i) * 0.12; at[i * 3 + 1] = up ? 4 - k * 4.4 : k * 4; at[i * 3 + 2] = -0.6 - b * 1.4; const f = Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(t * 5 + i)), q = cols[i % cols.length]; tint[i * 3] = q.r * f; tint[i * 3 + 1] = q.g * f; tint[i * 3 + 2] = q.b * f }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; gl.render(scene, cam); raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { off = true; cancelAnimationFrame(raf); gl.dispose(); gl.forceContextLoss?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const Gift = ({ g, dim }) => (
    <figure style={{ margin: 0, borderRadius: 13, padding: '3px 6px 9px', background: dim ? '#0d0b2c' : '#1c1750', border: `1.5px solid ${dim ? C.line : C.gold}`, minWidth: 0 }}>
      {pics[g.id] ? <img src={pics[g.id]} alt="" style={{ display: 'block', width: '100%', aspectRatio: '5 / 4', objectFit: 'contain' }} /> : <div style={{ aspectRatio: '5 / 4' }} />}
      <figcaption style={{ fontFamily: sans, fontSize: 14, fontWeight: 900, color: dim ? '#cfc8f0' : C.gold, lineHeight: 1.2 }}>{g.name}<div style={{ fontSize: 12, fontWeight: 700, color: dim ? C.dim : '#fff', marginTop: 3, lineHeight: 1.3 }}>{g.say}</div></figcaption>
    </figure>
  )
  const Bar = ({ k }) => <div style={{ height: 9, borderRadius: 9, background: '#0a0a2c', border: `1px solid ${C.line}`, overflow: 'hidden' }}><div style={{ height: '100%', width: `${Math.max(2, Math.min(100, k * 100))}%`, borderRadius: 9, background: `linear-gradient(90deg,${C.amber},${C.gold})` }} /></div>

  return (
    <div className="appear scroll card win3d" style={{ zIndex: 10, textAlign: 'center' }}>
      <div>
        <canvas ref={cv} style={{ display: 'block', width: '100%', height: 'min(300px, 38vh)' }} />
        <h2 style={{ fontFamily: serif, fontSize: 'clamp(22px,4.4vw,34px)', fontWeight: 900, color: C.gold, margin: '2px 0 2px', textShadow: `0 0 24px ${C.gold}88`, textWrap: 'balance' }}>{risen ? `You are now ${/^[AIO]/.test(here.name) ? 'an' : 'a'} ${here.name}` : 'Maze conquered'}</h2>
        <div style={{ fontFamily: sans, color: '#fff', fontWeight: 900, fontSize: 19 }}>+{run.points.toLocaleString()} points <span style={{ color: C.dim, fontSize: 13.5 }}>from {run.answered || run.doors} math problems</span></div>
      </div>
      <div>
        {up && <section style={panel({ padding: '11px 12px 13px', borderColor: C.gold, marginBottom: 10 })}>
          <div style={{ fontFamily: sans, fontWeight: 900, color: '#fff', fontSize: 18, marginBottom: 8 }}>Your effort opened these:</div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(2, opened.length)},1fr)`, gap: 8 }}>{opened.map(g => <Gift key={g.id} g={g} />)}</div>
          {more > 0 && <div style={{ fontFamily: sans, color: C.dim, fontSize: 13, marginTop: 8 }}>And {more} more in the castle</div>}
        </section>}
        {next && !up && <section style={panel({ padding: '11px 12px 13px', marginBottom: 10 })}>
          <div style={{ fontFamily: sans, fontWeight: 900, color: '#fff', fontSize: 15, marginBottom: 6 }}>{(next.points - points).toLocaleString()} more points open these</div>
          <Bar k={part} />
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(2, ahead.length)},1fr)`, gap: 7, marginTop: 9 }}>{ahead.map(g => <Gift key={g.id} g={g} dim />)}</div>
        </section>}
        {curio && <section style={panel({ padding: '9px 12px', marginBottom: 10, display: 'grid', gridTemplateColumns: '74px 1fr', gap: 11, alignItems: 'center', textAlign: 'left' })}>
          {pics[curio.id] ? <img src={pics[curio.id]} alt="" style={{ width: 74, height: 60, objectFit: 'contain' }} /> : <span style={{ height: 60 }} />}
          <div><div style={{ fontFamily: sans, fontWeight: 900, color: '#fff', fontSize: 14, marginBottom: 6 }}>{curio.name}: {profile.stones || 0} of {curio.cost} runes</div><Bar k={(profile.stones || 0) / curio.cost} /></div>
        </section>}
        <button className="bh" onClick={onAgain} style={btn('gold', { width: '100%', fontSize: 17, minHeight: 54 })}>Another maze</button>
        <button className="bh" onClick={onCastle} style={btn('ghost', { width: '100%', marginTop: 8, fontSize: 14 })}>{owed ? 'Choose your new power' : 'Back to the castle'}</button>
      </div>
    </div>
  )
}
