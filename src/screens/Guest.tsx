// The guest side: what someone sees after scanning the room's QR. No app, no sign-up.
// Dark, like being in the room. Few things on each screen, one main button, big touch targets.
//
// Scan the QR (or tap a shared link) → Join → Pick a song → Your turn
// From Join on, it's a web page in the phone's browser, so the browser's own bar sits at the bottom.

import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, animate } from 'framer-motion'
import { useStore } from '../store'
import { listPhrase, slug } from '../room'
import { SONGS, songsFor } from '../songs'
import { DotArt } from '../components/DotArt'
import { SongCover } from '../components/SongCover'
import { Button } from '../components/ui'
import { Poster, DotName } from '../components/Posters'
import { PosterVariantContext } from '../variants'
import { MoodHero, moodWord } from '../components/MoodHero'
import { synth } from '../audio'

export type GuestTurnState = 'asking' | 'line' | 'next' | 'playing' | 'skipped'

/** The guest's own bits, shared across the three screens (prototype-only, instead of a server). */
export const guest: { name: string; picked: string | null; turn: GuestTurnState; entry: 'scan' | 'link'; arriving: boolean; fromName: boolean; approved: boolean; yesSeen: boolean } = { name: '', picked: null, turn: 'line', entry: 'scan', arriving: false, fromName: false, approved: false, yesSeen: false }

const ALL_SONGS = [...new Set(Object.values(SONGS).flat())]
const roomName = (n: string) => n || 'Corner café'
const nowPlaying = (energy: number, name: string) => songsFor(energy, name + 'now', 1)[0] ?? 'Mumbai Local'
const BAND_WORD: Record<string, string> = { calm: 'Calm', mellow: 'Easy-going', medium: 'Easy-going', upbeat: 'Lively', lively: 'Lively' }

const roomHost = 'baari.rvscript.com'
// accents dropped, not deleted: "Corner café" → corner-cafe
const roomPath = (name: string) => `/r/${slug(roomName(name).normalize('NFD').replace(/[\u0300-\u036f]/g, ''))}`

/** The phone browser's own bar, at the bottom like Safari: the guest is on a web page, not in an app. */
function BrowserBar({ loading = false }: { loading?: boolean }) {
  const { room } = useStore()
  return (
    <div className="g-browser-dock" aria-hidden>
    <div className="g-browser">
      {loading && <span className="g-browser-load" />}
      <span className="g-browser-aa">aA</span>
      <span className="g-browser-url">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z" /></svg>
        {roomHost}{roomPath(room.name)}
      </span>
      <svg className="g-browser-reload" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg>
    </div>
    </div>
  )
}

/* ---------- 0 · Scan the QR, or tap a link someone shared ---------- */
export function GuestStart() {
  const { room, go } = useStore()
  const posterVariant = useContext(PosterVariantContext)
  const [entry, setEntry] = useState(guest.entry)
  useEffect(() => {
    const on = () => setEntry(guest.entry)
    window.addEventListener('baari:guestentry', on)
    return () => window.removeEventListener('baari:guestentry', on)
  }, [])
  const url = `https://${roomHost}${roomPath(room.name)}`

  if (entry === 'link') {
    // a link a friend sent in a chat: the preview says what it is before anyone taps
    return (
      <div className="pad guest g-chat">
        <div className="g-chat-head">
          <span className="g-chat-avatar">P</span>
          <span><strong>Priya</strong><small>online</small></span>
        </div>
        <div className="g-chat-body">
          <div className="g-bubble">we're at the café, pick a song!</div>
          <button className="g-bubble g-bubble--link" onClick={() => { guest.arriving = true; go('gname') }}>
            <span className="g-linkcard-art"><DotArt energy={room.energy} discovery={0} seed={room.name} pitch={6} maxHeight={0.9} animate={false} /></span>
            <span className="g-linkcard-text">
              <strong>{roomName(room.name)} on baari</strong>
              <span>Pick the next song. No app needed.</span>
              <small>{roomHost}</small>
            </span>
          </button>
          <span className="g-chat-time">8:41 pm</span>
        </div>
        <div className="g-chat-input">Message</div>
      </div>
    )
  }

  // the phone's camera, pointed at the poster on the wall
  return (
    <div className="guest g-camera">
      <div className="g-cam-view">
        <div className="g-cam-poster">
          <Poster variant={posterVariant} room={{ ...room, name: roomName(room.name) }} url={url} />
          <span className="g-cam-frame" />
        </div>
      </div>
      {/* the camera spots the code and offers the link: one tap opens it in the browser */}
      <button className="g-cam-pill" onClick={() => { guest.arriving = true; go('gname') }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
        {roomHost}
      </button>
      <div className="g-cam-shutter"><i /></div>
    </div>
  )
}

/* ---------- 2 · The room: its feel, and what's inside ---------- */
// Someone who just scanned doesn't know what baari is. Say where they are, what they can do,
// and how turns work, before asking for anything.
// what's inside the room, so they know where they're going before they join
const HOW = [
  ['See what’s playing', 'And tell the host how the room feels'],
  ['Add a song', 'From songs that suit the room'],
  ['Wait your turn', 'One song each, in order, on the speaker'],
] as const

/** The host said yes to a song that needed checking: a small, happy card, once. Tap × to put it away. */
function ApprovedCard({ onClose }: { onClose: () => void }) {
  return (
    <motion.div className="g-yes" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <span className="g-yes-check" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
      <span className="g-yes-text">
        <strong>The host said yes</strong>
        <small>Your song is in the line.</small>
      </span>
      <button className="g-yes-x" onClick={onClose} aria-label="Close">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </motion.div>
  )
}

export function GuestJoin() {
  const { room, go } = useStore()
  const now = nowPlaying(room.energy, room.name)
  const place = roomName(room.name)
  // a few songs that fit right now, as examples of what to pick
  const fits = useMemo(() => songsFor(room.energy, room.name + 'fit', 6).filter((s) => s !== now).slice(0, 3), [room.energy, room.name, now])
  // what's coming up: guests' picks and the room's own mix, in order
  // your request, if you've sent one: it shows in the line, and the button takes you to your turn
  const mine = guest.picked && guest.turn !== 'skipped' ? guest.picked : null
  const playingMine = mine && guest.turn === 'playing'
  const nowTitle = playingMine ? mine : now
  const queue = useMemo(() => {
    const songs = songsFor(room.energy, room.name + 'next', 6).filter((s) => s !== now && !fits.includes(s) && s !== mine).slice(0, 3)
    const rows: { title: string; who: string | null; you?: boolean; asking?: boolean }[] = songs.map((t, i) => ({ title: t, who: ['Riya', null, 'Kabir'][i] }))
    if (mine && guest.turn === 'line') { if (rows[1]) rows[1].who = 'Meera'; rows.splice(2, 1, { title: mine, who: null, you: true }) }
    if (mine && guest.turn === 'next') { rows.unshift({ title: mine, who: null, you: true }); rows.pop() }
    if (mine && guest.turn === 'asking') { rows.pop(); rows.push({ title: mine, who: null, you: true, asking: true }) }
    return rows
  }, [room.energy, room.name, now, fits, mine])
  const waiting = mine && !playingMine
  const [yes, setYes] = useState(guest.approved && !guest.yesSeen && guest.turn !== 'asking')
  // the lab panel can change your request's state while you're here
  const [, redraw] = useState(0)
  useEffect(() => {
    const on = () => { setYes(guest.approved && !guest.yesSeen && guest.turn !== 'asking'); redraw((n) => n + 1) }
    window.addEventListener('baari:guestturn', on)
    return () => window.removeEventListener('baari:guestturn', on)
  }, [])

  // Coming from your name, three moments, one at a time:
  // 1 · mood: the feel of the place fills the screen (what fits, who's here, what's on)
  // 2 · steps: it rises to the top, and three short steps say what to do
  // 3 · room: the steps give way to the room itself, what's playing and what's next
  // Coming back later (from Pick a song), it's just the room.
  type Phase = 'mood' | 'rising' | 'steps' | 'room'
  const [phase, setPhase] = useState<Phase>(guest.fromName ? 'mood' : 'room')
  const [leaving, setLeaving] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const compact = useRef(0)
  const full = useRef(0)
  const textTop = useRef(0)
  // before paint: note the hero's room height, then stretch it to fill the screen, words in the middle
  useLayoutEffect(() => {
    if (phase !== 'mood') return
    const page = pageRef.current, wrap = wrapRef.current
    if (!page || !wrap) return
    if (!compact.current) compact.current = wrap.offsetHeight // once: StrictMode runs this twice
    const dock = page.querySelector<HTMLElement>('.g-browser-dock')
    full.current = page.clientHeight - (dock?.offsetHeight ?? 0) - 16
    wrap.style.minHeight = `${full.current}px`
    const text = wrap.querySelector<HTMLElement>('.mood-text')
    wrap.style.setProperty('--mood-bottom', `${Math.max(20, (full.current - (text?.offsetHeight ?? 0)) / 2)}px`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // the mood holds for a moment (or until a tap), then its extras fade out
  const endMood = () => {
    if (phase !== 'mood' || leaving) return
    setLeaving(true)
  }
  useEffect(() => {
    if (phase !== 'mood') return
    guest.fromName = false
    const t = setTimeout(endMood, 3200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  useEffect(() => {
    if (!leaving) return
    const wrap = wrapRef.current
    const text = wrap?.querySelector<HTMLElement>('.mood-text')
    const t = setTimeout(() => {
      // remember where the words' top line is, so dropping the faded extras doesn't move it
      if (wrap && text) textTop.current = text.offsetTop
      setLeaving(false)
      setPhase('rising')
    }, 260)
    return () => clearTimeout(t)
  }, [leaving])
  // the rise: one smooth movement, the hero shrinks to the top and the words glide down with it
  useLayoutEffect(() => {
    if (phase !== 'rising') return
    const wrap = wrapRef.current
    const text = wrap?.querySelector<HTMLElement>('.mood-text')
    if (!wrap || !text) return
    const from = full.current, to = compact.current
    const b0 = from - textTop.current - text.offsetHeight
    wrap.style.setProperty('--mood-bottom', `${b0}px`)
    const a = animate(0, 1, {
      duration: 0.8, ease: [0.22, 1, 0.36, 1],
      onUpdate: (p) => {
        wrap.style.minHeight = `${from + (to - from) * p}px`
        wrap.style.setProperty('--mood-bottom', `${b0 + (20 - b0) * p}px`)
      },
      onComplete: () => { wrap.style.minHeight = ''; wrap.style.removeProperty('--mood-bottom'); setPhase('steps') },
    })
    return () => a.stop()
  }, [phase])

  const body = phase === 'room' ? 'room' : 'steps'
  const shown = phase === 'steps' || phase === 'room'
  return (
    <div ref={pageRef} className={`pad scroll guest g-web ${shown ? '' : 'is-intro'}`} onClick={phase === 'mood' ? endMood : undefined}>
      {/* the feel of the place: colour and pace come from the room's own sound */}
      <div ref={wrapRef} className="g-mood-wrap is-eq">
        <MoodHero energy={room.energy} place={place} now={now} you={guest.name} fits={fits} full={phase === 'mood'} leaving={leaving} />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={body}
          className="g-room-body"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 10 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {body === 'steps' ? (
            <>
              {/* what to do here, in three short steps, before anything else */}
              <h1 className="g-hero-title g-hero-title--below">How it works</h1>
              <ol className="g-how g-how--big">
                {HOW.map(([t, d], i) => (
                  <li key={t}>
                    <span className={`g-how-dot ${i === 2 ? 'is-you' : ''}`}>{i + 1}</span>
                    <span><strong>{t}</strong><small>{d}</small></span>
                  </li>
                ))}
              </ol>
              <div className="g-actions">
                <Button onClick={() => setPhase('room')}>Got it</Button>
              </div>
            </>
          ) : (
            <>
              {/* the room, simply: what's on, and what's next */}
              <div className="g-now">
                <span className="mood-now">
                  <SongCover title={nowTitle} size={48} />
                  <span className="mood-now-text">
                    <small>{playingMine ? 'Playing now · your pick' : 'Playing now'}</small>
                    <strong>{nowTitle}</strong>
                  </span>
                  <span className="mood-eq" aria-hidden><i /><i /><i /></span>
                  <span className="mood-now-bar"><i style={{ width: '38%' }} /></span>
                </span>
              </div>
              <AnimatePresence>
                {yes && mine && <ApprovedCard key="yes" onClose={() => { guest.yesSeen = true; setYes(false) }} />}
              </AnimatePresence>
              <h3 className="g-h g-queue-h">Up next</h3>
              <ol className="g-queue">
                {queue.map((q) => (
                  <li key={q.title} className={q.you ? `is-you ${guest.approved && !q.asking ? 'is-yes' : ''}` : ''}>
                    <SongCover title={q.title} size={40} />
                    <span className="g-queue-text">
                      <strong>{q.title}</strong>
                      <small>{q.you ? (q.asking ? 'Your request · the host is checking it' : guest.approved && !yes ? 'Your request · the host said yes ✓' : 'Your request') : q.who ? `${q.who}’s pick` : 'From the room’s mix'}</small>
                    </span>
                  </li>
                ))}
              </ol>
              {waiting ? (
                // you've already sent one: the way forward is your turn, not another pick
                <div className="g-actions">
                  <Button onClick={() => go('gturn')}>See my turn</Button>
                </div>
              ) : room.open ? (
                <div className="g-actions">
                  <Button onClick={() => go('gpick')}>Pick a song</Button>
                </div>
              ) : (
                // guests are off: say it kindly, and keep the music on screen
                <div className="g-off">
                  <strong>Song picks are off right now</strong>
                  <span>The host has paused them. The music keeps going, so check back in a bit.</span>
                </div>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <BrowserBar />
    </div>
  )
}

/* ---------- 1 · Your name, first (required: it shows next to your song in the line) ---------- */
const OTHERS = 15 // people already in the room (prototype)
const PICKED = 9 // songs picked so far
// The first page after the link opens: say where you are, and who's here, while asking your name.
export function GuestName() {
  const { room, go } = useStore()
  const place = roomName(room.name)
  const [name, setName] = useState(guest.name)
  // arriving from the link or the QR: the browser opens and the page loads, so show that for a moment
  const [arriving, setArriving] = useState(guest.arriving)
  useEffect(() => {
    if (!arriving) return
    guest.arriving = false
    const t = setTimeout(() => setArriving(false), 1600)
    return () => clearTimeout(t)
  }, [arriving])
  const join = () => {
    if (!name.trim()) return
    guest.name = name.trim()
    guest.fromName = true // the room opens with its mood, full screen, first
    go('gjoin')
  }
  return (
    <div className="pad scroll guest g-web">
      <p className="g-kicker g-kicker--top">Welcome to {place}</p>
      <h1 className="g-turn-head">What should we call you?</h1>
      <p className="g-turn-sub">It shows next to your song in the line, so everyone knows whose turn it is.</p>
      <input className="g-input g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" autoComplete="given-name" autoFocus
        onKeyDown={(e) => { if (e.key === 'Enter') join() }} />
      {/* social proof: people are already here picking songs, and your dot joins them as you type */}
      <div className="g-proof" aria-hidden>
        <span className="g-proof-faces">
          <span className={`g-proof-face g-proof-face--you ${name.trim() ? '' : 'is-empty'}`}>{name.trim()[0]?.toUpperCase() ?? ''}</span>
          {['R', 'M', 'K'].map((n) => <span key={n} className="g-proof-face">{n}</span>)}
          <span className="g-proof-face g-proof-face--more">+{OTHERS - 3}</span>
        </span>
        <span className="g-proof-text">
          {name.trim() ? <>{name.trim()} and {OTHERS} others are here</> : <>{OTHERS} people are here</>}
          <small>{PICKED} songs picked so far tonight</small>
        </span>
      </div>
      <div className="g-actions">
        <Button onClick={join} disabled={!name.trim()}>Enter the room</Button>
      </div>
      {/* the arrival: the room's name in LED dots while the page loads. Tap to skip. */}
      <AnimatePresence>
        {arriving && (
          <motion.div className="g-arrive" onClick={() => setArriving(false)}
            initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }}>
            <div className="g-arrive-name"><DotName text={place} /></div>
            <p className="g-arrive-sub">Opening {place}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <BrowserBar loading={arriving} />
    </div>
  )
}

/* ---------- 3 · Pick a song ---------- */
const PREVIEW_SECONDS = 15
export function GuestPick() {
  const { room, go, sound } = useStore()
  const [query, setQuery] = useState('')
  // songs that fit the room's sound right now: these play without the host having to check
  const fitting = useMemo(() => new Set(songsFor(room.energy, 'fit', 100)), [room.energy])
  const suggestions = useMemo(() => songsFor(room.energy, room.name + 'guest', 6), [room.energy, room.name])
  const results = query.trim() ? ALL_SONGS.filter((t) => t.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8) : []
  // Preview: a short listen on your own phone before you send it to the room's speaker. One at a time.
  const [previewing, setPreviewing] = useState<string | null>(null)
  useEffect(() => {
    if (!previewing) return
    // prototype sound: the song's feel, from the room's energy (or off from it, for songs that don't fit)
    const hash = [...previewing].reduce((a, c) => a + c.charCodeAt(0), 0)
    synth.setVibe(fitting.has(previewing) ? room.energy : Math.abs(1 - room.energy - 0.1), (hash % 10) / 10)
    synth.start()
    const t = setTimeout(() => setPreviewing(null), PREVIEW_SECONDS * 1000)
    return () => { clearTimeout(t); synth.stop(0.3) }
  }, [previewing, fitting, room.energy])
  const togglePreview = (t: string) => setPreviewing((p) => (p === t ? null : t))
  // A song that's off the room's mood: say so before it goes, kindly. It can still be sent, the host decides.
  const [offMood, setOffMood] = useState<string | null>(null)
  const askRequest = (t: string) => {
    if (fitting.has(t)) return request(t)
    setPreviewing(null)
    setOffMood(t)
  }
  const request = (t: string) => {
    setOffMood(null)
    setPreviewing(null)
    guest.approved = false
    guest.picked = t
    guest.turn = !fitting.has(t) || room.guestMode === 'approve' ? 'asking' : 'line'
    go('gturn')
  }
  const Row = ({ t }: { t: string }) => {
    const on = previewing === t
    return (
      <div className={`g-song ${on ? 'is-previewing' : ''}`}>
        <SongCover title={t} size={48} />
        <span className="g-song-text">
          <span className="g-song-title">{t}</span>
          {on ? (
            <span className="g-song-sub g-song-sub--on">
              <span className="mood-eq" aria-hidden><i /><i /><i /></span>
              {sound ? 'Playing on your phone' : 'Preview (sound is off in the lab)'}
            </span>
          ) : !fitting.has(t) && <span className="g-song-sub">Different from the room's mood</span>}
        </span>
        {/* listen first: a round play button, with a ring that fills over the 15 seconds */}
        <button className={`g-preview ${on ? 'is-on' : ''}`} onClick={() => togglePreview(t)} aria-label={on ? `Stop preview of ${t}` : `Preview ${t}`} style={{ ['--preview-s' as string]: `${PREVIEW_SECONDS}s` }}>
          {on ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
          )}
        </button>
        <button className="g-pick" onClick={() => askRequest(t)}>Request</button>
      </div>
    )
  }
  return (
    <div className="pad scroll guest g-web">
      <div className="g-head">
        <button className="g-back" onClick={() => go('gjoin')} aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <h2 className="g-title">Pick a song</h2>
      </div>
      <input className="g-input g-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a song" />

      {query.trim() ? (
        <section className="g-sec">
          {results.length ? results.map((t) => <Row key={t} t={t} />) : <p className="g-micro">Nothing by that name. Try another word.</p>}
        </section>
      ) : (
        <section className="g-sec">
          <h3 className="g-h">Fits the room now</h3>
          <p className="g-micro g-micro--left">{BAND_WORD[bandOf(room.energy)]} songs{room.languages.length ? ` in ${listPhrase(room.languages)}` : ''}</p>
          {suggestions.map((t) => <Row key={t} t={t} />)}
        </section>
      )}
      <BrowserBar />

      {/* off-mood check: a small dark sheet, the song, and a straight answer about its chances */}
      <AnimatePresence>
        {offMood && (
          <>
            <motion.div className="g-scrim" onClick={() => setOffMood(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
            <motion.div className="g-sheet" role="dialog" aria-label="This song is different from the room" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 40 }}>
              <span className="g-sheet-grab" aria-hidden />
              <div className="g-sheet-song">
                <SongCover title={offMood} size={52} />
                <span className="g-song-title">{offMood}</span>
              </div>
              <h2 className="g-sheet-title">This one's a bit off the room's mood</h2>
              <p className="g-sheet-text">The room is {moodWord(room.energy).toLowerCase()} right now. The host checks songs like this, so it's less likely to play. A song that fits goes straight into the line.</p>
              <div className="g-actions g-sheet-actions">
                <Button onClick={() => request(offMood)}>Request anyway</Button>
                <button className="g-link" onClick={() => { setOffMood(null); setQuery('') }}>See songs that fit</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
function bandOf(e: number) { return e < 0.2 ? 'calm' : e < 0.4 ? 'mellow' : e < 0.6 ? 'medium' : e < 0.8 ? 'upbeat' : 'lively' }

/* ---------- 4 · Your turn ---------- */
const AHEAD = ['Riya', 'Meera']
export function GuestTurn() {
  const { room, go } = useStore()
  const [turn, setTurn] = useState<GuestTurnState>(guest.turn)
  const [yes, setYes] = useState(guest.approved && !guest.yesSeen)
  // the lab panel can show each state
  useEffect(() => {
    const on = () => { setTurn(guest.turn); setYes(guest.approved && !guest.yesSeen) }
    window.addEventListener('baari:guestturn', on)
    return () => window.removeEventListener('baari:guestturn', on)
  }, [])
  const song = guest.picked ?? 'Kite Season'
  const name = guest.name || 'You'
  const ahead = turn === 'line' ? AHEAD.length : 0

  const head: Record<GuestTurnState, string> = {
    asking: 'Asking the host',
    line: `You're ${ahead + 1}${ahead + 1 === 2 ? 'nd' : ahead + 1 === 3 ? 'rd' : 'th'} in line`,
    next: "You're up next",
    playing: 'Your song is playing',
    skipped: 'Not this time',
  }
  const sub: Record<GuestTurnState, string> = {
    asking: "It's a little different from what's playing, so the host decides.",
    line: `After ${listPhrase(AHEAD)}. About ${ahead * 3 + 2} min.`,
    next: 'Right after this song. About 2 min.',
    playing: 'Everyone in the room is hearing it.',
    skipped: "The host passed on this one. Pick another, it's still your turn.",
  }
  // once it's sent you can take it back, but not swap it (that would jump the line). Removing takes you back to the room.
  const remove = () => { guest.picked = null; guest.approved = false; go('gjoin') }

  return (
    <div className="pad scroll guest g-web">
      <div className="g-head">
        <span className="g-room-sm">{roomName(room.name)}</span>
      </div>

      {/* the line, as dots: the room's turns, you in magenta (like the logo) */}
      <div className={`g-line is-${turn}`} aria-hidden>
        <span className="g-dot g-dot--now" />
        {turn === 'line' && AHEAD.map((n) => <span key={n} className="g-dot"><i>{n[0]}</i></span>)}
        {turn !== 'skipped' && (
          <motion.span layout transition={{ type: 'spring', stiffness: 300, damping: 32 }} className={`g-dot g-dot--you ${turn === 'playing' ? 'is-playing' : ''}`}>
            <i>{name[0]?.toUpperCase()}</i>
            {/* how close your turn is: a ring around you that closes as the songs ahead finish.
                Round, around your own dot, so it never reads as a song's progress bar. */}
            {(turn === 'line' || turn === 'next') && (
              <svg className="g-wait" viewBox="0 0 72 72" aria-hidden>
                <circle className="g-wait-track" cx="36" cy="36" r="33" />
                <circle className="g-wait-fill" cx="36" cy="36" r="33" pathLength={1} style={{ strokeDashoffset: 1 - (turn === 'next' ? 0.8 : 0.3) }} />
              </svg>
            )}
          </motion.span>
        )}
        <span className="g-dot g-dot--later" /><span className="g-dot g-dot--later" />
      </div>

      <AnimatePresence>
        {yes && (turn === 'line' || turn === 'next') && <ApprovedCard key="yes" onClose={() => { guest.yesSeen = true; setYes(false) }} />}
      </AnimatePresence>
      <h1 className="g-turn-head">{head[turn]}</h1>
      <p className="g-turn-sub">{sub[turn]}</p>

      <div className={`g-picked ${turn === 'skipped' ? 'is-off' : ''}`}>
        <SongCover title={song} size={52} />
        <span className="g-song-text">
          <span className="g-now-label">{turn === 'playing' ? 'Playing now' : guest.approved && !yes && turn !== 'asking' && turn !== 'skipped' ? 'Your pick · the host said yes ✓' : 'Your pick'}</span>
          <span className="g-song-title">{song}</span>
        </span>
      </div>

      <div className="g-actions g-actions--end">
        {turn === 'skipped' || turn === 'playing' ? (
          <Button onClick={() => go('gpick')}>{turn === 'playing' ? 'Pick your next song' : 'Pick another'}</Button>
        ) : (
          <>
            {/* waiting needs nothing from you: look around the room meanwhile */}
            <Button variant="secondary" onClick={() => go('gjoin')}>Back to the room</Button>
            <button className="g-link" onClick={remove}>Remove my request</button>
          </>
        )}
      </div>
      <BrowserBar />
    </div>
  )
}
