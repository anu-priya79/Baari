import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function QR({ value, className }: { value: string; className?: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    QRCode.toString(value, { type: 'svg', margin: 0, color: { dark: '#1d1a17', light: '#00000000' } }).then(setSvg)
  }, [value])
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />
}
