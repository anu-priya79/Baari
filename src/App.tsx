import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { emptyRoom, type Room } from './room'
import { SCREENS, SCREEN_LABEL, StoreContext, type Screen, type Store } from './store'
import { synth } from './audio'
import { LabPanel } from './components/LabPanel'
import { LogoBoard } from './components/LogoBoard'
import { ArtStyleContext, type ArtStyle } from './components/RoomArt'
import { VibeVariantContext, RulesVariantContext, PosterVariantContext, GuestsVariantContext, type VibeVariant, type RulesVariant, type PosterVariant, type GuestsVariant } from './variants'
import { Splash } from './screens/Splash'
import { Welcome } from './screens/Welcome'
import { Hosting } from './screens/Hosting'
import { Vibe } from './screens/Vibe'
import { Rules } from './screens/Rules'
import { Summary } from './screens/Summary'
import { SignIn } from './screens/SignIn'
import { Invite } from './screens/Invite'
import { Entering } from './screens/Entering'
import { Home } from './screens/Home'
import { Music } from './screens/Music'
import { Settings } from './screens/Settings'
import { Mixes } from './screens/Mixes'
import { You } from './screens/You'
import { GuestStart, GuestJoin, GuestName, GuestPick, GuestTurn } from './screens/Guest'
import { Insights } from './screens/Insights'
import { TabBar, TAB_SCREENS } from './components/TabBar'
import { useToast } from './components/ui'

const VIEWS: Record<Screen, () => React.ReactElement> = {
  splash: Splash,
  welcome: Welcome,
  hosting: Hosting,
  vibe: Vibe,
  rules: Rules,
  summary: Summary,
  signin: SignIn,
  music: Music,
  invite: Invite,
  entering: Entering,
  home: Home,
  settings: Settings,
  mixes: Mixes,
  you: You,
  insights: Insights,
  gstart: GuestStart,
  gjoin: GuestJoin,
  gname: GuestName,
  gpick: GuestPick,
  gturn: GuestTurn,
}

export interface VisitLog {
  screen: Screen
  ms: number
}

export type Accent = 'duo' | 'orange' | 'magenta' | 'violet'
export type ViewMode = 'single' | 'board' | 'logos'

/** Screens shown side by side in board view, for judging the visual direction at a glance. */
export const BOARD_SCREENS: Screen[] = ['splash', 'welcome', 'summary', 'entering']

// iPhone 15 Pro Max, in points: 430×932 screen, 55pt display corners, Dynamic Island 126×37 at 11pt from the top,
// status bar / top safe area 59pt, home indicator 134×5 with a 34pt bottom safe area.
const DARK_STATUS: Screen[] = ['splash', 'entering', 'gstart', 'gjoin', 'gname', 'gpick', 'gturn'] // light status bar text
const DARK_BOTTOM: Screen[] = ['splash', 'entering', 'gstart', 'gjoin', 'gname', 'gpick', 'gturn'] // light home indicator

function StatusIcons() {
  return (
    <span className="sb-icons" aria-hidden>
      {/* cellular */}
      <svg width="19" height="12" viewBox="0 0 19 12" fill="currentColor">
        <rect x="0" y="8" width="3.2" height="4" rx="1" />
        <rect x="5.1" y="5.5" width="3.2" height="6.5" rx="1" />
        <rect x="10.2" y="3" width="3.2" height="9" rx="1" />
        <rect x="15.3" y="0" width="3.2" height="12" rx="1" />
      </svg>
      {/* wi-fi */}
      <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
        <path d="M8.5 2.3c2.3 0 4.4.9 6 2.4l1.2-1.2A10.1 10.1 0 0 0 8.5.6 10.1 10.1 0 0 0 1.3 3.5l1.2 1.2a8.4 8.4 0 0 1 6-2.4Z" />
        <path d="M8.5 5.6c1.4 0 2.7.5 3.7 1.4l1.2-1.2a7 7 0 0 0-9.8 0L4.8 7c1-.9 2.3-1.4 3.7-1.4Z" />
        <path d="M8.5 8.8c.6 0 1.1.2 1.5.6L8.5 11 7 9.4c.4-.4.9-.6 1.5-.6Z" />
      </svg>
      {/* battery */}
      <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
        <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" opacity="0.4" />
        <rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" />
        <path d="M25 4.4v4.2c.8-.3 1.4-1.2 1.4-2.1S25.8 4.7 25 4.4Z" fill="currentColor" opacity="0.4" />
      </svg>
    </span>
  )
}

/** Lab: show a sample message inside the phone, to compare message styles */
function DemoToast() {
  const [toast, say] = useToast()
  useEffect(() => {
    const show = () => say('Removed Chai & Rain', { label: 'Undo', run: () => {} })
    window.addEventListener('baari:toastdemo', show)
    return () => window.removeEventListener('baari:toastdemo', show)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return toast
}

function Phone({ screen, dir }: { screen: Screen; dir: number }) {
  const View = VIEWS[screen]
  const dark = DARK_STATUS.includes(screen)
  const darkBottom = DARK_BOTTOM.includes(screen)
  return (
    <div className="phone">
      <span className="phone-btn phone-btn--action" />
      <span className="phone-btn phone-btn--volup" />
      <span className="phone-btn phone-btn--voldown" />
      <span className="phone-btn phone-btn--power" />
      <div className="phone-screen">
        <DemoToast />
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.div
            key={screen}
            className={`screen ${TAB_SCREENS.includes(screen) ? 'screen--tabs' : ''}`}
            custom={dir}
            // splash → welcome is one continuous moment (Welcome animates its own arrival), so no slide here
            initial={screen === 'welcome' && dir > 0 ? { x: 0, opacity: 1 } : { x: dir * 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={screen === 'splash' ? { opacity: 0, transition: { duration: 0.3, delay: 0.25 } } : { x: dir * -60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          >
            <View />
          </motion.div>
        </AnimatePresence>
        {TAB_SCREENS.includes(screen) && <TabBar />}
        <div className={`statusbar ${dark ? 'statusbar--light' : ''}`}>
          <span className="sb-side"><span className="sb-time">9:41</span></span>
          <span className="sb-side"><StatusIcons /></span>
        </div>
        <div className="island" />
        <div className={`home-indicator ${darkBottom ? 'home-indicator--light' : ''}`} />
      </div>
    </div>
  )
}

/** Phones are designed at real iPhone 15 Pro Max size (430×932 screen + frame) and zoomed to fit the space available. */
function useFitZoom(view: ViewMode, panel: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const { width, height } = el.getBoundingClientRect()
      const phoneW = 454, phoneH = 956
      const labelH = view === 'board' ? 32 : 0
      const n = view === 'board' ? BOARD_SCREENS.length : 1
      const gap = 28
      const byH = (height - 40 - labelH) / phoneH
      const byW = (width - 40 - gap * (n - 1)) / (phoneW * n)
      setZoom(Math.min(1, byH, byW))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [view, panel])
  return [ref, zoom] as const
}

export default function App() {
  const [room, setRoom] = useState<Room>(emptyRoom)
  const [screen, setScreen] = useState<Screen>('splash')
  const [dir, setDir] = useState(1)
  const [sound, setSound] = useState(true)
  const [panel, setPanel] = useState(true)
  const [accent, setAccent] = useState<Accent>('duo')
  const [art, setArt] = useState<ArtStyle>('dots')
  const [vibeVariant, setVibeVariant] = useState<VibeVariant>('fader')
  const [rulesVariant, setRulesVariant] = useState<RulesVariant>('below')
  const [posterVariant, setPosterVariant] = useState<PosterVariant>('marquee')
  const [guestsVariant, setGuestsVariant] = useState<GuestsVariant>('some')
  const [view, setView] = useState<ViewMode>('single')
  const [log, setLog] = useState<VisitLog[]>([])
  const [centerRef, zoom] = useFitZoom(view, panel)
  const [enteredAt, setEnteredAt] = useState(() => performance.now())

  const go = useCallback(
    (s: Screen) => {
      const now = performance.now()
      setLog((l) => [...l, { screen, ms: now - enteredAt }])
      setEnteredAt(now)
      setDir(SCREENS.indexOf(s) >= SCREENS.indexOf(screen) ? 1 : -1)
      setScreen(s)
    },
    [screen, enteredAt],
  )

  const store: Store = useMemo(
    () => ({
      room,
      update: (patch) => setRoom((r) => ({ ...r, ...patch })),
      screen,
      go,
      next: () => go(SCREENS[Math.min(SCREENS.length - 1, SCREENS.indexOf(screen) + 1)]),
      back: () => go(SCREENS[Math.max(0, SCREENS.indexOf(screen) - 1)]),
      sound,
    }),
    [room, screen, go, sound],
  )

  useEffect(() => {
    synth.setMuted(!sound)
  }, [sound])

  // Leaving the final screen should silence the room music.
  useEffect(() => {
    if (screen !== 'entering') synth.stop(0.4)
  }, [screen])

  // Board view is for looking, not listening.
  useEffect(() => {
    if (view !== 'single') synth.stop(0.2)
  }, [view])

  // "H" hides the lab panel so test participants only see the phone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return
      if (e.key.toLowerCase() === 'h') setPanel((p) => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const reset = () => {
    setRoom(emptyRoom)
    setLog([])
    setEnteredAt(performance.now())
    setDir(-1)
    setScreen('splash')
  }

  return (
    <ArtStyleContext.Provider value={art}>
    <VibeVariantContext.Provider value={vibeVariant}>
    <RulesVariantContext.Provider value={rulesVariant}>
    <PosterVariantContext.Provider value={posterVariant}>
    <GuestsVariantContext.Provider value={guestsVariant}>
    <StoreContext.Provider value={store}>
      <div className={`stage ${panel ? '' : 'stage--solo'}`} data-accent={accent}>
        <div className="stage-center" ref={centerRef} style={{ '--zoom': zoom } as React.CSSProperties}>
          {view === 'logos' ? (
            <LogoBoard />
          ) : view === 'single' ? (
            <Phone screen={screen} dir={dir} />
          ) : (
            <div className="board">
              {BOARD_SCREENS.map((s) => (
                <div key={s} className="board-col">
                  <div className="board-label">{SCREEN_LABEL[s]}</div>
                  {/* each phone gets its own fixed screen; navigation inside them is disabled */}
                  <StoreContext.Provider
                    value={{ ...store, screen: s, sound: false, go: () => {}, next: () => {}, back: () => {} }}
                  >
                    <Phone screen={s} dir={1} />
                  </StoreContext.Provider>
                </div>
              ))}
            </div>
          )}
          {!panel && <div className="solo-hint">Press H for the lab panel</div>}
        </div>
        {panel && (
          <LabPanel
            sound={sound}
            setSound={setSound}
            reset={reset}
            log={log}
            setRoom={setRoom}
            accent={accent}
            setAccent={setAccent}
            art={art}
            setArt={setArt}
            vibeVariant={vibeVariant}
            setVibeVariant={setVibeVariant}
            rulesVariant={rulesVariant}
            setRulesVariant={setRulesVariant}
            posterVariant={posterVariant}
            setPosterVariant={setPosterVariant}
            guestsVariant={guestsVariant}
            setGuestsVariant={setGuestsVariant}
            view={view}
            setView={setView}
          />
        )}
      </div>
    </StoreContext.Provider>
    </GuestsVariantContext.Provider>
    </PosterVariantContext.Provider>
    </RulesVariantContext.Provider>
    </VibeVariantContext.Provider>
    </ArtStyleContext.Provider>
  )
}
