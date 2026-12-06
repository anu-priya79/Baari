import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../store'
import { ALL_LANGUAGES, energyRange, GUEST_MODES, type GuestMode, type Room } from '../room'
import { Button, TopBar } from '../components/ui'
import { useRulesVariant } from '../variants'

// Pretend guests suggesting songs. Built around the host's own vibe and languages,
// so most suggestions fit and a few clearly don't: the demo shows the rules, not a harsh filter.
interface Req { who: string; title: string; e: number; lang: string }

function makeRequests(room: Room): Req[] {
  const c = room.energy
  const langs = room.languages.length ? room.languages : ['Hindi']
  const L = (i: number) => langs[i % langs.length]
  const outsider = ALL_LANGUAGES.find((l) => l !== 'Instrumental' && !room.languages.includes(l)) ?? 'Tamil'
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return [
    { who: 'Riya', title: 'Paper Boats', e: c, lang: L(0) },
    { who: 'Kabir', title: 'Bass Bhangra', e: clamp(c + 0.45), lang: L(1) },
    { who: 'Meera', title: 'Mumbai Local', e: clamp(c + 0.08), lang: L(0) },
    { who: 'Arjun', title: 'Midnight Drive', e: clamp(c - 0.1), lang: L(1) },
    { who: 'Sana', title: 'Koli Beats', e: c, lang: outsider },
    { who: 'Dev', title: 'Rainy Window', e: clamp(c - 0.45), lang: L(0) },
    { who: 'Zoya', title: 'Golden Hour', e: clamp(c + 0.05), lang: L(1) },
  ]
}

interface Decision {
  plays: boolean
  reason: string
}

/** What happens to one suggestion under the current rules, with the reason in plain words. */
function decide(req: Req, room: Room): Decision {
  // reasons only where they add something; "Always ask me" / "Just play it" explain themselves
  if (room.guestMode === 'approve') return { plays: false, reason: '' }
  if (room.guestMode === 'everything') return { plays: true, reason: '' }
  if (room.languages.length && !room.languages.includes(req.lang))
    return { plays: false, reason: `${req.lang} isn’t on your list` }
  const [lo, hi] = energyRange(room)
  if (req.e > hi) return { plays: false, reason: 'too lively' }
  if (req.e < lo) return { plays: false, reason: 'too calm' }
  return { plays: true, reason: '' }
}

const STEP_MS = 1000

/** What the host would tap on a song that comes to them: play it if it suits the room, skip it if not. */
function hostPlays(req: Req, room: Room) {
  return decide(req, { ...room, guestMode: 'fits' }).plays
}

/**
 * A little live feed: a guest suggests a song, then a beat later the outcome appears
 * with the reason, so the host sees cause and effect one suggestion at a time.
 */
function RulesPreview({ room, inline = false }: { room: Room; inline?: boolean }) {
  const REQUESTS = makeRequests(room)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), STEP_MS)
    return () => clearInterval(t)
  }, [])
  // restart when the rules change, and loop after the last suggestion
  const [base, setBase] = useState(0)
  useEffect(() => setBase(tick), [room.guestMode, room.languages.join(), room.energy]) // eslint-disable-line react-hooks/exhaustive-deps
  const t = tick - base
  useEffect(() => {
    if (t > REQUESTS.length * 2 + 3) setBase(tick)
  }, [t, tick])

  // each suggestion takes two steps: appear, then get decided
  const visible = REQUESTS.slice(0, Math.min(REQUESTS.length, Math.floor(t / 2) + 1)).map((r, i) => ({
    ...r,
    i,
    decided: t >= i * 2 + 1,
    // a song that comes to the host gets their tap one step later
    answered: t >= i * 2 + 2,
    d: decide(r, room),
    yes: hostPlays(r, room),
  }))

  return (
    <div className={inline ? 'preview preview--inline' : 'preview'}>
      <div className="preview-head">
        <span>How it will look</span>
        <span className="preview-live">● Example</span>
      </div>
      <div className="feed">
        <AnimatePresence initial={false}>
          {visible.slice(inline ? -2 : -3).reverse().map((v) => (
            <motion.div
              key={v.i + '-' + base}
              layout
              className="feed-item"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            >
              <span className="feed-avatar">{v.who[0]}</span>
              <span className="feed-text">
                <span className="feed-line">
                  <strong>{v.title}</strong>
                  <span className="feed-who"> · {v.who}</span>
                </span>
                {!v.decided ? (
                  <span className="verdict verdict--pending">…</span>
                ) : v.d.plays ? (
                  <motion.span className="verdict verdict--plays" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
                    ▶ Plays
                  </motion.span>
                ) : !v.answered ? (
                  // the song comes to the host's phone: they tap Play or Skip
                  <motion.span className="ask-row" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                    <span className="verdict verdict--you">
                      ✋ Requested you{v.d.reason && <span className="verdict-why">· {v.d.reason}</span>}
                    </span>
                    <span className={`ask-btn ${v.yes ? 'is-tap' : ''}`}>Play</span>
                    <span className={`ask-btn ${v.yes ? '' : 'is-tap'}`}>Skip</span>
                  </motion.span>
                ) : (
                  <motion.span
                    className={`verdict ${v.yes ? 'verdict--plays' : 'verdict--skip'}`}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    {v.yes ? '▶ You played it' : '✕ You skipped it'}
                  </motion.span>
                )}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

export function Rules() {
  const { room, update, next } = useStore()
  const variant = useRulesVariant()

  const toggleLang = (l: string) =>
    update({ languages: room.languages.includes(l) ? room.languages.filter((x) => x !== l) : [...room.languages, l] })

  return (
    <div className="pad scroll">
      <TopBar />
      <h2 className="title">Guest songs</h2>

      <h3 className="q">Which languages?</h3>
      <div className="chip-scroll">
        {ALL_LANGUAGES.map((l) => (
          <motion.button whileTap={{ scale: 0.95 }} key={l} className={`chip ${room.languages.includes(l) ? 'is-on' : ''}`} onClick={() => toggleLang(l)}>
            {l}
          </motion.button>
        ))}
      </div>

      <h3 className="q">When someone adds a song…</h3>
      <div className="options">
        {(Object.keys(GUEST_MODES) as GuestMode[]).map((m) => {
          const on = room.guestMode === m
          const head = (
            <>
              <span className="option-radio" />
              <span>
                <span className="option-title">{GUEST_MODES[m].title}</span>
                <span className="option-body">{GUEST_MODES[m].body}</span>
              </span>
            </>
          )
          if (variant === 'below')
            return (
              <motion.button whileTap={{ scale: 0.98 }} key={m} className={`option ${on ? 'is-on' : ''}`} onClick={() => update({ guestMode: m })}>
                {head}
              </motion.button>
            )
          // B: the chosen card opens up and plays the example inside it
          return (
            <motion.div layout key={m} className={`option option--stack ${on ? 'is-on' : ''}`} transition={{ duration: 0.25 }}>
              <button className="option-head" onClick={() => update({ guestMode: m })}>{head}</button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    key="p"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <RulesPreview room={room} inline />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>

      {variant === 'below' && <RulesPreview room={room} />}

      <div className="spacer" />
      <Button onClick={next}>Continue</Button>
    </div>
  )
}
