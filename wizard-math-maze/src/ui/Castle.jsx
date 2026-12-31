/* global AVATAR, CURIOS, TOWER */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeCastle, SHELF } from '../engine/castle3d.js'
import { giftsBetween, nextStep, stepAt } from '../engine/gifts.js'
import { OPS, DIFFS, SENSE, senseTier, skillOf } from '../game/math.js'
import { activePerks, buyState, formById, formsAtRank, pendingRanks, rankFor, rankInfo, runeCost } from '../game/skins.js'
import { NESTS, nestById } from '../game/nests.js'
import NestCrest from './NestCrest.jsx'
import { creaturesOn } from '../game/encounters.js'
import * as sfx from '../engine/sound.js'

const has = s => (s || '').split(',').filter(Boolean)
const POWER = f => ['mercy', 'swift', 'stones', 'seer', 'gate', 'fortune'].find(k => f.perk[k] != null) || 'fortune'
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`

/**
 * The castle in 3D.
 *
 * One long hall instead of a stack of screens. Her wizard stands in it, the things she bought stand round her, and a
 * button takes the two of them to the shop, the nests or her powers and back. The panel beside it holds the words.
 */
export default function Castle({ profile, everyone, ops, diff, start = 'hall', asleep, audioReady = true, onSave, onEnter, onNew, onSample, onSwitch, onStart, onLook, onReport, onDaily, onWords, onAttune, onToggleOp, onSetDiff, onToggleSound, onToggleCreatures }) {
  const cv = useRef(null), box = useRef(null), stage = useRef(null)
  const [view, setView] = useState(start), [dead, setDead] = useState(false), [leaving, setLeaving] = useState(false), [tags, setTags] = useState([]), [pics, setPics] = useState({})
  const [item, setItem] = useState(null), [sel, setSel] = useState(null)
  const look = profile.look3d, points = profile.totalPoints, step = stepAt(points), runes = profile.stones || 0
  const bought = useMemo(() => [...new Set([...(profile.bought3d || []), ...has(look.curios)])], [profile.bought3d, look.curios])
  const next = nextStep(points), ahead = useMemo(() => next ? giftsBetween(step, next.step, look).slice(0, 2) : [], [step, look])     // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- the hall itself ----------
  useEffect(() => {
    let s; try { s = makeCastle(cv.current) } catch { setDead(true); return }
    stage.current = s; const el = box.current, fit = () => { const z = el.clientWidth ? el.getBoundingClientRect().width / el.clientWidth : 1; s.size(el.clientWidth * z, el.clientHeight * z) }, eyeing = new ResizeObserver(() => requestAnimationFrame(fit)); eyeing.observe(el); fit()
    window.__castle = s
    return () => { eyeing.disconnect(); s.gone(); stage.current = null }
  }, [])
  const lookKey = JSON.stringify(look)
  useEffect(() => { stage.current?.dress(look) }, [lookKey])                                            // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true)
  useEffect(() => { stage.current?.go(view, first.current); first.current = false; setItem(null); setSel(view === 'nests' ? profile.nest || null : null) }, [view])     // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.nest(profile.nest) }, [profile.nest])
  const fresh = useRef(true), away = profile.away3d || []
  useEffect(() => { stage.current?.furnish(TOWER.list.filter(t => bought.includes(t.id) && !away.includes(t.id)).map(t => t.id), fresh.current); fresh.current = false }, [bought, away.join()])     // eslint-disable-line react-hooks/exhaustive-deps
  const people = everyone.map(p => p.id + JSON.stringify(p.look3d)).join('|')
  useEffect(() => { if (view === 'gate') stage.current?.people(everyone.map(p => ({ id: p.id, look: p.look3d }))) }, [view === 'gate', people])     // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.sleep(!!asleep) }, [asleep])
  useEffect(() => { if (!stage.current) return; const got = {}; for (const g of ahead) got[g.id] = stage.current.snap(g, 200, 160).toDataURL(); setPics(got) }, [ahead])
  useEffect(() => { if (view !== 'gate') { setTags([]); return } const t = setInterval(() => setTags(stage.current?.names() || []), 120); return () => clearInterval(t) }, [view])

  const go = v => { sfx.page(); setView(v) }

  // ---------- the shop ----------
  const state = useCallback(p => bought.includes(p.id) ? 'mine' : p.step > step ? 'shut' : p.cost > runes ? 'dear' : 'can', [bought, step, runes])
  const out = p => p.kind === 'tower' ? bought.includes(p.id) && !away.includes(p.id) : has(look.curios).includes(p.id)     // with her, or standing in her hall
  useEffect(() => { stage.current?.stock(p => { const s = state(p); return [s, s === 'mine' ? out(p) ? p.kind === 'tower' ? 'in your hall' : 'with you' : 'yours' : s === 'shut' ? `${AVATAR.STEPS[p.step].toLocaleString()} pts` : `${p.cost} runes`] }) }, [state, view, look.curios, away.join()])     // eslint-disable-line react-hooks/exhaustive-deps
  const goods = useMemo(() => SHELF().flat(), []), thing = goods.find(p => p.id === item)
  const pick = id => { setItem(id); stage.current?.pickItem(id); if (id) sfx.rune() }
  const stand = (p, on) => onSave({ ...profile, bought3d: bought, away3d: on ? away.filter(x => x !== p.id) : [...new Set([...away, p.id])] })
  const take = (p, on) => { sfx.rune(); if (p.kind === 'tower') stand(p, on); else wear(p, on) }
  const wear = (p, on, more = {}) => { const kin = CURIOS.list.find(c => c.id === p.id)?.kin, others = has(look.curios).filter(x => x !== p.id && !(on && kin && CURIOS.list.find(c => c.id === x)?.kin === kin)); onSave({ ...profile, ...more, bought3d: [...new Set([...bought, p.id])], look3d: { ...look, curios: (on ? [...others, p.id] : others).join() } }) }
  const buy = p => { if (state(p) !== 'can') return; sfx.buy(); const paid = { stones: runes - p.cost }; if (p.kind === 'curio') wear(p, true, paid); else onSave({ ...profile, ...paid, bought3d: [...bought, p.id] }); pick(null); setTimeout(() => stage.current?.cheer(), 60) }

  // ---------- powers ----------
  const owed = pendingRanks(profile), rank = owed[0], choices = useMemo(() => rank ? formsAtRank(rank) : [], [rank]), now = formById(profile.equippedSkin)
  const [shelf, setShelf] = useState(null), shown = shelf ? formsAtRank(shelf) : choices, power = shown.find(f => f.id === sel)
  const topRank = rankFor(points).rank
  useEffect(() => { if (view === 'powers' && !rank && !shelf) setShelf(topRank || 1) }, [view, rank, shelf, topRank])
  useEffect(() => { if (view === 'powers') { stage.current?.orbs(shown.map(f => ({ id: f.id, color: f.trim, power: POWER(f) }))); setSel(null); stage.current?.choose(null) } }, [view, shown.map(f => f.id).join()])     // eslint-disable-line react-hooks/exhaustive-deps
  const pickPower = id => { setSel(id); stage.current?.choose(id); sfx.rune() }
  const takePower = f => {
    const b = buyState(profile, f)
    if (rank === f.rank) onSave({ ...profile, chosen: { ...(profile.chosen || {}), [rank]: f.id }, equippedSkin: f.id })
    else if (b.own) onSave({ ...profile, equippedSkin: f.id })
    else if (b.can) onSave({ ...profile, stones: runes - b.cost, bought: [...(profile.bought || []), f.id], equippedSkin: f.id })
    else return
    sfx.rankUp(); stage.current?.cheer(); setSel(null); setShelf(null); if (owed.length <= 1) setTimeout(() => setView('hall'), 900)
  }

  const saveNest = id => { onSave({ ...profile, nest: id }); sfx.rankUp(); stage.current?.nest(id); stage.current?.cheer(); setTimeout(() => setView('hall'), 1100) }
  const enter = () => { if (leaving) return; setLeaving(true); sfx.rankUp(); if (stage.current) stage.current.leave(onStart); else onStart() }
  const tap = e => { const r = cv.current.getBoundingClientRect(), id = stage.current?.hit(e.clientX - r.left, e.clientY - r.top); if (!id) { if (view === 'shop') pick(null); return } if (view === 'gate') onEnter(id); else if (view === 'shop') pick(id === item ? null : id); else if (view === 'nests') { setSel(id); stage.current.choose(id); sfx.rune() } else if (view === 'powers') pickPower(id); else stage.current.cast() }

  // ---------- the words ----------
  const [fixed, setFixed] = useState(diff !== SENSE), [name, setName] = useState(null), nest = nestById(profile.nest)
  const Ico = ({ children }) => <i className="c-ico" aria-hidden="true">{children}</i>
  const Head = ({ title, back = 'hall' }) => <div className="c-head"><button className="c-back" onClick={() => go(back)} aria-label="Back to the hall">‹</button><h1>{title}</h1></div>
  const Purse = () => <span className="c-purse"><i className="c-gem" />{plural(runes, 'rune')}</span>

  const PANEL = {
    gate: () => <>
      <h1>Who’s playing?</h1>
      <p>Every wizard keeps their own look, points, runes and tower.</p>
      <div className="c-list">{everyone.map(p => <button key={p.id} className="c-row" onClick={() => onEnter(p.id)}><b>{p.name}</b><span>{rankFor(p.totalPoints).name}, {plural(p.totalPoints, 'point')}</span></button>)}</div>
      {name == null ? <button className="c-btn" disabled={everyone.length >= 6} onClick={() => setName('')}>{everyone.length >= 6 ? 'The hall is full' : 'New wizard'}</button>
        : <form className="c-form" onSubmit={e => { e.preventDefault(); if (name.trim()) { onNew(name.trim()); setName(null) } }}><input autoFocus aria-label="Wizard name" placeholder="Wizard name" maxLength={16} value={name} onChange={e => setName(e.target.value)} /><button className="c-gold" disabled={!name.trim()}>Begin</button></form>}
      {onSample && <><h2>Trying the move</h2><p>In the live game, every child keeps their points, runes and things. These three are made up. Tap one to see it move over.</p><div className="c-chips">{onSample.names.map((n, i) => <button key={n} disabled={everyone.length >= 6} onClick={() => onSample.go(i)}>{n}</button>)}</div></>}
    </>,
    hall: () => <>
      <div className="c-who">
        <div><h1>{profile.name}</h1><span>{rankFor(points).name}</span>{now.rank > 0 && <span className="c-perk">✦ {now.perk.label}</span>}</div>
        {nest && <button className="c-crest" onClick={() => go('nests')} aria-label={`Nest: ${nest.name}`}><NestCrest nest={nest} size={58} animate={false} /><b>{nest.name.replace(' Eagles', '')}</b></button>}
      </div>
      <button className="c-gold c-enter" onClick={enter} disabled={leaving}>Enter the maze! <Ico>🗝️</Ico>
        <span className="c-in">{OPS.filter(o => ops.has(o.key)).map(o => <span key={o.key} aria-label={o.label} style={{ '--c': o.color }}><i />{o.rune}<i /></span>)}</span>
      </button>
      <section className="c-card">
        <div className="c-line"><b className="c-pts">{points.toLocaleString()} <small>{points === 1 ? 'point' : 'points'}</small></b><button className="c-pill" onClick={() => go('shop')}>🔮 <b>{runes.toLocaleString()}</b> {runes === 1 ? 'rune' : 'runes'} ›</button></div>
        {next ? <>
          <div className="c-bar"><i style={{ width: `${Math.max(2, (points - next.since) / (next.points - next.since) * 100)}%` }} /></div>
          <p className="c-togo"><b>{(next.points - points).toLocaleString()}</b> more {next.points - points === 1 ? 'point opens' : 'points open'} {ahead.length > 1 ? 'these' : 'this'}</p>
          <div className="c-next">{ahead.map(g => <figure key={g.id}>{pics[g.id] ? <img src={pics[g.id]} alt="" /> : <span />}<figcaption><b>{g.name}</b>{g.say}</figcaption></figure>)}</div>
        </> : <p className="c-togo">{rankFor(points).name}, and everything is open. ☄️</p>}
      </section>
      <div className="c-nav c-i">
        <button onClick={onLook}><Ico>🪞</Ico><b>My wizard</b><span>hair, robe, hat, staff</span></button>
        <button onClick={() => go('shop')}><Ico>🏺</Ico><b>Shop</b><span>curious things for runes</span></button>
        <button onClick={() => go('powers')} className={owed.length ? 'new' : ''}><Ico>✨</Ico><b>Powers</b><span>{owed.length ? 'pick a new one!' : now.rank ? now.title : 'first at 100 points'}</span></button>
        <button onClick={() => go('nests')}><Ico>🪶</Ico><b>Nest</b><span>{nest?.name || 'choose yours'}</span></button>
        <button onClick={onReport}><Ico>📊</Ico><b>My progress</b><span>for you and a grown-up</span></button>
        <button onClick={onSwitch || (() => go('gate'))}><Ico>↩️</Ico><b>Switch wizard</b><span>someone else’s turn</span></button>
        {onDaily && <button className="c-paper" onClick={onDaily}><Ico>📰</Ico><b>The Magician’s Daily</b><span>today’s paper is here</span></button>}
      </div>
      <h2>What shall we practice?</h2>
      <div className="c-ops">{OPS.map(o => { const on = ops.has(o.key), band = on && diff === SENSE ? senseTier(skillOf(profile, o.key), o.key).ranges[o.short]?.[1] : null; return <button key={o.key} aria-pressed={on} style={{ '--c': o.color }} onClick={() => { sfx.rune(); onToggleOp(o.key) }}><b>{o.rune}</b><span>{o.label}{band && <small>up to {band}</small>}</span>{on && <em>✓</em>}</button> })}</div>
      <h2>How brave are you?</h2>
      <div className="c-list">{DIFFS.filter(d => d.adaptive || fixed).map(d => <button key={d.key} className="c-row c-brave" aria-pressed={d.key === diff} style={{ '--c': d.color }} onClick={() => { sfx.rune(); onSetDiff(d.key) }}><Ico>{d.icon}</Ico><b>{d.label}{!d.adaptive && <em> ×{d.mult}</em>}</b><span>{d.adaptive ? 'The numbers grow with you. Best for most wizards.' : d.desc}</span></button>)}</div>
      <label className="c-check"><input type="checkbox" checked={fixed} onChange={e => setFixed(e.target.checked)} />Show fixed skill levels</label>
      <h2>In your castle</h2>
      <div className="c-list">
        <button onClick={onToggleCreatures} className="c-row c-brave c-tog" aria-pressed={creaturesOn(profile)}><Ico>{creaturesOn(profile) ? '🐉' : '🌙'}</Ico><b>{creaturesOn(profile) ? 'Creatures: on' : 'Quiet maze'}</b><span>{creaturesOn(profile) ? 'Beat one, win a rune and bonus points' : 'No creatures in the halls'}</span></button>
        <button onClick={onToggleSound} className="c-row c-brave c-tog" aria-pressed={profile.settings?.sound !== false}><Ico>{profile.settings?.sound === false || !audioReady ? '🔇' : '🔊'}</Ico><b>{profile.settings?.sound === false ? 'Sound: off' : 'Sound: on'}</b><span>{profile.settings?.sound === false ? 'Tap for sound' : audioReady ? 'Tap to mute' : 'Your device is silent. Check the mute switch'}</span></button>
        {onWords && <button onClick={onWords} className="c-row c-brave c-tog"><Ico>🗝️</Ico><b>{profile.recoveryAt ? 'Recovery words' : 'Set up recovery words'}</b><span>For a grown-up, in case the passcode is forgotten</span></button>}
      </div>
      {onAttune && <button className="c-link" onClick={onAttune}>✦ {profile.attuned ? 'Be measured again' : 'The Attunement'}</button>}
    </>,
    shop: () => { const s = thing && state(thing), on = thing && out(thing), hall = thing?.kind === 'tower', mine = goods.filter(p => bought.includes(p.id) && out(p)); return <>
      <Head title="Curiosity Shop" /><div className="c-line"><Purse /><span>{points.toLocaleString()} points</span></div>
      {thing ? <section className="c-card c-item">
        <h2 className="big">{thing.name}</h2>
        <p>{{ mine: on ? hall ? 'Yours. It stands in your hall.' : 'Yours, and with you now.' : 'Yours for good. It waits on the shelf.', shut: `This opens at ${AVATAR.STEPS[thing.step].toLocaleString()} points. Keep doing math and it will be here for ${thing.cost} runes.`, dear: `${thing.cost} runes. You have ${runes}, so ${thing.cost - runes} more to find in the mazes.`, can: thing.say ? `${thing.say}, for ${thing.cost} runes.` : `Yours for ${thing.cost} runes. It comes along into the maze.` }[s]}</p>
        {s === 'can' && <button className="c-gold" onClick={() => buy(thing)}>Buy it for {thing.cost} runes</button>}
        {s === 'mine' && <button className={on ? 'c-btn' : 'c-gold'} onClick={() => take(thing, !on)}>{on ? 'Put it back on the shelf' : hall ? 'Stand it in my hall' : 'Take it with me'}</button>}
        {(s === 'dear' || s === 'shut') && <div className="c-bar"><i style={{ width: `${Math.max(2, Math.min(1, s === 'shut' ? points / AVATAR.STEPS[thing.step] : runes / thing.cost) * 100)}%` }} /></div>}
      </section> : <p>Tap anything on the shelves to hold it. Points open the locked shelves, and runes buy what is on them.</p>}
      {mine.length > 0 && <><h2>With you now</h2>
        <div className="c-worn">{mine.map(p => <div key={p.id}><b>{p.name}</b><button onClick={() => take(p, false)} aria-label={`Put the ${p.name} back on the shelf`}>Put back</button></div>)}</div>
        <p className="c-note">Anything you put back is still yours.</p></>}
      <h2>On the shelves</h2>
      <div className="c-chips">{goods.map(p => <button key={p.id} aria-pressed={p.id === item} className={state(p)} onClick={() => pick(p.id === item ? null : p.id)}>{state(p) === 'mine' && <>{out(p) ? '★ ' : '✓ '}</>}{p.name}</button>)}</div>
    </> },
    nests: () => { const n = nestById(sel); return <>
      <Head title="The nests" /><p>Every wizard belongs to one of four nests. It changes nothing in the maze. It’s just yours, and you can change it whenever you like.</p>
      <div className="c-nav">{NESTS.map(q => <button key={q.id} aria-pressed={sel === q.id} style={{ borderColor: sel === q.id ? q.shield : undefined }} onClick={() => { setSel(q.id); stage.current?.choose(q.id); sfx.rune() }}><b>{q.name}</b><span>{q.motto}</span></button>)}</div>
      <button className="c-gold" disabled={!n} onClick={() => saveNest(n.id)}>{!n ? 'Pick a nest' : n.id === profile.nest ? `Stay with the ${n.name}` : `Join the ${n.name}`}</button>
    </> },
    powers: () => { const at = shelf || rank || 1, b = power && buyState(profile, power), free = power && rank === power.rank; return <>
      <Head title={rank && !shelf ? 'A new power!' : 'Powers'} />
      <p>{rank && !shelf ? `Your points made you ${/^[AIO]/.test(rankInfo(rank).name) ? 'an' : 'a'} ${rankInfo(rank).name}. Choose one of these to keep. The other two will cost ${runeCost(rank)} runes each.` : 'One power works at a time. Tap an orb to see what it does.'}</p>
      {!(rank && !shelf) && <div className="c-chips">{Array.from({ length: 8 }, (_, i) => i + 1).map(r => <button key={r} aria-pressed={r === at} className={r > topRank ? 'shut' : 'mine'} onClick={() => setShelf(r)}>{rankInfo(r).name}</button>)}</div>}
      <div className="c-list">{shown.map(f => { const s = buyState(profile, f); return <button key={f.id} className="c-row c-power" aria-pressed={sel === f.id} style={{ '--c': f.trim }} onClick={() => pickPower(f.id)}><b>{f.title}</b><em>{f.perk.label}</em><span>{f.perk.desc}{f.id === now.id ? ' You have this one on.' : s.own ? ' Yours.' : ''}</span></button> })}</div>
      <button className="c-gold" disabled={!power || power.id === now.id || !(free || b.own || b.can)} onClick={() => takePower(power)}>{!power ? 'Tap a power' : free ? `Become the ${power.title}` : power.id === now.id ? 'On now' : b.own ? `Use the ${power.title}` : b.can ? `Buy for ${b.cost} runes` : b.blocked === 'rank' ? `Opens at ${rankInfo(power.rank).threshold.toLocaleString()} points` : b.blocked === 'choose' ? 'First choose your free one' : `${b.short} more runes to go`}</button>
    </> },
  }

  return (
    <div className={'castle' + (leaving ? ' leaving' : '')}>
      <div className="c-stage" ref={box}>
        <canvas ref={cv} onPointerUp={tap} aria-label="The castle hall" />
        {dead && <p className="c-dead">This browser can’t draw in 3D, so the hall can’t show here. The buttons still work.</p>}
        {view === 'hall' && <button className="c-switch" onClick={onSwitch || (() => go('gate'))}>↩ Switch wizard</button>}
        {view === 'gate' && tags.map(t => <button key={t.id} className="c-tag" style={{ left: t.x, top: t.y, maxWidth: t.most }} onClick={() => onEnter(t.id)}>{everyone.find(p => p.id === t.id)?.name}</button>)}
      </div>
      <div className="c-panel scroll" key={view + (view === 'powers' ? rank + '-' + shelf : '')}>{PANEL[view]()}</div>
      <div className="c-flash" />
    </div>
  )
}
