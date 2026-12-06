// The top of the guest's first page: you feel the room before you read anything.
// Colour and pace come from the room's sound: a calm room is cool and slow, a lively one warm and quick.
// One movement, never more: the room's sound as LED dot bars (like the splash), at the room's pace.

import { useEffect, useRef } from 'react'
import { SongCover } from './SongCover'

/** The room's feel in a few words, from its sound. */
export function moodWord(energy: number) {
  return energy < 0.2 ? 'Slow and dreamy' : energy < 0.4 ? 'Easy-going' : energy < 0.6 ? 'Warm and chatty' : energy < 0.8 ? 'Upbeat' : 'Full of energy'
}

/** What kind of song fits the room right now, in plain words. */
export function moodFits(energy: number) {
  return energy < 0.35 ? 'Soft, slow songs fit best' : energy < 0.7 ? 'Easy, feel-good songs fit best' : 'Upbeat songs you can move to fit best'
}

/** Two colours and a background for the room, from calm (cool) to lively (warm). */
function palette(energy: number): [string, string, string] {
  if (energy < 0.35) return ['#6d8bff', '#a77bff', '#15132b']
  if (energy < 0.7) return ['#9a6bff', '#ff5fa2', '#1d1228']
  return ['#ff3d8b', '#ff9a3d', '#24101c']
}

function hex(c: string) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

// The room's sound as LED bars (like the splash), standing on the words: low and slow in a calm room,
// tall and quick in a lively one. They never sit behind text, and ride up with the words when the hero rises.
function Pulse({ energy }: { energy: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const [a, b] = palette(energy).map(hex)
    const dpr = 2
    canvas.style.width = ''; canvas.style.height = '' // measure fresh (the room may have changed)
    const w = canvas.clientWidth, h = canvas.clientHeight
    // fix its size: when the hero shrinks (the intro rising into the room) the dots get clipped, never squashed
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
    canvas.width = w * dpr; canvas.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const pitch = 15, cols = Math.ceil(w / pitch), rows = Math.ceil(h / pitch)
    const dot = (x: number, y: number, r: number, c: number[], alpha: number) => {
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${alpha})`
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    }
    const text = canvas.parentElement?.querySelector<HTMLElement>('.mood-text')
    const top = 64 // below the status bar
    // column height, 0..1: a few sines, quicker and taller in a lively room
    const sp = 0.25 + energy * 2.2
    const level = (c: number, t: number) => {
      const v = 0.5 + 0.3 * Math.sin(c * 0.45 + t * sp) + 0.14 * Math.sin(c * 1.3 - t * sp * 1.7) + 0.08 * Math.sin(c * 2.9 + t * sp * 2.6)
      return Math.min(1, Math.max(0.06, v * (0.55 + energy * 0.6)))
    }
    let raf = 0
    const draw = (ms: number) => {
      const t = ms / 1000
      ctx.clearRect(0, 0, w, h)
      // the bars stand on a line just above the words
      const base = Math.max(top + pitch, (text ? text.offsetTop : h * 0.6) - 16)
      const baseRow = Math.floor(base / pitch)
      const room = Math.max(1, baseRow - Math.ceil(top / pitch))
      for (let c = 0; c < cols; c++) {
        const lit = Math.round(level(c, t) * room)
        for (let r = 0; r < rows; r++) {
          const x = c * pitch + pitch / 2, y = r * pitch + pitch / 2
          const k = baseRow - r // rows above the line
          if (k >= 0 && k < lit - 1) {
            const f = k / room
            dot(x, y, 2.3, a.map((v, i) => Math.round(v + (b[i] - v) * f)), 0.45 + f * 0.4)
          } else if (k >= 0 && k === lit - 1) dot(x, y, 2.6, b, 0.95)
          else dot(x, y, 1.6, a, 0.07)
        }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [energy])
  return <canvas ref={ref} className="mood-fill" />
}

// full: the arrival moment (what fits, example songs, what's playing). compact: the top of the room (place, feel, who's here).
// leaving: the extras fade out first, before the hero rises (one movement at a time).
export function MoodHero({ energy, place, now, you = '', fits = [], full = false, leaving = false }: { energy: number; place: string; now: string; you?: string; fits?: string[]; full?: boolean; leaving?: boolean }) {
  const bg = palette(energy)[2]
  const extra = `mood-extra ${leaving ? 'is-out' : ''}`
  return (
    <div className="mood mood--pulse mood--eq" style={{ background: bg }}>
      <Pulse energy={energy} />
      <div className="mood-text">
        {/* a sentence, so it's clearly about the place: "Right now, Corner café feels / Warm and chatty" */}
        <span className="mood-place">Right now, {place} feels</span>
        <span className="mood-word">{moodWord(energy)}</span>
        {/* and what that means for you: the kind of song that fits, with a few examples */}
        {full && (
          <span className={extra}>
            <span className="mood-fits">{moodFits(energy)}</span>
            {fits.length > 0 && (
              <span className="mood-fit-chips">
                {fits.map((f) => <span key={f} className="mood-fit-chip">{f}</span>)}
              </span>
            )}
          </span>
        )}
        {/* who's here: a stack of faces, you first once you've said your name */}
        {(
          <span className="mood-here">
            <span className="mood-faces">
              {you && <span className="mood-face mood-face--you">{you[0].toUpperCase()}</span>}
              {['R', 'M', 'K'].map((n) => <span key={n} className="mood-face">{n}</span>)}
              <span className="mood-face mood-face--more">+12</span>
            </span>
            {you ? 'You and 15 others are here' : '15 people are here'}
          </span>
        )}
        {/* what's on: a mini player like any music app, minus the controls (the speaker isn't the guest's) */}
        {full && (
          <span className={extra}>
            <span className="mood-now">
              <SongCover title={now} size={40} />
              <span className="mood-now-text">
                <small>Playing now</small>
                <strong>{now}</strong>
              </span>
              <span className="mood-eq" aria-hidden><i /><i /><i /></span>
              <span className="mood-now-bar"><i style={{ width: '38%' }} /></span>
            </span>
          </span>
        )}
      </div>
    </div>
  )
}
