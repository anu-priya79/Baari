// Drag across the pad to set the vibe. Horizontal: calm → lively. Vertical: retro (bottom) → latest (top).
// The synth plays while dragging so the host hears the vibe change.

import { useRef } from 'react'
import { synth } from '../audio'
import { RANGE } from '../room'
import { vibeColors } from './RoomArt'

interface Props {
  energy: number
  discovery: number
  onChange: (energy: number, discovery: number) => void
  sound: boolean
}

export function XYPad({ energy, discovery, onChange, sound }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const stopTimer = useRef<number | null>(null)
  const lastEdge = useRef(false)

  const set = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    const y = Math.min(1, Math.max(0, 1 - (e.clientY - box.top) / box.height))
    const edge = x === 0 || x === 1 || y === 0 || y === 1
    if (edge && !lastEdge.current) navigator.vibrate?.(12)
    lastEdge.current = edge
    onChange(x, y)
    synth.setVibe(x, y)
  }

  const down = (e: React.PointerEvent) => {
    ref.current!.setPointerCapture(e.pointerId)
    if (stopTimer.current) clearTimeout(stopTimer.current)
    set(e)
    if (sound) synth.start()
  }
  const up = () => {
    stopTimer.current = window.setTimeout(() => synth.stop(1.2), 1800)
  }

  const col = vibeColors(energy)
  const lo = Math.max(0, energy - RANGE)
  const hi = Math.min(1, energy + RANGE)

  return (
    <div className="xy-wrap">
      <div
        ref={ref}
        className="xy-pad"
        onPointerDown={down}
        onPointerMove={(e) => e.buttons && set(e)}
        onPointerUp={up}
        onPointerCancel={up}
        style={{
          background: `radial-gradient(circle at ${energy * 100}% ${(1 - discovery) * 100}%, ${col.glow}, transparent 55%),
            linear-gradient(90deg, hsl(200 60% 92%), hsl(30 90% 90%) 60%, hsl(14 90% 86%))`,
        }}
        role="slider"
        aria-label="Energy: calm to lively"
        aria-valuenow={Math.round(energy * 100)}
      >
        <div className="xy-grid" />
        <span className="xy-label xy-label--top">↑ Latest songs</span>
        <span className="xy-label xy-label--bottom">↓ Retro songs</span>
        <div className="xy-range" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
        <div
          className="xy-puck"
          style={{ left: `${energy * 100}%`, top: `${(1 - discovery) * 100}%`, background: col.a }}
        >
          <span className="xy-ring" style={{ animationDuration: `${1.6 - energy}s`, borderColor: col.a }} />
        </div>
      </div>
      <div className="xy-axis-x">
        <span>calm</span>
        <span>lively</span>
      </div>
    </div>
  )
}
