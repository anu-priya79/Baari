// Logo explorations. Every variant keeps the core idea:
// dots = people in the queue, the coloured dot = whose turn it is (baari).

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const MAGENTA = '#f0367e'
const PURPLE = '#7b4dff'

function useTurn(n: number, ms: number, animate: boolean, start = 1) {
  const [t, setT] = useState(start)
  useEffect(() => {
    if (!animate) {
      setT(start)
      return
    }
    const id = setInterval(() => setT((x) => (x + 1) % n), ms)
    return () => clearInterval(id)
  }, [n, ms, animate, start])
  return t
}

const spring = { type: 'spring' as const, stiffness: 520, damping: 18 }

export interface VariantProps {
  size: number
  fg: string // colour of waiting dots / ink
  animate: boolean
}

/** 1 · Ring: the current mark. 10 even dots, one big magenta. */
function Ring({ size, fg, animate }: VariantProps) {
  const n = 10
  const t = useTurn(n, 380, animate)
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        return (
          <motion.circle key={i} cx={50 + Math.cos(a) * 38} cy={50 + Math.sin(a) * 38}
            animate={{ r: i === t ? 10.5 : 6.2 }} transition={spring} fill={i === t ? MAGENTA : fg} />
        )
      })}
    </svg>
  )
}

/** 2 · Chunky six: fewer, fatter dots. Reads clearly at favicon size. */
function Six({ size, fg, animate }: VariantProps) {
  const n = 6
  const t = useTurn(n, 480, animate)
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        return (
          <motion.circle key={i} cx={50 + Math.cos(a) * 32} cy={50 + Math.sin(a) * 32}
            animate={{ r: i === t ? 15 : 11 }} transition={spring} fill={i === t ? MAGENTA : fg} />
        )
      })}
    </svg>
  )
}

/** 3 · Open ring: the queue has a gap, and the turn dot steps out through it. */
function Open({ size, fg, animate }: VariantProps) {
  const n = 9
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!animate) return
    const id = setInterval(() => setStep((s) => (s + 1) % 2), 900)
    return () => clearInterval(id)
  }, [animate])
  const out = animate ? step === 1 : true
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        // spread over 300°, leaving a gap at the top right
        const a = -Math.PI / 2 + Math.PI / 3 + (i / (n - 1)) * (Math.PI * 2 - Math.PI / 2.2)
        return <circle key={i} cx={50 + Math.cos(a) * 36} cy={50 + Math.sin(a) * 36} r={6.4} fill={fg} />
      })}
      <motion.circle r={11} fill={MAGENTA} animate={out ? { cx: 74, cy: 22 } : { cx: 58, cy: 15 }} transition={spring} />
    </svg>
  )
}

/** 4 · Sticker: the ring drawn in the UI's sticker style (ink outline + hard drop). */
function Sticker({ size, fg, animate }: VariantProps) {
  const n = 8
  const t = useTurn(n, 420, animate)
  const ink = fg === '#f6f1ea' ? '#000' : '#1e1626'
  const fill = fg === '#f6f1ea' ? '#f6f1ea' : '#ffffff'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const x = 50 + Math.cos(a) * 34
        const y = 50 + Math.sin(a) * 34
        const on = i === t
        return (
          <g key={i}>
            <motion.circle cx={x} cy={y + 2.6} animate={{ r: on ? 12 : 8 }} transition={spring} fill={ink} />
            <motion.circle cx={x} cy={y} animate={{ r: on ? 12 : 8 }} transition={spring}
              fill={on ? MAGENTA : fill} stroke={ink} strokeWidth={2.6} />
          </g>
        )
      })}
    </svg>
  )
}

/** 5 · Line: a straight queue; the one whose turn it is hops up. Feels like an equaliser too. */
function Line({ size, fg, animate }: VariantProps) {
  const n = 5
  const t = useTurn(n, 420, animate, 2)
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const on = i === t
        return (
          <motion.circle key={i} cx={14 + i * 18} animate={{ cy: on ? 36 : 60, r: on ? 9.5 : 7.5 }}
            transition={spring} fill={on ? MAGENTA : fg} />
        )
      })}
    </svg>
  )
}

/** 6 · Spiral: people join at the outside and wind in; the centre dot is up now. */
function Spiral({ size, fg, animate }: VariantProps) {
  const n = 11
  const [rot, setRot] = useState(0)
  useEffect(() => {
    if (!animate) return
    const id = setInterval(() => setRot((r) => r + 32.7), 420)
    return () => clearInterval(id)
  }, [animate])
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <motion.g animate={{ rotate: rot }} transition={{ type: 'spring', stiffness: 120, damping: 16 }} style={{ transformBox: 'view-box', transformOrigin: '50px 50px' }}>
        {Array.from({ length: n }, (_, i) => {
          const k = i / (n - 1)
          const a = k * Math.PI * 3.2
          const rr = 8 + k * 32
          return <circle key={i} cx={50 + Math.cos(a) * rr} cy={50 + Math.sin(a) * rr} r={3.5 + k * 4} fill={fg} />
        })}
      </motion.g>
      <circle cx={50} cy={50} r={9} fill={MAGENTA} />
    </svg>
  )
}

/** 7 · Pulse ring: dots grow like a level meter as the turn passes, so the ring also feels like sound. */
function Pulse({ size, fg, animate }: VariantProps) {
  const n = 12
  const t = useTurn(n, 260, animate, 2)
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const d = (i - t + n) % n // distance behind the turn
        const r = i === t ? 9.5 : Math.max(3.2, 7 - d * 0.55)
        return (
          <motion.circle key={i} cx={50 + Math.cos(a) * 38} cy={50 + Math.sin(a) * 38}
            animate={{ r }} transition={spring} fill={i === t ? MAGENTA : fg} opacity={i === t ? 1 : 0.35 + Math.max(0, 0.65 - d * 0.08)} />
        )
      })}
    </svg>
  )
}

/** 8 · Wordmark only: the dot on the "i" is the turn. It hops, like someone stepping up. */
function Word({ size, fg, animate }: VariantProps) {
  const fs = size * 0.36
  return (
    <div style={{ width: size, height: size, display: 'grid', placeItems: 'center' }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: fs, letterSpacing: '-0.05em', color: fg, lineHeight: 1 }}>
        baar
        <span style={{ position: 'relative', display: 'inline-block' }}>
          ı
          <motion.span
            style={{
              position: 'absolute', left: '50%', top: '-0.02em', width: '0.26em', height: '0.26em', marginLeft: '-0.13em',
              borderRadius: '50%', background: MAGENTA,
            }}
            animate={animate ? { y: [0, -fs * 0.22, 0], scale: [1, 1.15, 1] } : { y: 0 }}
            transition={animate ? { duration: 0.6, repeat: Infinity, repeatDelay: 0.9, ease: [0.3, 1.6, 0.5, 1] } : undefined}
          />
        </span>
      </span>
    </div>
  )
}

export const LOGO_VARIANTS: { id: string; name: string; note: string; C: (p: VariantProps) => React.ReactElement }[] = [
  { id: 'ring', name: '1 · Ring', note: 'Current. Even queue, one turn.', C: Ring },
  { id: 'six', name: '2 · Chunky six', note: 'Fewer, fatter dots. Strong when tiny.', C: Six },
  { id: 'open', name: '3 · Open ring', note: 'A gap in the queue; the turn steps out.', C: Open },
  { id: 'sticker', name: '4 · Sticker', note: 'Matches the UI’s pressable style.', C: Sticker },
  { id: 'line', name: '5 · Line', note: 'Straight queue; doubles as an equaliser.', C: Line },
  { id: 'spiral', name: '6 · Spiral', note: 'People wind in; centre is up now.', C: Spiral },
  { id: 'pulse', name: '7 · Pulse ring', note: 'Turn leaves a trail, like a level meter.', C: Pulse },
  { id: 'word', name: '8 · Wordmark', note: 'The dot on the i is the turn.', C: Word },
]

export { MAGENTA, PURPLE }
