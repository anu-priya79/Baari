// The room's home: what the host opens every time. A room is a place; this is that place, open.
// One mix to start. "+ New mix" is quiet at the bottom, and baari offers it once
// when the host keeps nudging the music the same way.

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'framer-motion'
import { useStore } from '../store'
import { band, eraPhrase, energyRange, GUEST_SLOTS, slug, type GuestSlot, type Room, type Vibe } from '../room'
import { QR } from '../components/QR'
import { synth, previewSynth } from '../audio'
import { DotArt } from '../components/DotArt'
import { Button, Sheet, useToast } from '../components/ui'
import { mixLink } from './Mixes'
import { ProfileButton } from '../components/TabBar'
import { SongCover } from '../components/SongCover'
import { NowPlaying, songLength, mmss } from '../components/NowPlaying'
import { settingsLink } from './Settings'
import { songsFor } from '../songs'
import { useGuestsVariant } from '../variants'
import { InsightsCard } from './Insights'

const TRACKS: Record<string, string[]> = {
  calm: ['Sunset Sitar', 'Rainy Window', 'Still Water'],
  mellow: ['Slow Chai Sunday', 'Paper Boats', 'Window Seat'],
  medium: ['Mumbai Local', 'Monsoon Walk', 'Golden Hour'],
  upbeat: ['Midnight Drive', 'Koli Beats', 'City Lights'],
  lively: ['Bass Bhangra', 'Gym Rat Anthem', 'Full Volume'],
}

const BAND_WORD: Record<string, string> = { calm: 'Calm', mellow: 'Easy-going', medium: 'Easy-going', upbeat: 'Lively', lively: 'Lively' }

interface Request {
  id: number
  who: string
  title: string
  e: number
  /** when it was sent, ms; a request that needs the host waits 5 minutes, then goes to Missed */
  at: number
  status: 'new' | 'approved' | 'missed' | 'played'
}

/** One row of the queue: a guest's turn, or a baari pick that fills the gap between rounds. */
interface Turn { key: string; title: string; who: string | null; round: number; reqId?: number }

const WAIT_MS = 5 * 60 * 1000

/**
 * baari = turns. Guests play one song each per round, in the order they joined, so one loud guest
 * can't take over. Where those turns sit among the mix songs is the host's call (room.guestSlot):
 * right after the current song (default), every other song, or one in three.
 */
function buildTurns(reqs: Request[], picks: string[], slot: GuestSlot): Turn[] {
  const byGuest = new Map<string, Request[]>()
  for (const r of reqs) byGuest.set(r.who, [...(byGuest.get(r.who) ?? []), r])
  const rounds = Math.max(0, ...[...byGuest.values()].map((l) => l.length))
  const guestTurns: Turn[] = []
  for (let round = 0; round < rounds; round++)
    for (const [who, list] of byGuest) {
      const r = list[round]
      if (r) guestTurns.push({ key: `g${r.id}`, title: r.title, who, round: round + 1, reqId: r.id })
    }
  const mixTurns: Turn[] = picks.map((t) => ({ key: `p${t}`, title: t, who: null, round: -1 }))
  if (slot === 'next') return [...guestTurns, ...mixTurns]
  const gap = slot === 'half' ? 1 : 2 // mix songs between guest songs
  const out: Turn[] = []
  let m = 0
  for (const g of guestTurns) {
    out.push(g)
    for (let k = 0; k < gap && m < mixTurns.length; k++) out.push(mixTurns[m++])
  }
  return [...out, ...mixTurns.slice(m)]
}

/** Guest requests that need the host: everything in "Always ask me", only what doesn't fit in "Play it if it fits". */
function needsHost(req: Pick<Request, 'e'>, room: Room) {
  if (room.guestMode === 'approve') return true
  if (room.guestMode === 'everything') return false
  const [lo, hi] = energyRange(room)
  return req.e < lo || req.e > hi
}

const SUGGEST_AFTER = 3

export function Home() {
  const { room, update, go, sound } = useStore()
  const [toast, say] = useToast()
  const [playing, setPlaying] = useState(synth.playing || sound)
  // a nudge changes the music for now; it doesn't change the saved vibe
  const handoff = mixLink.play
  mixLink.play = null
  const [live, setLive] = useState(handoff?.energy ?? room.energy)
  const [mixName, setMixName] = useState(handoff?.name ?? (room.name ? `${room.name} mix` : 'Your mix'))
  const [switching, setSwitching] = useState(false)
  mixLink.playingName = mixName // so Music can tag the mix that's on
  const [sounding, setSounding] = useState(false) // the Sound sheet
  const [inviting, setInviting] = useState(false) // QR, link and posters
  const [streak, setStreak] = useState({ dir: 0, n: 0 })
  const [nudges, setNudges] = useState(0) // how many times the host nudged the sound
  const [base, setBase] = useState(handoff?.energy ?? room.energy) // the mix's own sound; nudges never change the mix itself
  const [undo, setUndo] = useState<{ live: number; nudges: number } | null>(null)
  const [nudgeNote, setNudgeNote] = useState<string | null>(null)
  const [freshFrom, setFreshFrom] = useState<string[] | null>(null) // mix songs that were up next before the nudge
  const noteTimer = useRef<number | undefined>(undefined)
  const [offerShown, setOfferShown] = useState(false)
  const [offerDone, setOfferDone] = useState(false)
  const [adding, setAdding] = useState<null | { name: string; start: string; energy: number; era: number }>(null)

  useEffect(() => {
    synth.setVibe(live, room.era)
  }, [live, room.era])
  // open to guests or not: only about requests. The music is the host's and keeps going either way.
  const setGuestsOpen = (open: boolean) => {
    update({ open })
    say(open ? 'Guests can add songs now' : 'Guests can’t add songs now. The music keeps playing.')
  }

  const togglePlay = () => {
    if (playing) synth.stop()
    else synth.start()
    setPlaying(!playing)
  }

  const showNote = (text: string) => {
    setNudgeNote(text)
    clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => { setNudgeNote(null); setFreshFrom(null); setUndo(null) }, 4000)
  }
  const nudge = (dir: 1 | -1) => {
    // one tap = one dot on the meter, so every tap visibly moves it
    const v = Math.min(4, Math.max(0, Math.round(live * 4) + dir)) / 4
    // at either end, say so instead of silently doing nothing
    if (v === live) return showNote(dir > 0 ? 'This is as lively as it goes.' : 'This is as calm as it goes.')
    setUndo({ live, nudges })
    setLive(v)
    if (!playing) {
      synth.start()
      setPlaying(true)
    }
    // feedback: say what changed (songs, not volume), and mark the songs that swapped in Up next
    setFreshFrom(picks.slice(0, 8))
    setNudges((k) => k + 1)
    showNote(`Next songs will be ${dir > 0 ? 'livelier' : 'calmer'}. ${mixName} isn’t changed.`)
    const n = streak.dir === dir ? streak.n + 1 : 1
    setStreak({ dir, n })
    if (n >= SUGGEST_AFTER && !offerShown && !offerDone && room.vibes.length === 0) setOfferShown(true)
  }

  const undoNudge = () => {
    if (!undo) return
    setLive(undo.live)
    setNudges(undo.nudges)
    setUndo(null)
    setFreshFrom(null)
    setNudgeNote(null)
    setStreak({ dir: 0, n: 0 })
  }
  const backToMix = () => {
    setLive(base)
    setNudges(0)
    setUndo(null)
    setFreshFrom(null)
    setStreak({ dir: 0, n: 0 })
    showNote(`Back to ${mixName} as you made it.`)
  }

  const b = band(live)
  const tracks = TRACKS[b]

  // a few guest requests, built around the room's vibe so the rules have something to act on
  const guestsVariant = useGuestsVariant()
  const sampleRequests = (): Request[] => {
    if (guestsVariant === 'none') return []
    const t = Date.now()
    const e = room.energy
    return [
      { id: 1, who: 'Riya', title: 'Kite Season', e, at: t - 60_000, status: 'new' },
      { id: 2, who: 'Kabir', title: 'Dhol Drop', e: Math.min(1, e + 0.45), at: t - 3.6 * 60_000, status: 'new' },
      { id: 3, who: 'Meera', title: 'Chai & Rain', e: e + 0.05, at: t - 50_000, status: 'new' },
      { id: 4, who: 'Riya', title: 'Monsoon Letters', e, at: t - 30_000, status: 'new' },
      { id: 5, who: 'Arjun', title: 'Late Train', e: Math.max(0, e - 0.45), at: t - 7 * 60_000, status: 'missed' },
    ]
  }
  const [requests, setRequests] = useState<Request[]>(sampleRequests)
  // the lab's guests switch swaps the whole scene
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setRequests(sampleRequests()), [guestsVariant])
  const blocked = room.blocked
  const [removedPicks, setRemovedPicks] = useState<string[]>([])
  // the host's own order for Up next (drag and drop, or Play next). Keys first, in this order; the rest follow.
  const [order, setOrder] = useState<string[]>([])
  const [now, setNow] = useState<{ title: string; who: string | null }>({ title: handoff?.songs[0] ?? tracks[0], who: null })
  // songs the host chose from their library to play next go first, before anyone's turn
  const [hostNext, setHostNext] = useState<string[]>(() => {
    const q = [...mixLink.queued]
    mixLink.queued = []
    return q
  })
  const [picked, setPicked] = useState<Turn | null>(null)
  // hear a queued song before it plays: 15 seconds, on the host's phone only (the room speaker keeps going)
  const PREVIEW = 15
  const [previewing, setPreviewing] = useState<string | null>(null)
  const [pvAt, setPvAt] = useState(0)
  const pvTimer = useRef<number | undefined>(undefined)
  const stopPreview = () => {
    clearInterval(pvTimer.current)
    previewSynth.stop(0.3)
    // the prototype has one speaker, so the room's music steps aside during a preview and comes back after
    if (previewing && playing) synth.start()
    setPreviewing(null)
  }
  const startPreview = (title: string) => {
    let h = 0
    for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0
    if (playing) synth.stop(0.3)
    previewSynth.setVibe((h % 100) / 100, ((h >> 7) % 100) / 100)
    previewSynth.start()
    setPreviewing(title)
    setPvAt(0)
    clearInterval(pvTimer.current)
    const t0 = Date.now()
    pvTimer.current = window.setInterval(() => {
      const at = (Date.now() - t0) / 1000
      setPvAt(at)
      if (at >= PREVIEW) {
        clearInterval(pvTimer.current)
        previewSynth.stop(0.5)
        if (synth.playing === false && playing) synth.start()
        setPreviewing(null)
      }
    }, 100)
  }
  const closePicked = () => { stopPreview(); setPicked(null) }
  const [full, setFull] = useState(false) // the Now playing screen

  // the clock that runs requests down; after 5 minutes an unanswered one moves to Missed
  const [clock, setClock] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    setRequests((rs) => rs.map((r) => (r.status === 'new' && needsHost(r, room) && clock - r.at > WAIT_MS ? { ...r, status: 'missed' } : r)))
  }, [clock, room])

  const visible = requests.filter((r) => !blocked.includes(r.who))
  const waiting = visible.filter((r) => r.status === 'new' && needsHost(r, room))
  const missed = visible.filter((r) => r.status === 'missed')
  const inQueue = visible.filter((r) => r.status === 'approved' || (r.status === 'new' && !needsHost(r, room)))
  // the mix never runs out: like autoplay, baari keeps finding songs that fit, so the room is never silent
  // after a nudge the upcoming mix songs are re-picked for the new energy, so the change is visible
  const mixSongs = useMemo(
    () => (nudges ? songsFor(live, mixName + Math.round(live * 100), 40) : [...tracks, ...songsFor(live, mixName, 40)]).filter((t, i, a) => a.indexOf(t) === i),
    [tracks, live, mixName, nudges],
  )
  const picks = mixSongs.filter((t) => !removedPicks.includes(t) && t !== now.title)
  const turns = useMemo(() => {
    const list = [...hostNext.map((t) => ({ key: `h${t}`, title: t, who: null, round: 0 })), ...buildTurns(inQueue, picks, room.guestSlot ?? 'next')]
    const pinned = order.map((k) => list.find((t) => t.key === k)).filter((t): t is Turn => !!t)
    return [...pinned, ...list.filter((t) => !order.includes(t.key))]
  }, [inQueue, picks, order, hostNext, room.guestSlot])

  const visibleTurns = useMemo(() => turns.slice(0, 6), [turns])
  const turnLabel = (t: Turn) => (t.who ? (t.round > 1 ? `${t.who} again` : `${t.who}’s turn`) : t.round === 0 ? 'You picked' : mixName)
  const toggleSave = () => {
    const on = room.saved.includes(now.title)
    update({ saved: on ? room.saved.filter((x) => x !== now.title) : [...room.saved, now.title] })
    say(on ? 'Removed from saved' : 'Saved to your music')
  }

  // answering a request: the card slides away toward where it went (down into Up next, or off to the side),
  // the song flashes in Up next, and the message has Undo
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const answerDir = useRef<'play' | 'skip'>('play')
  const answer = (r: Request, play: boolean) => {
    const prev = r.status
    answerDir.current = play ? 'play' : 'skip'
    setRequests((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: play ? 'approved' : 'played' } : x)))
    if (play) {
      setJustAdded(`g${r.id}`)
      window.setTimeout(() => setJustAdded((k) => (k === `g${r.id}` ? null : k)), 2600)
    }
    say(play ? `${r.title} added to Up next · ${r.who}’s turn` : `Skipped ${r.title}`, {
      label: 'Undo',
      run: () => { setJustAdded(null); setRequests((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: prev } : x))) },
    })
  }
  // remove straight from the list, with Undo in the message, so a slip costs nothing
  /** take a song out of the queue and hand back a function that puts it back */
  const dropWithUndo = (t: Turn) => {
    const prev = t.reqId ? requests.find((x) => x.id === t.reqId)?.status : undefined
    drop(t)
    return () => {
      if (t.key.startsWith('h')) setHostNext((h) => [t.title, ...h])
      else if (t.reqId && prev) setRequests((rs) => rs.map((x) => (x.id === t.reqId ? { ...x, status: prev } : x)))
      else setRemovedPicks((p) => p.filter((x) => x !== t.title))
    }
  }
  const quickRemove = (t: Turn) => {
    const putBack = dropWithUndo(t)
    say(`Removed ${t.title}`, { label: 'Undo', run: putBack })
  }
  // ▶ on a cover plays that song now, in the room, like any music app. A slip in a live room is costly, so: Undo.
  const playNow = (t: Turn) => {
    const was = { now, at: songAt }
    stopPreview()
    const putBack = dropWithUndo(t)
    setOrder((o) => o.filter((k) => k !== t.key))
    setNow({ title: t.title, who: t.who })
    setRemovedPicks((p) => [...p, was.now.title]) // the song that was playing counts as played
    if (!playing) { synth.start(); setPlaying(true) }
    say(`Playing ${t.title}`, {
      label: 'Undo',
      run: () => {
        putBack()
        setRemovedPicks((p) => p.filter((x) => x !== was.now.title))
        setNow(was.now)
        lastSong.current = was.now.title
        setSongAt(was.at)
      },
    })
  }
  const drop = (t: Turn) => {
    if (t.key.startsWith('h')) setHostNext((h) => h.filter((x) => x !== t.title))
    else if (t.reqId) setRequests((rs) => rs.map((x) => (x.id === t.reqId ? { ...x, status: 'played' } : x)))
    else setRemovedPicks((p) => [...p, t.title])
  }
  const skipSong = () => {
    const first = turns[0]
    if (!first) return say('Nothing else in the queue')
    setNow({ title: first.title, who: first.who })
    setRemovedPicks((p) => [...p, now.title]) // played: don't bring it back as a mix pick
    drop(first)
    setOrder((o) => o.filter((k) => k !== first.key))
    if (!playing) {
      synth.start()
      setPlaying(true)
    }
  }
  // the song clock: one place, shared by the card and the full screen. A song that ends moves the queue on.
  const songTotal = songLength(now.title)
  const [songAt, setSongAt] = useState(() => Math.floor(songLength(now.title) * 0.3)) // the first song is already part-way in
  const lastSong = useRef(now.title)
  useEffect(() => {
    if (lastSong.current === now.title) return
    lastSong.current = now.title
    setSongAt(0) // a new song starts from the top
  }, [now.title])
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => setSongAt((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [playing])
  useEffect(() => {
    if (songAt >= songTotal) skipSong()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songAt, songTotal])
  const block = (who: string) => {
    update({ blocked: [...room.blocked, who] })
    say(`${who} can’t add songs now`)
  }

  const startAdding = (fromNudge: boolean) => {
    const evening = streak.dir < 0 || !fromNudge
    setAdding({ name: evening ? 'Evening' : 'Late night', start: evening ? '18:00' : '22:00', energy: fromNudge ? live : Math.max(0, room.energy - 0.2), era: room.era })
    setOfferShown(false)
    setOfferDone(true)
  }
  const saveVibe = () => {
    if (!adding) return
    const v: Vibe = { name: adding.name, start: adding.start, energy: adding.energy, era: adding.era }
    update({ vibes: [...room.vibes, v].sort((a, c) => a.start.localeCompare(c.start)) })
    setAdding(null)
    say(`${v.name} mix starts at ${fmt(v.start)}`)
  }

  const roomUrl = `https://baari.rvscript.com/r/${slug(room.name)}`
  const guestNames = [...new Set(visible.map((r) => r.who))]
  const guests = guestNames.length
  const fromMix = mixName

  return (
    <div className="pad scroll home">
      <div className="home-top">
        <div>
          <div className="home-name">{room.name || 'Your room'}</div>
        </div>
        <div className="top-actions">
          <ProfileButton />
        </div>
      </div>

      {/* one switch: can guests add songs right now? Off doesn't stop the music. */}
      {/* tap the card: QR code, link and posters. The switch alone turns guests on or off. */}
      <div className={`home-guests ${room.open ? 'is-on' : ''}`} role="button" tabIndex={0} aria-label="Invite guests" onClick={() => setInviting(true)}>
        {room.open && guests > 0 ? (
          // who's here: a little stack of faces makes the room feel alive
          <span className="home-guests-faces" aria-hidden>
            {guestNames.slice(0, 2).map((n) => (
              <i key={n} style={{ background: `hsl(${(n.charCodeAt(0) * 47) % 360} 70% 88%)`, color: `hsl(${(n.charCodeAt(0) * 47) % 360} 45% 32%)` }}>{n[0]}</i>
            ))}
            {guests > 2 && <i className="more">+{guests - 2}</i>}
          </span>
        ) : (
          // people, not a QR: the QR mark already sits on the right
          <span className="home-guests-icon" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.4c2.3.1 4 1.6 4.5 4.6" /></svg>
          </span>
        )}
        <span className="home-guests-text">
          <span>{room.open ? 'Guests can add songs' : 'Guests are off'}</span>
          <small>
            {!room.open ? 'The music keeps playing' : guests ? `${guests} here · ${guestNames.slice(0, 2).join(', ')}${guests > 2 ? '…' : ''}` : 'Waiting for someone to scan'}
          </small>
        </span>
        <span className="home-guests-qr" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3M21 14v.01M14 21h7M21 17v4" /></svg>
        </span>
        <button className="switch" role="switch" aria-checked={room.open} aria-label="Guests can add songs" onClick={(e) => { e.stopPropagation(); setGuestsOpen(!room.open) }}><i /></button>
      </div>

      {/* Now playing */}
      {(
      <div className="home-now" onClick={() => setFull(true)} role="button" aria-label="Open Now playing">
        <div className="home-now-art">
          <DotArt energy={live} discovery={0} seed={room.name} pitch={7} maxHeight={0.9} animate={playing} />
          {/* which mix is playing, on the mix's own art. Tap to switch to another. */}
          <button className="home-now-mix" onClick={(e) => { e.stopPropagation(); setSwitching(true) }} aria-label={`Playing from ${mixName}. Switch mix`}>
            {mixName}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
        {/* on a phone: the whole card opens Now playing; only skip and play sit on top, big and apart */}
        <div className="home-now-row">
          {/* the song's own cover, small, like any music app's mini player */}
          <SongCover title={now.title} who={now.who} size={52} />
          <div className="home-now-text">
            <div className="home-now-title">{now.title}</div>
            <div className="home-now-who">{now.who ? `${now.who}’s turn · ` : ''}{mmss(Math.max(0, songTotal - songAt))} left</div>
          </div>
          <button className="home-skip" onClick={(e) => { e.stopPropagation(); skipSong() }} aria-label="Skip song">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5l10 7-10 7zM17 5h2.5v14H17z" /></svg>
          </button>
          <button className="home-play" onClick={(e) => { e.stopPropagation(); togglePlay() }} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? '❚❚' : '▶'}
          </button>
        </div>
        {live !== base && <div className="home-now-status">{live > base ? 'Livelier' : 'Calmer'} for now</div>}
        <div className="home-now-pad" />
        {/* how far into the song, like any mini player */}
        <div className="home-now-bar"><span style={{ width: `${Math.min(100, (songAt / songTotal) * 100)}%` }} /></div>
      </div>
      )}

      {/* baari notices a pattern and offers a second mix, once */}
      <AnimatePresence>
        {offerShown && (
          <motion.div className="home-offer" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }}>
            <p>
              You keep making it {streak.dir < 0 ? 'calmer' : 'livelier'}. Save this as {streak.dir < 0 ? 'an evening' : 'a late-night'} mix?
            </p>
            <div className="home-offer-actions">
              <Button onClick={() => startAdding(true)}>Save it</Button>
              <button className="link-btn" onClick={() => { setOfferShown(false); setOfferDone(true) }}>No thanks</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Requests that need the host. The ring is the 5 minutes running down. */}
      <AnimatePresence initial={false}>
      {waiting.length > 0 && (
        <motion.section key="asking" className="home-sec" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0, transition: { delay: 0.25, duration: 0.25 } }} style={{ overflow: 'hidden' }}>
          <h3 className="home-h">Asking you</h3>
          <AnimatePresence initial={false}>
          {waiting.map((r) => {
            const left = Math.max(0, 1 - (clock - r.at) / WAIT_MS)
            return (
              <motion.div
                key={r.id}
                className="home-req"
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0, x: 0 }}
                exit={answerDir.current === 'play'
                  ? { opacity: 0, y: 40, scale: 0.96, transition: { duration: 0.3 } }
                  : { opacity: 0, x: -60, transition: { duration: 0.25 } }}
              >
                <span className="turn-avatar turn-avatar--ring">
                  <svg viewBox="0 0 36 36" aria-hidden>
                    <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="2.5" />
                    <circle cx="18" cy="18" r="16" fill="none" stroke="var(--warn-ink)" strokeWidth="2.5" strokeLinecap="round"
                      strokeDasharray={`${left * 100.5} 100.5`} transform="rotate(-90 18 18)" />
                  </svg>
                  <span>{r.who[0]}</span>
                </span>
                <span className="home-req-text">
                  <strong>{r.title}</strong>
                  <span className="feed-who"> · {r.who}</span>
                </span>
                <button className="ask-btn" onClick={() => answer(r, false)}>Skip</button>
                <button className="ask-btn is-on" onClick={() => answer(r, true)}>Play</button>
              </motion.div>
            )
          })}
          </AnimatePresence>
        </motion.section>
      )}
      </AnimatePresence>

      {/* Up next, as turns: one song per guest per round, a baari pick between rounds */}
      {(
        <section className="home-sec">
          <h3 className="home-h">Up next</h3>
          <p className="home-h-note">{guests ? `One song each, in turns · ${GUEST_SLOTS[room.guestSlot ?? 'next'].title.toLowerCase()}.` : `Playing ${mixName}. Guests’ songs join here, in turns, when they scan.`}</p>
          {/* hold the grip on the left and drag to change the order; tap a song or ··· for Play next / Remove / Block */}
          <Reorder.Group as="div" axis="y" values={visibleTurns} onReorder={(v) => setOrder(v.map((t) => t.key))} className="turn-list">
            {/* removed rows slide out to the left, then the rest glide up; a song joining the end fades in */}
            <AnimatePresence initial={false}>
            {visibleTurns.map((t, i) => (
              <TurnRow key={t.key} turn={t} first={i === 0} label={t.who ? (t.round > 1 ? `${t.who} again` : `${t.who}’s turn`) : t.round === 0 ? 'You picked' : fromMix} fresh={t.key === justAdded || (!!freshFrom && !t.who && t.round !== 0 && !freshFrom.includes(t.title))} onOpen={() => setPicked(t)} onRemove={() => quickRemove(t)} onPlay={() => playNow(t)} />
            ))}
            </AnimatePresence>
          </Reorder.Group>
          <p className="home-endless">Then more like {mixName}, non-stop.</p>
          {!guests && (
            <button className="home-invite" onClick={() => { settingsLink.invite = true; go('settings') }}>Show the QR code</button>
          )}
        </section>
      )}

      {/* Requests nobody answered in 5 minutes. Still one tap away. */}
      {missed.length > 0 && (
        <section className="home-sec">
          <h3 className="home-h">Missed</h3>
          {missed.map((r) => (
            <div key={r.id} className="home-missed">
              <span className="turn-avatar turn-avatar--dim">{r.who[0]}</span>
              <span className="home-req-text home-missed-text">
                <span><strong>{r.title}</strong><span className="feed-who"> · {r.who}</span></span>
                <small>Asked {ago(clock - r.at)}</small>
              </span>
              <button className="ask-btn" onClick={() => answer(r, true)}>Play</button>
              {/* dismiss it, with Undo */}
              <button className="turn-more-btn turn-remove" aria-label={`Dismiss ${r.title}`} onClick={() => {
                setRequests((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: 'played' } : x)))
                say(`Dismissed ${r.title}`, { label: 'Undo', run: () => setRequests((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: 'missed' } : x))) })
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M7 7l10 10M17 7L7 17" /></svg>
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Mixes: only a list once there's more than one */}
      {room.vibes.some((v) => v.start) && (
        <section className="home-sec">
          <h3 className="home-h">Today</h3>
          <div className="home-vibe">
            <span className="home-vibe-time">Open</span>
            <span className="home-vibe-name">{room.name ? `${room.name} mix` : 'Your mix'}</span>
            <span className="home-vibe-what">{BAND_WORD[band(room.energy)]}</span>
          </div>
          {room.vibes.filter((v) => v.start).map((v) => (
            <div key={v.name + v.start} className="home-vibe">
              <span className="home-vibe-time">{fmt(v.start)}</span>
              <span className="home-vibe-name">{v.name}</span>
              <span className="home-vibe-what">{BAND_WORD[band(v.energy)]}</span>
            </div>
          ))}
        </section>
      )}

      {/* how it's been going: today's headline, tap for Insights */}
      <InsightsCard />

      <Sheet open={!!adding} title="New mix" onClose={() => setAdding(null)} done={false}>
        {adding && (
          <div className="add-vibe">
            <div className="add-q">Name</div>
            <div className="chip-row">
              {['Morning', 'Evening', 'Late night'].map((n) => (
                <button key={n} className={`chip chip--sm ${adding.name === n ? 'is-on' : ''}`} onClick={() => setAdding({ ...adding, name: n, start: n === 'Morning' ? '08:00' : n === 'Evening' ? '18:00' : '22:00' })}>
                  {n}
                </button>
              ))}
            </div>
            <div className="add-q">Starts at</div>
            <input className="add-time" type="time" value={adding.start} onChange={(e) => setAdding({ ...adding, start: e.target.value })} />
            <div className="add-q">How should it sound?</div>
            <div className="segmented">
              {[['Calm', 0.15], ['Easy-going', 0.5], ['Lively', 0.85]].map(([l, v]) => (
                <button key={l} className={BAND_WORD[band(adding.energy)] === l ? 'is-on' : ''} onClick={() => setAdding({ ...adding, energy: v as number })}>
                  {l}
                </button>
              ))}
            </div>
            <div className="segmented" style={{ marginTop: 8 }}>
              {[['Retro', 0.15], ['Old and new', 0.5], ['Latest', 0.85]].map(([l, v]) => (
                <button key={l} className={eraPhrase({ ...room, era: adding.era }) === eraPhrase({ ...room, era: v as number }) ? 'is-on' : ''} onClick={() => setAdding({ ...adding, era: v as number })}>
                  {l}
                </button>
              ))}
            </div>
            <p className="micro">Languages and guest rules stay the same all day.</p>
            <div style={{ marginTop: 16 }}>
              <Button onClick={saveVibe}>Add {adding.name.toLowerCase()} mix</Button>
              <button className="link-btn add-cancel" onClick={() => setAdding(null)}>Cancel</button>
            </div>
          </div>
        )}
      </Sheet>
      {/* Invite: everything a host needs to bring guests in, one tap from Room home */}
      <Sheet open={inviting} title="Invite guests" onClose={() => setInviting(false)} done={false}>
        <div className="invite-sheet">
          <div className="invite-qr"><QR value={roomUrl} className="qr" /></div>
          <p className="invite-url">{roomUrl.replace('https://', '')}</p>
          {!room.open && <p className="invite-off">Guests are off. They can scan, but can’t add songs until you turn guests on.</p>}
          <div className="sheet-actions">
            <button className="sheet-action add-choice" onClick={async () => { try { await navigator.clipboard.writeText(roomUrl) } catch { /* no clipboard */ } setInviting(false); say('Link copied') }}>
              <span className="add-choice-icon" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg></span>
              <span className="add-choice-text"><strong>Copy link</strong><span>Send it in a group chat</span></span>
            </button>
            <button className="sheet-action add-choice" onClick={() => { setInviting(false); say('QR code saved to Photos (simulated)') }}>
              <span className="add-choice-icon" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg></span>
              <span className="add-choice-text"><strong>Save QR code</strong><span>To print or put on a screen</span></span>
            </button>
            <button className="sheet-action add-choice" onClick={() => { setInviting(false); settingsLink.invite = true; go('settings') }}>
              <span className="add-choice-icon" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></svg></span>
              <span className="add-choice-text"><strong>Posters</strong><span>Ready-made, with your QR code</span></span>
            </button>
          </div>
        </div>
      </Sheet>
      {/* Sound: nudge what plays next. Never changes the mix itself; Undo and Back to mix are always one tap away. */}
      <Sheet open={sounding} title="Sound" onClose={() => setSounding(false)}>
        <div className="sound-sheet">
        <div className="home-nudge">
          <button className={live <= 0 ? 'is-end' : ''} onClick={() => nudge(-1)}>− Calmer</button>
          <span className="home-nudge-meter" aria-label={`Sound: ${BAND_WORD[b]}`}>
            <span className="home-nudge-dots">
              {[0, 1, 2, 3, 4].map((i) => <i key={i} className={`${i <= Math.round(live * 4) ? 'is-on' : ''} ${i === Math.round(base * 4) ? 'is-base' : ''}`} />)}
            </span>
            <span className="home-nudge-word">{BAND_WORD[b]}</span>
          </span>
          <button className={live >= 1 ? 'is-end' : ''} onClick={() => nudge(1)}>Livelier +</button>
        </div>
        <AnimatePresence>
          {/* a tap says what changed, with Undo; once it fades, a quiet way back to the mix as it was made */}
          {nudgeNote ? (
            <motion.p key="note" className="home-nudge-note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              {nudgeNote}
              {undo && <button className="home-nudge-link" onClick={undoNudge}>Undo</button>}
            </motion.p>
          ) : live !== base ? (
            <motion.p key="off" className="home-nudge-note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              {live > base ? 'Livelier' : 'Calmer'} than {mixName}, for now.
              <button className="home-nudge-link" onClick={backToMix}>Back to mix</button>
            </motion.p>
          ) : null}
        </AnimatePresence>
          <h3 className="home-h sound-next-h">Next from the mix</h3>
          {visibleTurns.filter((t) => !t.who && t.round !== 0).slice(0, 3).map((t) => (
            <div key={t.title} className={`sound-next ${freshFrom && !freshFrom.includes(t.title) ? 'is-fresh' : ''}`}>
              <SongCover title={t.title} who={null} size={36} />
              <span>{t.title}</span>
            </div>
          ))}
        </div>
      </Sheet>
      {/* Switch mix now: every mix in the library, one tap */}
      <Sheet open={switching} title="Switch mix" onClose={() => setSwitching(false)} done={false}>
        <div className="sheet-actions">
          {[{ name: room.name ? `${room.name} mix` : 'Your mix', energy: room.energy, songs: room.mainSongs ?? [] }, ...room.vibes.map((v) => ({ name: v.name.endsWith('mix') ? v.name : `${v.name} mix`, energy: v.energy, songs: v.songs ?? [] }))].map((m) => (
            <button key={m.name} className="sheet-action" onClick={() => {
              setMixName(m.name)
              setLive(m.energy)
              setBase(m.energy)
              setNudges(0)
              setUndo(null)
              if (m.songs[0]) setNow({ title: m.songs[0], who: null })
              setSwitching(false)
              say(`Playing from ${m.name}`)
            }}>
              {m.name} {m.name === mixName && <span className="set-row-sub"> · playing</span>}
            </button>
          ))}
          <button className="sheet-action" onClick={() => go('mixes')}>Open your music ›</button>
          <button className="link-btn add-cancel" onClick={() => setSwitching(false)}>Cancel</button>
        </div>
      </Sheet>

      {/* What the host can do with one queued song */}
      <Sheet open={!!picked} title={picked?.title ?? ''} onClose={closePicked} done={false}>
        {picked && (
          <div className="sheet-actions">
            <p className="micro" style={{ marginTop: 0 }}>{picked.who ? `${picked.who}’s song` : `From ${mixName}`}</p>
            {/* a quick listen before deciding: only on this phone, the room doesn't hear it */}
            <div className="pv">
              <SongCover title={picked.title} who={picked.who} size={56} />
              <div className="pv-text">
                <span>{previewing === picked.title ? 'Previewing on your phone' : 'Preview'}</span>
                <span className="pv-bar"><i style={{ width: `${previewing === picked.title ? (pvAt / PREVIEW) * 100 : 0}%` }} /></span>
                <small>{previewing === picked.title ? `0:${String(Math.max(0, Math.ceil(PREVIEW - pvAt))).padStart(2, '0')} left · guests don’t hear it` : '15 seconds · only you hear it'}</small>
              </div>
              <button className="pv-play" onClick={() => (previewing === picked.title ? stopPreview() : startPreview(picked.title))} aria-label={previewing === picked.title ? 'Stop preview' : 'Play preview'}>
                {previewing === picked.title ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
                )}
              </button>
            </div>
            <button className="sheet-action" onClick={() => { setOrder([picked.key, ...turns.slice(0, 6).map((t) => t.key).filter((k) => k !== picked.key)]); closePicked(); say(`${picked.title} plays next`) }}>Play next</button>
            <button className="sheet-action" onClick={() => { drop(picked); closePicked(); say('Removed from the queue') }}>Remove from queue</button>
            {picked.who && (
              <button className="sheet-action sheet-action--danger" onClick={() => { block(picked.who!); closePicked() }}>Block {picked.who}</button>
            )}
            <button className="link-btn add-cancel" onClick={closePicked}>Cancel</button>
          </div>
        )}
      </Sheet>

      {/* tap the playing card: the song, full screen */}
      <AnimatePresence>
        {full && (
          <NowPlaying
            title={now.title}
            who={now.who}
            mixName={mixName}
            playing={playing}
            at={Math.min(songAt, songTotal)}
            saved={room.saved.includes(now.title)}
            next={turns.slice(0, 3).map((t) => ({ key: t.key, title: t.title, who: t.who, label: turnLabel(t) }))}
            onClose={() => setFull(false)}
            onToggle={togglePlay}
            onSkip={skipSong}
            onSave={toggleSave}
            sound={live === base ? `Sound · ${BAND_WORD[b]}` : `${live > base ? 'Livelier' : 'Calmer'} for now`}
            soundLevel={Math.round(live * 4)}
            soundOff={live !== base}
            onSound={() => setSounding(true)}
            onSwitchMix={() => { setFull(false); setSwitching(true) }}
          />
        )}
      </AnimatePresence>

      {toast}
    </div>
  )
}


/** One song in Up next: grip on the left to drag, its cover, and ··· on the right for Play next / Remove / Block. */
function TurnRow({ turn: t, first, label, fresh, onOpen, onRemove, onPlay }: { turn: Turn; first: boolean; label: string; fresh?: boolean; onOpen: () => void; onRemove: () => void; onPlay: () => void }) {
  const controls = useDragControls()
  return (
    <Reorder.Item as="div" value={t} dragListener={false} dragControls={controls} className={`turn turn--drag ${fresh ? 'is-fresh' : ''}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, x: 0 }} exit={{ opacity: 0, x: -80, transition: { duration: 0.22, ease: 'easeIn' } }} whileDrag={{ scale: 1.02, boxShadow: '0 10px 28px rgba(30, 22, 38, 0.18)', zIndex: 2 }}>
      <span className="turn-grip" onPointerDown={(e) => controls.start(e)} aria-label={`Drag ${t.title} to reorder`} role="button">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
      </span>
      {/* ▶ on the cover plays this song now, in the room. Preview and Play next are in the sheet (tap the title). */}
      <button className="turn-cover" onClick={onPlay} aria-label={`Play ${t.title} now`}>
        <SongCover title={t.title} who={t.who} />
        <span className="turn-cover-play" aria-hidden>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </button>
      <button className="turn-open" onClick={onOpen}>
        <span className="turn-text">
          <span className="turn-who">
            {label}
            {first && <span className="turn-next"> · next</span>}
          </span>
          <span className="turn-title">{t.title}</span>
        </span>
      </button>
      {/* remove is one tap; Play next and Block are in the sheet that opens when you tap the song */}
      <button className="turn-more-btn turn-remove" onClick={onRemove} aria-label={`Remove ${t.title}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M7 7l10 10M17 7L7 17" /></svg>
      </button>
    </Reorder.Item>
  )
}

/** how long ago, in words a host reads at a glance */
function ago(ms: number) {
  const m = Math.floor(ms / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return `${h} hr${h > 1 ? 's' : ''} ago`
}

function fmt(t: string) {
  const [h, m] = t.split(':').map(Number)
  const ap = h >= 12 ? 'pm' : 'am'
  const hh = h % 12 || 12
  return m ? `${hh}:${String(m).padStart(2, '0')}${ap}` : `${hh}${ap}`
}
