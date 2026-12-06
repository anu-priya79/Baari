import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { band, eraPhrase, KIND_LABEL } from '../room'
import { synth } from '../audio'
import { Button, TopBar } from '../components/ui'
import { XYPad } from '../components/XYPad'
import { EnergyFader } from '../components/EnergyFader'
import { ListenPick } from '../components/ListenPick'
import { useVibeVariant } from '../variants'

// Hosts think in energy. A and B set energy only; the 2D pad adds era (retro ↔ latest) on the vertical axis.
export function Vibe() {
  const { room, update, next, sound } = useStore()
  const variant = useVibeVariant()

  useEffect(() => {
    synth.setVibe(room.energy, room.era)
    return () => synth.stop(0.4)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Say what baari picked, then the one action. Plain words, no "your description".
  const place = room.kind === 'other' ? 'your room' : `your ${KIND_LABEL[room.kind].toLowerCase()}`
  // what we started with, so the line doesn't change while the host is dragging
  const [first] = useState(() => ({ ...room }))
  const start = variant === 'pad' ? `${band(first.energy)}, ${eraPhrase(first)}` : band(first.energy)
  const action = {
    fader: 'Drag up for livelier, down for calmer.',
    listen: 'Tap play, then make it calmer or livelier.',
    pad: 'Drag to hear other options.',
  }[variant]

  return (
    <div className="pad">
      <TopBar />
      <h2 className="title">How should it sound?</h2>
      <p className="sub sub--tight">We picked <strong className="sub-strong">{start}</strong> for {place}. {action}</p>

      {variant === 'fader' && <EnergyFader room={room} sound={sound} onChange={(energy) => update({ energy })} />}
      {variant === 'listen' && <ListenPick room={room} sound={sound} onChange={(energy) => update({ energy })} />}
      {variant === 'pad' && (
        <XYPad energy={room.energy} discovery={room.era} sound={sound} onChange={(energy, era) => update({ energy, era })} />
      )}

      {variant === 'pad' && <p className="vibe-era">Playing <strong>{band(room.energy)}</strong> music, <strong>{eraPhrase(room)}</strong></p>}

      <div className="grow" />
      <Button onClick={next}>Sounds right</Button>
    </div>
  )
}
