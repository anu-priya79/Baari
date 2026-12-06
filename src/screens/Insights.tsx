// Insights: "is baari working for my place?" Not live (Room home does that): how it's been going.
// Rule: every number leads to something you can do, or it isn't here.
// 1 · the headline  2 · when guests are busiest  3 · most requested (add to a mix)  4 · what you keep saying no to (change a rule)
// Designed first for a café or gym owner checking now and then. Prototype numbers.

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import { ALL_LANGUAGES } from '../room'
import { songsFor } from '../songs'
import { SongCover } from '../components/SongCover'
import { useToast } from '../components/ui'

export type Range = 'today' | 'week' | 'month'
const RANGE_LABEL: Record<Range, string> = { today: 'Today', week: 'This week', month: 'This month' }

/** The headline numbers for a range (prototype). */
export function headline(range: Range) {
  return {
    today: { guests: 31, asked: 23, played: 18, no: 3 },
    week: { guests: 184, asked: 141, played: 112, no: 19 },
    month: { guests: 702, asked: 560, played: 438, no: 77 },
  }[range]
}

// requests by hour, 8am to 10pm, for a café: a morning bump, lunch, and the evening peak
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]
const SHAPE = [0.25, 0.45, 0.4, 0.3, 0.5, 0.55, 0.35, 0.3, 0.4, 0.6, 0.9, 1, 0.8, 0.45]
const hourLabel = (h: number) => (h === 12 ? '12pm' : h > 12 ? `${h - 12}pm` : `${h}am`)

export function Insights() {
  const { room, update, go } = useStore()
  const [toast, say] = useToast()
  const [range, setRange] = useState<Range>('week')
  const n = headline(range)
  const scale = range === 'today' ? 1 : range === 'week' ? 6 : 24

  // busiest two hours in a row
  const peak = SHAPE.reduce((best, v, i) => (i < SHAPE.length - 1 && v + SHAPE[i + 1] > SHAPE[best] + SHAPE[best + 1] ? i : best), 0)
  const peakFrom = HOURS[peak], peakTo = HOURS[peak] + 2
  const evening = room.vibes.find((v) => v.start && Number(v.start.slice(0, 2)) >= 16)

  // most requested songs, with how many times
  const top = useMemo(() => songsFor(room.energy, room.name + 'top', 5).map((t, i) => ({ title: t, times: Math.round([12, 9, 7, 6, 5][i] * (scale === 1 ? 0.3 : scale / 6)) || 1 })), [room.energy, room.name, scale])
  // a room always has a mix behind guest songs; in the lab it may not exist yet, so say "your mix"
  const mix = room.vibes[0]
  const mixName = mix?.name ?? 'your mix'
  const [added, setAdded] = useState<string[]>([])
  const inMix = (t: string) => added.includes(t) || !!mix?.songs?.includes(t)
  const addToMix = (t: string) => {
    setAdded((a) => [...a, t])
    if (mix) update({ vibes: room.vibes.map((v, i) => (i === 0 ? { ...v, songs: [...(v.songs ?? []), t] } : v)) })
    say(`Added to ${mixName}`)
  }

  // what you keep saying no to: a language the room doesn't play yet
  const missingLang = ALL_LANGUAGES.find((l) => l !== 'Instrumental' && !room.languages.includes(l))
  const langAsks = Math.max(2, Math.round(n.no * 0.6))

  return (
    <div className="pad scroll insights">
      <div className="settings-top">
        <button className="icon-btn icon-btn--light" onClick={() => go('home')} aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <h2 className="settings-title">How it’s going</h2>
      </div>

      <div className="seg" role="tablist">
        {(Object.keys(RANGE_LABEL) as Range[]).map((k) => (
          <button key={k} className={range === k ? 'is-on' : ''} onClick={() => setRange(k)}>
            {range === k && <motion.span layoutId="ins-pill" className="seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <span className="seg-label">{RANGE_LABEL[k]}</span>
          </button>
        ))}
      </div>

      <motion.div key={range} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        {/* 1 · the headline, in four plain numbers */}
        <div className="ins-stats">
          <div className="ins-stat"><strong>{n.guests}</strong><span>guests joined</span></div>
          <div className="ins-stat"><strong>{n.asked}</strong><span>songs asked for</span></div>
          <div className="ins-stat"><strong>{n.played}</strong><span>played</span></div>
          <div className="ins-stat"><strong>{n.no}</strong><span>you said no to</span></div>
        </div>

        {/* 2 · when guests are busiest, and whether your music matches it */}
        <section className="home-sec">
          <h3 className="home-h">When guests ask most</h3>
          <div className="ins-hours" aria-label={`Busiest from ${hourLabel(peakFrom)} to ${hourLabel(peakTo)}`}>
            {SHAPE.map((v, i) => (
              <span key={i} className={`ins-bar ${i === peak || i === peak + 1 ? 'is-peak' : ''}`} style={{ height: `${Math.round(v * 100)}%` }} />
            ))}
          </div>
          <div className="ins-hours-axis"><span>8am</span><span>12pm</span><span>4pm</span><span>9pm</span></div>
          <div className="ins-note">
            <span className="ins-note-text">
              <strong>Busiest {hourLabel(peakFrom)}–{hourLabel(peakTo)}</strong>
              <small>{evening ? `${evening.name} plays then. Is it lively enough?` : 'One mix plays all day. An evening mix could match the rush.'}</small>
            </span>
            <button className="ask-btn" onClick={() => go('mixes')}>{evening ? 'See mix' : 'Mixes'}</button>
          </div>
        </section>

        {/* 3 · most requested: the songs guests love, one tap from your mix */}
        <section className="home-sec">
          <h3 className="home-h">Most asked for</h3>
          <p className="home-h-note">Add one and it plays in {mixName}, even when no one asks.</p>
          {top.map((s) => (
            <div key={s.title} className="set-row ins-song">
              <SongCover title={s.title} size={40} />
              <span className="set-row-text" style={{ flex: 1, textAlign: 'left' }}>
                <span>{s.title}</span>
                <span className="set-row-sub">Asked {s.times} {s.times === 1 ? 'time' : 'times'}</span>
              </span>
              {inMix(s.title)
                ? <span className="set-row-on">In your mix ✓</span>
                : <button className="ask-btn" onClick={() => addToMix(s.title)}>Add</button>}
            </div>
          ))}
        </section>

        {/* 4 · what you keep saying no to: maybe a rule wants changing */}
        <section className="home-sec">
          <h3 className="home-h">You keep saying no to</h3>
          {missingLang ? (
            <div className="ins-note ins-note--suggest">
              <span className="ins-note-text">
                <strong>{langAsks} requests for {missingLang} songs</strong>
                <small>Your room plays {room.languages.join(', ') || 'no set languages'}. Add {missingLang} and they’ll play without asking you.</small>
              </span>
              <button className="ask-btn" onClick={() => { update({ languages: [...room.languages, missingLang] }); say(`${missingLang} songs can play now`) }}>Add {missingLang}</button>
            </div>
          ) : (
            <p className="home-h-note">Nothing stands out. Your rules fit what guests ask for.</p>
          )}
        </section>
      </motion.div>

      <div style={{ height: 24 }} />
      {toast}
    </div>
  )
}

/** The small card at the bottom of Room home: today's headline, tap for the rest. */
export function InsightsCard() {
  const { go } = useStore()
  const n = headline('today')
  return (
    <section className="home-sec">
      <h3 className="home-h">Today so far</h3>
      <button className="ins-card" onClick={() => go('insights')}>
        <span className="ins-card-nums">
          <span><strong>{n.guests}</strong><small>guests</small></span>
          <span><strong>{n.asked}</strong><small>asked</small></span>
          <span><strong>{n.played}</strong><small>played</small></span>
        </span>
        <span className="ins-card-more">How it’s going ›</span>
      </button>
    </section>
  )
}
