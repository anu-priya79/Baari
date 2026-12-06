import { useState } from 'react'
import { useStore } from '../store'
import { Button, TopBar } from '../components/ui'
import { RoomArt } from '../components/RoomArt'

// Simulated sign-in. Asked here (not at the start) because the room's QR code needs to last.
export function SignIn() {
  const { room, update, next } = useStore()
  const [busy, setBusy] = useState<string | null>(null)

  const signIn = (provider: string) => {
    setBusy(provider)
    setTimeout(() => {
      update({ signedIn: true })
      next()
    }, 900)
  }

  if (room.signedIn) {
    return (
      <div className="pad">
        <TopBar />
        <h2 className="title">You’re signed in</h2>
        <p className="sub">Your room is saved.</p>
        <div className="grow" />
        <Button onClick={next}>Continue</Button>
      </div>
    )
  }

  return (
    <div className="pad">
      <TopBar />
      <div className="signin-art">
        <RoomArt energy={room.energy} discovery={room.era} seed={room.name} className="art-fill" />
        <div className="signin-lock">🔒</div>
      </div>
      <h2 className="title">Save “{room.name}”</h2>
      <p className="sub">So your QR code keeps working tomorrow, and you can open this room again in one tap.</p>
      <div className="grow" />
      <div className="stack">
        {/* on iPhone, Apple is the expected first choice, so it's the primary */}
        <Button onClick={() => signIn('apple')} disabled={!!busy}>
          {busy === 'apple' ? 'Signing in…' : 'Continue with Apple'}
        </Button>
        <Button variant="secondary" onClick={() => signIn('google')} disabled={!!busy}>
          {busy === 'google' ? 'Signing in…' : 'Continue with Google'}
        </Button>
        <Button variant="ghost" onClick={() => signIn('email')} disabled={!!busy}>
          {busy === 'email' ? 'Signing in…' : 'Use email instead'}
        </Button>
      </div>
      <p className="micro center">Prototype: sign-in is simulated.</p>
    </div>
  )
}
