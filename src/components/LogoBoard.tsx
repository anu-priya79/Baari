// A board of logo variations: each on light and dark, animated, plus app-icon and favicon sizes
// so you can judge how they hold up small.

import { useState } from 'react'
import { LOGO_VARIANTS, PURPLE } from './LogoVariants'

const LIGHT_FG = '#1e1626'
const DARK_FG = '#f6f1ea'

export function LogoBoard() {
  const [animate, setAnimate] = useState(true)
  return (
    <div className="logo-board">
      <div className="logo-board-head">
        <div>
          <div className="logo-board-title">Logo variations</div>
          <div className="logo-board-sub">Dots are the queue. The magenta dot is whose turn it is.</div>
        </div>
        <label className="lab-toggle">
          <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
          Animate
        </label>
      </div>
      <div className="logo-grid">
        {LOGO_VARIANTS.map(({ id, name, note, C }) => (
          <div key={id} className="logo-card">
            <div className="logo-tiles">
              <div className="logo-tile logo-tile--light"><C size={112} fg={LIGHT_FG} animate={animate} /></div>
              <div className="logo-tile logo-tile--dark"><C size={112} fg={DARK_FG} animate={animate} /></div>
            </div>
            <div className="logo-small">
              <div className="logo-appicon" title="App icon"><C size={44} fg={DARK_FG} animate={false} /></div>
              <div className="logo-appicon logo-appicon--light" title="App icon, light"><C size={44} fg={PURPLE} animate={false} /></div>
              <div className="logo-fav" title="Favicon size"><C size={18} fg={LIGHT_FG} animate={false} /></div>
              <div className="logo-meta">
                <div className="logo-name">{name}</div>
                <div className="logo-note">{note}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
