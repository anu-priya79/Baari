// The room being built during onboarding, plus helpers that turn it into plain language.

export type Kind = 'cafe' | 'gym' | 'party' | 'yoga' | 'birthday' | 'other'
export type GuestMode = 'fits' | 'approve' | 'everything'

export type GuestSlot = 'next' | 'half' | 'third'
export const GUEST_SLOTS: Record<GuestSlot, { title: string; body: string }> = {
  next: { title: 'Right after this song', body: 'Guest songs go first, in turns' },
  half: { title: 'Every other song', body: 'A guest song, then a song from your mix' },
  third: { title: 'One in three songs', body: 'Mostly your mix, with guest songs in between' },
}

export interface Room {
  description: string
  kind: Kind
  name: string
  /** 0 = calm, 1 = lively. Centre of the allowed energy range. */
  energy: number
  /** 0 = retro (older songs), 1 = latest (recent releases). Known from each song's release year. */
  era: number
  languages: string[]
  guestMode: GuestMode
  perGuest: number
  /** When a guest's song plays: right after the current one (default), or spaced out between mix songs. */
  guestSlot: GuestSlot
  explicit: boolean
  signedIn: boolean
  /** settings baari guessed because the host didn't say; shown as "guessed" on the summary */
  guessed: ('energy' | 'era' | 'languages' | 'explicit')[]
  /** Extra vibes beyond the room's own. Empty to start: the room and its vibe are one thing until the host adds another. */
  vibes: Vibe[]
  /** Open = live: music plays and guests can add songs. One state, not two: pausing doesn't close the room. */
  open: boolean
  /** Music accounts connected on top of baari's own library, for hosts who already have playlists. */
  music: MusicSource[]
  /** Guests the host blocked: their songs are dropped and they can't add more. */
  blocked: string[]
  /** Songs the host saved (the heart on Now playing). Part of their library, outside any mix. */
  saved: string[]
  /** People who help run the room: they can answer requests, skip and reorder Up next. Only the host changes settings. */
  cohosts?: string[]
  /** Songs of the room's own (first) mix, when the host has edited them */
  mainSongs?: string[]
}

export type MusicSource = 'youtube' | 'spotify'

/** A second (third…) vibe in the same place. Only the sound changes; languages and guest rules stay the room's. */
export interface Vibe {
  name: string
  /** "HH:MM", when it takes over in this room. Empty = in the library, not scheduled. */
  start: string
  energy: number
  era: number
  /** the songs; baari fills these from the sound when they're not set */
  songs?: string[]
  /** where it came from */
  source?: 'ai' | 'spotify' | 'youtube' | 'tuned'
}

// Most common first; the rest scroll. Instrumental sits with the top picks: cafés and studios use it a lot.
export const ALL_LANGUAGES = ['Hindi', 'English', 'Instrumental', 'Punjabi', 'Tamil', 'Telugu', 'Bengali', 'Marathi', 'Kannada', 'Malayalam', 'Gujarati']

export const emptyRoom: Room = {
  description: '',
  kind: 'other',
  name: '',
  energy: 0.5,
  era: 0.5,
  languages: ['Hindi', 'English'],
  guestMode: 'fits',
  perGuest: 1,
  guestSlot: 'next',
  explicit: false,
  signedIn: false,
  guessed: [],
  vibes: [],
  open: false,
  music: [],
  blocked: [],
  saved: [],
}

/** Half-width of the energy range around the chosen centre. */
export const RANGE = 0.2

export function energyRange(r: Room): [number, number] {
  return [Math.max(0, r.energy - RANGE), Math.min(1, r.energy + RANGE)]
}

const BANDS = ['calm', 'mellow', 'medium', 'upbeat', 'lively']
export function band(v: number) {
  return BANDS[Math.min(4, Math.floor(v * 5))]
}

export function energyPhrase(r: Room) {
  const [lo, hi] = energyRange(r)
  const a = band(lo)
  const b = band(hi)
  return a === b ? `${a}` : `${a} to ${b}`
}

export function eraPhrase(r: Room) {
  if (r.era < 0.34) return 'mostly retro songs'
  if (r.era < 0.67) return 'old and new songs'
  return 'mostly the latest songs'
}


export function listPhrase(items: string[]) {
  if (items.length === 0) return 'any language'
  if (items.length === 1) return items[0]
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]
}

export const GUEST_MODES: Record<GuestMode, { title: string; body: string; phrase: string }> = {
  fits: {
    title: 'Play it if it fits',
    body: 'Otherwise ask me',
    phrase: 'songs that fit play automatically',
  },
  approve: {
    title: 'Always ask me',
    body: 'Nothing plays without you',
    phrase: 'you approve every song',
  },
  everything: {
    title: 'Just play it',
    body: 'No filter',
    phrase: 'every suggestion joins the queue',
  },
}

export const KIND_LABEL: Record<Kind, string> = {
  cafe: 'Café',
  gym: 'Gym',
  party: 'Party',
  yoga: 'Yoga studio',
  birthday: 'Birthday',
  other: 'Something else',
}

/** Venues get "print the QR" first; social occasions get "share the link" first. */
export function isVenue(k: Kind) {
  return k === 'cafe' || k === 'gym' || k === 'yoga'
}

export function slug(name: string) {
  return (name || 'room').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'room'
}

export function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** A few room names to offer, fitted to the kind of room and how lively it is. The first is the default. */
export function suggestNames(room: Pick<Room, 'kind' | 'energy'>): string[] {
  const lively = room.energy >= 0.6
  const calm = room.energy < 0.35
  const byKind: Record<Kind, string[]> = {
    cafe: calm ? ['Slow mornings', 'Corner café', 'Quiet cups'] : ['Café beats', 'Corner café', 'Coffee & chorus'],
    gym: ['Gym floor', 'Rep after rep', 'Sweat set'],
    party: lively ? ['House party', 'Up all night', 'Loud room'] : ['House party', 'Good company', 'Chill night'],
    yoga: ['Yoga studio', 'Slow breath', 'Still room'],
    birthday: ['Birthday bash', 'Cake & songs', 'Party time'],
    other: lively ? ['Good vibes', 'Turn it up', 'Our room'] : calm ? ['Easy room', 'Soft hours', 'Our room'] : ['Our room', 'Good vibes', 'Easy room'],
  }
  return byKind[room.kind] ?? byKind.other
}
