import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { renderFrame } from '../engine/renderer.js'
import { makeStage, ready3d, stageNow } from '../engine/stage3d.js'
import { renderMinimap, compassRotation } from '../engine/minimap.js'
import { FACING_ANGLES, guideBearing, openings, isOpen, isShelf, DOOR, END, WALL, cellKey } from '../game/maze.js'
import { lookFor } from '../game/wizards.js'
import { wornTrinkets } from '../game/trinkets.js'
import { C, sans, serif } from './theme.js'
import Controls from './Controls.jsx'
import { beside, scale, sharp } from './fit.js'

const MAX_PIXEL_W = 960     // ray count cap — one ray per pixel column
const MAX_BIG = 1280        // the same on a desktop, where the maze is drawn far larger

/** Eases a[k] to where it should be, with a gentle start as well as a gentle stop, and never faster than most. */
function damp(a, k, to, time, most, dt) {
  if (!(dt > 0)) return
  const v = '_' + k, w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), far = Math.max(-most * time, Math.min(most * time, a[k] - to)), end = a[k] - far, q = ((a[v] || 0) + w * far) * dt
  a[v] = ((a[v] || 0) - w * q) * e; let n = end + (far + q) * e
  if ((to - a[k] > 0) === (n > to)) { n = to; a[v] = 0 }
  a[k] = n
}

export default function GameView({
  maze, pos, form, profile, runPoints, total, stones, doorsLeft, effects,
  showCompass, paused, gateMet, onAction, onExit,
  // A different strip above the viewport. The Attunement has no score, no
  // doors-remaining and no sealed exit, so the usual HUD would be four zeroes
  // and a bar that is already full.
  hud = null,
  look3d = null,
  onSummon = null,
  battle = null, foeHere = false,      // the panel of a fight, in place of the arrows, and whether a creature is about
}) {
  // She walks, so the arrows wait for her: one step can be asked for ahead of time, and a held arrow stops with the finger.
  const ahead = useRef(null), held = useRef(0)
  const go = useCallback(what => {
    if (!stage.current) { onAction(what); return }
    held.current++
    const a = animRef.current, tg = targetRef.current, off = Math.abs(Math.atan2(Math.sin(tg.angle - a.angle), Math.cos(tg.angle - a.angle)))
    if (Math.hypot(tg.px - a.px, tg.py - a.py) > 0.55 || off > 0.6) ahead.current = what; else { ahead.current = null; onAction(what) }
  }, [onAction])
  const goRef = useRef(go); goRef.current = go
  useEffect(() => { if (paused) ahead.current = null }, [paused])
  useEffect(() => {
    const up = () => { if (held.current > 1) ahead.current = null; held.current = 0 }, names = ['pointerup', 'pointercancel', 'keyup', 'blur']
    names.forEach(n => window.addEventListener(n, up)); return () => names.forEach(n => window.removeEventListener(n, up))
  }, [])
  const outerRef = useRef(null)
  const canvasRef = useRef(null)
  const miniRef = useRef(null)
  const stageCv = useRef(null), stage = useRef(null)
  // Who is walking down the corridor: her own hair, and what she has put on.
  const appearance = profile?.appearance
  const face = useMemo(() => lookFor(profile), [profile?.wizard, appearance])
  const trinkets = useMemo(() => wornTrinkets(profile), [profile?.trinkets, profile?.wearing])
  const animRef = useRef({ px: pos.col + 0.5, py: pos.row + 0.5, angle: FACING_ANGLES[pos.facing], body: FACING_ANGLES[pos.facing] })
  const targetRef = useRef({ ...animRef.current })
  const [size, setSize] = useState({ w: 480, h: 320, side: false })
  const [cap, setCap] = useState(null)   // fewer rays, once this device has shown it is slow

  // Everything the render loop needs, refreshed every render so the loop never
  // closes over stale state.
  const sceneRef = useRef(null)
  sceneRef.current = { maze, pos, form, appearance, face, trinkets, nest: profile?.nest, effects, paused, gateMet, foeHere }

  // ── Responsive canvas ───────────────────────────────────────────────────────
  useEffect(() => {
    const measure = () => {
      if (beside()) {
        // The pad and the score stand beside the maze, which gets the whole height.
        const room = window.innerWidth - 20 - 14 - 236 * scale() - 4
        const tall = window.innerHeight - 20 - 4
        const w = Math.min(room, tall * 2)
        setSize({ w: Math.floor(w), h: Math.floor(Math.min(tall, w * 0.72)), side: true })
        return
      }
      const availW = Math.min(outerRef.current?.clientWidth || 480, 900) - 4
      const ratio = window.innerWidth < 620 ? 0.92 : 0.56
      const h = Math.min(availW * ratio, window.innerHeight * 0.54)
      setSize({ w: Math.floor(availW), h: Math.floor(Math.max(190, h)), side: false })
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    // Safari can lay the page out after this first look, which left the maze small in the middle of an iPad
    const seen = typeof ResizeObserver !== 'undefined' && outerRef.current ? new ResizeObserver(measure) : null
    seen?.observe(outerRef.current)
    return () => {
      seen?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
    }
  }, [])

  useEffect(() => {
    targetRef.current = { px: pos.col + 0.5, py: pos.row + 0.5, angle: FACING_ANGLES[pos.facing] }
  }, [pos.row, pos.col, pos.facing])

  // New maze: snap rather than slide in from wherever we were.
  useEffect(() => {
    animRef.current = { px: pos.col + 0.5, py: pos.row + 0.5, angle: FACING_ANGLES[pos.facing], body: FACING_ANGLES[pos.facing] }
    targetRef.current = { ...animRef.current }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maze?.id])   // `id` changes only for a genuinely new maze, so solving a
                   // door updates the grid without teleporting the camera

  // ── Her, in 3D ──────────────────────────────────────────────────────────────
  // Without 3D on this device she is painted, as before.
  useEffect(() => {
    if (!look3d || !ready3d()) return
    try { stage.current = makeStage(stageCv.current) } catch { return }
    return () => { stage.current?.end(); stage.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (look3d) stage.current?.dress(look3d) }, [look3d])

  // ── Render loop ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const most = cap || (size.side && size.w > 960 ? MAX_BIG : MAX_PIXEL_W)
    const dpr = Math.min(window.devicePixelRatio || 1, most / Math.max(1, size.w), 2)
    const cv = canvasRef.current
    if (cv) { cv.width = Math.floor(size.w * dpr); cv.height = Math.floor(size.h * dpr) }
    stage.current?.size(size.w, size.h, Math.min(window.devicePixelRatio || 1, 2, dpr * 1.15))
    const mm = miniRef.current
    if (mm) { const s = sharp(); mm.width = 152 * s; mm.height = 152 * s }

    let raf, last = performance.now(), frames = 0, slow = 0
    const loop = t => {
      if (t - last > 34) slow++
      if (++frames >= 90) { if (slow > 45 && most > 720) setCap(Math.max(720, Math.round(most * 0.8))); frames = slow = 0 }
      const dt = Math.max(0, Math.min(60, t - last)); last = t
      const s = sceneRef.current
      const a = animRef.current, tg = targetRef.current
      const three = !!stage.current
      const near = v => { while (v > Math.PI) v -= Math.PI * 2; while (v < -Math.PI) v += Math.PI * 2; return v }
      let da = near(tg.angle - a.angle), walked = 0, turned = 0
      if (three) {
        // She walks at a walking pace instead of sliding, and turns herself first: the view swings round after her.
        const dx = tg.px - a.px, dy = tg.py - a.py, d = Math.hypot(dx, dy)
        const sec = dt / 1000, was2 = [a.px, a.py]
        if (d > 0.0005) { damp(a, 'px', tg.px, 0.17, 3.2, sec); damp(a, 'py', tg.py, 0.17, 3.2, sec); walked = Math.hypot(a.px - was2[0], a.py - was2[1]) }
        const db = near(tg.angle - a.body), was = a.body
        damp(a, 'body', a.body + db, 0.12, 5.5, sec); turned = Math.abs(a.body - was)
        damp(a, 'angle', a.angle + da, 0.2, 3.4, sec)
        if (ahead.current) { const what = ahead.current; ahead.current = null; held.current--; goRef.current(what) }
      } else {
        const k = 1 - Math.exp(-13 * dt / 1000)
        a.px += (tg.px - a.px) * k
        a.py += (tg.py - a.py) * k
        a.angle += da * k
      }
      const moving = Math.hypot(tg.px - a.px, tg.py - a.py) > 0.02 || Math.abs(da) > 0.03

      // In a fight the view may step back a little, to give the two of them room.
      let vx = a.px, vy = a.py
      if (three && s.maze) {
        const st = stage.current
        for (const e of s.effects || []) if (e.kind === 'ambush' && !e.met) { e.met = true; st.meet(e.creature.id, s.pos, s.maze.grid) }
        if (!s.foeHere) st.leave()
        const b = st.step(); vx -= Math.cos(a.angle) * b; vy -= Math.sin(a.angle) * b
        const q = st.shake(), box = stageCv.current?.parentElement
        if (box) { const go = q > 0 ? `translateY(${(Math.sin(t / 22) * q * 5).toFixed(1)}px)` : ''; if (box.style.transform !== go) box.style.transform = go }
      }

      if (s.maze) {
        const ctx = canvasRef.current?.getContext('2d')
        const t0 = performance.now()
        if (ctx) renderFrame(ctx, {
          grid: s.maze.grid, dq: s.maze.dq, stones: s.maze.stones, secret: s.maze.secret,
          px: vx, py: vy, angle: a.angle,
          playerRow: s.pos.row, playerCol: s.pos.col, facing: s.pos.facing,
          doorAhead: aheadDoor(s.maze.grid, s.pos),
          time: t, form: s.form, appearance: s.appearance, face: s.face, trinkets: s.trinkets, nest: s.nest, moving, effects: s.effects,
          gateMet: s.gateMet, three,
          lean: Math.max(-1, Math.min(1, da * 1.6)),
        })
        const t1 = performance.now()
        if (three) stage.current.draw({ dt: dt / 1000, ms: t, px: vx, py: vy, angle: a.angle, body: a.body, walked, turned, grid: s.maze.grid, stones: s.maze.stones, effects: s.effects, secret: s.maze.secret?.open && s.maze.dq?.[s.maze.secret.room] ? s.maze.secret.room : null })
        if (window.__cost) window.__cost.push([t1 - t0, performance.now() - t1])
        const mctx = miniRef.current?.getContext('2d')
        if (mctx) renderMinimap(mctx, {
          grid: s.maze.grid, dq: s.maze.dq, seen: s.maze.seen, stones: s.maze.stones,
          row: s.pos.row, col: s.pos.col, facing: s.pos.facing, time: t,
        })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [size.w, size.h, size.side, cap])

  // ── Keyboard ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (paused) return
    const map = { ArrowUp: 'forward', ArrowDown: 'backward', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
                  w: 'forward', s: 'backward', a: 'turnLeft', d: 'turnRight' }
    const h = e => {
      const act = map[e.key] || map[e.key.toLowerCase()]      // Caps Lock
      if (act) { e.preventDefault(); go(act) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [go, paused])

  // ── Swipe / tap on the view ─────────────────────────────────────────────────
  const touch = useRef(null)
  const onTouchStart = useCallback(e => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY, t: Date.now() }
  }, [])
  const onTouchEnd = useCallback(e => {
    if (paused || !touch.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touch.current.x
    const dy = t.clientY - touch.current.y
    if (Math.hypot(dx, dy) < 26) { go('forward'); return }   // a tap means "go"
    if (Math.abs(dx) > Math.abs(dy)) go(dx > 0 ? 'turnRight' : 'turnLeft')
    else go(dy > 0 ? 'backward' : 'forward')
    touch.current = null
  }, [go, paused])

  // The same with a mouse: a click walks on, a drag turns. Fingers are handled above.
  const mouse = useRef(null)
  const onMouseDown = useCallback(e => { if (e.pointerType === 'mouse' && e.button === 0) mouse.current = { x: e.clientX, y: e.clientY } }, [])
  const onMouseUp = useCallback(e => {
    const from = mouse.current; mouse.current = null
    if (paused || !from || e.pointerType !== 'mouse') return
    const dx = e.clientX - from.x, dy = e.clientY - from.y
    if (Math.hypot(dx, dy) < 26) go('forward')
    else if (Math.abs(dx) > Math.abs(dy)) go(dx > 0 ? 'turnRight' : 'turnLeft')
    else go(dy > 0 ? 'backward' : 'forward')
  }, [go, paused])

  // ── Compass and side signposts ──────────────────────────────────────────────
  const guide = useMemo(
    () => maze ? guideBearing(maze.grid, pos.row, pos.col) : null,
    [maze, pos.row, pos.col])
  const rel = guide ? compassRotation(guide.angle, pos.facing) : null

  const side = useMemo(
    () => maze ? openings(maze.grid, pos.row, pos.col, pos.facing) : null,
    [maze, pos.row, pos.col, pos.facing])

  const doorAhead = maze ? aheadDoor(maze.grid, pos) : null
  const [fr, fc] = stepTo(pos)
  const aheadQ = doorAhead ? maze.dq?.[cellKey(doorAhead.row, doorAhead.col)] : null
  const bookAhead = maze?.secret?.open && maze.secret.room === cellKey(fr, fc) ? maze.dq?.[maze.secret.room] : null
  const shelfAhead = isShelf(maze, fr, fc)

  const need = maze ? Math.max(0, (maze.pointsRequired || 0) - runPoints) : 0
  const gatePct = maze?.pointsRequired ? Math.min(1, runPoints / maze.pointsRequired) : 1

  return (
    <div ref={outerRef} className={size.side ? 'play beside' : 'play'}>
      {/* HUD */}
      {hud ? <div className="big">{hud}</div> : (
        <div className="big chips" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, padding: '0 2px' }}>
          <Chip label="RUN" value={runPoints} color={C.gold} />
          <Chip label="TOTAL" value={total} color={C.dim} />
          <Chip label="🚪" value={doorsLeft} color={C.teal} />
          <Chip label="🔮" value={stones} color={C.teal} />
        </div>
      )}

      {/* Exit gate progress */}
      {!hud && maze?.pointsRequired > 0 && (
        <div className="big" style={{ marginBottom: 7, padding: '0 2px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, fontWeight: 900, letterSpacing: 1, marginBottom: 3 }}>
            <span style={{ fontFamily: serif, color: gateMet ? C.good : C.gold }}>
              {gateMet ? '★ EXIT UNSEALED' : `🔒 EXIT SEALED — ${need} MORE`}
            </span>
            <span style={{ color: C.faint }}>{runPoints}/{maze.pointsRequired}</span>
          </div>
          <div style={{ height: 7, background: '#0a0a2c', borderRadius: 7, overflow: 'hidden', border: `1px solid ${C.line}` }}>
            <div style={{
              height: '100%', width: `${gatePct * 100}%`, borderRadius: 7,
              background: gateMet ? `linear-gradient(90deg,${C.good},#8affd4)` : `linear-gradient(90deg,${C.amber},${C.gold})`,
              boxShadow: `0 0 10px ${gateMet ? C.good : C.gold}88`,
              transition: 'width .45s ease-out',
            }} />
          </div>
        </div>
      )}

      {/* Viewport */}
      <div className="view" style={{ position: 'relative', width: size.w + 4, borderRadius: 18, overflow: 'hidden', border: `2px solid ${C.line}`, background: '#04030f' }}>
        <canvas
          ref={canvasRef}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onPointerDown={onMouseDown}
          onPointerUp={onMouseUp}
          style={{ display: 'block', width: '100%', height: size.h, touchAction: 'none' }}
        />

        {look3d && <canvas ref={stageCv} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: size.h, pointerEvents: 'none' }} />}
        {battle && <div onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); window.dispatchEvent(new CustomEvent('rune-tap', { detail: stageNow?.runeAt((e.clientX - r.left) * size.w / r.width, (e.clientY - r.top) * size.h / r.height) })) }} style={{ position: 'absolute', inset: 0, zIndex: 3, touchAction: 'none' }} />}
        {battle && <div className="overview"><div id="sumslot" /></div>}
        {look3d && !battle && (
          <button className="bh big" onClick={() => stage.current?.cast()} aria-label="Cast a spell" style={{
            position: 'absolute', bottom: 10, right: 10, zIndex: 2, minWidth: 48, minHeight: 48,
            padding: '6px 13px', borderRadius: 14, border: `1.5px solid ${C.lineHi}`,
            background: 'rgba(10,8,34,.85)', color: C.goldHi, fontFamily: serif,
            fontSize: 14, fontWeight: 900, cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
          }}>Cast</button>
        )}
        {onSummon && !battle && (
          <button className="bh big" onClick={onSummon} disabled={paused} style={{
            position: 'absolute', top: 46, left: 8, zIndex: 2, padding: '7px 10px', borderRadius: 10, border: `1.5px solid ${C.lineHi}`,
            background: 'rgba(10,8,34,.85)', color: C.dim, fontSize: 11, fontWeight: 900, cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
          }}>Meet a creature</button>
        )}

        {!battle && <button className="bh big" onClick={onExit} aria-label="Back to the castle" style={{
          position: 'absolute', top: 8, left: 8, zIndex: 2,
          padding: '7px 10px', borderRadius: 10, border: `1.5px solid ${C.lineHi}`,
          background: 'rgba(10,8,34,.85)', color: C.dim,
          fontSize: 11, fontWeight: 900, cursor: 'pointer',
          WebkitTapHighlightColor: 'transparent',
        }}>{look3d ? 'Castle' : '🏰'}</button>}

        {/* Side signposts. The view shows the turnings either side of her now that
            the camera stands behind her; these put a name to them, and say
            which button goes there. */}
        {!battle && side && <SideTab dir="left" cell={side.left} />}
        {!battle && side && <SideTab dir="right" cell={side.right} />}

        {/* Minimap */}
        <div className="big" style={{ position: 'absolute', top: 8, right: 8, borderRadius: 12, overflow: 'hidden', visibility: battle ? 'hidden' : 'visible', boxShadow: '0 3px 14px #000a' }}>
          <canvas ref={miniRef} style={{ display: 'block', width: 108, height: 108 }} />
        </div>

        {!battle && showCompass !== false && rel != null && (
          <div className="big" style={{
            position: 'absolute', top: 124, right: 8, width: 108,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            background: 'rgba(8,6,28,.78)', border: `1.5px solid ${guide.target === 'exit' ? C.good : C.gold}66`,
            borderRadius: 10, padding: '5px 0',
          }}>
            <span style={{
              display: 'inline-block', fontSize: 17, lineHeight: 1,
              color: guide.target === 'exit' ? C.good : C.gold,
              transform: `rotate(${rel}rad)`, transition: 'transform .18s ease-out',
            }}>▲</span>
            <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: 1, color: C.dim }}>
              {guide.target === 'exit' ? 'EXIT' : 'DOOR'}
            </span>
          </div>
        )}

        {/* Door prompt — operation and reward only. The numbers stay hidden
            until the puzzle opens, so there's nothing to pre-solve. Beside her
            rather than on top of her: she stands in the middle. */}
        {!battle && (shelfAhead || bookAhead) && (
          <div className="pulseRing big" style={{
            position: 'absolute', bottom: 10, left: 10,
            background: 'rgba(8,6,28,.9)', border: `2px solid ${C.gold}`,
            borderRadius: 12, padding: '7px 10px', textAlign: 'center', whiteSpace: 'nowrap',
          }}>
            <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 14, color: '#fff' }}>
              {bookAhead ? '📖  SPELLBOOK' : '📚  THE BOOKS ARE HUMMING'}
            </div>
            <div style={{ fontFamily: serif, fontSize: 8.5, letterSpacing: 0.8, color: C.gold, marginTop: 2 }}>
              {bookAhead ? `PRESS ▲ TO READ IT · DOUBLE POINTS +${bookAhead.curPts}` : 'PRESS ▲'}
            </div>
          </div>
        )}
        {!battle && aheadQ && (
          <div className="pulseRing big" style={{
            position: 'absolute', bottom: 10, left: 10,
            background: 'rgba(8,6,28,.9)', border: `2px solid ${aheadQ.color}`,
            borderRadius: 12, padding: '7px 10px', textAlign: 'center', whiteSpace: 'nowrap',
          }}>
            <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 14, color: '#fff' }}>
              <span style={{ color: aheadQ.color, fontSize: 20 }}>{aheadQ.rune}</span>
              {'  '}SEALED DOOR
            </div>
            <div style={{ fontFamily: serif, fontSize: 8.5, letterSpacing: 0.8, color: aheadQ.color, marginTop: 2 }}>
              PRESS ▲ TO UNLOCK · +{aheadQ.curPts}
            </div>
          </div>
        )}
      </div>

      <div className="big pad" style={battle ? { maxWidth: 'none' } : null}>{battle || <Controls onAction={go} disabled={paused} />}</div>
    </div>
  )
}

/** A glowing tab on the left or right edge naming what's through that turn. */
function SideTab({ dir, cell }) {
  if (!isOpen(cell)) return null
  const look = cell === DOOR ? { c: C.gold, t: 'DOOR' }
             : cell === END  ? { c: C.good, t: 'EXIT' }
             : { c: '#8f8fd0', t: 'PATH' }
  const left = dir === 'left'
  return (
    <div className="big" style={{
      position: 'absolute', top: '50%', [left ? 'left' : 'right']: 0,
      transform: 'translateY(-50%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
      padding: '10px 6px',
      background: `linear-gradient(${left ? 'to right' : 'to left'}, ${look.c}33, transparent)`,
      borderLeft: left ? `3px solid ${look.c}` : 'none',
      borderRight: left ? 'none' : `3px solid ${look.c}`,
      borderRadius: left ? '0 10px 10px 0' : '10px 0 0 10px',
      pointerEvents: 'none',
    }}>
      <span style={{ color: look.c, fontSize: 19, lineHeight: 1, fontWeight: 900 }}>{left ? '↰' : '↱'}</span>
      <span style={{
        color: look.c, fontFamily: serif, fontSize: 8, fontWeight: 900, letterSpacing: 1,
        writingMode: 'vertical-rl', textOrientation: 'mixed',
      }}>{look.t}</span>
    </div>
  )
}

function Chip({ label, value, color }) {
  return (
    <div style={{
      background: C.panel, border: `1.5px solid ${C.line}`, borderRadius: 10,
      padding: '4px 8px', display: 'flex', alignItems: 'baseline', gap: 5, flex: 1,
      minWidth: 0, justifyContent: 'center',
    }}>
      <span style={{ fontFamily: serif, fontSize: 8, letterSpacing: 1, color: C.faint }}>{label}</span>
      <span style={{ fontWeight: 900, fontSize: 14, color }}>{value}</span>
    </div>
  )
}

/** The square one step ahead of her. */
const stepTo = pos => {
  const d = [[0, 1], [1, 0], [0, -1], [-1, 0]][pos.facing]
  return [pos.row + d[0], pos.col + d[1]]
}

/** The door cell directly in front of the player, if any. */
function aheadDoor(grid, pos) {
  const [r, c] = stepTo(pos)
  return grid[r]?.[c] === DOOR ? { row: r, col: c } : null
}
