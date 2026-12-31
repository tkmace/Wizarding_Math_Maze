import { useState, useEffect, useRef } from 'react'
import { listProfiles, loadProfile, createProfile, getLastPlayer, profileExists, saveProfile } from '../store/storage.js'
import { syncEnabled, pull as cloudPull, mergeProfiles, recoverWithPhrase } from '../store/sync.js'
import { EnterWords } from './RecoveryWords.jsx'
import { formById, rankFor } from '../game/skins.js'
import WizardPreview from './WizardPreview.jsx'
import NestCrest from './NestCrest.jsx'
import Keypad from './Keypad.jsx'
import { C, sans, serif, btn, panel, label } from './theme.js'

/**
 * Login is a face-picker first and a form second. A seven-year-old should be
 * able to get into the game by tapping her own wizard and typing four digits —
 * no name to spell, no email anywhere.
 */
export default function Login({ onEnter, tapped }) {
  const [profiles, setProfiles] = useState(() => listProfiles())
  const [mode, setMode] = useState(() => listProfiles().length ? 'pick' : 'new')
  const [target, setTarget] = useState(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)
  // The recovery path: the words, then a new passcode. Kept as two steps
  // because asking for both at once is a wall of form on a tablet.
  const [phrase, setPhrase] = useState('')
  const codeRef = useRef(null)

  const nope = msg => { setErr(msg); setShake(true); setTimeout(() => setShake(false), 450) }

  useEffect(() => { if (mode === 'passcode') setTimeout(() => codeRef.current?.focus(), 120) }, [mode])

  const pick = p => { setTarget(p); setCode(''); setErr(''); setMode('passcode') }

  // a tap on her wizard in the 3D hall is the same as a tap on her card
  useEffect(() => { const p = tapped && profiles.find(q => q.name === tapped.name); if (p) pick(p) }, [tapped])     // eslint-disable-line react-hooks/exhaustive-deps

  const unlock = async () => {
    const res = loadProfile(target.name, code)
    if (!res.ok) return nope(res.reason === 'passcode' ? 'Wrong passcode — try again 🔒' : 'That wizard vanished!')
    if (!syncEnabled()) return onEnter(res.profile)

    // Fold in anything she did on another device. If the network is down or
    // there's no cloud copy, the local profile is used unchanged.
    setBusy(true)
    const remote = await cloudPull(res.profile.name, code)
    setBusy(false)
    const merged = mergeProfiles(res.profile, remote)
    if (remote) saveProfile(merged)
    onEnter(merged)
  }

  const make = async () => {
    const n = name.trim()
    if (n.length < 2) return nope('Your name needs at least 2 letters!')
    if (!/^\d{4,6}$/.test(code)) return nope('Passcode must be 4–6 numbers!')
    if (profileExists(n)) return nope('A wizard already has that name — pick another!')

    // This might not be a new wizard at all — it might be the same wizard on a
    // new device. The same name and passcode derive the same token, so we look
    // in the cloud before creating a blank profile over the top of real progress.
    if (syncEnabled()) {
      setBusy(true)
      const remote = await cloudPull(n, code)
      if (remote) {
        setBusy(false)
        saveProfile(remote)
        return onEnter(remote)
      }
      setBusy(false)
    }

    const res = createProfile(n, code)
    if (!res.ok) return nope('A wizard already has that name — pick another!')
    onEnter(res.profile)
  }

  /**
   * The words were right. Set a new passcode and come in.
   *
   * The recovered profile is written over the local one on purpose: the whole
   * reason she is here is that the local copy cannot be opened. Her progress
   * comes from the cloud, which is the copy the other device has been pushing
   * to all along.
   */
  const recover = async () => {
    const who = (target?.name || name).trim()
    if (who.length < 2) return nope('Which wizard? Type the name as it was written.')
    if (!/^\d{4,6}$/.test(code)) return nope('Passcode must be 4–6 numbers!')
    setBusy(true)
    const got = await recoverWithPhrase(who, phrase, code)
    setBusy(false)
    if (!got) {
      // Deliberately one message for every failure. The server does not
      // distinguish wrong words from no such wizard, and neither does this.
      setPhrase('')
      return nope('Those recovery words did not open this castle. Check the card and try again.')
    }
    saveProfile(got)
    onEnter(got)
  }

  const startFresh = () => {
    const res = createProfile(name.trim(), code)
    if (!res.ok) return nope('A wizard already has that name — pick another!')
    onEnter(res.profile)
  }

  const lastName = getLastPlayer()

  // On a tablet the system keyboard slides up over the button you're trying to
  // press, and there's no way to put a "go" key on it. So on a touch device the
  // passcode box doesn't summon it — inputMode="none" keeps it down — and the
  // app draws its own pad with the enter key built in. The field itself stays
  // editable, so a Bluetooth keyboard (or an iPad in a case) still types, and
  // nobody is ever locked out by a wrong guess about what kind of device this is.
  const touch = typeof window !== 'undefined'
    && window.matchMedia?.('(pointer: coarse)').matches
  const codeKeypad = (submit, label) => touch && (
    <Keypad
      onDigit={dd => { setCode(c => (c + dd).slice(0, 6)); setErr('') }}
      onBack={() => { setCode(c => c.slice(0, -1)); setErr('') }}
      onSubmit={submit}
      canSubmit={code.length >= 4 && !busy}
      submitLabel={label}
    />
  )

  return (
    <div className="appear login" style={{ textAlign: 'center', zIndex: 10, maxWidth: 440, width: '100%', padding: '0 14px' }}>
      <div className="wf loginHat">🧙‍♂️</div>
      <h1 style={{
        fontFamily: serif, fontSize: 'clamp(23px,5.5vw,36px)', fontWeight: 900,
        color: C.gold, letterSpacing: 2, textShadow: `0 0 22px ${C.gold}aa`, margin: '0 0 4px',
      }}>Wizard Math Maze</h1>
      <p className="loginTag" style={{ color: C.dim, fontSize: 13, margin: '0 0 20px', fontFamily: serif, letterSpacing: 1 }}>
        Who dares enter the realm?
      </p>

      <div className={shake ? 'shake' : ''} style={panel({ borderColor: err ? C.bad : C.line, transition: 'border-color .2s' })}>

        {(mode === 'pick' || mode === 'new') && <WriteItDown />}

        {/* ── Pick a wizard ── */}
        {mode === 'pick' && (
          <>
            <div style={{ ...label({ textAlign: 'left' }) }}>CHOOSE YOUR WIZARD</div>
            <div className="scroll" style={{ display: 'grid', gap: 8, maxHeight: '42vh', marginBottom: 12 }}>
              {profiles.map(p => {
                const sk = formById(p.equippedSkin)
                const rank = rankFor(p.totalPoints)
                return (
                  <button key={p.name} className="bh" onClick={() => pick(p)} style={{
                    display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
                    padding: '11px 13px', borderRadius: 14, cursor: 'pointer',
                    background: C.panelHi, border: `2px solid ${p.name === lastName ? C.gold + '88' : C.lineHi}`,
                  }}>
                    <WizardPreview profile={p} form={sk} size={46} animate={false} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', color: '#fff', fontWeight: 900, fontSize: 17, fontFamily: sans, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                      <span style={{ display: 'block', color: C.dim, fontSize: 11, fontFamily: serif, letterSpacing: 1 }}>
                        {rank.name} · {p.totalPoints.toLocaleString()} pts
                      </span>
                    </span>
                    {p.nest && <NestCrest nest={p.nest} size={26} />}
                    <span style={{ color: C.gold, fontSize: 18 }}>›</span>
                  </button>
                )
              })}
            </div>
            <button className="bh" onClick={() => { setMode('new'); setName(''); setCode(''); setErr('') }}
              style={btn('gold', { width: '100%' })}>＋ New Wizard</button>
          </>
        )}

        {/* ── Passcode ── */}
        {mode === 'passcode' && target && (
          <>
            <WizardPreview profile={target} form={formById(target.equippedSkin)} size={86} style={{ margin: '0 auto' }} />
            <div style={{ color: '#fff', fontWeight: 900, fontSize: 20, marginBottom: 14, fontFamily: sans }}>{target.name}</div>
            <label style={label({ textAlign: 'left' })}>SECRET PASSCODE</label>
            <input
              ref={codeRef} type="password" inputMode={touch ? 'none' : 'numeric'}
              enterKeyHint="go" pattern="[0-9]*" maxLength={6}
              value={code} placeholder="••••"
              onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }}
              onKeyDown={e => e.key === 'Enter' && unlock()}
              style={inputStyle({ textAlign: 'center', fontSize: 24, letterSpacing: 8 })}
            />
            {codeKeypad(unlock, 'ENTER ›')}
            {err && <Err>{err}</Err>}
            <button className="bh" onClick={unlock} disabled={busy}
              style={btn('gold', { width: '100%', marginTop: 4, opacity: busy ? 0.7 : 1 })}>
              {busy ? <><span className="spinner">✨</span> Finding your magic…</> : 'Enter the Realm! 🗺️'}
            </button>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 10 }}>
              <button className="bh" onClick={() => { setMode('pick'); setErr('') }}
                style={{ background: 'none', border: 'none', color: C.faint, fontSize: 12, cursor: 'pointer' }}>← someone else</button>
              {syncEnabled() && (
                <button className="bh" onClick={() => { setMode('forgot'); setCode(''); setPhrase(''); setErr('') }}
                  style={{ background: 'none', border: 'none', color: C.dim, fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}>
                  forgotten the passcode?
                </button>
              )}
            </div>
          </>
        )}

        {/* ── Forgotten the passcode: the card in the drawer ── */}
        {mode === 'forgot' && (
          <>
            {/* Reachable with or without a wizard card on this device. The
                device that has forgotten EVERYTHING is the case that matters —
                a new tablet, or a cleared browser — and there is no card to tap
                there, so the name is typed instead. It has to be: the name is
                half the salt, and the server has no way to look one up. */}
            {target ? (
              <>
                <WizardPreview profile={target} form={formById(target.equippedSkin)} size={70} style={{ margin: '0 auto' }} />
                <div style={{ color: '#fff', fontWeight: 900, fontSize: 19, fontFamily: sans }}>{target.name}</div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 34, lineHeight: 1 }}>🗝️</div>
                <div style={{ color: '#fff', fontWeight: 900, fontSize: 19, fontFamily: sans, marginBottom: 10 }}>
                  Recovery words
                </div>
                <label style={label({ textAlign: 'left' })}>WIZARD NAME</label>
                <input
                  type="text" maxLength={20} value={name} placeholder="exactly as it was written"
                  autoCapitalize="words" autoCorrect="off"
                  onChange={e => { setName(e.target.value); setErr('') }}
                  style={inputStyle()}
                />
              </>
            )}
            {!phrase ? (
              <>
                <p style={{ color: C.dim, fontSize: 12.5, lineHeight: 1.6, margin: '8px 0 14px' }}>
                  No problem — passcodes get forgotten. Ask a grown-up for the
                  recovery words that were written down when this wizard was made.
                </p>
                {/* The failure message belongs HERE as well as on the passcode
                    step. A refused card sends her back to the words — which is
                    where she needs to read why — and rendering the error only
                    on the step she just left meant the attempt failed in
                    silence. */}
                {err && <Err>{err}</Err>}
                <EnterWords onPhrase={setPhrase} busy={busy} />
              </>
            ) : (
              <>
                <p style={{ color: C.good, fontSize: 12.5, fontWeight: 800, margin: '8px 0 12px' }}>
                  The words match the card. Now pick a new passcode.
                </p>
                <label style={label({ textAlign: 'left' })}>NEW PASSCODE</label>
                <input
                  type="password" inputMode={touch ? 'none' : 'numeric'}
                  enterKeyHint="go" pattern="[0-9]*" maxLength={6}
                  value={code} placeholder="••••"
                  onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }}
                  onKeyDown={e => e.key === 'Enter' && recover()}
                  style={inputStyle({ textAlign: 'center', fontSize: 24, letterSpacing: 8 })}
                />
                {codeKeypad(recover, 'SET ›')}
                {err && <Err>{err}</Err>}
                <button className="bh" onClick={recover} disabled={busy}
                  style={btn('gold', { width: '100%', marginTop: 4, opacity: busy ? 0.7 : 1 })}>
                  {busy ? <><span className="spinner">✨</span> Opening the gate…</> : 'Into the castle! 🗝️'}
                </button>
              </>
            )}
            <button className="bh"
              onClick={() => { setMode(target ? 'passcode' : (profiles.length ? 'pick' : 'new')); setPhrase(''); setCode(''); setErr('') }}
              style={{ marginTop: 12, background: 'none', border: 'none', color: C.faint, fontSize: 12, cursor: 'pointer' }}>← back</button>
          </>
        )}

        {/* ── New wizard ── */}
        {mode === 'new' && (
          <>
            <label style={label({ textAlign: 'left' })}>WIZARD NAME</label>
            <input
              type="text" maxLength={20} value={name} placeholder="e.g. Camille, Max, Zara…"
              onChange={e => { setName(e.target.value); setErr('') }}
              style={inputStyle()}
            />
            <label style={label({ textAlign: 'left' })}>
              SECRET PASSCODE <span style={{ color: C.faint, fontSize: 9 }}>(4–6 numbers)</span>
            </label>
            <input
              type="password" inputMode={touch ? 'none' : 'numeric'}
              enterKeyHint="go" pattern="[0-9]*" maxLength={6}
              value={code} placeholder="••••"
              onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setErr('') }}
              onKeyDown={e => e.key === 'Enter' && make()}
              style={inputStyle({ textAlign: 'center', fontSize: 22, letterSpacing: 8 })}
            />
            {codeKeypad(make, 'BEGIN ›')}
            {/* The one thing a returning child can get wrong here with no way
                of being told. Her name and passcode together derive the lookup
                key, so a different passcode finds no wizard and starts a fresh
                one — and the server cannot say "that name exists, try again",
                because not being able to answer that is the whole point of the
                scheme. Her old wizard is not lost: the right passcode still
                opens it. But nothing on this screen said so, and two wizards
                called Kali in the live data say that it needs to. */}
            <div style={{ color: C.dim, fontSize: 11, fontWeight: 700, lineHeight: 1.45, marginTop: 2, textAlign: 'center' }}>
              Played before? Use the <b style={{ color: C.gold }}>same passcode</b> — a different one
              starts a brand-new wizard.
            </div>
            {err && <Err>{err}</Err>}
            <button className="bh" onClick={make} disabled={busy}
              style={btn('gold', { width: '100%', marginTop: 4, opacity: busy ? 0.7 : 1 })}>
              {busy ? <><span className="spinner">✨</span> Checking the archives…</> : 'Begin the Journey! ✨'}
            </button>
            {profiles.length > 0 && (
              <button className="bh" onClick={() => { setMode('pick'); setErr('') }}
                style={{ marginTop: 10, background: 'none', border: 'none', color: C.faint, fontSize: 12, cursor: 'pointer' }}>← back to wizards</button>
            )}
            {/* The way back for a device that has never seen her: no card to
                tap, no passcode screen to find a link on. Without this, the
                one case recovery exists for is the one case it cannot be
                reached from — which is how this flow was first built. */}
            {syncEnabled() && (
              <button className="bh" onClick={() => { setTarget(null); setMode('forgot'); setCode(''); setPhrase(''); setErr('') }}
                style={{ marginTop: 10, background: 'none', border: 'none', color: C.dim, fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}>
                played before but forgotten the passcode?
              </button>
            )}
            <p style={{ color: C.faint, fontSize: 10, marginTop: 14, lineHeight: 1.7 }}>
              Progress is saved right here in this browser — no account, no email.
            </p>
          </>
        )}

      </div>
    </div>
  )
}

const inputStyle = (extra = {}) => ({
  width: '100%', padding: '12px 14px', fontSize: 17, fontWeight: 800,
  background: '#0a0a2c', border: `2px solid ${C.lineHi}`, borderRadius: 12,
  color: '#fff', marginBottom: 14, outline: 'none', fontFamily: sans,
  ...extra,
})

/**
 * Tom's ask, December 2026: help stop passcodes being forgotten in the first
 * place. It sits on the first screen a player sees, whether this device knows
 * her or not, and it is about the name and the passcode.
 *
 * It is NOT the recovery words prompting for attention. Those stay opt-in and
 * quiet (docs/recovery.md), and this does not mention them.
 */
const WriteItDown = () => (
  <div data-note="write-it-down" className="loginNote" style={{
    display: 'flex', alignItems: 'center', gap: 11, textAlign: 'left',
    background: `${C.gold}1c`, border: `2px solid ${C.gold}`, borderRadius: 14,
    fontFamily: sans,
  }}>
    <span aria-hidden="true" className="loginNoteIcon">📝</span>
    <span style={{ minWidth: 0 }}>
      <span className="loginNoteAsk" style={{ display: 'block', color: C.ink, fontWeight: 900, lineHeight: 1.3 }}>
        Have your parent help you write down your wizard name and passcode.
      </span>
      <span style={{ display: 'block', color: C.gold, fontSize: 13, fontWeight: 800, lineHeight: 1.3, marginTop: 3 }}>
        There is no email password recovery.
      </span>
    </span>
  </div>
)

const Err = ({ children }) => (
  <div style={{ color: C.bad, fontSize: 12, marginBottom: 12, fontWeight: 800 }}>{children}</div>
)
