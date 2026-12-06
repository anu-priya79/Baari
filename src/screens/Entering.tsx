import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import { synth } from '../audio'
import { RoomArt, vibeColors, useArtStyle } from '../components/RoomArt'

/** A small celebratory burst of sticker confetti when the room goes live. */
function Burst({ colors }: { colors: string[] }) {
  const pieces = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.2
    const d = 110 + (i % 4) * 34
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: (i * 47) % 360, c: colors[i % colors.length], round: i % 2 === 0 }
  })
  return (
    <div className="burst" aria-hidden>
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          style={{ background: p.c, borderRadius: p.round ? '50%' : 4 }}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
          animate={{ x: p.x, y: p.y + 40, scale: [0, 1.2, 1], rotate: p.r, opacity: [1, 1, 0] }}
          transition={{ duration: 1.5, delay: 0.75, ease: [0.15, 0.8, 0.3, 1] }}
        />
      ))}
    </div>
  )
}

// The "going live" moment: the room's art grows to fill the screen while music fades in,
// then hands over to the room's home.
export function Entering() {
  const { room, update, go, sound } = useStore()
  // one movement at a time: the background board waits for the confetti, and stands still once the room opens
  const [boardMoves, setBoardMoves] = useState(false)

  useEffect(() => {
    synth.setVibe(room.energy, room.era)
    update({ open: true })
    if (sound) synth.start(2.5)
    // after the moment, the room's home takes over
    const t = setTimeout(() => go('home'), 2800)
    const b = setTimeout(() => setBoardMoves(true), 1300)
    return () => {
      clearTimeout(t)
      clearTimeout(b)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const col = vibeColors(room.energy)
  const art = useArtStyle()

  return (
    <div className="entering theme-dark" style={{ background: art === 'dots' ? '#17121d' : col.bg }}>
      <motion.div
        className="entering-art"
        initial={{ scale: 0.45, borderRadius: 28, y: 40 }}
        animate={{ scale: 1, borderRadius: 0, y: 0 }}
        transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <RoomArt energy={room.energy} discovery={room.era} seed={room.name} className="art-fill" animate={boardMoves} />
      </motion.div>

      {<Burst colors={[col.a, col.b, col.c, '#ffffff', 'var(--accent)']} />}

      <motion.div className="live" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
        <div className="live-dot" />
        <div className="live-title">You’re live</div>
        <div className="live-name">{room.name}</div>
      </motion.div>
    </div>
  )
}
