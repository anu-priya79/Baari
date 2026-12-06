import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../store'
import { emptyRoom, isVenue, KIND_LABEL } from '../room'
import { CHIP_PHRASES, SAMPLE_PHRASES, guessedFields, understand, type Understanding } from '../understand'
import { Button, TopBar } from '../components/ui'

const CHIPS = ['party', 'cafe', 'gym', 'yoga', 'birthday'] as const

// Follow-up questions: baari asks about what's missing instead of guessing it.
// One at a time, never blocking. Each answer just adds plain words to the description.
interface Question {
  id: string
  ask: (u: Understanding) => string
  show: (u: Understanding) => boolean
  answers: { label: string; add: string }[]
}
const venue = (u: Understanding) => !!u.patch.kind && isVenue(u.patch.kind)
const QUESTIONS: Question[] = [
  {
    id: 'who',
    ask: () => 'Who’s coming?',
    show: (u) => !u.has.has('who') && !venue(u),
    answers: [
      { label: 'Friends', add: 'with friends' },
      { label: 'Family', add: 'with family' },
      { label: 'Colleagues', add: 'with colleagues' },
      { label: 'Mixed', add: 'friends and family' },
    ],
  },
  {
    id: 'time',
    ask: (u) => (venue(u) ? 'When does the music play?' : 'When is it?'),
    show: (u) => !u.has.has('time'),
    answers: [
      { label: 'Morning', add: 'mornings' },
      { label: 'Daytime', add: 'daytime' },
      { label: 'Evening', add: 'evening' },
      { label: 'Late night', add: 'late night' },
    ],
  },
  {
    id: 'vibe',
    ask: () => 'How lively?',
    show: (u) => !u.has.has('vibe'),
    answers: [
      { label: 'Calm', add: 'calm' },
      { label: 'Easy-going', add: 'easy-going' },
      { label: 'Lively', add: 'lively' },
    ],
  },
  {
    id: 'era',
    ask: () => 'Old songs or new?',
    show: (u) => !u.has.has('era'),
    answers: [
      { label: 'Retro', add: 'retro' },
      { label: 'Old and new', add: 'old and new' },
      { label: 'Latest', add: 'latest' },
    ],
  },
  {
    id: 'language',
    ask: () => 'Which languages?',
    show: (u) => !u.has.has('language'),
    answers: [
      { label: 'Hindi + English', add: 'Hindi and English' },
      { label: 'English', add: 'English' },
      { label: 'Hindi', add: 'Hindi' },
      { label: 'Punjabi', add: 'Punjabi' },
      { label: 'Tamil', add: 'Tamil' },
      { label: 'No vocals', add: 'instrumental' },
    ],
  },
]

// Browser speech recognition, where available (Chrome, Edge, Safari).
type SR = { start(): void; stop(): void; onresult: (e: any) => void; onend: () => void; onerror: () => void; interimResults: boolean; lang: string; continuous: boolean }
const SpeechRecognition: (new () => SR) | undefined =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

/** Text with the understood words highlighted, drawn behind a transparent textarea. */
function Highlights({ text, spans }: { text: string; spans: [number, number, string][] }) {
  const parts: React.ReactNode[] = []
  let at = 0
  spans.forEach(([s, e, g], i) => {
    if (s < at) return
    parts.push(text.slice(at, s))
    parts.push(<mark key={i} className={`hl hl--${g}`}>{text.slice(s, e)}</mark>)
    at = e
  })
  parts.push(text.slice(at))
  return <div className="describe-mirror" aria-hidden>{parts}{'​'}</div>
}

export function Hosting() {
  const { room, update, next } = useStore()
  const [text, setText] = useState(room.description)
  const [listening, setListening] = useState(false)
  const recRef = useRef<SR | null>(null)
  const typeTimer = useRef<number | null>(null)

  const u = useMemo(() => understand(text), [text])
  const [skipped, setSkipped] = useState<string[]>([])
  const typing = typeTimer.current !== null
  const question = text.trim() && !typing && !listening
    ? QUESTIONS.find((q) => q.show(u) && !skipped.includes(q.id))
    : undefined

  const answer = (add: string) => {
    const base = text.trim().replace(/[,.\s]+$/, '')
    setText(`${base}, ${add}`)
  }

  useEffect(() => () => {
    recRef.current?.stop()
    if (typeTimer.current) clearInterval(typeTimer.current)
  }, [])

  // Types a phrase in letter by letter, so the host watches the tags appear.
  const typeIn = (phrase: string) => {
    if (typeTimer.current) clearInterval(typeTimer.current)
    let i = 0
    setText('')
    typeTimer.current = window.setInterval(() => {
      i++
      setText(phrase.slice(0, i))
      if (i >= phrase.length && typeTimer.current) {
        clearInterval(typeTimer.current)
        typeTimer.current = null
        setListening(false)
      }
    }, 28)
  }

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop()
      setListening(false)
      return
    }
    setListening(true)
    if (SpeechRecognition) {
      const rec = new SpeechRecognition()
      rec.lang = 'en-IN'
      rec.interimResults = true
      rec.continuous = false
      rec.onresult = (e: any) => {
        const said = Array.from(e.results).map((r: any) => r[0].transcript).join(' ')
        setText(said)
      }
      rec.onend = () => { if (!typeTimer.current) setListening(false) }
      // Mic blocked or unavailable: fall back to a simulated spoken description.
      rec.onerror = () => typeIn(SAMPLE_PHRASES.cafe)
      recRef.current = rec
      try {
        rec.start()
      } catch {
        typeIn(SAMPLE_PHRASES.cafe)
      }
    } else {
      // No speech API: simulate a spoken description.
      typeIn(SAMPLE_PHRASES.cafe)
    }
  }

  const proceed = () => {
    const patch = u.patch
    update({
      ...emptyRoom,
      ...patch,
      description: text,
      name: patch.name || 'My room',
      signedIn: room.signedIn,
      guessed: guessedFields(u),
    })
    next()
  }

  return (
    <div className="pad">
      <TopBar />
      <h2 className="title">What are you hosting?</h2>
      <p className="sub">Pick one, or describe it in your own words.</p>

      <div className="chip-scroll">
        {CHIPS.map((k) => (
          <motion.button
            whileTap={{ scale: 0.95 }}
            key={k}
            className={`chip ${u.patch.kind === k ? 'is-on' : ''}`}
            onClick={() => { setSkipped([]); typeIn(CHIP_PHRASES[k]) }}
          >
            {KIND_LABEL[k]}
          </motion.button>
        ))}
      </div>

      <div className={`describe ${listening ? 'is-listening' : ''}`}>
        <Highlights text={text} spans={u.spans} />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. A small café, calm evenings, mostly Hindi and English"
          rows={3}
        />
        <motion.button
          className="mic"
          onClick={toggleMic}
          whileTap={{ scale: 0.92 }}
          aria-label={listening ? 'Stop listening' : 'Speak'}
        >
          {listening && <span className="mic-pulse" />}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        </motion.button>
      </div>
      <div className="describe-hint">{listening ? 'Listening…' : 'Tap the mic to say it instead'}</div>

      <AnimatePresence mode="wait">
        {question && (
          <motion.div
            key={question.id}
            className="followup"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div className="followup-head">
              <span className="followup-q">{question.ask(u)}</span>
              <button className="followup-skip" onClick={() => setSkipped((s) => [...s, question.id])}>Skip</button>
            </div>
            <div className="followup-answers">
              {question.answers.map((a) => (
                <button key={a.label} className="chip chip--sm" onClick={() => answer(a.add)}>{a.label}</button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grow" />
      <Button onClick={proceed} disabled={!text.trim()}>
        Continue
      </Button>
    </div>
  )
}
