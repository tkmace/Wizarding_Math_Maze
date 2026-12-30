import { sharp } from './fit.js'
import { useEffect, useRef, useState } from 'react'
import { drawCreature } from '../engine/creatureSprite.js'
import { duelIsTimed, sneakOffer } from '../game/encounters.js'
import { C, sans, serif, btn } from './theme.js'
import SpellDuel from './SpellDuel.jsx'
import RuneCatch from './RuneCatch.jsx'

/**
 * Frames a wandering encounter: who has turned up, then the game itself.
 *
 * There are always three ways out, and the middle one is the only one that
 * costs anything:
 *
 *   Play it      — the encounter proper.
 *   Slip past    — free at novice and free in the Invisibility Cloak, a few
 *                  runes otherwise. Forfeits the reward and carries on.
 *   Back away    — always free, always offered. She goes back the square she
 *                  came from and the creature holds this one for a few steps.
 *
 * The last one is not negotiable. An encounter interrupts without being asked
 * for, so there has to be a way out that is not a loss and not a purchase: a
 * child who does not fancy it right now must be able to decline, whatever is
 * in her pocket. The price on "slip past" is a price on CONVENIENCE — on going
 * forward rather than back — and never a toll on being allowed to say no.
 */
export default function Encounter({ kind, creature, ops, diff, profile, form, appearance, onDone }) {
  const [phase, setPhase] = useState('intro')
  // Which duel she is about to play, said out loud on the card. When the clock
  // eventually starts running this line is what changes — so the card that
  // introduces every encounter is also the one that announces it, and there is
  // no separate moment to miss.
  const timed = kind === 'duel' && duelIsTimed(diff, profile, ops)
  const slip = sneakOffer(diff, profile, ops)

  if (phase === 'intro') {
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 80, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 14,
        background: 'rgba(4,3,18,.9)', backdropFilter: 'blur(6px)',
      }}>
        <div className="appear scroll card" style={{
          width: '100%', maxWidth: 380, textAlign: 'center',
          background: C.panel, border: `3px solid ${creature.accent}`,
          borderRadius: 24, padding: '20px 18px',
          boxShadow: `0 0 44px ${creature.accent}44`,
        }}>
          <div style={{ fontFamily: serif, fontSize: 14, letterSpacing: 2, color: creature.accent, fontWeight: 900 }}>
            SOMETHING BLOCKS THE WAY
          </div>
          <CreaturePreview creature={creature} size={window.innerHeight < 560 ? 90 : 150} />
          <div style={{ color: '#fff', fontWeight: 900, fontSize: 25, fontFamily: sans }}>{creature.name}</div>
          {/* No "easier than the doors" here. The questions ARE gentler, but
              saying so out loud turns a fight into a consolation prize. */}
          <p style={{ color: C.dim, fontSize: 13.5, lineHeight: 1.6, margin: '6px 0 16px' }}>
            {creature.taunt}
            <br />
            <span style={{ color: C.faint, fontSize: 12 }}>
              {kind !== 'duel'
                ? 'Catch the runes before they scatter.'
                : timed
                  ? 'Break its spell before it finishes casting.'
                  : "Break its spell. No rush — it waits while you think."}
            </span>
          </p>
          <button className="bh" onClick={() => setPhase('game')}
            style={btn('gold', { width: '100%', fontSize: 17, minHeight: 54 })}>
            {kind === 'duel' ? 'Raise your wand! ⚡' : 'Catch the runes! 🔮'}
          </button>
          <button className="bh" disabled={!slip.can}
            onClick={() => slip.can && onDone({ outcome: 'fled', earned: 0, answers: [], cost: slip.cost })}
            style={btn('ghost', {
              width: '100%', marginTop: 9, fontSize: 13,
              opacity: slip.can ? 1 : 0.45, cursor: slip.can ? 'pointer' : 'default',
            })}>
            {slip.cloaked
              ? 'Slip past, unseen 🧥'
              : slip.free
                ? 'Slip past'
                : `Slip past  🔮${slip.cost}`}
          </button>
          {/* Why it costs, said once on the card rather than in a tip nobody
              reads. Only when there is something to explain. */}
          {!slip.free && (
            <div style={{ color: C.faint, fontSize: 11.5, marginTop: 5 }}>
              {slip.can
                ? 'It is watching closely at this level.'
                : `${slip.short} more rune${slip.short === 1 ? '' : 's'} to slip by`}
            </div>
          )}
          <button className="bh" onClick={() => onDone({ outcome: 'backed', earned: 0, answers: [] })}
            style={btn('ghost', { width: '100%', marginTop: 7, fontSize: 13 })}>
            Back away ↩
          </button>
        </div>
      </div>
    )
  }

  const Game = kind === 'duel' ? SpellDuel : RuneCatch
  return <Game creature={creature} ops={ops} diff={diff} profile={profile} form={form} appearance={appearance} onDone={onDone} />
}

function CreaturePreview({ creature, size }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = sharp()
    cv.width = size * dpr; cv.height = size * dpr
    let raf
    const frame = t => {
      const ctx = cv.getContext('2d')
      ctx.clearRect(0, 0, cv.width, cv.height)
      drawCreature(ctx, { x: cv.width / 2, y: cv.height * 0.92, h: cv.height * 0.8, creature, t })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [creature, size])
  return <canvas ref={ref} style={{ width: size, height: size, display: 'block', margin: '4px auto 0' }} />
}
