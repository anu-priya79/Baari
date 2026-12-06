// Playlists that come in from the host's connected music apps (prototype data).
// Counts match the "Bring your playlists" screen.
import type { MusicSource } from './room'

export type Playlist = { name: string; songs: number; energy: number; era: number }
/** What each connected app brings in (prototype data; counts match the Bring your playlists screen). */
export const PLAYLISTS_BY: Record<MusicSource, Playlist[]> = {
  spotify: [
    { name: 'Rainy day', songs: 42, energy: 0.2, era: 0.3 },
    { name: 'Sunday brunch', songs: 28, energy: 0.45, era: 0.6 },
    { name: 'Workout', songs: 35, energy: 0.9, era: 0.8 },
    { name: 'Road trip', songs: 51, energy: 0.65, era: 0.5 },
  ],
  youtube: [
    { name: 'Chai time', songs: 24, energy: 0.3, era: 0.4 },
    { name: '90s Bollywood', songs: 60, energy: 0.6, era: 0.1 },
    { name: 'Lo-fi study', songs: 33, energy: 0.15, era: 0.8 },
    { name: 'Hindi indie', songs: 19, energy: 0.4, era: 0.85 },
    { name: 'Wedding dance', songs: 47, energy: 0.95, era: 0.5 },
    { name: 'Late night', songs: 22, energy: 0.35, era: 0.7 },
  ],
}
export const SOURCE_NAME: Record<MusicSource, string> = { spotify: 'Spotify', youtube: 'YouTube Music' }
