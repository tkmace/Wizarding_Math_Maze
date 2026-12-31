import { useMemo } from 'react'
import { photo } from '../engine/photo.js'

/** A 3D wizard as a still picture. */
export default function Photo({ look, kind = 'head', size = 120, label, style }) {
  const key = JSON.stringify(look), src = useMemo(() => { try { return photo(look, kind, Math.min(520, Math.round(size * 2))) } catch { return null } }, [key, kind, size])     // eslint-disable-line react-hooks/exhaustive-deps
  return src ? <img src={src} alt={label || ''} style={{ width: size, height: size, display: 'block', objectFit: 'contain', ...style }} /> : <span style={{ width: size, height: size, display: 'block', ...style }} />
}
