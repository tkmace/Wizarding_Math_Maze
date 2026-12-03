import { useMemo } from 'react'
import { edition } from '../game/daily.js'
import { serif, btn } from './theme.js'

/**
 * The Magician's Daily.
 *
 * The only screen in the game that is not dark. That is deliberate and it is
 * most of the work: a newspaper rendered in the castle's violets and golds is
 * a panel with headlines in it, and a cream sheet with black serif type and a
 * ruled masthead is a NEWSPAPER, instantly, to a child who has never read one.
 * Everything here — the double rule under the masthead, the small caps, the
 * column line down the middle, the slightly grey ink — is doing that one job.
 *
 * What it must never do is tell her how she is getting on. See the long note
 * at the top of game/daily.js: every item in here is news about the castle.
 */
export default function Daily({ profile, onClose }) {
  // Today's, read once. A paper that reshuffled itself while she was reading
  // it would be a different and much worse joke.
  const paper = useMemo(() => edition(profile, new Date()), [profile])

  return (
    <div className="appear scroll" style={{
      zIndex: 10, width: '100%', maxWidth: 470, padding: '10px 14px 24px',
    }}>
      <div style={{
        background: 'linear-gradient(160deg,#f6f0dd 0%,#ece3c9 55%,#ddd2b4 100%)',
        border: '1px solid #b9ab85',
        borderRadius: 4,
        boxShadow: '0 18px 44px rgba(0,0,0,.55)',
        padding: '16px 16px 18px',
        color: '#2a241b',
        fontFamily: serif,
      }}>
        {/* Masthead */}
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 9, letterSpacing: 4, color: '#6b6049', fontWeight: 900 }}>
            PRINTED IN THE CASTLE
          </div>
          <h1 style={{
            margin: '2px 0 0', fontSize: 31, lineHeight: 1.03, letterSpacing: -0.5,
            fontWeight: 900, color: '#17130d',
          }}>
            The Magician’s Daily
          </h1>
          <div style={{ borderTop: '2px solid #2a241b', borderBottom: '1px solid #2a241b', height: 3, margin: '7px 0 5px' }} />
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            fontSize: 10, letterSpacing: 1.2, color: '#564c38', fontWeight: 800,
          }}>
            <span>No. {paper.no.toLocaleString()}</span>
            <span>{paper.dateLabel.toUpperCase()}</span>
            <span>ONE RUNE</span>
          </div>
          <div style={{ borderTop: '1px solid #2a241b', marginTop: 5 }} />
        </div>

        {/* The front page */}
        <h2 style={{
          margin: '13px 0 0', fontSize: 21, lineHeight: 1.15, textAlign: 'center',
          fontWeight: 900, color: '#17130d', letterSpacing: -0.2,
        }}>
          {paper.lead}
        </h2>
        <div style={{
          width: 54, height: 2, background: '#2a241b', margin: '9px auto 12px', opacity: 0.6,
        }} />

        {paper.items.map((t, i) => (
          <p key={i} style={{
            margin: '0 0 11px', fontSize: 13.5, lineHeight: 1.62, color: '#352d22',
            textAlign: 'justify',
            // The first letter of the lead story, because every paper does it
            // and because it is the cheapest possible way to say "broadsheet".
            ...(i === 0 ? { textIndent: 0 } : { textIndent: 14 }),
          }}>
            {i === 0 && (
              <span style={{
                float: 'left', fontSize: 34, lineHeight: 0.84, paddingRight: 5,
                fontWeight: 900, color: '#17130d',
              }}>{t.slice(0, 1)}</span>
            )}
            {i === 0 ? t.slice(1) : t}
          </p>
        ))}

        {/* The two boxes at the foot, side by side like the real thing */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10,
          borderTop: '1px solid #2a241b', paddingTop: 10, marginTop: 3,
        }}>
          <Column head="WEATHER" body={paper.weather} />
          <Column head="NOTICES" body={paper.notice} rule />
        </div>

        <div style={{
          borderTop: '2px solid #2a241b', marginTop: 12, paddingTop: 6,
          fontSize: 9.5, letterSpacing: 1, color: '#6b6049', textAlign: 'center', fontWeight: 800,
        }}>
          A NEW EDITION EVERY MORNING
        </div>
      </div>

      <button className="bh" onClick={onClose}
        style={btn('ghost', { width: '100%', marginTop: 12, fontSize: 14 })}>
        Back to the Castle 🏰
      </button>
    </div>
  )
}

function Column({ head, body, rule }) {
  return (
    <div style={{ borderLeft: rule ? '1px solid #b9ab85' : 'none', paddingLeft: rule ? 10 : 0 }}>
      <div style={{ fontSize: 9, letterSpacing: 2.4, fontWeight: 900, color: '#17130d', marginBottom: 4 }}>
        {head}
      </div>
      <div style={{ fontSize: 11.5, lineHeight: 1.55, color: '#4a4030' }}>{body}</div>
    </div>
  )
}
