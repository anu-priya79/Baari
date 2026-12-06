// iOS 26 floating Liquid Glass tab bar: a glass capsule (Room · Music · Settings) and, beside it, a round + that asks: a song or a mix?
// Profile isn't a tab: it's the avatar at the top right of Room and Music.
// Never shown during onboarding or the "You're live" moment.

import { useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, animate } from 'framer-motion'
import { useStore, type Screen } from '../store'
import { Sheet } from './ui'
import { mixLink } from '../screens/Mixes'
import { NewMix, IDEAS } from '../screens/NewMix'
import { songsFor } from '../songs'
import type { MusicSource, Vibe } from '../room'
import type { Playlist } from '../playlists'

export const TAB_SCREENS: Screen[] = ['home', 'settings', 'mixes', 'you']

const tabOf = (s: Screen) => (s === 'mixes' ? 'music' : s === 'settings' ? 'settings' : s === 'you' ? 'none' : 'room')

export function TabBar() {
  const { screen, go, room, update } = useStore()
  const active = tabOf(screen)
  // Liquid Glass selection: one glass pill that glides to the tapped tab, swelling a little
  // as it travels (like a drop of glass being pushed), then settling. It can also be dragged:
  // press on the bar and slide, the pill lifts and follows your finger, let go to pick that tab.
  const tabEls = useRef<Record<string, HTMLButtonElement | null>>({})
  const navRef = useRef<HTMLElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  const fromDrag = useRef(false)
  const spring = { type: 'spring', stiffness: 380, damping: 30 } as const
  // settle the pill on a tab: from a tap it swells on the way, from a drag it just sets down
  const settle = (key: string, swellOnTheWay: boolean) => {
    const pill = pillRef.current
    const el = tabEls.current[key]
    if (!pill || !el) return
    const to = { x: el.offsetLeft, width: el.offsetWidth }
    const swell = { duration: swellOnTheWay ? 0.5 : 0.35, ease: [0.22, 1, 0.36, 1] } as const
    return animate(pill,
      { ...to, opacity: 1, scaleX: swellOnTheWay ? [1, 1.14, 1] : 1, scaleY: swellOnTheWay ? [1, 1.1, 1] : 1, '--lens': swellOnTheWay ? [0, 1, 0] : 0 } as any,
      { x: spring, width: spring, opacity: { duration: 0.15 }, scaleX: swell, scaleY: swell, '--lens': swell } as any)
  }
  useLayoutEffect(() => {
    const pill = pillRef.current
    const el = tabEls.current[active]
    if (!pill) return
    if (!el) { pill.style.opacity = '0'; placed.current = false; return }
    if (!placed.current) {
      placed.current = true
      animate(pill, { x: el.offsetLeft, width: el.offsetWidth, opacity: 1 }, { duration: 0 })
      return
    }
    const a = settle(active, !fromDrag.current)
    fromDrag.current = false
    return () => a?.stop()
  }, [active])
  // New mix slides up as a tall sheet over whatever tab you're on
  const [creating, setCreating] = useState(false)
  const openCreate = () => {
    setCreating(true)
  }
  const showMix = (i: number) => {
    setCreating(false)
    mixLink.openMix = i
    go('mixes')
    window.dispatchEvent(new Event('baari:mixlink'))
  }
  const importPlaylist = (pl: Playlist, source: MusicSource) => {
    const v: Vibe = { name: pl.name, start: '', energy: pl.energy, era: pl.era, songs: songsFor(pl.energy, pl.name, 12), source }
    update({ vibes: [...room.vibes, v] })
    showMix(room.vibes.length)
  }
  const goTab = (s: Screen) => { setCreating(false); go(s) }
  const TABS: [string, Screen][] = [['room', 'home'], ['music', 'mixes'], ['settings', 'settings']]
  const drag = useRef<{ id: number; startX: number; on: boolean } | null>(null)
  const justDragged = useRef(false)
  // finger position in the bar's own (unscaled) pixels: the phone frame is drawn scaled on screen
  const localX = (clientX: number) => {
    const nav = navRef.current!
    const r = nav.getBoundingClientRect()
    return (clientX - r.left) / (r.width / nav.offsetWidth)
  }
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.tab-add')) return
    drag.current = { id: e.pointerId, startX: e.clientX, on: false }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    const pill = pillRef.current
    if (!d || d.id !== e.pointerId || !pill) return
    if (!d.on) {
      if (Math.abs(e.clientX - d.startX) < 6) return // still a tap
      d.on = true
      try { navRef.current!.setPointerCapture(e.pointerId) } catch { /* not a live pointer */ }
      // lift: the pill grows and turns clear, like a drop of glass picked up
      animate(pill, { scaleX: 1.18, scaleY: 1.14, opacity: 1, '--lens': 1 } as any, { duration: 0.22, ease: [0.22, 1, 0.36, 1] })
    }
    const first = tabEls.current.room!, last = tabEls.current.settings!
    const w = first.offsetWidth
    const x = Math.min(last.offsetLeft, Math.max(first.offsetLeft, localX(e.clientX) - w / 2))
    // a stiff spring, so it trails the finger a touch, like something with weight
    animate(pill, { x, width: w }, { type: 'spring', stiffness: 900, damping: 50 })
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || !d.on) return
    justDragged.current = true
    setTimeout(() => { justDragged.current = false }, 0)
    // drop on whichever tab is nearest the finger
    const fx = localX(e.clientX)
    let best = TABS[0]
    let bestDist = Infinity
    for (const t of TABS) {
      const el = tabEls.current[t[0]]!
      const dist = Math.abs(el.offsetLeft + el.offsetWidth / 2 - fx)
      if (dist < bestDist) { bestDist = dist; best = t }
    }
    if (best[0] === active) settle(active, false)
    else { fromDrag.current = true; goTab(best[1]) }
  }
  // + means "add something": a song now, or a whole mix. Asking once beats guessing.
  const [adding, setAdding] = useState(false)
  const pick = (song: boolean) => {
    setAdding(false)
    if (!song) return openCreate()
    mixLink.findSong = true
    go('mixes')
    // already on Music: tell it directly, since going to the same screen changes nothing
    window.dispatchEvent(new Event('baari:mixlink'))
  }
  return (
    <>
    <div className="tabbar-wrap">
      <nav ref={navRef} className="tabbar" aria-label="Main" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={(e) => { if (justDragged.current) { e.stopPropagation(); e.preventDefault() } }}>
        <span ref={pillRef} className="tab-pill" aria-hidden />
        <button ref={(el) => { tabEls.current.room = el }} className={`tab ${active === 'room' ? 'is-on' : ''}`} onClick={() => goTab('home')} aria-current={active === 'room' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2" /></svg>
          <span>Room</span>
        </button>
        <button ref={(el) => { tabEls.current.music = el }} className={`tab ${active === 'music' ? 'is-on' : ''}`} onClick={() => goTab('mixes')} aria-current={active === 'music' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
          <span>Music</span>
        </button>
        <button ref={(el) => { tabEls.current.settings = el }} className={`tab ${active === 'settings' ? 'is-on' : ''}`} onClick={() => goTab('settings')} aria-current={active === 'settings' ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
          <span>Settings</span>
        </button>
        {/* one bar: the + lives at the end of it, as a round button, instead of floating beside it */}
        <button className="tab-add" onClick={() => setAdding(true)} aria-label="Add a song or mix">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </nav>
    </div>
    <Sheet open={adding} title="Add" onClose={() => setAdding(false)} done={false}>
      <div className="sheet-actions">
        <button className="sheet-action add-choice" onClick={() => pick(true)}>
          <span className="add-choice-icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
          </span>
          <span className="add-choice-text">
            <strong>A song</strong>
            <span>Find any song and play it next</span>
          </span>
        </button>
        <button className="sheet-action add-choice" onClick={() => pick(false)}>
          <span className="add-choice-icon" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h11M3 12h11M3 18h7" /><path d="M18 13l.9 2.1L21 16l-2.1.9L18 19l-.9-2.1L15 16l2.1-.9z" fill="currentColor" stroke="none" /><path d="M18.5 4.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="currentColor" stroke="none" /></svg>
          </span>
          <span className="add-choice-text">
            <strong>A mix</strong>
            <span>Describe a sound, baari fills it with songs</span>
          </span>
        </button>
        <button className="link-btn add-cancel" onClick={() => setAdding(false)}>Cancel</button>
      </div>
    </Sheet>

    {/* New mix: a tall iOS-style sheet over the current tab. The tab you were on peeks above it. */}
    <AnimatePresence>
      {creating && (
        <>
          <motion.div className="newmix-scrim" onClick={() => setCreating(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            className="newmix-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 40 }}
          >
            <NewMix
              starters={room.kind === 'other' ? [] : (IDEAS[room.kind] ?? IDEAS.other).filter(([n]) => !room.vibes.some((v) => v.name === n)).map(([name, energy, start]) => ({ name, energy, start }))}
              onClose={() => setCreating(false)}
              onMade={showMix}
              onImport={importPlaylist}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
    </>
  )
}

/** The host's avatar, top right of Room and Music. Opens their profile. */
export function ProfileButton() {
  const { go } = useStore()
  return (
    <button className="profile-btn" onClick={() => go('you')} aria-label="Your profile">A</button>
  )
}
