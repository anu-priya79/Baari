// Version A: one big energy fader, like turning music up on a mixer.
// Up = livelier. The words beside it are the scale; the ones guest songs may fall in are marked.
// Sound plays while you drag and fades out shortly after you let go.

import { useRef } from 'react'
import { motion } from 'framer-motion'
import { synth } from '../audio'
import { band, energyRange } from '../room'
import type { Room } from '../room'

const WORDS = ['calm', 'mellow', 'medium', 'upbeat', 'lively'] // bottom → top
const cap = (w: string) => w[0].toUpperCase() + w.slice(1)

export function EnergyFader({ room, sound, onChange }: { room: Room; sound: boolean; onChange: (energy: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const stopTimer = useRef<number | null>(null)
  const lastBand = useRef(band(room.energy))

  const set = (clientY: number) => {
    const box = track.current!.getBoundingClientRect()
    const v = Math.min(1, Math.max(0, 1 - (clientY - box.top) / box.height))
    const b = band(v)
    if (b !== lastBand.current) navigator.vibrate?.(8) // a small tick each time you pass a word
    lastBand.current = b
    onChange(v)
    synth.setVibe(v, room.era)
  }
  const down = (e: React.PointerEvent) => {
    track.current!.setPointerCapture(e.pointerId)
    if (stopTimer.current) clearTimeout(stopTimer.current)
    set(e.clientY)
    if (sound) synth.start(0.2)
  }
  const up = () => {
    stopTimer.current = window.setTimeout(() => synth.stop(1), 1600)
  }
  const jump = (i: number) => {
    const v = (i + 0.5) / WORDS.length
    onChange(v)
    synth.setVibe(v, room.era)
    if (sound) {
      if (stopTimer.current) clearTimeout(stopTimer.current)
      synth.start(0.2)
      up()
    }
  }

  const [lo, hi] = energyRange(room)
  const now = band(room.energy)
  const fits = (i: number) => {
    const c = (i + 0.5) / WORDS.length
    return c >= lo - 0.1 && c <= hi + 0.1
  }

  return (
    <div className="fader">
      <div
        ref={track}
        className="fader-track"
        onPointerDown={down}
        onPointerMove={(e) => e.buttons && set(e.clientY)}
        onPointerUp={up}
        onPointerCancel={up}
        role="slider"
        aria-label="Energy"
        aria-valuetext={now}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(room.energy * 100)}
      >
        <div className="fader-range" style={{ bottom: `${lo * 100}%`, top: `${(1 - hi) * 100}%` }} />
        <div className="fader-fill" style={{ height: `${room.energy * 100}%` }} />
        <div className="fader-knob" style={{ bottom: `${room.energy * 100}%` }} />
      </div>
      <div className="fader-scale">
        {WORDS.map((_, i) => i).reverse().map((i) => (
          <button
            key={i}
            className={`fader-word ${WORDS[i] === now ? 'is-now' : fits(i) ? 'is-fit' : ''}`}
            onClick={() => jump(i)}
          >
            <motion.span layout="position">{cap(WORDS[i])}</motion.span>
          </button>
        ))}
      </div>
    </div>
  )
}
