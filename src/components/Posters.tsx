// Poster explorations for the Invite screen. Same job every time: tell people they can pick
// the music, and give them the QR code. Printed posters don't move, so nothing here animates.
//
// A · Board    LED equaliser behind the QR (the original)
// B · Marquee  the room's name spelled in LED dots, like a sign above a door
// C · Your turn  the logo's queue of dots wraps the QR; the magenta dot is "you"
// D · Ask      one big friendly question, nothing else

import { useEffect, useRef } from 'react'
import type { Room } from '../room'
import { RoomArt } from './RoomArt'
import { QR } from './QR'
import { AppIcon } from './Logo'

export type PosterVariant = 'board' | 'marquee' | 'turn' | 'ask'

interface Props {
  room: Room
  url: string
}

/* ---------- A · Board ---------- */
function Board({ room, url }: Props) {
  return (
    <div className="poster">
      <RoomArt energy={room.energy} discovery={room.era} seed={room.name} className="art-fill" animate={false} />
      <div className="poster-body">
        <div className="poster-kicker">Scan to join</div>
        <div className="poster-name">{room.name}</div>
        <div className="poster-qr">
          <QR value={url} className="qr" />
        </div>
        <div className="poster-foot">Suggest a song · no app needed</div>
      </div>
    </div>
  )
}

/* ---------- B · Marquee ---------- */
// A plain 5×7 dot-matrix alphabet, the kind every LED sign uses.
const GLYPHS: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110',
  '2': '01110100010000100010001000100011111', '3': '11110000010000101110000010000111110',
  '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
  '-': '00000000000000011111000000000000000', '.': '00000000000000000000000000000000100',
  '!': '00100001000010000100001000000000100', "'": '00100001000100000000000000000000000',
  '&': '01100100101010001000101011001001101', '?': '01110100010000100010001000000000100',
}

/** Break a name into lines of at most `max` characters, at spaces. */
function wrap(text: string, max: number) {
  const lines: string[] = []
  let cur = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w
    if (next.length <= max || !cur) cur = next
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines.slice(0, 2)
}

export function DotName({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const clean = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim() || 'BAARI'
    const lines = wrap(clean, 9)
    const w = canvas.clientWidth
    const dpr = 2
    // each letter is 5 dots wide plus 1 gap; one dot of border all round
    const widest = Math.max(...lines.map((l) => l.length * 6 - 1))
    const cols = Math.max(widest + 2, 30)
    const pitch = w / cols
    const rows = lines.length * 8 - 1 + 2
    const h = rows * pitch
    canvas.style.height = `${h}px`
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const lit = new Set<string>()
    lines.forEach((line, li) => {
      const startC = Math.floor((cols - (line.length * 6 - 1)) / 2)
      const startR = 1 + li * 8
      ;[...line].forEach((ch, ci) => {
        const g = GLYPHS[ch]
        if (!g) return
        for (let i = 0; i < 35; i++) if (g[i] === '1') lit.add(`${startC + ci * 6 + (i % 5)},${startR + Math.floor(i / 5)}`)
      })
    })
    // the turn dot: one magenta dot just after the last letter, on the baseline
    const last = lines[lines.length - 1]
    const turn = `${Math.floor((cols - (last.length * 6 - 1)) / 2) + last.length * 6},${1 + (lines.length - 1) * 8 + 6}`

    const r = pitch * 0.32
    for (let c = 0; c < cols; c++)
      for (let row = 0; row < rows; row++) {
        const k = `${c},${row}`
        ctx.fillStyle = k === turn ? '#f0367e' : lit.has(k) ? '#e4d9ff' : 'rgba(255,255,255,0.07)'
        ctx.beginPath()
        ctx.arc(c * pitch + pitch / 2, row * pitch + pitch / 2, r, 0, Math.PI * 2)
        ctx.fill()
      }
  }, [text])
  return <canvas ref={ref} aria-label={text} style={{ display: 'block', width: '100%' }} />
}

function Marquee({ room, url }: Props) {
  return (
    <div className="poster poster-marquee">
      <div className="pm-kicker">Now taking requests</div>
      <DotName text={room.name} />
      <div className="pm-bottom">
        <div className="pm-qr"><QR value={url} className="qr qr--sm" /></div>
        <div className="pm-copy">
          <div className="pm-head">Scan to pick the next song</div>
          <div className="pm-sub">No app needed</div>
        </div>
      </div>
    </div>
  )
}

/* ---------- C · Your turn ---------- */
function Turn({ room, url }: Props) {
  const n = 14
  const R = 47 // ring radius, as % of the square
  return (
    <div className="poster poster-turn">
      <div className="pt-head">
        Your turn to
        <br />
        pick the music.
      </div>
      <div className="pt-ring">
        <svg viewBox="0 0 100 100" className="pt-dots" aria-hidden>
          {Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2
            const x = 50 + Math.cos(a) * R
            const y = 50 + Math.sin(a) * R
            const you = i === 2
            const rr = you ? 4.6 : 2.9
            return (
              <g key={i}>
                <circle cx={x} cy={y + 0.9} r={rr} fill="#1e1626" />
                <circle cx={x} cy={y} r={rr} fill={you ? '#f0367e' : '#fff'} stroke="#1e1626" strokeWidth={0.9} />
              </g>
            )
          })}
        </svg>
        <span className="pt-you">you</span>
        <div className="pt-qr"><QR value={url} className="qr" /></div>
      </div>
      <div className="pt-foot">
        <strong>{room.name}</strong>
        <span>Scan · no app needed</span>
      </div>
    </div>
  )
}

/* ---------- D · Ask ---------- */
function Ask({ room, url }: Props) {
  return (
    <div className="poster poster-ask">
      <div className="pa-top">
        <AppIcon size={30} />
        <span>{room.name}</span>
      </div>
      <div className="pa-head">What should we play next?</div>
      <div className="pa-bottom">
        <div className="pa-qr"><QR value={url} className="qr qr--sm" /></div>
        <div className="pa-cta">
          Scan
          <br />
          and tell us.
          <span className="pa-arrow">←</span>
        </div>
      </div>
    </div>
  )
}

export function Poster({ variant, ...p }: Props & { variant: PosterVariant }) {
  if (variant === 'marquee') return <Marquee {...p} />
  if (variant === 'turn') return <Turn {...p} />
  if (variant === 'ask') return <Ask {...p} />
  return <Board {...p} />
}
