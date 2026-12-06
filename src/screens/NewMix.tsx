// New mix, full screen. Not a blank box: baari already knows the room (what it is, how it sounds,
// its languages), so it starts from that and offers a few ready starting points. The host only
// changes what they want different. Typing or saying something extra is optional.

import { useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { band, KIND_LABEL, listPhrase, type MusicSource, type Vibe } from '../room'
import { PLAYLISTS_BY, SOURCE_NAME, type Playlist } from '../playlists'
import { understand } from '../understand'
import { songsFor } from '../songs'
import { DotArt } from '../components/DotArt'
import { Button } from '../components/ui'

type SR = { start(): void; stop(): void; onresult: (e: any) => void; onend: () => void; onerror: () => void; interimResults: boolean; lang: string; continuous: boolean }
const SpeechRecognition: (new () => SR) | undefined = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

const WHEN: [string, string][] = [['Morning', '08:00'], ['Afternoon', '13:00'], ['Evening', '18:00'], ['Late night', '22:00'], ['Any time', '']]
const SOUND: [string, number][] = [['Calm', 0.15], ['Easy-going', 0.5], ['Lively', 0.85]]
const ERA: [string, number][] = [['Retro', 0.15], ['Old and new', 0.5], ['Latest', 0.85]]
const WORD: Record<string, string> = { calm: 'Calm', mellow: 'Easy-going', medium: 'Easy-going', upbeat: 'Lively', lively: 'Lively' }
const eraWord = (e: number) => (e < 0.34 ? 'Retro' : e > 0.66 ? 'Latest' : 'Old and new')

/** Mix ideas baari offers under the host's own mixes, by what they're hosting. Name, energy, usual start. */
export const IDEAS: Record<string, [string, number, string][]> = {
  cafe: [['Morning chai', 0.25, '08:00'], ['Lunch rush', 0.6, '12:00'], ['Slow evening', 0.3, '18:00'], ['Weekend brunch', 0.5, '']],
  gym: [['Early morning', 0.75, '06:00'], ['Peak hour', 0.95, '18:00'], ['Warm-up', 0.6, ''], ['Cool-down', 0.25, '']],
  party: [['Arrivals', 0.45, '20:00'], ['Dance floor', 0.95, '22:00'], ['After midnight', 0.7, '00:00'], ['Winding down', 0.3, '']],
  yoga: [['Morning flow', 0.3, '07:00'], ['Power class', 0.6, '18:00'], ['Deep stretch', 0.1, ''], ['Savasana', 0.05, '']],
  birthday: [['Getting ready', 0.5, '18:00'], ['Cake time', 0.6, ''], ['Dance', 0.9, '21:00'], ['Last songs', 0.35, '']],
  other: [['Morning', 0.3, '08:00'], ['Afternoon', 0.55, '13:00'], ['Evening', 0.4, '18:00'], ['Late night', 0.25, '22:00']],
}

export interface Starter { name: string; energy: number; start: string }

export function NewMix({ starters, onClose, onMade, onImport }: {
  starters: Starter[]
  onClose: () => void
  /** index of the new mix in room.vibes */
  onMade: (i: number) => void
  /** turn a playlist from a connected app into a mix, right here */
  onImport: (pl: Playlist, source: MusicSource) => void
}) {
  const { room, update } = useStore()
  // start from the first time of day the room doesn't have a mix for yet
  const used = new Set(room.vibes.map((v) => v.start))
  const firstFree = WHEN.find(([, t]) => t && !used.has(t)) ?? WHEN[4]
  const [when, setWhen] = useState(firstFree[0])
  const [energy, setEnergy] = useState(room.energy)
  const [era, setEra] = useState(room.era)
  const [name, setName] = useState(firstFree[0])
  const [named, setNamed] = useState(false) // host typed a name: stop renaming it
  const [starter, setStarter] = useState<string | null>(null)
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)

  const pickWhen = (w: string) => {
    setWhen(w)
    setStarter(null)
    if (!named) setName(w === 'Any time' ? 'My mix' : w)
  }
  const pickStarter = (s: Starter) => {
    setStarter(s.name)
    setEnergy(s.energy)
    setWhen(WHEN.find(([, t]) => t === s.start)?.[0] ?? 'Any time')
    if (!named) setName(s.name)
  }

  // the first few songs, live: change anything above and they change too
  const preview = useMemo(() => songsFor(energy, name + era + extra, 4), [energy, era, name, extra])

  // optional: say it instead of typing
  const [listening, setListening] = useState(false)
  const recRef = useRef<SR | null>(null)
  const fakeSay = () => {
    const phrase = 'more Sufi, no remixes'
    let i = 0
    const id = setInterval(() => {
      setExtra(phrase.slice(0, ++i))
      if (i >= phrase.length) { clearInterval(id); setListening(false) }
    }, 35)
  }
  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); setListening(false); return }
    setListening(true)
    setExtra('')
    if (!SpeechRecognition) return fakeSay()
    const rec = new SpeechRecognition()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.continuous = false
    rec.onresult = (e: any) => setExtra(Array.from(e.results).map((r: any) => r[0].transcript).join(' '))
    rec.onend = () => setListening(false)
    rec.onerror = () => fakeSay()
    recRef.current = rec
    try { rec.start() } catch { fakeSay() }
  }

  const make = () => {
    setBusy(true)
    setTimeout(() => {
      // anything said in "Anything else" can still nudge the sound
      const p = extra.trim() ? understand(extra).patch : {}
      const e = p.energy ?? energy
      const start = WHEN.find(([w]) => w === when)?.[1] ?? ''
      const v: Vibe = { name: name.trim() || 'My mix', start, energy: e, era: p.era ?? era, songs: songsFor(e, name + era + extra, 12), source: 'ai' }
      update({ vibes: [...room.vibes, v] })
      onMade(room.vibes.length)
    }, 1100)
  }

  // connect an app without leaving this screen
  const [connecting, setConnecting] = useState<MusicSource | null>(null)
  const connect = (id: MusicSource) => {
    setConnecting(id)
    setTimeout(() => { update({ music: [...room.music, id] }); setConnecting(null) }, 900)
  }
  const apps: MusicSource[] = ['spotify', 'youtube']
  const lists = room.music.flatMap((id) => PLAYLISTS_BY[id].map((pl) => ({ pl, id }))).filter(({ pl, id }) => !room.vibes.some((v) => v.name === pl.name && v.source === id))

  const kind = room.kind === 'other' ? 'room' : KIND_LABEL[room.kind].toLowerCase()

  return (
    <div className="scroll mixes newmix">
      <div className="newmix-head">
        <h2 className="newmix-title">New mix</h2>
        <button className="icon-btn icon-btn--light" onClick={onClose} aria-label="Close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      {/* what baari already knows, so nothing here starts blank */}
      <p className="newmix-know">
        For your {kind}, in {listPhrase(room.languages)}{room.explicit ? '' : ', explicit songs filtered'}.
      </p>

      {starters.length > 0 && (
        <section className="home-sec">
          <h3 className="home-h">Start from</h3>
          <div className="chip-scroll">
            {starters.map((s) => (
              <button key={s.name} className={`chip ${starter === s.name ? 'is-on' : ''}`} onClick={() => pickStarter(s)}>{s.name}</button>
            ))}
          </div>
        </section>
      )}

      <section className="home-sec">
        <h3 className="home-h">When</h3>
        <div className="chip-scroll">
          {WHEN.map(([w, t]) => (
            <button key={w} className={`chip ${when === w ? 'is-on' : ''}`} onClick={() => pickWhen(w)}>
              {w}{t && used.has(t) ? ' ·  taken' : ''}
            </button>
          ))}
        </div>
      </section>

      <section className="home-sec">
        <h3 className="home-h">How it sounds</h3>
        <div className="set-steps set-steps--full">
          {SOUND.map(([l, v]) => (
            <button key={l} className={WORD[band(energy)] === l ? 'is-on' : ''} onClick={() => { setEnergy(v); setStarter(null) }}>{l}</button>
          ))}
        </div>
        <div className="set-steps set-steps--full" style={{ marginTop: 8 }}>
          {ERA.map(([l, v]) => (
            <button key={l} className={eraWord(era) === l ? 'is-on' : ''} onClick={() => setEra(v)}>{l}</button>
          ))}
        </div>
      </section>

      <section className="home-sec">
        <h3 className="home-h">Anything else? <span className="newmix-opt">Optional</span></h3>
        <div className={`tweak ${listening ? 'is-listening' : ''}`} style={{ marginTop: 8 }}>
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={listening ? 'Listening…' : 'Like “more Sufi” or “no remixes”'} />
          <button className="tweak-mic" onClick={toggleMic} aria-label={listening ? 'Stop listening' : 'Speak'}>
            {listening && <span className="mic-pulse" />}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>
        </div>
      </section>

      {/* a taste of it before making it */}
      <section className="home-sec">
        <h3 className="home-h">It starts like this</h3>
        <div className="newmix-preview">
          <span className="mix-card-art newmix-art"><DotArt energy={energy} discovery={0} seed={name} pitch={5} maxHeight={0.9} animate={false} /></span>
          <input className="newmix-name" value={name} onChange={(e) => { setName(e.target.value); setNamed(true) }} aria-label="Mix name" />
        </div>
        {preview.map((t, i) => (
          <div key={t} className="set-row newmix-song">
            <span className="newmix-n">{i + 1}</span>
            <span className="set-row-text"><span>{t}</span></span>
          </div>
        ))}
        <p className="micro">baari adds more that fit as it plays. {WORD[band(energy)]} · {eraWord(era).toLowerCase()}.</p>
      </section>

      <div className="mix-actions">
        <Button onClick={make} disabled={busy}>{busy ? 'Making your mix…' : 'Make mix'}</Button>
      </div>

      {/* the other way in: a playlist the host already has. Connected apps list here; others connect here. */}
      <section className="home-sec newmix-pl">
        <h3 className="home-h">Or use one of your playlists</h3>
        {lists.map(({ pl, id }) => (
          <div key={id + pl.name} className="set-row">
            <span className="set-row-text">
              <span>{pl.name}</span>
              <span className="set-row-sub">{pl.songs} songs · {SOURCE_NAME[id]}</span>
            </span>
            <button className="ask-btn" onClick={() => onImport(pl, id)}>Use</button>
          </div>
        ))}
        {apps.filter((id) => !room.music.includes(id)).map((id) => (
          <div key={id} className="set-row">
            <span className="set-row-text">
              <span>{SOURCE_NAME[id]}</span>
              <span className="set-row-sub">Connect to see your playlists here</span>
            </span>
            <button className="ask-btn" onClick={() => connect(id)} disabled={connecting === id}>{connecting === id ? 'Connecting…' : 'Connect'}</button>
          </div>
        ))}
      </section>
    </div>
  )
}

