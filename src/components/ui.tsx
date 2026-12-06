import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SCREENS, useStore } from '../store'

/** Top bar with back arrow and progress dots (screens 2–7). */
export function TopBar({ dark = false }: { dark?: boolean }) {
  const { screen, back } = useStore()
  const i = SCREENS.indexOf(screen) - 1
  const steps = SCREENS.indexOf('entering') - 2 // splash, welcome, entering and home are not "steps"
  return (
    <div className={`topbar ${dark ? 'topbar--dark' : ''}`}>
      <button className="icon-btn" onClick={back} aria-label="Back">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div className="dots" aria-label={`Step ${i} of ${steps}`}>
        {Array.from({ length: steps }, (_, k) => (
          <span key={k} className={k < i ? 'is-done' : ''} />
        ))}
      </div>
      <span style={{ width: 36 }} />
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  icon,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost'
  disabled?: boolean
  icon?: ReactNode
}) {
  return (
    <motion.button
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      className={`btn btn--${variant}`}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
      {children}
    </motion.button>
  )
}

/** A small message that floats up from the bottom of the phone. */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  const [action, setAction] = useState<{ label: string; run: () => void } | null>(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => { setMsg(null); setAction(null) }, action ? 4000 : 2200)
    return () => clearTimeout(t)
  }, [msg, action])
  /** show a message; pass an action (like Undo) to put one button in it */
  const say = (m: string | null, act?: { label: string; run: () => void }) => { setMsg(m); setAction(act ?? null) }
  const node = (
    <AnimatePresence>
      {msg && (
        <motion.div
          className="toast"
          initial={{ y: 24, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 24, opacity: 0, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          role="status"
        >
          <span className="toast-dot" aria-hidden />
          <span className="toast-msg">{msg}</span>
          {action && <button className="toast-action" onClick={() => { action.run(); setMsg(null); setAction(null) }}>{action.label}</button>}
        </motion.div>
      )}
    </AnimatePresence>
  )
  return [node, say] as const
}

/** Bottom sheet used by the sentence summary pickers. */
/** A bottom sheet. `done={false}` when the content brings its own main button, so there's only one. */
export function Sheet({ open, title, onClose, children, done = true }: { open: boolean; title: string; onClose: () => void; children: ReactNode; done?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="sheet-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            className="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
          >
            <div className="sheet-grab" />
            <div className="sheet-title">{title}</div>
            {children}
            {done && <Button onClick={onClose}>Done</Button>}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export function Logo({ size = 44 }: { size?: number }) {
  return (
    <div className="logo" style={{ width: size, height: size, fontSize: size * 0.5, borderRadius: size * 0.28 }}>
      b.
    </div>
  )
}
