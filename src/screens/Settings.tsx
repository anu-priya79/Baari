// Room settings: everything about the place itself, in one screen, changed in place.
// Name, invite, music accounts, guest songs, languages, explicit, blocked guests.
// The vibe isn't here: that lives on the room home, where you hear it.

import { useState } from 'react'
import { useStore } from '../store'
import { ALL_LANGUAGES, GUEST_MODES, GUEST_SLOTS, slug, type GuestMode, type GuestSlot, type MusicSource } from '../room'
import { Button, Sheet, useToast } from '../components/ui'
import { QR } from '../components/QR'
import { SOURCES } from './Music'
import { ProfileButton } from '../components/TabBar'

/** Prototype hand-off: open straight to the invite sheet (from the empty room home). */
export const settingsLink = { invite: false }

export function Settings() {
  const { room, update, go } = useStore()
  const [toast, say] = useToast()
  const [invite, setInvite] = useState(settingsLink.invite)
  settingsLink.invite = false
  const [busy, setBusy] = useState<MusicSource | null>(null)
  const url = `https://baari.rvscript.com/r/${slug(room.name)}`

  const toggleSource = (id: MusicSource) => {
    if (room.music.includes(id)) return update({ music: room.music.filter((m) => m !== id) })
    setBusy(id)
    setTimeout(() => {
      update({ music: [...room.music, id] })
      setBusy(null)
    }, 900)
  }
  const toggleLang = (l: string) =>
    update({ languages: room.languages.includes(l) ? room.languages.filter((x) => x !== l) : [...room.languages, l] })
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: room.name, url })
      else {
        await navigator.clipboard.writeText(url)
        say('Link copied')
      }
    } catch {
      /* dismissed */
    }
  }

  return (
    <div className="pad scroll settings">
      <div className="tab-head">
        <h2 className="tab-title">Settings</h2>
        <ProfileButton />
      </div>

      <label className="name-field">
        <span className="name-label">Room name</span>
        <span className="name-row">
          <input value={room.name} onChange={(e) => update({ name: e.target.value })} placeholder="Name your room" />
        </span>
      </label>

      <section className="home-sec">
        <h3 className="home-h">Guests</h3>
        <button className="home-row" onClick={() => setInvite(true)}>
          <span>Invite guests</span>
          <span className="home-row-val">QR and link ›</span>
        </button>
      </section>

      {/* Co-hosts: a friend behind the counter, a second DJ. They run the queue; only you change settings. */}
      <section className="home-sec">
        <h3 className="home-h">Co-hosts</h3>
        <p className="home-h-note">They can answer requests, skip and reorder songs. Only you change settings.</p>
        {(room.cohosts ?? []).map((c) => (
          <div key={c} className="set-row">
            <span className="turn-avatar">{c[0]}</span>
            <span className="set-row-text" style={{ flex: 1 }}><span>{c}</span><span className="set-row-sub">Co-host</span></span>
            <button className="ask-btn" onClick={() => { update({ cohosts: (room.cohosts ?? []).filter((x) => x !== c) }); say(`${c} is no longer a co-host`) }}>Remove</button>
          </div>
        ))}
        <button className="home-row" onClick={() => {
          // prototype: the invite link goes out, and someone accepts it
          const next = ['Priya', 'Sam', 'Nikhil', 'Zoya'].find((n) => !(room.cohosts ?? []).includes(n))
          say('Co-host link copied. They join when they open it')
          if (next) setTimeout(() => update({ cohosts: [...(room.cohosts ?? []), next] }), 1500)
        }}>
          <span>Add a co-host</span>
          <span className="home-row-val">Share link ›</span>
        </button>
      </section>

      <section className="home-sec">
        <h3 className="home-h">Music</h3>
        {SOURCES.map((s) => {
          const on = room.music.includes(s.id)
          return (
            <button key={s.id} className="set-row" onClick={() => toggleSource(s.id)} disabled={busy === s.id}>
              <span className="set-row-text">
                <span>{s.name}</span>
                {on && <span className="set-row-sub">{s.found} playlists · mixed in when they fit</span>}
              </span>
              <span className={on ? 'set-row-on' : 'set-row-act'}>{busy === s.id ? 'Connecting…' : on ? 'Connected ✓' : 'Connect'}</span>
            </button>
          )
        })}
      </section>

      <section className="home-sec">
        <h3 className="home-h">When someone adds a song</h3>
        {(Object.keys(GUEST_MODES) as GuestMode[]).map((m) => (
          <button key={m} className="set-row" onClick={() => update({ guestMode: m })}>
            <span className="set-row-text">
              <span>{GUEST_MODES[m].title}</span>
              <span className="set-row-sub">{GUEST_MODES[m].body}</span>
            </span>
            <span className={`set-radio ${room.guestMode === m ? 'is-on' : ''}`} />
          </button>
        ))}
      </section>

      <section className="home-sec">
        <h3 className="home-h">When guest songs play</h3>
        {(Object.keys(GUEST_SLOTS) as GuestSlot[]).map((g) => (
          <button key={g} className="set-row" onClick={() => update({ guestSlot: g })}>
            <span className="set-row-text">
              <span>{GUEST_SLOTS[g].title}</span>
              <span className="set-row-sub">{GUEST_SLOTS[g].body}</span>
            </span>
            <span className={`set-radio ${(room.guestSlot ?? 'next') === g ? 'is-on' : ''}`} />
          </button>
        ))}
        <div className="set-row">
          <span className="set-row-text"><span>Songs per guest, per turn</span></span>
          <span className="set-steps">
            {[1, 2, 3].map((n) => (
              <button key={n} className={room.perGuest === n ? 'is-on' : ''} onClick={() => update({ perGuest: n })}>{n}</button>
            ))}
          </span>
        </div>
        <div className="set-row">
          <span className="set-row-text"><span>Explicit songs</span></span>
          <span className="set-steps">
            <button className={!room.explicit ? 'is-on' : ''} onClick={() => update({ explicit: false })}>Filter out</button>
            <button className={room.explicit ? 'is-on' : ''} onClick={() => update({ explicit: true })}>Allow</button>
          </span>
        </div>
      </section>

      <section className="home-sec">
        <h3 className="home-h">Languages</h3>
        <div className="chip-scroll">
          {ALL_LANGUAGES.map((l) => (
            <button key={l} className={`chip ${room.languages.includes(l) ? 'is-on' : ''}`} onClick={() => toggleLang(l)}>{l}</button>
          ))}
        </div>
      </section>

      {room.blocked.length > 0 && (
        <section className="home-sec">
          <h3 className="home-h">Blocked guests</h3>
          {room.blocked.map((who) => (
            <div key={who} className="set-row">
              <span className="set-row-text"><span>{who}</span></span>
              <button className="ask-btn" onClick={() => { update({ blocked: room.blocked.filter((x) => x !== who) }); say(`${who} can add songs again`) }}>Unblock</button>
            </div>
          ))}
        </section>
      )}

      <div style={{ height: 24 }} />

      <Sheet open={invite} title="Invite guests" onClose={() => setInvite(false)} done={false}>
        <div className="invite-sheet">
          <div className="invite-sheet-qr"><QR value={url} className="qr" /></div>
          <p className="micro" style={{ textAlign: 'center' }}>Guests scan this. No app needed.</p>
          <Button onClick={share}>Share link</Button>
          <button className="link-btn add-cancel" onClick={() => go('invite')}>See posters</button>
        </div>
      </Sheet>
      {toast}
    </div>
  )
}
