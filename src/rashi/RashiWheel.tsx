import { useEffect, useId, useRef, useState } from 'react'
import { normalizeDegrees, radians } from '../astro/angles.ts'
import { houseFrom } from '../astro/gochara.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import { drawBody, loadPlanets, space } from '../sky/planetArt.ts'
import type { HoroscopeTerms } from '../shared/language.ts'

type Planets = { id: PlanetId; longitude: number; sign: number }[]
type Body = PlanetId | 'earth'
const size: Record<Body, number> = {
  earth: 30, sun: 19, moon: 16, mars: 13, mercury: 11, venus: 15, jupiter: 18, saturn: 14, rahu: 13, ketu: 13,
}

// Render the textured spheres once. Only their centres move during playback.
function Sphere({ id, ready }: { id: Body; ready: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 128, 128)
    ctx.clearRect(-64, -64, 128, 128)
    drawBody(ctx, id, 0, 0, size[id], [-.65, -.46, .45], id === 'earth' ? -2.8 : 0, -1.35)
  }, [id, ready])
  return <canvas ref={canvas} width="256" height="256" aria-hidden="true" />
}

const point = (degrees: number, radius: number) => ({
  x: -Math.cos(degrees * radians) * radius, y: Math.sin(degrees * radians) * radius,
})

// Preserve exact directions through conjunctions. Push neighbouring bodies apart
// radially as their rays converge, with the fast Moon on the innermost track.
function markers(planets: Planets, origin: number) {
  const placed: { id: PlanetId; angle: number; radius: number }[] = []
  const order: PlanetId[] = ['moon', 'mercury', 'venus', 'sun', 'mars', 'jupiter', 'saturn', 'rahu', 'ketu']
  for (const id of order) {
    const angle = planets.find(planet => planet.id === id)!.longitude - origin
    let radius = id === 'moon' ? 82 : 115 + placed.length * 6
    for (const other of placed) {
      const gap = Math.abs(Math.sin((angle - other.angle) * radians / 2)) * 2 * other.radius
      const spacing = size[id] + size[other.id] + (id === 'saturn' || other.id === 'saturn' ? 17 : 10)
      radius = Math.max(radius, other.radius + spacing - gap * gap / spacing)
    }
    placed.push({ id, angle, radius })
  }
  const scale = Math.min(1, 125 / (Math.max(...placed.map(item => item.radius)) - 65))
  return placed.map(item => ({ ...item, ...point(item.angle, 65 + (item.radius - 65) * scale), scale }))
}

const ticks = Array.from({ length: 360 }, (_, degree) => {
  const from = point(degree, 285)
  const to = point(degree, degree % 5 ? 281 : degree % 10 ? 278 : 275)
  return `M${from.x} ${from.y}L${to.x} ${to.y}`
}).join('')

interface Props {
  planets: Planets
  base: number
  origin: number
  selected: PlanetId
  onSelect: (id: PlanetId) => void
  words: HoroscopeTerms
  number: (value: number) => string
  label: string
}

export default function RashiWheel({ planets, base, origin, selected, onSelect, words, number, label }: Props) {
  const stars = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const uid = useId()
  useEffect(() => {
    const ctx = stars.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 600, 600)
    ctx.clearRect(-300, -300, 600, 600)
    space(ctx, 600, 600)
    void loadPlanets().then(() => setReady(true))
  }, [])

  const focus = planets.find(planet => planet.id === selected)!
  const bodies = markers(planets, origin)
  return <div className="rashi-wheel" role="group" aria-label={label}>
    <canvas ref={stars} width="1200" height="1200" aria-hidden="true" />
    <svg viewBox="-300 -300 600 600" aria-hidden="true">
      <defs>
        <radialGradient id={uid}>
          <stop offset="0" stopColor="#ffcf77" stopOpacity="0" />
          <stop offset=".82" stopColor="#ffcf77" stopOpacity=".16" />
          <stop offset="1" stopColor="#ffcf77" stopOpacity=".46" />
        </radialGradient>
      </defs>
      <circle r="266" fill="none" stroke="#b8bdff" strokeOpacity=".07" strokeWidth="42" />
      <path d={ticks} stroke="#efd9ae" strokeOpacity=".48" transform={`rotate(${origin})`} />
      {bodies.map(({ angle, id }) => {
        const active = selected === id
        return <g key={id} transform={`rotate(${-angle})`} stroke={active ? '#ffda86' : '#b6c8ea'} opacity={active ? 1 : .32}>
          <path d="M-30 0H-245" strokeWidth={active ? 2 : 1} />
          <circle cx="-245" r={active ? 4 : 2} fill={active ? '#ffdc8e' : '#cfdbf4'} />
        </g>
      })}
      {words.signs.map((name, sign) => {
        const angle = normalizeDegrees(sign * 30 + 15 - origin)
        const { x, y } = point(angle, 221)
        const active = sign === focus.sign
        const flip = angle < 180
        return <g key={sign}>
          <g transform={`rotate(${-90 - angle})`}>
            {active && <path d="M0 0L-74.8 -279.2A289 289 0 0 1 74.8 -279.2Z" fill={`url(#${uid})`} />}
            <path d="M0 -289V-245" stroke="#eed5a2" transform="rotate(15)" />
            <path d="M0 -245V-46" stroke="#f6dca0" opacity=".48" strokeDasharray="2 5" transform="rotate(15)" />
            <text y="-264" fill={active ? '#fff0c8' : '#f2e9d7'} transform={flip ? 'rotate(180 0 -264)' : undefined}
              fontSize={name.length > 9 ? 17 : 19}>{name}</text>
          </g>
          <circle cx={x} cy={y} r="14" fill={active ? '#ffda92' : '#111932'} stroke={active ? '#fff1bc' : '#ac9675'} />
          <text x={x} y={y + 1} fontSize="16" fill={active ? '#211b17' : '#ede3cd'}>{number(houseFrom(sign, base))}</text>
        </g>
      })}
      <g fill="none" stroke="#f8da9e" className="rashi-rim">
        <circle r="289" strokeWidth="2" />
        <circle r="285" opacity=".5" />
        <circle r="245" strokeWidth="1.7" />
      </g>
      <path d="M-300 -7L-289 0L-300 7Z" fill="#ffda92" />
    </svg>
    <span className="rashi-earth"><Sphere id="earth" ready={ready} /></span>
    {bodies.map(({ id, x, y, scale }) => {
      const label = words.planets[id]
      return <button type="button" key={id} aria-label={label} title={label} aria-pressed={selected === id}
        onClick={() => onSelect(id)} style={{ left: `${50 + x / 6}%`, top: `${50 + y / 6}%`, scale: Math.max(.7, scale) }}>
        <Sphere id={id} ready={ready} />
      </button>
    })}
  </div>
}
