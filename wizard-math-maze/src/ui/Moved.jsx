import Portrait from './Portrait.jsx'
import Photo from './Photo.jsx'
import { formById } from '../game/skins.js'

const s = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`

/** Shown once, the first time a child who already plays comes into the 3D castle: this was you, this is you now, and it is all still here. */
export default function Moved({ profile, onSeen, onChange }) {
  const m = profile.moved3d, all = [s(m.points, 'point'), s(m.runes, 'rune'), ...(m.things ? [s(m.things, 'thing') + ' from the shop'] : [])]
  return (
    <div className="castle c-moved" role="dialog" aria-label="Your castle is new">
      <div className="c-panel">
        <h1>Your castle is in 3D now!</h1>
        <div className="c-was">
          <figure><Portrait flat profile={profile} form={formById(profile.equippedSkin)} size={150} animate={false} /><figcaption>before</figcaption></figure>
          <i aria-hidden="true">›</i>
          <figure><Photo look={profile.look3d} kind="whole" size={190} label={`${profile.name} in 3D`} /><figcaption>{profile.name} now</figcaption></figure>
        </div>
        <p>Everything you earned came with you: {all.slice(0, -1).join(', ')} and {all[all.length - 1]}.{m.hat ? ` Hats are free now, so the ${m.hat} runes for your witch’s hat are back in your purse.` : ''}</p>
        <button className="c-gold" onClick={onSeen}>Look around</button>
        <button className="c-btn" onClick={onChange}>Change my wizard</button>
      </div>
    </div>
  )
}
