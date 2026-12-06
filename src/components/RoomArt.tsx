// A generated visual identity for a room, driven by its vibe.
// Calm → soft, slow waves in cool colours. Lively → sharp, dense shapes in warm colours.
// Familiar → tidy and symmetric. Discovery → scattered and irregular.

import { createContext, useContext } from 'react'
import { hash } from '../room'
import { DotArt } from './DotArt'

/** Which art direction the room art uses. Switched from the lab panel. */
export type ArtStyle = 'lines' | 'dots'
export const ArtStyleContext = createContext<ArtStyle>('dots')
export const useArtStyle = () => useContext(ArtStyleContext)

interface Props {
  energy: number
  discovery: number
  seed: string
  className?: string
  animate?: boolean
}

function rng(seed: number) {
  let s = seed || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 10000) / 10000
  }
}

export function vibeColors(energy: number) {
  // calm blue (210) → violet → magenta → lively orange (15), avoiding muddy greens/olives
  const hue = (210 + energy * 165) % 360
  return {
    bg: `hsl(${hue} 55% ${18 + energy * 6}%)`,
    a: `hsl(${hue} 80% ${62 + (1 - energy) * 8}%)`,
    b: `hsl(${(hue + 40) % 360} 75% 70%)`,
    c: `hsl(${(hue + 330) % 360} 85% 60%)`,
    glow: `hsl(${hue} 80% 62% / 0.45)`,
  }
}

export function RoomArt(props: Props) {
  const style = useArtStyle()
  if (style === 'dots') return <DotArt {...props} />
  return <LineArt {...props} />
}

function LineArt({ energy, discovery, seed, className, animate = true }: Props) {
  const r = rng(hash(seed))
  const col = vibeColors(energy)
  const lines = 5 + Math.round(energy * 9)
  const amp = 6 + energy * 26
  const sharp = energy > 0.55
  const jitter = discovery

  const paths: string[] = []
  for (let i = 0; i < lines; i++) {
    const y0 = 20 + (i / (lines - 1)) * 260
    const freq = 1 + Math.floor(r() * 2) + (sharp ? 2 : 0)
    const phase = r() * Math.PI * 2
    let d = `M -10 ${y0}`
    const steps = sharp ? 10 + Math.round(energy * 8) : 48
    const phase2 = r() * Math.PI * 2
    for (let k = 1; k <= steps; k++) {
      const x = -10 + (k / steps) * 320
      // sharp lines get per-point jitter; smooth lines get a gentle second wave
      const wob = sharp
        ? (r() - 0.5) * jitter * amp
        : Math.sin((k / steps) * Math.PI * 5 + phase2) * jitter * amp * 0.6
      const y = y0 + Math.sin((k / steps) * Math.PI * freq + phase) * amp + wob
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`
    }
    paths.push(d)
  }

  const dots = Array.from({ length: 3 + Math.round(discovery * 10) }, () => ({
    x: r() * 300,
    y: r() * 300,
    s: 3 + r() * (6 + energy * 10),
  }))

  return (
    <svg viewBox="0 0 300 300" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="300" height="300" fill={col.bg} />
      <g className={animate ? 'art-drift' : undefined} style={{ animationDuration: `${14 - energy * 9}s` }}>
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={i % 3 === 0 ? col.a : i % 3 === 1 ? col.b : col.c}
            strokeWidth={sharp ? 2.2 : 3.2}
            strokeLinejoin={sharp ? 'miter' : 'round'}
            strokeLinecap="round"
            opacity={0.55 + (i % 2) * 0.35}
          />
        ))}
        {dots.map((p, i) =>
          sharp ? (
            <rect key={i} x={p.x} y={p.y} width={p.s} height={p.s} fill={col.c} opacity={0.8}
              transform={`rotate(45 ${p.x + p.s / 2} ${p.y + p.s / 2})`} />
          ) : (
            <circle key={i} cx={p.x} cy={p.y} r={p.s / 2} fill={col.b} opacity={0.7} />
          ),
        )}
      </g>
    </svg>
  )
}
