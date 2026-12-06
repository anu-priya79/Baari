import { createContext, useContext } from 'react'
import type { Room } from './room'

export const HOST_SCREENS = [
  'splash',
  'welcome',
  'hosting',
  'vibe',
  'rules',
  'summary',
  'signin',
  'music',
  'invite',
  'entering',
  'home',
  'settings',
  'mixes',
  'you',
  'insights',
] as const
/** What a guest sees after scanning the room's QR (no app, no sign-up). */
export const GUEST_SCREENS = ['gstart', 'gname', 'gjoin', 'gpick', 'gturn'] as const
export const SCREENS = [...HOST_SCREENS, ...GUEST_SCREENS] as const
export type Screen = (typeof SCREENS)[number]

export const SCREEN_LABEL: Record<Screen, string> = {
  splash: 'Splash',
  welcome: 'Welcome',
  hosting: 'What are you hosting?',
  vibe: 'How should it sound?',
  rules: 'Languages & guest songs',
  summary: 'How your room works',
  signin: 'Save your room',
  music: 'Bring your playlists',
  invite: 'Invite',
  entering: 'Enter the room',
  home: 'Room home',
  settings: 'Room settings',
  mixes: 'Music',
  you: 'Profile',
  insights: 'How it’s going',
  gstart: 'Scan or open the link',
  gname: 'Your name',
  gjoin: 'The room',
  gpick: 'Pick a song',
  gturn: 'Your turn',
}

export interface Store {
  room: Room
  update: (patch: Partial<Room>) => void
  screen: Screen
  go: (s: Screen) => void
  next: () => void
  back: () => void
  sound: boolean
}

export const StoreContext = createContext<Store | null>(null)

export function useStore() {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore outside provider')
  return s
}
