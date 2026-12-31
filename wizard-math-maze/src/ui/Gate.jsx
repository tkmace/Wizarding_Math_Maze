import { useEffect, useRef, useState } from 'react'
import { makeCastle } from '../engine/castle3d.js'
import { listProfiles } from '../store/storage.js'
import { FIRST_LOOK } from '../game/to3d.js'
import Login from './Login.jsx'

/** The way in, in 3D: the wizards of this tablet stand in the hall, and a tap on one asks for the passcode. */
export default function Gate({ onEnter }) {
  const cv = useRef(null), box = useRef(null), stage = useRef(null), [who] = useState(() => listProfiles().slice(0, 6)), [tags, setTags] = useState([]), [tapped, setTapped] = useState(null)
  useEffect(() => {
    let s; try { s = makeCastle(cv.current) } catch { return }
    stage.current = s; window.__castle = s
    const el = box.current, fit = () => { const z = el.clientWidth ? el.getBoundingClientRect().width / el.clientWidth : 1; s.size(el.clientWidth * z, el.clientHeight * z) }, eye = new ResizeObserver(() => requestAnimationFrame(fit)); eye.observe(el); fit()
    s.dress(who[0]?.look3d || FIRST_LOOK); s.go('gate', true); s.people((who.length ? who : [{ name: '', look3d: FIRST_LOOK }]).map(p => ({ id: p.name, look: p.look3d })))
    const t = setInterval(() => setTags(s.names().filter(n => n.id)), 120)
    return () => { clearInterval(t); eye.disconnect(); s.gone(); stage.current = null }
  }, [who])
  const tap = name => setTapped({ name, at: Date.now() })
  return (
    <div className="castle c-login">
      <div className="c-stage" ref={box}>
        <canvas ref={cv} aria-label="The castle hall" onPointerUp={e => { const r = cv.current.getBoundingClientRect(), id = stage.current?.hit(e.clientX - r.left, e.clientY - r.top); if (id) tap(id) }} />
        {tags.map(t => <button key={t.id} className="c-tag" style={{ left: t.x, top: t.y, maxWidth: t.most }} onClick={() => tap(t.id)}>{t.id}</button>)}
      </div>
      <div className="c-panel scroll"><Login onEnter={onEnter} tapped={tapped} /></div>
    </div>
  )
}
