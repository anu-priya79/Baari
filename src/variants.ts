// Screen variants for user testing, switched from the lab panel.
import { createContext, useContext } from 'react'

/** Tune the vibe: fader = one big energy fader; listen = hear it, then calmer/livelier; pad = 2D pad, energy across and era (retro ↔ latest) up and down. */
export type VibeVariant = 'fader' | 'listen' | 'pad'
export const VibeVariantContext = createContext<VibeVariant>('fader')
export const useVibeVariant = () => useContext(VibeVariantContext)

/** Guest songs preview: below = one preview under all the options; inCard = the chosen option opens up to show it. */
export type RulesVariant = 'below' | 'inCard'
export const RulesVariantContext = createContext<RulesVariant>('below')
export const useRulesVariant = () => useContext(RulesVariantContext)

/** Invite poster: see components/Posters.tsx for what each one is. */
export type { PosterVariant } from './components/Posters'
import type { PosterVariant as PV } from './components/Posters'
export const PosterVariantContext = createContext<PV>('marquee')
export const usePosterVariant = () => useContext(PosterVariantContext)

/** Room home with guests already in, or the first minutes with nobody yet. */
export type GuestsVariant = 'some' | 'none'
export const GuestsVariantContext = createContext<GuestsVariant>('some')
export const useGuestsVariant = () => useContext(GuestsVariantContext)
