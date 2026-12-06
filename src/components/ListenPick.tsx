// Version B: choose by ear. Tap to listen, then nudge it calmer or livelier until it feels right.
// No slider, no scale to read. The LED board shows the energy, but only moves while music plays.

import { useEffect, useState } from 'react'
import { synth } from '../audio'
import { band } from '../room'
import type { Room } from '../room'
import { DotArt } from './DotArt'

const STEP = 0.1

export function ListenPick({ room, sound, onChange }: { room: Room; sound: boolean; onChange: (energy: number) => void }) {
  const [playing, setPlaying] = useState(false)

  useEffect(() => () => synth.stop(0.4), [])

  const play = (energy = room.energy) => {
    synth.setVibe(energy, room.era)
    if (sound) {
      synth.start(0.3)
      setPlaying(true)
    }
  }
  const toggle = () => {
    if (playing) {
      synth.stop(0.5)
      setPlaying(false)
    } else play()
  }
  const nudge = (d: number) => {
    const v = Math.min(1, Math.max(0, Math.round((room.energy + d) * 10) / 10))
    onChange(v)
    play(v) // you always hear the change
  }

  return (
    <div className="listen">
      <button className="listen-card" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
        <DotArt energy={room.energy} discovery={0} seed="vibe" pitch={12} maxHeight={0.8} animate={playing} />
        <span className={`listen-play ${playing ? 'is-playing' : ''}`}>
          {playing ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" /></svg>
          )}
        </span>
      </button>

      <div className="listen-word">{band(room.energy)}</div>
      <div className="listen-hint">{sound ? (playing ? 'Does this feel right for your room?' : 'Tap to listen') : 'Sound is off in the lab panel'}</div>

      <div className="listen-nudge">
        <button className="nudge" onClick={() => nudge(-STEP)} disabled={room.energy <= 0}>
          <span aria-hidden>−</span> Calmer
        </button>
        <button className="nudge" onClick={() => nudge(STEP)} disabled={room.energy >= 1}>
          Livelier <span aria-hidden>+</span>
        </button>
      </div>
    </div>
  )
}
