import { useEffect, useRef } from 'react'

export default function MoonDisc({ fraction, waxing, image, label }:
  { fraction: number; waxing: boolean; image: HTMLImageElement | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const size = 80
    const center = size / 2
    const radius = 38
    context.clearRect(0, 0, size, size)
    context.save()
    context.translate(center, center)
    context.beginPath()
    context.arc(0, 0, radius, 0, 2 * Math.PI)
    context.fillStyle = '#252831'
    context.fill()
    context.scale(waxing ? 1 : -1, 1)
    context.beginPath()
    context.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2)
    // The projected terminator is a half ellipse. Its width gives the calculated lit area.
    const terminator = radius * (1 - 2 * fraction)
    if (terminator === 0) context.lineTo(0, -radius)
    else context.ellipse(0, 0, Math.abs(terminator), radius, 0, Math.PI / 2, -Math.PI / 2, terminator > 0)
    context.closePath()
    context.clip()
    context.scale(waxing ? 1 : -1, 1)
    context.fillStyle = '#c9cdd6'
    context.fillRect(-center, -center, size, size)
    if (image) context.drawImage(image, -center, -center, size, size)
    context.restore()
  }, [fraction, waxing, image])
  return <canvas ref={canvas} className="calendar-moon" width="80" height="80" role="img" aria-label={label} title={label} />
}
