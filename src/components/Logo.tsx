// The baari mark: a ring of dots is the queue, the one coloured dot is whose turn it is (baari = turn).
// When animated, the turn passes around the ring, one dot at a time.

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

interface MarkProps {
  size?: number
  /** number of dots in the ring */
  dots?: number
  /** pass the turn around the ring */
  animate?: boolean
  /** ms per turn when animating */
  speed?: number
  /** colour of the waiting dots (defaults to current text colour) */
  dotColor?: string
  /** which dot has the turn when not animating (0 = top) */
  active?: number
  /** dots appear one by one on mount */
  intro?: boolean
}

export function LogoMark({
  size = 48,
  dots = 10,
  animate = false,
  speed = 420,
  dotColor = 'currentColor',
  active = 1,
  intro = false,
}: MarkProps) {
  const [turn, setTurn] = useState(active)

  useEffect(() => {
    if (!animate) {
      setTurn(active)
      return
    }
    const t = setInterval(() => setTurn((n) => (n + 1) % dots), speed)
    return () => clearInterval(t)
  }, [animate, speed, dots, active])

  const R = 38
  const small = 6.2
  const big = 10.5

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="baari" role="img">
      {Array.from({ length: dots }, (_, i) => {
        const a = (i / dots) * Math.PI * 2 - Math.PI / 2
        const x = 50 + Math.cos(a) * R
        const y = 50 + Math.sin(a) * R
        const on = i === turn
        return (
          <motion.circle
            key={i}
            cx={x}
            cy={y}
            initial={intro ? { r: 0, opacity: 0 } : false}
            animate={{ r: on ? big : small, opacity: 1 }}
            transition={{
              r: { type: 'spring', stiffness: 520, damping: 18, delay: intro ? i * 0.06 : 0 },
              opacity: { duration: 0.2, delay: intro ? i * 0.06 : 0 },
            }}
            style={{ fill: on ? 'var(--accent-2)' : dotColor, transition: 'fill 0.15s' }}
          />
        )
      })}
    </svg>
  )
}

export function Wordmark({ size = 28, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <span
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 800,
        fontSize: size,
        letterSpacing: '-0.045em',
        lineHeight: 1,
        color,
      }}
    >
      baari
    </span>
  )
}

/** Mark + wordmark side by side. */
export function Lockup({ size = 28, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size * 1.25} animate={animate} />
      <Wordmark size={size} />
    </span>
  )
}

/**
 * The app icon: logo variant 4 (sticker ring) inside a rounded square, like a phone app icon.
 * Purple tile, ink outline + hard drop like every other sticker in the UI.
 * Waiting dots are white stickers; the magenta one is whose turn it is.
 */
export function AppIcon({
  size = 120,
  animate = false,
  speed = 420,
  intro = false,
  active = 1, // resting turn dot: top right
}: {
  size?: number
  animate?: boolean
  speed?: number
  intro?: boolean
  active?: number
}) {
  const n = 8
  const [turn, setTurn] = useState(active)
  // While the dots pop in, the turn waits; afterwards no dot carries an intro delay any more.
  // (Before, every turn change re-used the stagger delay, so a dot could sit half-grown for a moment.)
  const introMs = (0.15 + n * 0.07 + 0.25) * 1000
  const [introDone, setIntroDone] = useState(!intro)
  useEffect(() => {
    if (introDone) return
    const t = setTimeout(() => setIntroDone(true), introMs)
    return () => clearTimeout(t)
  }, [introDone, introMs])
  useEffect(() => {
    if (!introDone) return
    if (!animate) {
      setTurn(active)
      return
    }
    const t = setInterval(() => setTurn((k) => (k + 1) % n), speed)
    return () => clearInterval(t)
  }, [animate, speed, active, introDone])

  const ink = '#1e1626'
  const border = Math.max(2, size * 0.022)
  return (
    <div
      className="app-icon"
      role="img"
      aria-label="baari"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.27,
        border: `${border}px solid ${ink}`,
        boxShadow: `0 ${size * 0.045}px 0 ${ink}`,
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 100 100">
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2
          const x = 50 + Math.cos(a) * 29
          const y = 50 + Math.sin(a) * 29
          const on = i === turn
          const r = on ? 9.45 : 6.3 // 10% smaller than first version (10.5 / 7)
          const delay = introDone ? 0 : 0.15 + i * 0.07
          const t = { type: 'spring' as const, stiffness: 520, damping: 18, delay }
          return (
            <g key={i}>
              <motion.circle cx={x} cy={y + 2.4} initial={intro ? { r: 0.01 } : false} animate={{ r }} transition={t} fill={ink} />
              <motion.circle cx={x} cy={y} initial={intro ? { r: 0.01, opacity: 0 } : false} animate={{ r, opacity: 1 }} transition={t}
                fill={on ? '#f0367e' : '#ffffff'} stroke={ink} strokeWidth={2.4} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
