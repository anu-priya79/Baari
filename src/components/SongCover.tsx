// A song's cover art. The prototype has no real artwork, so each title gets a stand-in photo,
// always the same for the same song (picsum.photos, seeded by the title). Until it loads, or if
// there's no network, the song's own two colours and dot pattern show instead.
// A guest's song carries their initial in the corner, so you still see whose turn it is.

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** The two hues and angle of a song's cover, also used to tint the Now playing screen. */
export function coverHues(title: string) {
  const h = hash(title)
  const a = h % 360
  return { a, b: (a + 40 + ((h >> 9) % 80)) % 360, angle: (h >> 3) % 180 }
}

export function SongCover({ title, who, size = 44 }: { title: string; who?: string | null; size?: number }) {
  const { a, b, angle } = coverHues(title)
  const style = {
    width: size,
    height: size,
    borderRadius: Math.max(9, size * 0.06),
    background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.25) 0 1.2px, transparent 1.6px) 0 0 / 7px 7px, linear-gradient(${angle}deg, hsl(${a} 62% 52%), hsl(${b} 58% 30%))`,
  }
  return (
    <span className="song-cover" style={style} aria-hidden>
      <img
        className="song-cover-img"
        src={`https://picsum.photos/seed/${encodeURIComponent(title)}/${Math.min(600, Math.round(size * 2))}`}
        alt=""
        loading="lazy"
        draggable={false}
        onError={(e) => { e.currentTarget.style.display = 'none' }}
      />
      {who && <span className={`song-cover-who ${size > 120 ? 'song-cover-who--lg' : ''}`}>{who[0]}</span>}
    </span>
  )
}
