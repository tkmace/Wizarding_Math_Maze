import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { stageNow } from '../engine/stage3d.js'
import { answerChoices, duelIsTimed, duelPlan, encounterQuestion, sneakOffer } from '../game/encounters.js'
import { C, sans, serif, btn } from './theme.js'
import * as sfx from '../engine/sound.js'

/**
 * A wandering encounter, played out in the corridor itself.
 *
 * The rules are Encounter.jsx, SpellDuel.jsx and RuneCatch.jsx word for word: the same gentler questions, the same
 * points, the same three ways out, a clock only for those who are ready for one, and nothing to lose. What changes is
 * where it happens. She and the creature stand in the maze, and this panel takes the place of the arrows.
 */
export default function Battle({ kind, creature, ops, diff, profile, onDone }) {
  const [phase, setPhase] = useState('intro')
  const timed = kind === 'duel' && duelIsTimed(diff, profile, ops), slip = sneakOffer(diff, profile, ops)
  const out = useCallback(r => { if (r.outcome === 'backed') stageNow?.wait(); else if (r.outcome === 'fled') stageNow?.leave(); onDone(r) }, [onDone])

  if (phase === 'intro') return (
    <Panel tint={creature.accent}>
      <div style={{ fontFamily: serif, fontSize: 'clamp(16px,2.6vh,21px)', color: '#fff', fontWeight: 900, textAlign: 'center' }}>{creature.name}</div>
      <p style={{ color: C.dim, fontSize: 13, lineHeight: 1.45, margin: '3px 0 9px', textAlign: 'center' }}>
        {kind !== 'duel' ? 'Catch the runes before they scatter.' : timed ? 'Break its spell before it finishes casting.' : 'Break its spell. No rush, it waits while you think.'}
      </p>
      <button className="bh" onClick={() => setPhase('fight')} style={btn('gold', { width: '100%', fontSize: 16, minHeight: 48, padding: '8px 10px' })}>{kind === 'duel' ? 'Raise your staff!' : 'Catch the runes!'}</button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, marginTop: 7 }}>
        <button className="bh" onClick={() => out({ outcome: 'backed', earned: 0, answers: [] })} style={btn('ghost', { fontSize: 12.5, minHeight: 44, padding: '6px 4px' })}>Back away</button>
        <button className="bh" disabled={!slip.can} onClick={() => slip.can && out({ outcome: 'fled', earned: 0, answers: [], cost: slip.cost })}
          style={btn('ghost', { fontSize: 12.5, minHeight: 44, padding: '6px 4px', opacity: slip.can ? 1 : 0.45, cursor: slip.can ? 'pointer' : 'default' })}>{slip.cloaked ? 'Slip past, unseen' : slip.free ? 'Slip past' : `Slip past 🔮${slip.cost}`}</button>
      </div>
    </Panel>
  )
  const Game = kind === 'duel' ? Duel : Catch
  return <Game {...{ creature, ops, diff, profile }} onDone={out} />
}

const Panel = ({ tint, children }) => (
  <div style={{ width: '100%', boxSizing: 'border-box', background: C.panel, border: `2px solid ${tint}`, borderRadius: 18, padding: '10px 11px 11px', boxShadow: `0 0 26px ${tint}33`, fontFamily: sans }}>{children}</div>
)
const Pips = ({ n, of, on, off = '#2c2347', label }) => (
  <span role="img" aria-label={label} style={{ display: 'inline-flex', gap: 5 }}>{Array.from({ length: of }, (_, i) => <i key={i} style={{ width: 11, height: 11, transform: 'rotate(45deg)', borderRadius: 2, background: i < n ? on : off, boxShadow: i < n ? `0 0 8px ${on}` : 'none', transition: 'background .3s' }} />)}</span>
)
// The question hangs over the creature, at the top of the corridor. It is the one sum on the screen.
function Sum({ q }) {
  const [slot, setSlot] = useState(null)
  useLayoutEffect(() => setSlot(document.getElementById('sumslot')), [])
  const it = <div className="sum3d" role="status" style={{ fontFamily: sans, borderColor: q.color, textShadow: `0 0 20px ${q.color}88`, boxShadow: `0 4px 26px ${q.color}66` }}>{q.disp}</div>
  return slot ? createPortal(it, slot) : null
}
const Over = ({ won, earned, name }) => (
  <Panel tint={won ? C.good : C.line}>
    <div style={{ textAlign: 'center', padding: '10px 2px' }}>
      <div style={{ fontFamily: serif, fontSize: 21, fontWeight: 900, color: won ? C.good : C.dim }}>{won ? 'Vanquished!' : 'It slips away…'}</div>
      {won ? <div style={{ color: C.gold, fontWeight: 900, fontSize: 24, marginTop: 4 }}>+{earned} <span style={{ fontSize: 12, color: C.dim }}>plus a bravery bonus and a rune</span></div>
        : <div style={{ color: C.dim, fontSize: 13, marginTop: 4 }}>No points lost. The {name} has run out of tricks for now.</div>}
    </div>
  </Panel>
)

/** Tap the right answer and her own spell flies. See SpellDuel.jsx for why each rule is the way it is. */
function Duel({ creature, ops, diff, profile, onDone }) {
  const plan = useRef(duelPlan(diff, profile, ops)).current
  const [q, setQ] = useState(() => encounterQuestion(ops, diff, profile)), choices = useMemo(() => answerChoices(q), [q])
  const [dud, setDud] = useState(null), [good, setGood] = useState(null), [hp, setHp] = useState(plan.hp), [wards, setWards] = useState(plan.wards), [end, setEnd] = useState(null)
  const d = useRef({ hp: plan.hp, wards: plan.wards, charge: 0, over: false, earned: 0, answers: [], at: performance.now() }).current, bar = useRef(null)

  const finish = useCallback(outcome => {
    if (d.over) return
    d.over = true; setEnd(outcome); stageNow?.farewell(outcome === 'won')
    if (outcome === 'won') sfx.victory(); else sfx.scatter()
    setTimeout(() => onDone({ outcome, earned: d.earned, answers: d.answers }), 1700)
  }, [d, onDone])

  const pick = useCallback(v => {
    if (d.over || good != null || v === dud) return
    const correct = v === q.ans
    d.answers.push({ q, correct, ms: performance.now() - d.at })
    if (!correct) { sfx.again(); d.charge = Math.min(1, d.charge + plan.missCost); setDud(v); return }
    sfx.bolt(); d.earned += q.curPts; d.charge = Math.max(0, d.charge - plan.hitRelief); setGood(v)
    const land = () => {
      if (d.over) return
      setHp(--d.hp)
      if (d.hp <= 0) { finish('won'); return }
      setQ(encounterQuestion(ops, diff, profile)); setDud(null); setGood(null); d.at = performance.now()
    }
    if (stageNow) stageNow.strike(land); else setTimeout(land, 260)
  }, [q, d, dud, good, plan, finish, ops, diff, profile])

  useEffect(() => {
    const h = e => { const i = '1234'.indexOf(e.key); if (e.key.length === 1 && i >= 0 && choices[i] != null) { e.preventDefault(); pick(choices[i]) } if (e.key === 'Enter' || e.key === ' ') e.preventDefault() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [choices, pick])

  useEffect(() => {
    let raf, last = performance.now()
    const loop = t => {
      const dt = Math.min(60, t - last); last = t
      if (!d.over) { d.charge += dt / plan.chargeMs; if (d.charge >= 1) { d.charge = 0; d.wards -= 1; setWards(d.wards); stageNow?.foeCast(); if (d.wards <= 0) setTimeout(() => finish('lost'), 750) } }
      stageNow?.charge(d.over ? 0 : d.charge)
      if (bar.current) { bar.current.style.width = d.charge * 100 + '%'; bar.current.style.background = d.charge > 0.7 ? '#ff5f6d' : '#f9ca74' }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [d, plan, finish])

  if (end) return <Over won={end === 'won'} earned={d.earned} name={creature.name} />
  return (
    <Panel tint={creature.accent}>
      <Row left={<Pips n={hp} of={plan.hp} on={creature.accent} label={`${creature.name}: ${hp} of ${plan.hp} left`} />} mid={creature.name} right={<Pips n={wards} of={plan.wards} on="#9fd0ff" label={`Your wards: ${wards} of ${plan.wards}`} />} />
      <div style={{ height: 7, borderRadius: 7, background: '#1b1030', overflow: 'hidden', marginTop: 7 }}><div ref={bar} style={{ height: '100%', width: 0, borderRadius: 7 }} /></div>
      <Sum q={q} />
      <Answers {...{ choices, q, dud, good, pick }} />
      <div style={{ textAlign: 'center', color: C.dim, fontSize: 11.5, marginTop: 7, lineHeight: 1.4 }}>{plan.timed ? 'Break its spell before the bar fills.' : 'Take your time. Only a wrong answer feeds it.'}</div>
    </Panel>
  )
}
const Row = ({ left, mid, right }) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>{left}<b style={{ fontSize: 12.5, color: C.gold, whiteSpace: 'nowrap' }}>{mid}</b>{right}</div>

function Answers({ choices, q, dud, good, pick }) {
  return (
    <div className="answers">
      {choices.map(v => { const out = v === dud, hit = v === good, held = good != null && !hit; return (
        <button key={v} className="bh" onClick={() => pick(v)} disabled={out || good != null} style={{
          minHeight: 'clamp(46px,8vh,64px)', borderRadius: 14, border: `2px solid ${hit ? C.good : out ? C.line : q.color}`, background: hit ? `${C.good}33` : out ? '#0d0d22' : `${q.color}1f`,
          color: hit ? C.good : out ? C.faint : '#fff', fontSize: 25, fontWeight: 900, fontFamily: sans, opacity: out ? 0.4 : held ? 0.35 : 1, textDecoration: out ? 'line-through' : 'none',
          cursor: out || good != null ? 'default' : 'pointer', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation', padding: 0 }}>{v}</button>) })}
    </div>
  )
}

/** Four runes hang in the corridor. Tap the one that answers the sum. See RuneCatch.jsx. */
const ROUNDS = 4, CHANCES = 3
function Catch({ creature, ops, diff, profile, onDone }) {
  const [q, setQ] = useState(() => encounterQuestion(ops, diff, profile)), [round, setRound] = useState(0), [chances, setChances] = useState(CHANCES), [end, setEnd] = useState(null)
  const d = useRef({ over: false, earned: 0, answers: [], chances: CHANCES, round: 0, busy: false, at: performance.now(), out: new Set() }).current
  useEffect(() => { d.out = new Set(); d.busy = false; d.at = performance.now(); stageNow?.runes(answerChoices(q)) }, [q, d])
  useEffect(() => () => stageNow?.clearRunes(), [])

  const finish = useCallback(outcome => {
    d.over = true; setEnd(outcome); stageNow?.clearRunes(); stageNow?.farewell(outcome === 'won')
    if (outcome === 'won') sfx.victory(); else sfx.scatter()
    setTimeout(() => onDone({ outcome, earned: d.earned, answers: d.answers }), 1700)
  }, [d, onDone])

  const tap = useCallback(v => {
    if (v == null || d.over || d.busy || d.out.has(v)) return
    const correct = v === q.ans
    d.answers.push({ q, correct, ms: performance.now() - d.at }); stageNow?.runeTaken(v, correct)
    if (!correct) { sfx.again(); d.out.add(v); setChances(--d.chances); stageNow?.charge(1 - d.chances / CHANCES); if (d.chances <= 0) finish('lost'); return }
    sfx.rune(); d.earned += q.curPts; d.busy = true
    setTimeout(() => { if (++d.round >= ROUNDS) { finish('won'); return } setRound(d.round); setQ(encounterQuestion(ops, diff, profile)) }, 620)
  }, [q, d, finish, ops, diff, profile])

  useEffect(() => {
    const on = e => tap(e.detail), key = e => { const i = '1234'.indexOf(e.key); if (e.key.length === 1 && i >= 0) { e.preventDefault(); tap(stageNow?.runeRow()[i]) } }
    window.addEventListener('rune-tap', on); window.addEventListener('keydown', key)
    return () => { window.removeEventListener('rune-tap', on); window.removeEventListener('keydown', key) }
  }, [tap])

  if (end) return <Over won={end === 'won'} earned={d.earned} name={creature.name} />
  return (
    <Panel tint={creature.accent}>
      <Row left={<Pips n={round} of={ROUNDS} on="#8ff0ff" label={`${round} of ${ROUNDS} runes caught`} />} mid="Rune catch" right={<Pips n={chances} of={CHANCES} on="#ffeec2" label={`${chances} chances left`} />} />
      <Sum q={q} />
      <div style={{ textAlign: 'center', color: C.dim, fontSize: 13, marginTop: 3, lineHeight: 1.4 }}>Tap the rune with the answer.</div>
    </Panel>
  )
}
