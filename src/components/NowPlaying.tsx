// The song that's playing, full screen, like any music app: big cover, title, whose turn it is,
// a progress bar and the controls. Opens from the Now playing card on Room home; swipe down or ⌄ to close.

import { motion } from 'framer-motion'
import { SongCover, coverHues } from './SongCover'

interface Next { key: string; title: string; who: string | null; label: string }

/** a song's length in seconds; the prototype makes one up from the title, the same every time */
export function songLength(title: string) {
  let h = 0
  for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return 150 + (h % 120) // 2:30 to 4:30
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function NowPlaying(p: {
  title: string
  who: string | null
  mixName: string
  playing: boolean
  /** seconds into the song; Room home keeps the clock so the card and this screen agree */
  at: number
  saved: boolean
  /** what the Sound chip says, and how many of its 5 dots are lit */
  sound: string
  soundLevel: number
  soundOff: boolean
  next: Next[]
  onClose: () => void
  onToggle: () => void
  onSkip: () => void
  onSave: () => void
  onSound: () => void
  onSwitchMix: () => void
}) {
  const total = songLength(p.title)
  const at = p.at

  const { a, b } = coverHues(p.title)

  return (
    <motion.div
      className="np"
      style={{ background: `linear-gradient(180deg, hsl(${a} 45% 28%) 0%, hsl(${b} 40% 14%) 55%, #120d17 100%)` }}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', stiffness: 380, damping: 40 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) p.onClose() }}
    >
      <div className="np-top">
        <button className="np-icon" onClick={p.onClose} aria-label="Close">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <button className="np-from" onClick={p.onSwitchMix}>
          <span>Playing from</span>
          <strong>{p.mixName} ▾</strong>
        </button>
        <span style={{ width: 40 }} />
      </div>

      <div className="np-cover">
        <SongCover title={p.title} who={p.who} size={330} />
      </div>

      <div className="np-meta">
        <div className="np-text">
          <div className="np-title">{p.title}</div>
          <div className="np-who">{p.who ? `${p.who}’s turn` : p.mixName}</div>
        </div>
        <button className={`np-icon np-heart ${p.saved ? 'is-on' : ''}`} onClick={p.onSave} aria-label={p.saved ? 'Remove from saved' : 'Save song'}>{p.saved ? '♥' : '♡'}</button>
      </div>

      <div className="np-bar"><span style={{ width: `${(at / total) * 100}%` }} /></div>
      <div className="np-times"><span>{mmss(at)}</span><span>−{mmss(total - at)}</span></div>

      {/* big, well-spaced controls: play in the middle, skip to its right */}
      <div className="np-controls">
        <span className="np-side" />
        <button className="np-play" onClick={p.onToggle} aria-label={p.playing ? 'Pause' : 'Play'}>
          {p.playing ? (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
          )}
        </button>
        <button className="np-side np-skip" onClick={p.onSkip} aria-label="Skip song">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M5 5l10 7-10 7zM17 5h2.5v14H17z" /></svg>
        </button>
      </div>

      {/* the sound, one tap away: opens Calmer / Livelier with Undo and Back to mix */}
      <button className={`np-sound ${p.soundOff ? 'is-off' : ''}`} onClick={p.onSound}>
        <span className="home-sound-dots" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= p.soundLevel ? 'is-on' : ''} />)}
        </span>
        {p.sound}
        <span className="home-sound-caret">›</span>
      </button>

      {p.next.length > 0 && (
        <div className="np-next">
          <div className="np-next-h">Up next</div>
          {p.next.map((n) => (
            <div key={n.key} className="np-next-row">
              <SongCover title={n.title} who={n.who} size={40} />
              <span className="np-next-text"><span>{n.title}</span><small>{n.label}</small></span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
