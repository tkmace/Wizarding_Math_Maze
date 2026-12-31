import { useEffect, useRef, useState } from 'react'
import { btn, C, serif } from './theme.js'

/** The wizard builder, over the castle. It hands the finished wizard back. */
export function TryBuilder({ look, profile, onDone }) {
  const frame = useRef(null), [ready, setReady] = useState(false)
  useEffect(() => {
    const h = e => {
      if (e.source !== frame.current?.contentWindow) return
      if (e.data?.wizard === 'ready') { setReady(true); e.source.postMessage({ look, name: profile.name, points: profile.totalPoints, runes: profile.stones || 0, owned: profile.bought3d || [], away: profile.away3d || [] }, '*') }
      if (e.data?.wizard === 'done') onDone(e.data.look, { stones: e.data.runes, bought3d: e.data.owned, away3d: e.data.away || [] })
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 95, background: '#0b0a24' }}>
      <iframe ref={frame} title="Wizard builder" src="builder/index.html" style={{ width: '100%', height: '100%', border: 0, display: 'block' }} />
      {!ready && <button className="bh" onClick={() => onDone(null)} style={{ ...btn('ghost', { position: 'absolute', left: 12, top: 12, fontSize: 14 }), color: C.dim, fontFamily: serif }}>Back to the castle</button>}
    </div>
  )
}
