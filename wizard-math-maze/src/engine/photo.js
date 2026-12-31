/* global THREE, AVATAR */
// A still picture of a 3D wizard, for the places that show many of them or show them small.
import { studio } from './gifts.js'

/** Can this device draw the 3D castle? `wmm.flat` keeps the flat one, for a tablet that struggles (and for its tests). */
export const can3d = (() => {
  try {
    if (typeof AVATAR === 'undefined' || localStorage.getItem('wmm.flat')) return false
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return true
  } catch { return false }
})()

const SHOT = { head: { y: 2, half: 0.92, a: 0.3 }, whole: { y: 1.5, half: 1.9, a: 0.35 } }, done = new Map()
let snap, gl, rest
export function photo(look, kind = 'head', px = 240) {
  const key = kind + px + JSON.stringify(look); if (done.has(key)) return done.get(key)
  if (!snap) { gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); snap = studio(gl) }
  clearTimeout(rest); rest = setTimeout(() => { gl.dispose(); gl.forceContextLoss?.(); snap = gl = null }, 4000)     // a tablet allows only a few of these at once
  const url = snap({ ...SHOT[kind], make: () => AVATAR.make(look) }, px, px).toDataURL()
  if (done.size > 40) done.delete(done.keys().next().value); done.set(key, url); return url
}
