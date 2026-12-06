// Simulated "AI" understanding: a keyword matcher that is good enough for the scripted
// test cases, and falls back gracefully for anything else. The summary screen fixes the rest.

import type { Kind, Room } from './room'

export interface Tag {
  label: string
  /** which part of the room it affects, used for the chip colour */
  group: 'place' | 'who' | 'vibe' | 'era' | 'time' | 'language' | 'rule'
}

interface Rule {
  words: string[]
  tag: Tag
  apply: (r: Partial<Room>) => void
}

const kind = (k: Kind, name: string, energy: number, extra?: (r: Partial<Room>) => void) =>
  (r: Partial<Room>) => {
    r.kind = k
    r.name ??= name
    r.energy = energy
    extra?.(r)
  }

const RULES: Rule[] = [
  { words: ['cafe', 'café', 'coffee', 'bakery', 'restaurant'], tag: { label: 'Café', group: 'place' },
    apply: kind('cafe', 'Café', 0.4, (r) => { r.explicit = false; r.guestMode = 'fits' }) },
  { words: ['gym', 'workout', 'fitness', 'crossfit'], tag: { label: 'Gym', group: 'place' },
    apply: kind('gym', 'Gym floor', 0.8, (r) => { r.explicit = false; r.guestMode = 'fits' }) },
  { words: ['party', 'house party', 'get-together', 'gathering'], tag: { label: 'Party', group: 'place' },
    apply: kind('party', 'House party', 0.7, (r) => { r.explicit = true; r.guestMode = 'everything'; r.perGuest = 2 }) },
  { words: ['yoga', 'pilates', 'meditation', 'studio'], tag: { label: 'Yoga studio', group: 'place' },
    apply: kind('yoga', 'Yoga studio', 0.15, (r) => { r.explicit = false; r.guestMode = 'fits' }) },
  { words: ['birthday', 'kids', 'children'], tag: { label: 'Birthday', group: 'place' },
    apply: kind('birthday', 'Birthday', 0.6, (r) => { r.explicit = false; r.guestMode = 'fits'; r.perGuest = 2 }) },

  // Who's coming. Never assumed from the kind of event: the host says it (or answers the question).
  // With family around, guest songs that fit play on their own; anything else comes to the host first.
  { words: ['friends and family', 'mixed crowd'], tag: { label: 'Friends & family', group: 'who' },
    apply: (r) => { r.explicit = false; r.guestMode = 'fits' } },
  { words: ['family'], tag: { label: 'Family', group: 'who' }, apply: (r) => { r.explicit = false; r.guestMode = 'fits' } },
  { words: ['friends'], tag: { label: 'Friends', group: 'who' }, apply: () => {} },
  { words: ['colleagues', 'office', 'work team', 'coworkers'], tag: { label: 'Colleagues', group: 'who' },
    apply: (r) => { r.explicit = false } },

  { words: ['slow', 'calm', 'chill', 'quiet', 'relaxed', 'soft'], tag: { label: 'Calm', group: 'vibe' },
    apply: (r) => { r.energy = Math.min(r.energy ?? 0.5, 0.2) } },
  { words: ['easy-going', 'in between', 'medium'], tag: { label: 'Easy-going', group: 'vibe' },
    apply: (r) => { r.energy = 0.5 } },
  { words: ['lively', 'upbeat', 'intense', 'high energy', 'dance', 'loud', 'hype', 'pumped'], tag: { label: 'Lively', group: 'vibe' },
    apply: (r) => { r.energy = Math.max(r.energy ?? 0.5, 0.82) } },
  // Era: old songs or new ones. Every song has a release year, so baari can really sort by this.
  { words: ['old and new', 'mix of eras', 'all eras'], tag: { label: 'Old & new', group: 'era' },
    apply: (r) => { r.era = 0.5 } },
  { words: ['retro', 'old songs', 'old school', 'classics', 'oldies', '90s', '80s', '70s'], tag: { label: 'Retro', group: 'era' },
    apply: (r) => { r.era = 0.15 } },
  { words: ['latest', 'new songs', 'new releases', 'trending', 'recent'], tag: { label: 'Latest', group: 'era' },
    apply: (r) => { r.era = 0.85 } },

  { words: ['morning', 'mornings'], tag: { label: 'Morning', group: 'time' }, apply: () => {} },
  { words: ['daytime', 'afternoon', 'afternoons', 'all day'], tag: { label: 'Daytime', group: 'time' }, apply: () => {} },
  { words: ['late night', 'late nights'], tag: { label: 'Late night', group: 'time' }, apply: () => {} },
  { words: ['evening', 'evenings', 'night', 'tonight'], tag: { label: 'Evening', group: 'time' }, apply: () => {} },

  { words: ['no explicit', 'clean', 'family friendly'], tag: { label: 'No explicit', group: 'rule' },
    apply: (r) => { r.explicit = false } },
]

const LANGS = ['Hindi', 'English', 'Instrumental', 'Punjabi', 'Tamil', 'Telugu', 'Bengali', 'Marathi', 'Kannada', 'Malayalam', 'Gujarati']

export interface Understanding {
  tags: Tag[]
  patch: Partial<Room>
  /** character ranges in the text that were understood, for highlighting */
  spans: [number, number, Tag['group']][]
  /** which kinds of information the host has given */
  has: Set<Tag['group']>
}

/**
 * Settings baari had to guess because the host didn't say. The summary marks them "guessed".
 * Never a reason to block: defaults are fine, as long as the host can see them.
 */
export function guessedFields(u: Understanding): GuessField[] {
  const g: GuessField[] = []
  if (!u.has.has('vibe') && !u.has.has('place')) g.push('energy')
  if (!u.has.has('era')) g.push('era')
  if (!u.has.has('language')) g.push('languages')
  if (!u.has.has('who') && !u.has.has('rule')) g.push('explicit')
  return g
}
export type GuessField = 'energy' | 'era' | 'languages' | 'explicit'

/** Example chips add only the fact they name. No made-up friends, times or vibes. */
export const CHIP_PHRASES: Record<string, string> = {
  cafe: 'A café',
  gym: 'A gym',
  party: 'A party',
  yoga: 'A yoga studio',
  birthday: 'A birthday',
}

export function understand(text: string): Understanding {
  const lower = text.toLowerCase()
  const tags: Tag[] = []
  const spans: Understanding['spans'] = []
  const patch: Partial<Room> = {}

  const find = (w: string) => {
    const re = new RegExp(`(^|[^a-zà-ÿ])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^a-zà-ÿ])`, 'i')
    const m = re.exec(lower)
    if (!m) return null
    const start = m.index + m[1].length
    return [start, start + w.length] as [number, number]
  }

  for (const rule of RULES) {
    for (const w of rule.words) {
      const at = find(w)
      if (at) {
        if (!tags.some((t) => t.label === rule.tag.label)) {
          tags.push(rule.tag)
          rule.apply(patch)
        }
        spans.push([...at, rule.tag.group])
        break
      }
    }
  }

  const langs: string[] = []
  for (const l of LANGS) {
    const at = find(l.toLowerCase())
    if (at) {
      langs.push(l)
      tags.push({ label: l, group: 'language' })
      spans.push([...at, 'language'])
    }
  }
  if (langs.length) patch.languages = langs

  // A time word refines the suggested name: "Café" + "Evening" → "Café evenings"
  const time = tags.find((t) => t.group === 'time')
  if (time && patch.name) patch.name = `${patch.name} · ${time.label.toLowerCase()}`

  spans.sort((a, b) => a[0] - b[0])
  const has = new Set(tags.map((t) => t.group))
  return { tags, patch, spans, has }
}

export const SAMPLE_PHRASES: Record<string, string> = {
  cafe: 'A small café, calm evenings, mostly Hindi and English',
  gym: 'Gym floor, high energy workouts, English and Punjabi',
  party: 'House party with friends tonight, dance music',
  yoga: 'Yoga studio, slow mornings, instrumental',
  birthday: "My kid's birthday with family, evening, Hindi and English",
}
