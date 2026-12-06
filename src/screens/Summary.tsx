import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import {
  ALL_LANGUAGES,
  band,
  eraPhrase,
  energyPhrase,
  GUEST_MODES,
  listPhrase,
  type GuestMode,
  type Room,
  suggestNames,
} from '../room'
import { Button, Sheet, TopBar, useToast } from '../components/ui'
import { RoomArt } from '../components/RoomArt'

// Browser speech recognition, where available.
type SR = { start(): void; stop(): void; onresult: (e: any) => void; onend: () => void; onerror: () => void; interimResults: boolean; lang: string; continuous: boolean }
const SpeechRecognition: (new () => SR) | undefined =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

type Picker = 'energy' | 'era' | 'languages' | 'perGuest' | 'guestMode' | 'explicit' | null

/** A tappable phrase inside the summary sentence. */
/** A tappable part of the sentence. "guessed" marks a setting the host never mentioned. */
function Phrase({ children, onClick, guessed = false }: { children: React.ReactNode; onClick: () => void; guessed?: boolean }) {
  return (
    <span
      // every part looks the same: no "guessed" marks, they read as noise (the prop stays for later)
      className="phrase"
      data-guessed={guessed || undefined}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
    >
      {children}
    </span>
  )
}

/** Plain-language edits like "make it livelier" or "add Punjabi". Simulated understanding. */
function applyTweak(text: string, room: Room): Partial<Room> | null {
  const t = text.toLowerCase()
  const p: Partial<Room> = {}
  if (/livel|more energy|upbeat|faster|pump/.test(t)) p.energy = Math.min(1, room.energy + 0.2)
  if (/calm|chill|slower|softer|quiet/.test(t)) p.energy = Math.max(0, room.energy - 0.2)
  if (/latest|newer|recent|trending/.test(t)) p.era = 0.85
  if (/retro|older|old songs|classic/.test(t)) p.era = 0.15
  if (/no explicit|clean|family/.test(t)) p.explicit = false
  if (/allow explicit|explicit ok/.test(t)) p.explicit = true
  if (/approve|review|check every/.test(t)) p.guestMode = 'approve'
  if (/play everything|no filter|anything goes/.test(t)) p.guestMode = 'everything'
  const n = t.match(/(\d)\s*songs?/)
  if (n) p.perGuest = Math.max(1, Math.min(3, +n[1]))
  for (const l of ALL_LANGUAGES) {
    const ll = l.toLowerCase()
    if (new RegExp(`(add|include|plus|and)\\s+${ll}`).test(t) && !room.languages.includes(l)) p.languages = [...(p.languages ?? room.languages), l]
    if (new RegExp(`(no|remove|without|drop)\\s+${ll}`).test(t)) p.languages = (p.languages ?? room.languages).filter((x) => x !== l)
  }
  return Object.keys(p).length ? p : null
}

export function Summary() {
  const { room, update, next } = useStore()
  const [open, setOpen] = useState<Picker>(null)
  const g = room.guessed ?? []
  // Opening a guessed setting counts as the host having seen it, so the mark goes away.
  const openPicker = (p: Exclude<Picker, null>) => {
    if ((g as string[]).includes(p)) update({ guessed: g.filter((x) => x !== p) })
    setOpen(p)
  }
  const [tweak, setTweak] = useState('')
  const [toast, say] = useToast()

  // A room always arrives with a name: if the host never gave one, suggest one; tap ↻ for another.
  const names = suggestNames(room)
  useEffect(() => {
    if (!room.name.trim() || room.name === 'My room') update({ name: names[0] })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const anotherName = () => {
    const i = names.indexOf(room.name)
    update({ name: names[(i + 1) % names.length] })
  }

  // Say the change instead of typing it. Falls back to a simulated phrase where the mic isn't available.
  const [listening, setListening] = useState(false)
  const recRef = useRef<SR | null>(null)
  const fakeSay = () => {
    const phrase = 'a bit livelier, add Punjabi'
    let i = 0
    const id = setInterval(() => {
      i++
      setTweak(phrase.slice(0, i))
      if (i >= phrase.length) {
        clearInterval(id)
        setListening(false)
      }
    }, 35)
  }
  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop()
      setListening(false)
      return
    }
    setListening(true)
    setTweak('')
    if (!SpeechRecognition) return fakeSay()
    const rec = new SpeechRecognition()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.continuous = false
    rec.onresult = (e: any) => setTweak(Array.from(e.results).map((r: any) => r[0].transcript).join(' '))
    rec.onend = () => setListening(false)
    rec.onerror = () => fakeSay()
    recRef.current = rec
    try {
      rec.start()
    } catch {
      fakeSay()
    }
  }

  const submitTweak = () => {
    const p = applyTweak(tweak, room)
    if (p) {
      update(p)
      setTweak('')
      say('Updated')
    } else {
      say('Didn’t catch that. Tap a highlighted phrase instead')
    }
  }

  const energyCentres = [0.1, 0.3, 0.5, 0.7, 0.9]

  return (
    <div className="pad scroll">
      <TopBar />
      <div className="summary-art">
        {/* still art: moving art is kept for the big moments */}
        <RoomArt energy={room.energy} discovery={room.era} seed={room.name} className="art-fill" animate={false} />
      </div>

      {/* the room name: an underlined field under the art, so it reads as something to fill in */}
      <label className="name-field">
        <span className="name-label">Room name</span>
        <span className="name-row">
          <input value={room.name} onChange={(e) => update({ name: e.target.value })} placeholder="Name your room" />
          <button type="button" className="name-next" onClick={anotherName} aria-label="Suggest another name">↻ Another</button>
        </span>
      </label>

      <p className="sentence">
        Plays <Phrase guessed={g.includes('energy')} onClick={() => openPicker('energy')}>{energyPhrase(room)}</Phrase> music,{' '}
        <Phrase guessed={g.includes('era')} onClick={() => openPicker('era')}>{eraPhrase(room)}</Phrase>, in{' '}
        <Phrase guessed={g.includes('languages')} onClick={() => openPicker('languages')}>{listPhrase(room.languages)}</Phrase>.
        Guests add <Phrase onClick={() => setOpen('perGuest')}>{room.perGuest} song{room.perGuest > 1 ? 's' : ''}</Phrase> at a
        time, and <Phrase onClick={() => setOpen('guestMode')}>{GUEST_MODES[room.guestMode].phrase}</Phrase>.
        Explicit songs are <Phrase guessed={g.includes('explicit')} onClick={() => openPicker('explicit')}>{room.explicit ? 'allowed' : 'filtered out'}</Phrase>.
      </p>
      <p className="sentence-hint">Tap anything to change it.</p>

      <div className={`tweak ${listening ? 'is-listening' : ''}`}>
        <input
          value={tweak}
          onChange={(e) => setTweak(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && tweak.trim() && submitTweak()}
          placeholder={listening ? 'Listening…' : 'Or say a change, like “add Punjabi”'}
        />
        {tweak.trim() && !listening ? (
          <button onClick={submitTweak} aria-label="Apply">→</button>
        ) : (
          <button className="tweak-mic" onClick={toggleMic} aria-label={listening ? 'Stop listening' : 'Speak'}>
            {listening && <span className="mic-pulse" />}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>
        )}
      </div>

      <div className="spacer" />
      <Button onClick={next}>Looks good</Button>

      <Sheet open={open === 'energy'} title="How lively?" onClose={() => setOpen(null)}>
        <div className="sheet-options">
          {energyCentres.map((c) => {
            const label = energyPhrase({ ...room, energy: c })
            return (
              <button key={c} className={`option option--compact ${band(room.energy) === band(c) ? 'is-on' : ''}`} onClick={() => update({ energy: c })}>
                <span className="option-radio" />
                <span className="option-title">{label}</span>
              </button>
            )
          })}
        </div>
      </Sheet>

      <Sheet open={open === 'era'} title="Old songs or new?" onClose={() => setOpen(null)}>
        <div className="sheet-options">
          {[0.15, 0.5, 0.85].map((d) => (
            <button key={d} className={`option option--compact ${eraPhrase(room) === eraPhrase({ ...room, era: d }) ? 'is-on' : ''}`} onClick={() => update({ era: d })}>
              <span className="option-radio" />
              <span className="option-title">{eraPhrase({ ...room, era: d })}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={open === 'languages'} title="Languages" onClose={() => setOpen(null)}>
        <div className="chip-row">
          {ALL_LANGUAGES.map((l) => (
            <button
              key={l}
              className={`chip ${room.languages.includes(l) ? 'is-on' : ''}`}
              onClick={() =>
                update({ languages: room.languages.includes(l) ? room.languages.filter((x) => x !== l) : [...room.languages, l] })
              }
            >
              {l}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={open === 'perGuest'} title="Songs per guest at a time" onClose={() => setOpen(null)}>
        <div className="segmented">
          {[1, 2, 3].map((n) => (
            <button key={n} className={room.perGuest === n ? 'is-on' : ''} onClick={() => update({ perGuest: n })}>
              {n}
            </button>
          ))}
        </div>
        <p className="micro">Keeps one person from taking over the queue.</p>
      </Sheet>

      <Sheet open={open === 'guestMode'} title="When a guest suggests a song" onClose={() => setOpen(null)}>
        <div className="sheet-options">
          {(Object.keys(GUEST_MODES) as GuestMode[]).map((m) => (
            <button key={m} className={`option ${room.guestMode === m ? 'is-on' : ''}`} onClick={() => update({ guestMode: m })}>
              <span className="option-radio" />
              <span>
                <span className="option-title">{GUEST_MODES[m].title}</span>
                <span className="option-body">{GUEST_MODES[m].body}</span>
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={open === 'explicit'} title="Explicit songs" onClose={() => setOpen(null)}>
        <div className="segmented">
          <button className={!room.explicit ? 'is-on' : ''} onClick={() => update({ explicit: false })}>Filter out</button>
          <button className={room.explicit ? 'is-on' : ''} onClick={() => update({ explicit: true })}>Allow</button>
        </div>
      </Sheet>

      {toast}
    </div>
  )
}
