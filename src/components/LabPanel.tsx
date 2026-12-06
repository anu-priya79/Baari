// The side panel for the designer: jump between screens, load test scenarios,
// see what the system understood, and read time-per-screen during tests.

import { useEffect, useState } from 'react'
import { HOST_SCREENS, GUEST_SCREENS, SCREEN_LABEL, useStore } from '../store'
import { guest, type GuestTurnState } from '../screens/Guest'
import { emptyRoom, energyPhrase, eraPhrase, GUEST_MODES, listPhrase, KIND_LABEL, type Room } from '../room'
import { SAMPLE_PHRASES, understand } from '../understand'
import type { Accent, ViewMode, VisitLog } from '../App'
import type { ArtStyle } from './RoomArt'
import type { VibeVariant, RulesVariant, PosterVariant, GuestsVariant } from '../variants'

interface Props {
  sound: boolean
  setSound: (s: boolean) => void
  reset: () => void
  log: VisitLog[]
  setRoom: (r: Room) => void
  accent: Accent
  setAccent: (a: Accent) => void
  art: ArtStyle
  setArt: (a: ArtStyle) => void
  vibeVariant: VibeVariant
  setVibeVariant: (v: VibeVariant) => void
  rulesVariant: RulesVariant
  setRulesVariant: (v: RulesVariant) => void
  posterVariant: PosterVariant
  setPosterVariant: (v: PosterVariant) => void
  guestsVariant: GuestsVariant
  setGuestsVariant: (v: GuestsVariant) => void
  view: ViewMode
  setView: (v: ViewMode) => void
}

export function LabPanel({ sound, setSound, reset, log, setRoom, vibeVariant, setVibeVariant, rulesVariant, setRulesVariant, posterVariant, setPosterVariant, guestsVariant, setGuestsVariant }: Props) {
  const { room, screen, go, update } = useStore()

  const loadScenario = (key: string) => {
    const text = SAMPLE_PHRASES[key]
    const { patch } = understand(text)
    setRoom({ ...emptyRoom, ...patch, description: text })
    go('summary')
  }


  const total = log.reduce((a, b) => a + b.ms, 0)

  // message (toast) styles to compare; picking one shows a sample in the phone
  // the panel has two groups, Host and Guest; each folds away so you can focus on one side
  const [openGroups, setOpenGroups] = useState<{ host: boolean; guest: boolean }>(() => {
    try { return { host: true, guest: true, ...JSON.parse(localStorage.getItem('baari-lab-groups') ?? '{}') } } catch { return { host: true, guest: true } }
  })
  const toggleGroup = (g: 'host' | 'guest') => setOpenGroups((o) => {
    const next = { ...o, [g]: !o[g] }
    localStorage.setItem('baari-lab-groups', JSON.stringify(next))
    return next
  })
  // each side restarts on its own: Host from the splash, Guest from the scan (the host's room stays as it is)
  const restartGuest = () => {
    guest.name = ''
    guest.picked = null
    guest.turn = 'line'
    guest.approved = false
    setGuestTurn('line')
    setGuestYes(false)
    go('gstart')
  }
  const GroupHead = ({ id, title, sub, restart }: { id: 'host' | 'guest'; title: string; sub: string; restart: () => void }) => (
    <div className={`lab-group-head ${openGroups[id] ? 'is-open' : ''}`}>
      <button className="lab-group-toggle" onClick={() => toggleGroup(id)} aria-expanded={openGroups[id]}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        <span>
          <span className="lab-group-title">{title}</span>
          <span className="lab-group-sub">{sub}</span>
        </span>
      </button>
      <button className="lab-btn lab-btn--sm" onClick={restart}>Restart</button>
    </div>
  )

  const [guestEntry, setGuestEntry] = useState(guest.entry)
  const [guestTurn, setGuestTurn] = useState<GuestTurnState>(guest.turn)
  const [guestYes, setGuestYes] = useState(guest.approved)
  // a turn state for the guest; "yes" = an asked-about song the host approved (it joins the line, with a card)
  const setTurnState = (id: GuestTurnState | 'yes') => {
    const turn: GuestTurnState = id === 'yes' ? 'line' : id
    guest.turn = turn
    guest.approved = id === 'yes'
    guest.yesSeen = false
    if (!guest.picked) guest.picked = 'Midnight Drive'
    setGuestTurn(turn); setGuestYes(id === 'yes')
    window.dispatchEvent(new Event('baari:guestturn'))
  }
  const sayYes = () => setTurnState('yes')
  const [toastStyle, setToastStyle] = useState<'dark' | 'glass' | 'purple' | 'pink'>('glass')
  useEffect(() => { document.documentElement.dataset.toast = toastStyle }, [toastStyle])

  return (
    <aside className="lab">
      <header className="lab-head">
        <div>
          <div className="lab-title">Lab panel</div>
          <div className="lab-sub">baari prototype · v0.2</div>
        </div>
      </header>

      <GroupHead id="host" title="Host" sub="Onboarding, room, music, settings" restart={reset} />
      {openGroups.host && (
      <div className="lab-group">
      <section>
        <h4>Screens</h4>
        <ol className="lab-screens">
          {HOST_SCREENS.map((s, i) => {
            // versions to compare sit right under their screen; picking one also opens that screen
            const versions: { id: string; label: string; on: boolean; pick: () => void }[] =
              s === 'vibe'
                ? ([['fader', 'A · Fader'], ['listen', 'B · Listen & pick'], ['pad', 'C · 2D pad']] as const).map(([id, label]) => ({ id, label, on: vibeVariant === id, pick: () => setVibeVariant(id) }))
                : s === 'rules'
                  ? ([['below', 'A · Preview below'], ['inCard', 'B · Preview in card']] as const).map(([id, label]) => ({ id, label, on: rulesVariant === id, pick: () => setRulesVariant(id) }))
                  : s === 'invite'
                    ? ([['marquee', 'B · Name in lights'], ['turn', 'C · Your turn'], ['ask', 'D · Big question']] as const).map(([id, label]) => ({ id, label, on: posterVariant === id, pick: () => setPosterVariant(id) }))
                    : s === 'home'
                      ? ([['some', 'A · 3 guests'], ['none', 'B · No guests yet']] as const).map(([id, label]) => ({ id, label, on: guestsVariant === id, pick: () => setGuestsVariant(id) }))
                      : []
            return (
              <li key={s}>
                <button className={s === screen ? 'is-on' : ''} onClick={() => go(s)}>
                  <span>{i + 1}</span> {SCREEN_LABEL[s]}
                </button>
                {versions.length > 0 && (
                  <div className="lab-versions">
                    {versions.map((v) => (
                      <button
                        key={v.id}
                        className={`lab-chip lab-chip--sm ${v.on ? 'is-on' : ''}`}
                        onClick={() => {
                          v.pick()
                          if (s !== screen) go(s)
                        }}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <section>
        <h4>Messages</h4>
        <div className="lab-chips">
          {([['dark', 'A · Dark'], ['glass', 'B · Liquid glass'], ['purple', 'C · Purple'], ['pink', 'D · Pink']] as const).map(([id, label]) => (
            <button key={id} className={`lab-chip ${toastStyle === id ? 'is-on' : ''}`} onClick={() => { setToastStyle(id); window.dispatchEvent(new Event('baari:toastdemo')) }}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h4>Jump in with a scenario</h4>
        <div className="lab-chips">
          {Object.keys(SAMPLE_PHRASES).map((k) => (
            <button key={k} className="lab-chip" onClick={() => loadScenario(k)}>
              {KIND_LABEL[k as keyof typeof KIND_LABEL]}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h4>Room so far</h4>
        <dl className="lab-room">
          <dt>Kind</dt><dd>{KIND_LABEL[room.kind]}</dd>
          <dt>Name</dt><dd>{room.name || '—'}</dd>
          <dt>Sound</dt><dd>{energyPhrase(room)} · {eraPhrase(room)}</dd>
          <dt>Languages</dt><dd>{listPhrase(room.languages)}</dd>
          <dt>Guest songs</dt><dd>{GUEST_MODES[room.guestMode].title}</dd>
          <dt>Per guest</dt><dd>{room.perGuest}</dd>
          <dt>Explicit</dt><dd>{room.explicit ? 'allowed' : 'filtered'}</dd>
          <dt>Signed in</dt><dd>{room.signedIn ? 'yes' : 'no'}</dd>
        </dl>
      </section>

      <section>
        <h4>Time per screen</h4>
        {log.length === 0 ? (
          <p className="lab-muted">Starts recording as you move through the flow.</p>
        ) : (
          <ul className="lab-log">
            {log.map((l, i) => (
              <li key={i}>
                <span>{SCREEN_LABEL[l.screen]}</span>
                <span>{(l.ms / 1000).toFixed(1)}s</span>
              </li>
            ))}
            <li className="lab-log-total">
              <span>Total</span>
              <span>{(total / 1000).toFixed(1)}s</span>
            </li>
          </ul>
        )}
      </section>

      </div>
      )}

      <GroupHead id="guest" title="Guest" sub="From scanning the QR to their song playing" restart={restartGuest} />
      {openGroups.guest && (
        <div className="lab-group">
          <section>
            <h4>Screens</h4>
            <ol className="lab-screens">
              {GUEST_SCREENS.map((s, i) => {
                // states to look at, right under their screen; picking one also opens it
                const versions: { id: string; label: string; on: boolean; pick: () => void }[] =
                  s === 'gstart'
                    ? ([['scan', 'A · Scan the QR'], ['link', 'B · Link in a chat']] as const).map(([id, label]) => ({
                        id, label, on: guestEntry === id,
                        pick: () => { guest.entry = id; setGuestEntry(id); window.dispatchEvent(new Event('baari:guestentry')) },
                      }))
                    : s === 'gjoin'
                    ? [
                        ...([[true, 'Open'], [false, 'Guests off']] as const).map(([open, label]) => ({ id: label, label, on: room.open === open, pick: () => update({ open }) })),
                        // see the room after the host approves your request: the card, and your song in Up next
                        { id: 'room-yes', label: 'Host said yes', on: guestYes, pick: sayYes },
                        // the same page in a calm, an easy-going and a lively room
                        ...([[0.15, 'Calm room'], [0.5, 'Easy room'], [0.9, 'Lively room']] as const).map(([energy, label]) => ({
                          id: label, label, on: Math.abs(room.energy - energy) < 0.12, pick: () => update({ energy }),
                        })),
                      ]
                    : s === 'gturn'
                      ? ([['asking', 'Asking host'], ['yes', 'Host said yes'], ['line', 'In line'], ['next', 'Up next'], ['playing', 'Playing'], ['skipped', 'Skipped']] as [GuestTurnState | 'yes', string][]).map(([id, label]) => ({
                          id, label, on: id === 'yes' ? guestYes : guestTurn === id && !guestYes,
                          // "Host said yes": an asked-about song gets approved, so it joins the line with a card
                          pick: () => setTurnState(id),
                        }))
                      : []
                return (
                  <li key={s}>
                    <button className={s === screen ? 'is-on' : ''} onClick={() => go(s)}>
                      <span>{i + 1}</span> {SCREEN_LABEL[s]}
                    </button>
                    {versions.length > 0 && (
                      <div className="lab-versions">
                        {versions.map((v) => (
                          <button key={v.id} className={`lab-chip lab-chip--sm ${v.on ? 'is-on' : ''}`} onClick={() => { v.pick(); if (s !== screen) go(s) }}>
                            {v.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>
        </div>
      )}

      <section className="lab-foot">
        <label className="lab-toggle">
          <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
          Sound
        </label>
        <span className="lab-muted">Press <kbd>H</kbd> to hide this panel for testing</span>
      </section>
    </aside>
  )
}
