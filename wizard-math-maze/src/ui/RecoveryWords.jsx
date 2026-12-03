import { useState, useMemo } from 'react'
import { PHRASE_WORDS, checkPhrase, normalisePhrase, suggest } from '../game/recovery.js'
import { C, sans, serif, btn, panel, label } from './theme.js'

/**
 * The card in the drawer, in both directions: showing the words, and reading
 * them back. See docs/recovery.md.
 *
 * The voice here is the one place in the game aimed at the grown-up rather than
 * the child. A seven-year-old cannot be the custodian of her own recovery
 * credential, and pretending otherwise with "keep these safe!" would be a lie
 * about who the feature is for.
 *
 * Nothing in here ever says a child did something wrong. "Forgotten the
 * passcode" is a thing that happens, not a mistake, and the error states talk
 * about the words on the card rather than about the person typing them.
 */

/** Five words, big, numbered, with somewhere to write them down. */
export function ShowWords({ words, title = 'Your recovery words', onDone, doneLabel = 'Written down ✓' }) {
  const [copied, setCopied] = useState(false)
  const text = words.join(' ')

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { /* no clipboard on this device — the words are on screen anyway */ }
  }

  return (
    <div style={panel({ padding: '18px 16px' })}>
      <div style={{ fontFamily: serif, fontSize: 19, fontWeight: 900, color: C.gold, textAlign: 'center' }}>
        🗝️ {title}
      </div>
      <p style={{ color: C.dim, fontSize: 12.5, lineHeight: 1.6, margin: '8px 0 14px', textAlign: 'center' }}>
        <b style={{ color: '#fff' }}>A grown-up should write these down</b> and keep them
        somewhere safe. They are the only way back in if the passcode is
        forgotten — and four digits do get forgotten.
      </p>

      <div style={{ display: 'grid', gap: 7, marginBottom: 13 }}>
        {words.map((w, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'baseline', gap: 10,
            background: '#0a0a2c', border: `1.5px solid ${C.line}`, borderRadius: 11,
            padding: '9px 13px',
          }}>
            <span style={{ fontFamily: serif, fontSize: 12, color: C.faint, minWidth: 14 }}>{i + 1}</span>
            <span data-word={i + 1}
              style={{ fontFamily: sans, fontSize: 21, fontWeight: 900, color: '#fff', letterSpacing: 0.5 }}>{w}</span>
          </div>
        ))}
      </div>

      <button className="bh" onClick={copy} style={btn('ghost', { width: '100%', fontSize: 13, minHeight: 44 })}>
        {copied ? 'Copied ✓' : 'Copy the words'}
      </button>
      <p style={{ color: C.faint, fontSize: 10.5, lineHeight: 1.55, margin: '11px 0 0', textAlign: 'center' }}>
        Anyone holding these words can open this wizard's castle, so a drawer is
        better than the fridge. Making new words later replaces these — the old
        ones stop working.
      </p>
      {onDone && (
        <button className="bh" onClick={onDone} style={btn('gold', { width: '100%', marginTop: 13, fontSize: 16, minHeight: 50 })}>
          {doneLabel}
        </button>
      )}
    </div>
  )
}

/** Read the words back. Validates against the list before anything is sent. */
export function EnterWords({ onPhrase, busy, note }) {
  const [text, setText] = useState('')
  const typed = useMemo(() => normalisePhrase(text).split(' ').filter(Boolean), [text])
  const check = useMemo(() => checkPhrase(text), [text])
  const tail = typed.length ? typed[typed.length - 1] : ''
  // Only hint on the word still being typed, and only when it is not already
  // one of ours — a suggestion under a word that is already right is noise.
  const hints = useMemo(
    () => (!text.endsWith(' ') && tail && !check.ok ? suggest(tail) : []),
    [text, tail, check.ok])

  const problem = text.trim() && !check.ok
    ? check.reason === 'unknown'
      ? `${check.unknown.join(', ')} ${check.unknown.length > 1 ? 'are not' : 'is not'} one of the recovery words — check the spelling on the card`
      : check.reason === 'length' && typed.length > PHRASE_WORDS
        ? `That is ${typed.length} words — there should be ${PHRASE_WORDS}`
        : null
    : null

  return (
    <div>
      <div style={label()}>THE {PHRASE_WORDS} RECOVERY WORDS</div>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        rows={2}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="otter candle ribbon maple frost"
        style={{
          width: '100%', boxSizing: 'border-box', resize: 'none',
          background: '#0a0a2c', color: '#fff', fontFamily: sans, fontSize: 17, fontWeight: 800,
          border: `2px solid ${check.ok ? C.good : C.line}`, borderRadius: 13,
          padding: '11px 13px', marginTop: 5, letterSpacing: 0.3,
        }}
      />
      <div style={{ minHeight: 18, marginTop: 5 }}>
        {problem && <span style={{ color: C.amber, fontSize: 11.5, fontWeight: 700 }}>{problem}</span>}
        {!problem && hints.length > 0 && (
          <span style={{ color: C.faint, fontSize: 11.5 }}>
            did you mean {hints.join(', ')}?
          </span>
        )}
        {!problem && !hints.length && check.ok && (
          <span style={{ color: C.good, fontSize: 11.5, fontWeight: 800 }}>All {PHRASE_WORDS} words found ✓</span>
        )}
        {!problem && !hints.length && !check.ok && typed.length > 0 && typed.length < PHRASE_WORDS && (
          <span style={{ color: C.faint, fontSize: 11.5 }}>
            {typed.length} of {PHRASE_WORDS}
          </span>
        )}
      </div>
      {note}
      <button
        className="bh"
        disabled={!check.ok || busy}
        onClick={() => check.ok && onPhrase(check.phrase)}
        style={btn(check.ok ? 'gold' : 'ghost', {
          width: '100%', marginTop: 10, fontSize: 16, minHeight: 50,
          opacity: check.ok && !busy ? 1 : 0.5,
          cursor: check.ok && !busy ? 'pointer' : 'default',
        })}
      >{busy ? 'Opening the gate…' : 'Open the castle 🗝️'}</button>
    </div>
  )
}
