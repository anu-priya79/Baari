// A small made-up catalogue so mixes have real-looking songs. Grouped by how lively they are.
import { band, hash } from './room'

export const SONGS: Record<string, string[]> = {
  calm: ['Sunset Sitar', 'Rainy Window', 'Still Water', 'Lantern Light', 'Slow Boat', 'Hush Hour', 'Paper Moon', 'Quiet Terrace'],
  mellow: ['Slow Chai Sunday', 'Paper Boats', 'Window Seat', 'Kite Season', 'Old Letters', 'Balcony Rain', 'Soft Traffic', 'Tea Stall'],
  medium: ['Mumbai Local', 'Monsoon Walk', 'Golden Hour', 'Chai & Rain', 'City Bus', 'Market Day', 'Bridge Song', 'Second Coffee'],
  upbeat: ['Midnight Drive', 'Koli Beats', 'City Lights', 'Neon Bazaar', 'Auto Ride', 'Rooftop', 'Fast Lane', 'Late Train'],
  lively: ['Bass Bhangra', 'Gym Rat Anthem', 'Full Volume', 'Dhol Drop', 'Jump Street', 'Shor', 'Firecracker', 'Big Night'],
}

/** n songs that fit an energy, picked steadily from a seed so the same mix keeps the same songs. */
export function songsFor(energy: number, seed: string, n = 8): string[] {
  const bands = ['calm', 'mellow', 'medium', 'upbeat', 'lively']
  const i = bands.indexOf(band(energy))
  const pool = [...SONGS[bands[i]], ...(SONGS[bands[i + 1]] ?? []).slice(0, 3), ...(SONGS[bands[i - 1]] ?? []).slice(0, 3)]
  // a steady shuffle: order the pool by a hash of seed + title (always terminates)
  const unique = [...new Set(pool)]
  const out = unique.sort((x, y) => hash(seed + x) - hash(seed + y)).slice(0, n)
  return out
}

/** A few more like these, for "More like this". */
export function moreLike(energy: number, have: string[], n = 3) {
  return songsFor(energy, have.join(), 20).filter((t) => !have.includes(t)).slice(0, n)
}
