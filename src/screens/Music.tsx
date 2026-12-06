// After sign-in: optionally bring playlists from a music account. baari's own library always works,
// so this is a choice, never a wall. Also reachable later from the room home (Music row).

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import type { MusicSource } from '../room'
import { Button, TopBar } from '../components/ui'

/** Set by the room home so "Done" goes back there instead of on through onboarding. */
export const musicReturn = { home: false }

export const SOURCES: { id: MusicSource; name: string; found: number }[] = [
  { id: 'youtube', name: 'YouTube Music', found: 6 },
  { id: 'spotify', name: 'Spotify', found: 4 },
]

export function Music() {
  const { room, update, next, go } = useStore()
  const [busy, setBusy] = useState<MusicSource | null>(null)

  const toggle = (id: MusicSource) => {
    if (room.music.includes(id)) return update({ music: room.music.filter((m) => m !== id) })
    // simulated sign-in with the music service
    setBusy(id)
    setTimeout(() => {
      update({ music: [...room.music, id] })
      setBusy(null)
    }, 900)
  }

  const done = () => {
    if (musicReturn.home) {
      musicReturn.home = false
      go('home')
    } else next()
  }

  return (
    <div className="pad">
      <TopBar />
      <h2 className="title">Bring your playlists?</h2>
      <p className="sub">baari has its own library. Connect an account to add playlists you already have.</p>

      <div className="options">
        {SOURCES.map((s) => {
          const on = room.music.includes(s.id)
          return (
            <motion.button key={s.id} whileTap={{ scale: 0.98 }} className={`source ${on ? 'is-on' : ''}`} onClick={() => toggle(s.id)} disabled={busy === s.id}>
              <span className="source-text">
                <span className="source-name">{s.name}</span>
                {on && <span className="source-found">{s.found} playlists · mixed in when they fit</span>}
              </span>
              <span className="source-state">{busy === s.id ? 'Connecting…' : on ? 'Connected ✓' : 'Connect'}</span>
            </motion.button>
          )
        })}
      </div>

      <div className="grow" />
      <p className="micro" style={{ textAlign: 'center', marginBottom: 12 }}>You can change this anytime from your room.</p>
      <Button onClick={done}>{room.music.length || musicReturn.home ? 'Done' : 'Continue'}</Button>
    </div>
  )
}
