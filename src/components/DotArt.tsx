// "Dots" art direction: an LED signboard showing an equaliser.
// Pure decoration. It never carries information the UI doesn't also say in words.
// Energy drives motion (calm = slow, low bars; lively = fast, tall, jumpy).
// Discovery adds the odd twinkle. The peak dot of each bar is magenta, like the turn dot in the logo.
// Drawn on a canvas at a fixed dot pitch, so it looks the same on a header, a poster or the full screen.

import { useEffect, useRef } from 'react'
import { hash } from '../room'

interface Props {
  energy: number
  discovery: number
  seed: string
  className?: string
  animate?: boolean
  /** distance between dots in points */
  pitch?: number
  /** tallest a bar can get, as a share of the height */
  maxHeight?: number
}

const PURPLE: [number, number, number] = [123, 77, 255]
const MAGENTA = '#f0367e'
const BG = '#17121d'

export function DotArt({ energy, discovery, seed, className, animate = true, pitch = 14, maxHeight = 0.75 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const moving = animate && !reduce
    const s = hash(seed) % 1000
    const dpr = 2
    let w = 0, h = 0, raf = 0, last = 0

    const size = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
    }

    // Height of column c at time t, 0..1. A few sines = a believable equaliser.
    const level = (c: number, t: number) => {
      const sp = 0.35 + energy * 1.6
      const v =
        0.5 +
        0.28 * Math.sin(c * 0.45 + t * sp + s) +
        0.14 * Math.sin(c * 1.3 - t * sp * 1.7 + s * 0.3) +
        0.08 * Math.sin(c * 2.9 + t * sp * 2.6)
      const base = 0.22 + energy * 0.35
      return Math.min(1, Math.max(0.05, v * (base + energy * 0.25 * Math.abs(Math.sin(t * sp * 0.9 + c)))))
    }

    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = BG
      ctx.fillRect(0, 0, w, h)
      const cols = Math.floor(w / pitch)
      const rows = Math.floor(h / pitch)
      const ox = (w - (cols - 1) * pitch) / 2
      const oy = (h - (rows - 1) * pitch) / 2
      const r = pitch * 0.24 // dot size (was 0.3; 20% smaller)
      // Short areas (headers, cards) get a mirrored equaliser around a line a bit above the middle,
      // so text laid over the bottom edge never hides it. Tall areas grow from the bottom.
      const mirrored = h < 320
      const mid = Math.round((rows - 1) * 0.42)
      for (let c = 0; c < cols; c++) {
        const lit = mirrored
          ? Math.max(1, Math.round(level(c, t) * (rows / 2) * 0.9))
          : Math.round(level(c, t) * rows * maxHeight)
        for (let row = 0; row < rows; row++) {
          const k = mirrored ? Math.abs(row - mid) : rows - 1 - row // distance from where bars start
          const x = ox + c * pitch
          const y = oy + row * pitch
          let fill: string
          if (k < lit - 1) {
            const f = Math.min(1, k / Math.max(1, mirrored ? rows / 2 : rows * maxHeight)) // brighter towards the tip
            fill = `rgba(${PURPLE[0] + f * 60},${PURPLE[1] + f * 40},${PURPLE[2]},${0.55 + f * 0.45})`
          } else if (k === lit - 1) {
            fill = MAGENTA
          } else {
            // unlit LED, with the odd twinkle when the room likes discovering new music
            const tw = Math.sin(c * 12.9898 + row * 78.233 + Math.floor(t * 1.5) * 3.1 + s) * 43758.5453
            const on = tw - Math.floor(tw) > 1 - discovery * 0.012
            fill = on ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.07)'
          }
          ctx.fillStyle = fill
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const loop = (ms: number) => {
      // ~24fps is plenty for an LED board and kind to batteries
      if (ms - last > 42) {
        last = ms
        draw(ms / 1000)
      }
      raf = requestAnimationFrame(loop)
    }

    size()
    draw(2)
    const ro = new ResizeObserver(() => {
      size()
      draw(last / 1000 || 2)
    })
    ro.observe(canvas)
    if (moving) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [energy, discovery, seed, animate, pitch, maxHeight])

  return <canvas ref={ref} className={className} aria-hidden style={{ display: 'block', width: '100%', height: '100%' }} />
}
