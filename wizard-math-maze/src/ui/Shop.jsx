import { useState } from 'react'
import {
  TRINKETS, buyTrinketState, ownsTrinket, ownedVariants, missingVariants,
  rollVariant, variantCost,
} from '../game/trinkets.js'
import { formById } from '../game/skins.js'
import { C, sans, serif, btn } from './theme.js'
import { Sheet } from './Wardrobe.jsx'
import Portrait from './Portrait.jsx'

/**
 * The Curiosity Shop — the other end of the rune ladder.
 *
 * A robe she passed over costs twenty rune stones at the very cheapest and
 * seven hundred at the top, which is weeks of saving. That left a child who
 * picks up a stone with nothing to feel about it. These cost eight to sixty, so
 * the first one arrives on the same day she learns what a rune is.
 *
 * Every card shows HER, wearing the thing, rather than an icon of it. That is
 * the entire sales pitch and it costs nothing to make — the portrait renderer
 * already draws whatever is passed to it, so the preview is the real article
 * and not a promise about one.
 */
// Where the camera points for each curio — `cardFrame` in game/trinkets.js,
// beside the curio it belongs to. It used to be a table here, which meant the
// shop knew where a pendant sits and the castle did not; the cauldron needs
// both to agree.
export default function Shop({ profile, onBuy, onWear, onClose, from = 'wardrobe' }) {
  const runes = profile.stones || 0
  const worn = profile.wearing || []
  const form = formById(profile.equippedSkin)
  const owned = TRINKETS.filter(t => ownsTrinket(profile, t.id))
  const [pending, setPending] = useState(null)      // id awaiting confirmation

  return (
    <Sheet
      title="The Curiosity Shop"
      subtitle={`${owned.length} of ${TRINKETS.length} curios · 🔮 ${runes} rune${runes === 1 ? '' : 's'}`}
      onClose={onClose}
      closeLabel={from === 'hub' ? 'Back to the Castle 🏰' : 'Back to the Wardrobe 🧥'}
    >
      <div className="pairs" style={{ display: 'grid', gap: 10 }}>
        {TRINKETS.map(tr => {
          const b = buyTrinketState(profile, tr)
          const has = !!b.own
          const on = worn.includes(tr.id)
          const asking = pending === tr.id
          // A collectible shows its kinds: the ones she has, wearable; the ones
          // she has not, as silhouettes to fill in. The preview wears whichever
          // she owns, falling back to the first kind so the card is never a
          // picture of nothing.
          const kinds = tr.variants || null
          const got = kinds ? ownedVariants(profile, tr.id) : []
          const left = kinds ? missingVariants(profile, tr.id) : []
          const shownId = kinds
            ? `${tr.id}:${worn.map(w => w.split(':')) .find(([b]) => b === tr.id)?.[1] || got[0] || kinds[0].key}`
            : tr.id
          return (
            <div key={tr.id} style={{
              display: 'flex', gap: 11, alignItems: 'center',
              padding: 8, borderRadius: 15,
              border: `2px solid ${on ? C.gold : has ? C.lineHi : C.line}`,
              background: on ? `${C.gold}14` : C.panelHi,
              opacity: has || b.can ? 1 : 0.72,
            }}>
              {/* Her, wearing it. Still, not animated: six breathing canvases
                  on a phone is a lot of work for a detail this size. */}
              <Portrait
                // Lent for the picture. `wornTrinkets` only draws what she
                // owns — quite right everywhere else, and exactly wrong in a
                // shop, where it left six identical thumbnails of a girl
                // wearing nothing she was being offered.
                profile={{ ...profile, trinkets: [shownId], wearing: [shownId] }}
                form={form} size={84} animate={false}
                rFrac={tr.cardFrame?.rFrac} cyFrac={tr.cardFrame?.cyFrac}
                style={{ borderRadius: 12, flex: '0 0 auto' }}
              />

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: serif, fontSize: 15, fontWeight: 900, color: has ? '#fff' : C.dim }}>
                  {tr.emoji} {tr.name}
                  {kinds && (
                    <span style={{ color: got.length === kinds.length ? C.good : C.faint, fontSize: 11, fontWeight: 800, marginLeft: 7 }}>
                      {got.length} of {kinds.length}
                    </span>
                  )}
                </div>
                <div style={{ color: C.faint, fontSize: 11, fontStyle: 'italic', lineHeight: 1.35, marginTop: 1 }}>
                  {tr.blurb}
                </div>

                {kinds ? (
                  <>
                    {/* The collection. An owned kind can be worn; a missing one
                        is a greyed name rather than a blank, because knowing
                        what is still out there is most of why you collect. */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                      {kinds.map(v => {
                        const vid = `${tr.id}:${v.key}`
                        const owns = got.includes(v.key)
                        const onNow = worn.includes(vid)
                        return (
                          <button key={v.key} className="bh"
                            onClick={owns ? () => onWear(vid, !onNow) : undefined}
                            disabled={!owns}
                            style={{
                              padding: '4px 9px', borderRadius: 9,
                              border: `1.5px solid ${onNow ? C.gold : owns ? C.lineHi : C.line}`,
                              background: onNow ? `${C.gold}26` : 'transparent',
                              color: onNow ? C.gold : owns ? C.dim : C.faint,
                              fontFamily: sans, fontWeight: 900, fontSize: 10.5,
                              cursor: owns ? 'pointer' : 'default',
                              opacity: owns ? 1 : 0.55,
                            }}>
                            {onNow ? '✦ ' : ''}{owns ? v.name : `${v.name} ?`}
                          </button>
                        )
                      })}
                    </div>
                    {asking ? (
                      <div style={{ marginTop: 7 }}>
                        <div style={{ color: C.dim, fontSize: 11, fontWeight: 800, marginBottom: 5 }}>
                          Choose one, or let the castle send one for less:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {left.map(k => {
                            const v = kinds.find(x => x.key === k)
                            return (
                              <button key={k} className="bh"
                                onClick={() => { setPending(null); onBuy(`${tr.id}:${k}`) }}
                                style={btn('ghost', { padding: '5px 10px', fontSize: 11, minHeight: 0 })}>
                                {v.name} 🔮{variantCost(tr, true)}
                              </button>
                            )
                          })}
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <button className="bh"
                            onClick={() => {
                              const k = rollVariant(profile, tr.id)
                              setPending(null)
                              if (k) onBuy(`${tr.id}:${k}`, { rolled: true })
                            }}
                            disabled={runes < variantCost(tr, false)}
                            style={btn('gold', {
                              padding: '5px 12px', fontSize: 11, minHeight: 0, flex: 1,
                              opacity: runes < variantCost(tr, false) ? 0.5 : 1,
                            })}>
                            Surprise me — 🔮{variantCost(tr, false)}
                          </button>
                          <button className="bh" onClick={() => setPending(null)}
                            style={btn('ghost', { padding: '5px 12px', fontSize: 11, minHeight: 0 })}>
                            Not yet
                          </button>
                        </div>
                        <div style={{ color: C.faint, fontSize: 10, marginTop: 5, lineHeight: 1.5 }}>
                          The castle never sends one you already have.
                        </div>
                      </div>
                    ) : b.complete ? (
                      <div style={{ color: C.good, fontSize: 11, fontWeight: 900, marginTop: 7 }}>
                        ✦ All {kinds.length} collected
                      </div>
                    ) : b.can ? (
                      <button className="bh" onClick={() => setPending(tr.id)} style={{
                        marginTop: 7, padding: '5px 14px', borderRadius: 10,
                        border: `1.5px solid ${C.teal}`, background: `${C.teal}22`, color: C.teal,
                        fontFamily: serif, fontWeight: 900, fontSize: 12, letterSpacing: 0.5,
                        cursor: 'pointer',
                      }}>{got.length ? 'CALL ANOTHER' : 'CALL ONE'} 🔮{variantCost(tr, false)}+</button>
                    ) : (
                      <div style={{ marginTop: 7 }}>
                        <span style={{ color: C.teal, fontSize: 12, fontWeight: 900 }}>🔮 {b.cost}</span>
                        <span style={{ color: C.faint, fontSize: 10.5, marginLeft: 7 }}>
                          save {b.short} more
                        </span>
                      </div>
                    )}
                  </>
                ) : has ? (
                  <button className="bh" onClick={() => onWear(tr.id, !on)} style={{
                    marginTop: 6, padding: '5px 12px', borderRadius: 10,
                    border: `1.5px solid ${on ? C.gold : C.lineHi}`,
                    background: on ? `${C.gold}26` : 'transparent',
                    color: on ? C.gold : C.dim,
                    fontFamily: sans, fontWeight: 900, fontSize: 11, letterSpacing: 0.5,
                    cursor: 'pointer',
                  }}>{on ? '✦ WEARING' : 'WEAR IT'}</button>
                ) : asking ? (
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <button className="bh" onClick={() => { setPending(null); onBuy(tr.id) }}
                      style={btn('gold', { padding: '5px 12px', fontSize: 11, minHeight: 0, flex: 1 })}>
                      Yes — 🔮{b.cost}
                    </button>
                    <button className="bh" onClick={() => setPending(null)}
                      style={btn('ghost', { padding: '5px 12px', fontSize: 11, minHeight: 0 })}>
                      Not yet
                    </button>
                  </div>
                ) : b.can ? (
                  <button className="bh" onClick={() => setPending(tr.id)} style={{
                    marginTop: 6, padding: '5px 14px', borderRadius: 10,
                    border: `1.5px solid ${C.teal}`, background: `${C.teal}22`, color: C.teal,
                    fontFamily: serif, fontWeight: 900, fontSize: 12, letterSpacing: 0.5,
                    cursor: 'pointer',
                  }}>BUY 🔮{tr.cost}</button>
                ) : b.blocked === 'locked' ? (
                  // Not for sale yet. Said as a fact about the curio rather
                  // than about her — "the case stays shut" and not "you have
                  // not earned enough" — and with the number, because a locked
                  // thing with no stated condition is just a thing that might
                  // never open.
                  <div style={{ marginTop: 6 }}>
                    <span style={{ color: C.gold, fontSize: 11.5, fontWeight: 900 }}>
                      🔒 The case stays shut
                    </span>
                    <div style={{ color: C.faint, fontSize: 10.5, marginTop: 3, lineHeight: 1.5 }}>
                      It opens at {b.needPoints.toLocaleString()} points earned —
                      {' '}{b.short.toLocaleString()} to go.
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: 6 }}>
                    <span style={{ color: C.teal, fontSize: 12, fontWeight: 900 }}>🔮 {tr.cost}</span>
                    <span style={{ color: C.faint, fontSize: 10.5, marginLeft: 7 }}>
                      save {b.short} more
                    </span>
                  </div>
                )}
              </div>
            </div>
          )
        })}

        <p style={{ color: C.faint, fontSize: 10.5, lineHeight: 1.6, margin: '2px 2px 0' }}>
          Curios are yours for good once bought, and you can wear as many at once
          as you like — each one has its own place. Most of them are simply
          yours to look at; the few that do anything change how a maze is
          walked, never how hard a question is or what it is worth.
        </p>
      </div>
    </Sheet>
  )
}
