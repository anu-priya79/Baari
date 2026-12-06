import { motion } from 'framer-motion'
import { useStore } from '../store'
import { isVenue, slug } from '../room'
import { Button, TopBar, useToast } from '../components/ui'
import { Poster } from '../components/Posters'
import { usePosterVariant } from '../variants'

export function Invite() {
  const { room, next } = useStore()
  const [toast, say] = useToast()
  const url = `https://baari.rvscript.com/r/${slug(room.name)}`
  const venue = isVenue(room.kind)
  const posterVariant = usePosterVariant()

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: room.name, text: `Join ${room.name} on baari`, url })
      else {
        await navigator.clipboard.writeText(url)
        say('Link copied')
      }
    } catch {
      /* share sheet dismissed */
    }
  }
  const print = () => say('Poster ready to print (simulated)')

  // one primary per screen: "Open the room". Share and print are secondary.
  const printBtn = <Button variant="secondary" onClick={print}>Print a poster</Button>
  const shareBtn = <Button variant="secondary" onClick={share}>Share link</Button>

  return (
    <div className="pad">
      <TopBar />
      <h2 className="title">Invite your guests</h2>
      <p className="sub">{venue ? 'Put this where people can see it. It works for this room every day.' : 'Send the link, or let friends scan when they arrive.'}</p>

      <motion.div
        key={posterVariant}
        className="poster-wrap"
        initial={{ rotate: -2, y: 12, opacity: 0 }}
        animate={{ rotate: 0, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      >
        <Poster variant={posterVariant} room={room} url={url} />
      </motion.div>

      <div className="grow" />
      <div className="row">
        {venue ? printBtn : shareBtn}
        {venue ? shareBtn : printBtn}
      </div>
      <Button onClick={next}>Open the room</Button>
      {toast}
    </div>
  )
}
