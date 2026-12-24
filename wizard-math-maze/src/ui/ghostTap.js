// --- A tap must finish where it began -------------------------------------------
//
// The arrow pad acts when a finger goes DOWN, because walking has to feel
// immediate. So a door can open while the finger is still on the glass, and when
// it lifts, Safari on an iPhone sends the click to whatever is under it by then.
// On a phone held upright that is the 8 or the 0 on the keypad: she typed 12 and
// was marked wrong for 812.
//
// The keypad is only where it was noticed. Anything that appears under a finger
// has the same hole, and some of what appears here spends runes. So the rule is
// kept once, for the whole app, before any button hears about the click.

/** A click this long after the finger lifted has nothing to do with it. */
const LATE_MS = 700

export function stopGhostTaps(win = window) {
  let began = null, lifted = -Infinity
  // What she pressed ON, kept as it was at the time: the thing itself may be
  // gone from the page by the time the finger lifts.
  win.addEventListener('pointerdown', e => { began = e.pointerType === 'mouse' ? null : e.composedPath() }, true)
  for (const end of ['pointerup', 'pointercancel', 'touchend']) {
    win.addEventListener(end, () => { lifted = performance.now() }, true)
  }
  win.addEventListener('click', e => {
    // No finger, or `detail` 0: a keyboard or a screen reader pressed it.
    if (!began || !e.detail || performance.now() - lifted > LATE_MS) return
    const on = e.target.closest?.('button,a,label,[role=button]') || e.target
    // A label passes its click on to the box it belongs to.
    const box = e.target.labels && [...e.target.labels].some(l => began.includes(l))
    if (box || began.includes(on) || began.includes(e.target)) return
    e.preventDefault()
    e.stopImmediatePropagation()
  }, true)
}
