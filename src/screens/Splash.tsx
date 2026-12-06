import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import { AppIcon, Wordmark } from '../components/Logo'
import { useArtStyle } from '../components/RoomArt'
import { DotArt } from '../components/DotArt'

// Brand moment, one movement at a time:
// 1) the app icon lands, its dots pop in and the turn passes round once, then the icon rests;
// 2) only then does the LED equaliser rise behind it.
// Moves on by itself (or on tap).
/** set when the splash hands over, so Welcome knows to play its arrival (not when you come back to it) */
export const splashHandoff: { pending: boolean; from: DOMRect | null } = { pending: false, from: null }

export function Splash() {
  const { next: go } = useStore()
  const iconRef = useRef<HTMLDivElement>(null)
  // remember where the icon sits, so Welcome can glide its own icon from here
  const next = () => { splashHandoff.pending = true; splashHandoff.from = iconRef.current?.getBoundingClientRect() ?? null; go() }
  const art = useArtStyle()
  const [stage, setStage] = useState<'logo' | 'led'>('logo')

  useEffect(() => {
    const t = setTimeout(() => setStage('led'), 1700)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    const t = setTimeout(next, 3800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="splash" onClick={next}>
      {art === 'dots' && stage === 'led' && (
        <motion.div className="splash-led" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
          <DotArt energy={0.55} discovery={0} seed="baari" maxHeight={0.6} />
        </motion.div>
      )}
      {/* the same icon carries on into Welcome (shared layoutId), so the brand moment flows into the first page */}
      <motion.div ref={iconRef} initial={{ scale: 0.9 }} animate={{ scale: 1 }} transition={{ duration: 1.2, ease: 'easeOut' }}>
        <AppIcon size={94} animate={stage === 'logo'} intro speed={300} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, type: 'spring', stiffness: 260, damping: 20 }}
      >
        <Wordmark size={40} color="#f6f1ea" />
      </motion.div>
      <motion.div
        className="splash-tag"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9, duration: 0.5 }}
      >
        Everyone gets a turn
      </motion.div>
      <div className="splash-foot">Tap to start</div>
    </div>
  )
}
