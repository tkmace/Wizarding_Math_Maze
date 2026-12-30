// How the game fits a screen.
//
// Everything here was sized for a tablet held in two hands, which left a small
// island in the middle of a Windows monitor and ran off the bottom of a small
// laptop. Two things fix that, and both live in this file:
//
//   --z   how much bigger cards, words and buttons are drawn. Exactly 1 on
//         phones, tablets and laptops — nothing changes there — and up to 2 on
//         a big monitor. The same rule the other arcade games use (their
//         shared/fit.css), so that all five feel the same size.
//   side  whether the movement pad stands beside the maze instead of under it.

export function scale(w = window.innerWidth, h = window.innerHeight) {
  const z = Math.min(2, w / 1366, h / 760)
  return z < 1.08 ? 1 : Math.round(z * 100) / 100
}

/**
 * With a mouse there is no thumb to reach for, so the pad gives its room to the
 * maze. A short, wide screen (a phone on its side, a zoomed-in laptop) needs
 * that room whatever the pointer. A tablet keeps the pad under both thumbs.
 */
export function beside(w = window.innerWidth, h = window.innerHeight) {
  const mouse = !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  return w >= 620 && w > h * 1.15 && (mouse || h < 560)
}

/** Device pixels per CSS pixel for a canvas that sits on a card. */
export const sharp = () => Math.min(2.5, Math.min(2, window.devicePixelRatio || 1) * scale())

export function watchScreen() {
  const set = () => document.documentElement.style.setProperty('--z', scale())
  set()
  window.addEventListener('resize', set)
}
