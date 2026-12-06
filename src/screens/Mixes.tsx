// The host's library: their mixes and the songs they saved. Mixes belong to the host, not to one room;
// each room only decides which mix plays when. A mix is one thing: its songs and its sound together.

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import { band, eraPhrase, KIND_LABEL, type MusicSource, type Vibe } from '../room'
import { SONGS, songsFor, moreLike } from '../songs'
import { DotArt } from '../components/DotArt'
import { SongCover } from '../components/SongCover'
import { Button, Sheet, useToast } from '../components/ui'
import { ProfileButton } from '../components/TabBar'
import { IDEAS } from './NewMix'
import { PLAYLISTS_BY, SOURCE_NAME, type Playlist } from '../playlists'

/** Hand-offs between the library and the room home (prototype-only, instead of a router). */
export const mixLink: { play: null | { name: string; energy: number; era: number; songs: string[] }; openMix: number | null; findSong: boolean; queued: string[]; playingName: string | null } = {
  playingName: null, // the mix Room is playing from (null = the main mix)
  play: null,
  openMix: null,
  findSong: false,
  queued: [],
}

const WORD: Record<string, string> = { calm: 'Calm', mellow: 'Easy-going', medium: 'Easy-going', upbeat: 'Lively', lively: 'Lively' }
const ALL_SONGS = Object.values(SONGS).flat()

function fmt(t: string) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ap = h >= 12 ? 'pm' : 'am'
  return m ? `${h % 12 || 12}:${String(m).padStart(2, '0')}${ap}` : `${h % 12 || 12}${ap}`
}

export function Mixes() {
  const { room, update, go } = useStore()
  const [toast, say] = useToast()
  // -1 = the room's own mix, 0.. = room.vibes[i], null = the list
  const [open, setOpen] = useState<number | null>(mixLink.openMix)
  mixLink.openMix = null
  // a quiet iOS-style push: a mix slides in from the right, the library comes back from the left
  const prevOpen = useRef(open)
  const pushFrom = open !== null && prevOpen.current === null ? 28 : open === null && prevOpen.current !== null ? -28 : 0
  useEffect(() => { prevOpen.current = open })
  const pushIn = pushFrom ? { opacity: 0, x: pushFrom } : false
  const PUSH = { duration: 0.28, ease: [0.22, 1, 0.36, 1] } as const
  const [findFocus] = useState(mixLink.findSong)
  mixLink.findSong = false
  const findRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onLink = () => {
      // a mix just made from the + overlay: show it
      if (mixLink.openMix !== null) { setOpen(mixLink.openMix); mixLink.openMix = null }
      if (mixLink.findSong) { mixLink.findSong = false; setOpen(null); setTimeout(() => findRef.current?.focus(), 50) }
    }
    window.addEventListener('baari:mixlink', onLink)
    return () => window.removeEventListener('baari:mixlink', onLink)
  }, [])
  const [query, setQuery] = useState('')
  const [songMenu, setSongMenu] = useState<string | null>(null)
  const [tab, setTab] = useState<'mixes' | 'playlists' | 'saved'>('mixes')
  const [connecting, setConnecting] = useState<MusicSource | null>(null)
  const connect = (id: MusicSource) => {
    setConnecting(id)
    setTimeout(() => {
      update({ music: [...room.music, id] })
      setConnecting(null)
    }, 900)
  }

  const mainName = room.name ? `${room.name} mix` : 'Your mix'
  // Room names a mix "Morning mix" where the library may say "Morning": compare without the word mix
  const bare = (n: string) => n.replace(/\s*mix$/i, '').trim().toLowerCase()
  const isPlaying = (m: { i: number; name: string }) => (mixLink.playingName ? bare(m.name) === bare(mixLink.playingName) : m.i === -1)
  const mainSongs = room.mainSongs ?? songsFor(room.energy, room.name || 'room')
  const scheduled = room.vibes.filter((v) => v.start).sort((a, b) => a.start.localeCompare(b.start))
  const songsOf = (v: Vibe) => v.songs ?? songsFor(v.energy, v.name)

  const allMixes = [
    { i: -1, name: mainName, energy: room.energy, era: room.era, songs: mainSongs, when: scheduled.length ? `Until ${fmt(scheduled[0].start)}` : 'All day', source: 'ai' as const },
    ...room.vibes.map((v, i) => ({ i, name: v.name.endsWith('mix') ? v.name : `${v.name} mix`, energy: v.energy, era: v.era, songs: songsOf(v), when: v.start ? `From ${fmt(v.start)}` : 'Not playing', source: v.source ?? 'tuned' })),
  ]

  const setVibe = (i: number, patch: Partial<Vibe>) => update({ vibes: room.vibes.map((v, k) => (k === i ? { ...v, ...patch } : v)) })

  const importPlaylist = (pl: Playlist, source: MusicSource) => {
    const v: Vibe = { name: pl.name, start: '', energy: pl.energy, era: pl.era, songs: songsFor(pl.energy, pl.name, 12), source }
    update({ vibes: [...room.vibes, v] })
    setOpen(room.vibes.length)
    say(`${pl.name} is now a mix`)
  }
  const playNow = (m: (typeof allMixes)[number]) => {
    mixLink.play = { name: m.name, energy: m.energy, era: m.era, songs: m.songs }
    go('home')
  }

  const results = query.trim() ? ALL_SONGS.filter((t) => t.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5) : []

  /* ---------- one mix ---------- */
  if (open !== null) {
    const m = allMixes.find((x) => x.i === open)!
    const v = open >= 0 ? room.vibes[open] : null
    const setSound = (patch: { energy?: number; era?: number }) => {
      const energy = patch.energy ?? m.energy
      // a mix is its songs and its sound together: change the sound, the songs follow
      const songs = songsFor(energy, m.name + (patch.era ?? m.era), m.songs.length)
      if (v) setVibe(open, { ...patch, songs })
      else update({ ...patch, mainSongs: songs })
      say('Songs updated to match')
    }
    const setSongs = (songs: string[]) => (v ? setVibe(open, { songs }) : update({ mainSongs: songs }))
    return (
      <motion.div key="mix" className="pad scroll mixes" initial={pushIn} animate={{ opacity: 1, x: 0 }} transition={PUSH}>
        <div className="settings-top">
          <button className="icon-btn icon-btn--light" onClick={() => setOpen(null)} aria-label="Back to your mixes">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          {v ? (
            <input className="mix-name-input" value={v.name} onChange={(e) => setVibe(open, { name: e.target.value })} aria-label="Mix name" />
          ) : (
            <h2 className="settings-title">{m.name}</h2>
          )}
        </div>

        <div className="mix-hero"><DotArt energy={m.energy} discovery={0} seed={m.name} pitch={7} maxHeight={0.9} animate={false} /></div>
        <p className="mix-meta">{m.songs.length} songs · {m.source === 'spotify' ? 'from Spotify' : m.source === 'youtube' ? 'from YouTube Music' : 'made by baari'}</p>

        <section className="home-sec">
          <h3 className="home-h">How it sounds</h3>
          <div className="set-steps set-steps--full">
            {[['Calm', 0.15], ['Easy-going', 0.5], ['Lively', 0.85]].map(([l, e]) => (
              <button key={l} className={WORD[band(m.energy)] === l ? 'is-on' : ''} onClick={() => setSound({ energy: e as number })}>{l}</button>
            ))}
          </div>
          <div className="set-steps set-steps--full" style={{ marginTop: 8 }}>
            {[['Retro', 0.15], ['Old and new', 0.5], ['Latest', 0.85]].map(([l, e]) => (
              <button key={l} className={eraPhrase({ ...room, era: m.era }) === eraPhrase({ ...room, era: e as number }) ? 'is-on' : ''} onClick={() => setSound({ era: e as number })}>{l}</button>
            ))}
          </div>
        </section>

        <section className="home-sec">
          <h3 className="home-h">When it plays</h3>
          {v ? (
            <div className="set-row">
              <span className="set-row-text">
                <span>{v.start ? `From ${fmt(v.start)}` : 'Not playing in this room'}</span>
                <span className="set-row-sub">{v.start ? 'Every day' : 'Pick a time to schedule it'}</span>
              </span>
              <span className="mix-time">
                <input type="time" value={v.start} onChange={(e) => setVibe(open, { start: e.target.value })} aria-label="Start time" />
                {v.start && <button className="link-btn" onClick={() => setVibe(open, { start: '' })}>Clear</button>}
              </span>
            </div>
          ) : (
            <div className="set-row"><span className="set-row-text"><span>{m.when}</span><span className="set-row-sub">The room’s own mix</span></span></div>
          )}
        </section>

        <section className="home-sec">
          <h3 className="home-h">Songs</h3>
          {m.songs.map((t) => (
            <div key={t} className="set-row">
              <span className="set-row-text"><span>{t}</span></span>
              <button className="mix-x" onClick={() => setSongs(m.songs.filter((x) => x !== t))} aria-label={`Remove ${t}`}>✕</button>
            </div>
          ))}
          <button className="home-add" style={{ margin: '10px 0 0' }} onClick={() => { setSongs([...m.songs, ...moreLike(m.energy, m.songs)]); say('Added 3 more like these') }}>+ More like this</button>
        </section>

        <div className="mix-actions">
          <Button onClick={() => playNow(m)}>Play this mix now</Button>
          {v && (
            <button className="home-close" onClick={() => { update({ vibes: room.vibes.filter((_, k) => k !== open) }); setOpen(null); say('Mix deleted') }}>Delete mix</button>
          )}
        </div>
        {toast}
      </motion.div>
    )
  }

  /* ---------- the library ---------- */
  return (
    <motion.div key="library" className="pad scroll mixes" initial={pushIn} animate={{ opacity: 1, x: 0 }} transition={PUSH}>
      <div className="tab-head">
        <h2 className="tab-title">Music</h2>
        <ProfileButton />
      </div>

      {/* one search for any song: play it next, or save it */}
      <div className="tweak" style={{ marginTop: 16 }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a song" autoFocus={findFocus} ref={findRef} />
      </div>
      {results.map((t) => (
        <div key={t} className="set-row">
          <span className="set-row-text"><span>{t}</span></span>
          <span className="mix-song-acts">
            <button className="ask-btn" onClick={() => update({ saved: room.saved.includes(t) ? room.saved : [...room.saved, t] })}>{room.saved.includes(t) ? '♥' : '♡'}</button>
            <button className="ask-btn is-on" onClick={() => { mixLink.queued.push(t); say(`${t} plays next`) }}>Play next</button>
          </span>
        </div>
      ))}

      <div className="seg" role="tablist">
        {([['mixes', 'Mixes'], ['playlists', 'Playlists'], ['saved', 'Saved songs']] as const).map(([k, label]) => (
          <button key={k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
            {/* the white highlight slides between options instead of jumping */}
            {tab === k && <motion.span layoutId="seg-pill" className="seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <span className="seg-label">{label}</span>
          </button>
        ))}
      </div>

      {/* the list under the switch fades in rather than snapping */}
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
      {tab === 'mixes' && (
      <section className="home-sec" style={{ marginTop: 12 }}>
        {allMixes.map((m) => (
          <button key={m.i} className="mix-card" onClick={() => setOpen(m.i)}>
            <span className="mix-card-art"><DotArt energy={m.energy} discovery={0} seed={m.name} pitch={5} maxHeight={0.9} animate={false} /></span>
            <span className="set-row-text">
              <span className="mix-card-name">{m.name}{isPlaying(m) && <span className="mix-playing">Playing</span>}</span>
              <span className="set-row-sub">{WORD[band(m.energy)]} · {m.songs.length} songs · {m.when}</span>
            </span>
            <span className="turn-more">›</span>
          </button>
        ))}

        {/* ideas, so the list never ends in blank space: one tap adds a ready-made mix */}
        {(() => {
          const ideas = (IDEAS[room.kind] ?? IDEAS.other).filter(([n]) => !room.vibes.some((v) => v.name === n))
          if (!ideas.length) return null
          return (
            <div className="mix-ideas">
              <h3 className="home-h">Ideas for your {room.kind === 'other' ? 'room' : KIND_LABEL[room.kind].toLowerCase()}</h3>
              <p className="home-h-note">Made from how your room sounds. Add one to use it.</p>
              {ideas.map(([name, energy, start]) => (
                <div key={name} className="mix-card mix-card--idea">
                  <span className="mix-card-art"><DotArt energy={energy} discovery={0} seed={name} pitch={5} maxHeight={0.9} animate={false} /></span>
                  <span className="set-row-text">
                    <span className="mix-card-name">{name}</span>
                    <span className="set-row-sub">{WORD[band(energy)]} · 12 songs{start ? ` · From ${fmt(start)}` : ''}</span>
                  </span>
                  <button className="ask-btn" onClick={() => {
                    update({ vibes: [...room.vibes, { name, start, energy, era: room.era, songs: songsFor(energy, name, 12) }].sort((a, c) => (a.start || '99').localeCompare(c.start || '99')) })
                    say(`${name} mix added`)
                  }}>Add</button>
                </div>
              ))}
            </div>
          )
        })()}
      </section>
      )}

      {/* Playlists from the host's connected apps: play one now, or make it a mix baari can schedule */}
      {tab === 'playlists' && (
      <section className="home-sec" style={{ marginTop: 12 }}>
        {(['spotify', 'youtube'] as MusicSource[]).filter((id) => room.music.includes(id)).map((id) => {
          const lists = PLAYLISTS_BY[id].filter((pl) => !room.vibes.some((v) => v.name === pl.name && v.source === id))
          return (
            <div key={id} className="pl-group">
              <h3 className="home-h">{SOURCE_NAME[id]}</h3>
              {lists.length === 0 && <p className="micro">All of these are mixes now.</p>}
              {lists.map((pl) => (
                <div key={pl.name} className="set-row">
                  <span className="set-row-text">
                    <span>{pl.name}</span>
                    <span className="set-row-sub">{pl.songs} songs · {WORD[band(pl.energy)]}</span>
                  </span>
                  <span className="mix-song-acts">
                    <button className="ask-btn" onClick={() => importPlaylist(pl, id)}>Make a mix</button>
                    <button className="ask-btn is-on" onClick={() => { mixLink.play = { name: pl.name, energy: pl.energy, era: pl.era, songs: songsFor(pl.energy, pl.name, 12) }; go('home') }}>Play</button>
                  </span>
                </div>
              ))}
            </div>
          )
        })}
        {/* apps not connected yet: connect right here */}
        {(['spotify', 'youtube'] as MusicSource[]).filter((id) => !room.music.includes(id)).length > 0 && (
          <div className="pl-group">
            {room.music.length === 0 && <p className="micro" style={{ marginTop: 0 }}>Connect an app to see your playlists here. baari mixes them in when they fit the room.</p>}
            {(['spotify', 'youtube'] as MusicSource[]).filter((id) => !room.music.includes(id)).map((id) => (
              <div key={id} className="set-row">
                <span className="set-row-text"><span>{SOURCE_NAME[id]}</span></span>
                <button className="ask-btn" onClick={() => connect(id)} disabled={connecting === id}>{connecting === id ? 'Connecting…' : 'Connect'}</button>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {tab === 'saved' && (
      <>
      {/* your saved songs stay on top */}
      <section className="home-sec" style={{ marginTop: 12 }}>
        {room.saved.length === 0 && <p className="micro">Nothing saved yet. Tap ♡ on any song to keep it here.</p>}
        {room.saved.map((t) => (
          <button key={t} className="turn" onClick={() => setSongMenu(t)}>
            <SongCover title={t} size={44} />
            <span className="turn-text"><span className="turn-title">{t}</span></span>
            <span className="turn-more">···</span>
          </button>
        ))}
      </section>
      {/* never a blank page: songs that fit the room, one tap to save */}
      <section className="home-sec">
        <h3 className="home-h">You might like</h3>
        {moreLike(room.energy, room.saved, 6).map((t) => (
          <div key={t} className="set-row saved-rec">
            <SongCover title={t} size={44} />
            <span className="set-row-text"><span>{t}</span></span>
            <span className="mix-song-acts">
              <button className="ask-btn" aria-label={`Save ${t}`} onClick={() => { update({ saved: [...room.saved, t] }); say(`Saved ${t}`) }}>♡</button>
              <button className="ask-btn is-on" onClick={() => { mixLink.queued.push(t); say(`${t} plays next`) }}>Play next</button>
            </span>
          </div>
        ))}
      </section>
      </>
      )}
      </motion.div>

      {/* One saved song */}
      <Sheet open={!!songMenu} title={songMenu ?? ''} onClose={() => setSongMenu(null)} done={false}>
        {songMenu && (
          <div className="sheet-actions">
            <button className="sheet-action" onClick={() => { mixLink.queued.push(songMenu); say(`${songMenu} plays next`); setSongMenu(null) }}>Play next</button>
            {allMixes.map((m) => (
              <button key={m.i} className="sheet-action" onClick={() => {
                const songs = [...m.songs.filter((x) => x !== songMenu), songMenu]
                if (m.i >= 0) setVibe(m.i, { songs })
                else update({ mainSongs: songs })
                say(`Added to ${m.name}`)
                setSongMenu(null)
              }}>Add to {m.name}</button>
            ))}
            <button className="sheet-action sheet-action--danger" onClick={() => { update({ saved: room.saved.filter((x) => x !== songMenu) }); setSongMenu(null) }}>Remove from saved</button>
            <button className="link-btn add-cancel" onClick={() => setSongMenu(null)}>Cancel</button>
          </div>
        )}
      </Sheet>
      {toast}
    </motion.div>
  )
}
