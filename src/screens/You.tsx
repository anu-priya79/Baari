// You: the host's own account, as opposed to a room's settings.
// Account, connected music, rooms, notifications, help. Visited rarely, so kept plain.

import { useState } from 'react'
import { useStore } from '../store'
import { useToast } from '../components/ui'
import { SOURCES } from './Music'
import type { MusicSource } from '../room'

export function You() {
  const { room, update, go } = useStore()
  const [toast, say] = useToast()
  const [busy, setBusy] = useState<MusicSource | null>(null)
  const [buzz, setBuzz] = useState<'quiet' | 'every'>('quiet')

  const toggleSource = (id: MusicSource) => {
    if (room.music.includes(id)) return update({ music: room.music.filter((m) => m !== id) })
    setBusy(id)
    setTimeout(() => {
      update({ music: [...room.music, id] })
      setBusy(null)
    }, 900)
  }

  return (
    <div className="pad scroll you">
      <div className="settings-top">
        <button className="icon-btn icon-btn--light" onClick={() => go('home')} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <h2 className="settings-title">Profile</h2>
      </div>

      <div className="you-card">
        <span className="you-avatar">A</span>
        <span className="set-row-text">
          {/* sample account for the prototype: a made-up name and an example.com address */}
          <span className="mix-card-name">Asha Mehta</span>
          <span className="set-row-sub">asha.mehta@example.com</span>
        </span>
      </div>

      <section className="home-sec">
        <h3 className="home-h">Your rooms</h3>
        <button className="set-row" onClick={() => go('home')}>
          <span className="set-row-text">
            <span>{room.name || 'Your room'}</span>
            <span className="set-row-sub">{room.open ? <span className="home-live">● Live now</span> : 'Closed'}</span>
          </span>
          <span className="turn-more">›</span>
        </button>
      </section>

      <section className="home-sec">
        <h3 className="home-h">Connected music</h3>
        {SOURCES.map((s) => {
          const on = room.music.includes(s.id)
          return (
            <button key={s.id} className="set-row" onClick={() => toggleSource(s.id)} disabled={busy === s.id}>
              <span className="set-row-text">
                <span>{s.name}</span>
                {on && <span className="set-row-sub">{s.found} playlists</span>}
              </span>
              <span className={on ? 'set-row-on' : 'set-row-act'}>{busy === s.id ? 'Connecting…' : on ? 'Connected ✓' : 'Connect'}</span>
            </button>
          )
        })}
      </section>

      <section className="home-sec">
        <h3 className="home-h">Notifications</h3>
        <div className="set-row">
          <span className="set-row-text">
            <span>Songs asking you</span>
            <span className="set-row-sub">{buzz === 'quiet' ? 'One buzz, then a quiet count' : 'Buzz for every request'}</span>
          </span>
          <span className="set-steps">
            <button className={buzz === 'quiet' ? 'is-on' : ''} onClick={() => setBuzz('quiet')}>Quiet</button>
            <button className={buzz === 'every' ? 'is-on' : ''} onClick={() => setBuzz('every')}>Every</button>
          </span>
        </div>
      </section>

      <section className="home-sec">
        <h3 className="home-h">Help</h3>
        <button className="set-row" onClick={() => say('Help is outside this prototype')}>
          <span className="set-row-text"><span>How baari works</span></span>
          <span className="turn-more">›</span>
        </button>
        <button className="set-row" onClick={() => say('Help is outside this prototype')}>
          <span className="set-row-text"><span>Connect a speaker</span></span>
          <span className="turn-more">›</span>
        </button>
      </section>

      <button className="home-close" style={{ marginTop: 20 }} onClick={() => say('Signing out is outside this prototype')}>Sign out</button>
      {toast}
    </div>
  )
}
