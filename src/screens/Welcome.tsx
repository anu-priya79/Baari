import { useLayoutEffect, useRef, useState } from 'react'
import { motion, animate } from 'framer-motion'
import { useStore } from '../store'
import { splashHandoff } from './Splash'
import { Button, useToast } from '../components/ui'
import { AppIcon } from '../components/Logo'

// One quiet off-white page. Logo, headline, line and buttons all hang off the same 20pt left edge.
// The logo + words sit as one block just below the middle; the buttons stay in the thumb zone.
// Coming from the splash: the dark fades away, the icon glides from the middle to its place,
// then the words and buttons settle in, one after another. Coming back to it: nothing moves.
export function Welcome() {
  const { next } = useStore()
  const [toast, say] = useToast()
  const [arrive] = useState(() => { const a = splashHandoff.pending; splashHandoff.pending = false; return a })
  // the icon starts exactly where the splash left it, then glides to its place here
  const iconScope = useRef<HTMLDivElement>(null)
  const from = useRef(splashHandoff.from)
  useLayoutEffect(() => {
    const el = iconScope.current as HTMLElement | null
    if (!arrive || !from.current || !el) return
    el.style.transform = 'none' // measure its resting place, not a half-moved one
    const to = el.getBoundingClientRect()
    const k = to.width / el.offsetWidth || 1 // the phone frame is scaled on screen
    const dx = (from.current.left - to.left) / k
    const dy = (from.current.top - to.top) / k
    el.style.transform = `translate(${dx}px, ${dy}px)`
    const a = animate(1, 0, { duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.05, onUpdate: (t) => { el.style.transform = `translate(${dx * t}px, ${dy * t}px)` } })
    return () => a.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const rise = (delay: number) =>
    arrive ? { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { delay, type: 'spring' as const, stiffness: 260, damping: 26 } } : {}
  return (
    <div className="welcome2">
      {arrive && <motion.div className="welcome-curtain" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.55, ease: 'easeInOut' }} />}
      <div className="welcome-block">
        <div ref={iconScope}>
          <AppIcon size={94} />
        </div>
        <motion.h1 className="display" {...rise(0.35)}>
          Host with baari.
          <br />
          <span className="accent">Everyone gets a turn.</span>
        </motion.h1>
        <motion.p className="lede" {...rise(0.48)}>You set the sound. Guests suggest songs.</motion.p>
      </div>
      <motion.div className="stack welcome-actions" {...rise(0.6)}>
        <Button onClick={next}>Create a room</Button>
        <Button variant="secondary" onClick={() => say('Joining is the guest side, not part of this prototype')}>
          Join a room
        </Button>
      </motion.div>
      {toast}
    </div>
  )
}
