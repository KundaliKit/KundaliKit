import { aspectedHouses, gocharaRules, houseFrom, isGocharaFavourable, isNode, signOfHouse, type Graha } from '../astro/gochara.ts'
import { outlookPlanets, type Outlook, type OutlookMonth } from '../astro/outlook.ts'
import { bandSymbol, factorBand, type Words } from './format.ts'
import { Pill, Reasons } from './Parts.tsx'

interface Props {
  outlook: Outlook
  month: OutlookMonth
  planet: Graha
  onSelect: (planet: Graha) => void
  words: Words
  announce: boolean
  /** Whether obstruction counts in the score, and so is drawn. */
  vedha: boolean
}

const center = 220
// Angle 0 is at the top and increases clockwise.
const point = (angle: number, radius: number) => {
  const radians = angle * Math.PI / 180
  return [center + radius * Math.sin(radians), center - radius * Math.cos(radians)] as const
}

function sector(from: number, to: number, inner: number, outer: number) {
  const [a, b] = point(from, outer)
  const [c, d] = point(to, outer)
  const [e, f] = point(to, inner)
  const [g, h] = point(from, inner)
  return `M${a} ${b}A${outer} ${outer} 0 0 1 ${c} ${d}L${e} ${f}A${inner} ${inner} 0 0 0 ${g} ${h}Z`
}

// Places inside one sign: angle from the middle and radius. Rahu and Ketu are always
// opposite, so no more than seven transiting planets can share a sign.
const slots: [number, number][][] = [
  [[0, 154]],
  [[-7, 154], [7, 154]],
  [[-7, 154], [7, 154], [0, 126]],
  [[-7, 156], [7, 156], [-7, 128], [7, 128]],
  [[-7, 158], [7, 158], [-8, 132], [8, 132], [0, 111]],
  [[-7, 159], [7, 159], [-8, 134], [8, 134], [-9, 110], [9, 110]],
  [[-10, 162], [0, 166], [10, 162], [-7, 137], [7, 137], [-9, 111], [9, 111]],
]

/** The month's sky around the birth Moon sign, with the birth planets on the inside. */
export default function SkyWheel({ outlook, month, planet, onSelect, words, announce, vedha }: Props) {
  const { copy, number } = words
  const { moonSign, ascendantSign, natal } = outlook
  const angleOfSign = (sign: number) => (houseFrom(sign, moonSign) - 1) * 30
  const factor = month.transits.find(item => item.id === planet)!
  const position = month.sky.find(item => item.id === planet)!
  const house = houseFrom(position.sign, moonSign)
  const aspected = aspectedHouses(planet, house).map(item => signOfHouse(item, moonSign))
  const vedhaHouse = vedha && !isNode(planet) && isGocharaFavourable(planet, house) ? gocharaRules[planet][house] : null

  const transits = outlookPlanets.map(id => month.sky.find(item => item.id === id)!)
  const places = new Map(transits.map(item => {
    const together = transits.filter(other => other.sign === item.sign).sort((a, b) => a.longitude - b.longitude)
    const layout = slots[Math.min(together.length, slots.length) - 1]
    const [offset, radius] = layout[together.indexOf(item)]
    return [item.id, point(angleOfSign(item.sign) + offset, radius)]
  }))

  return <div className="outlook-wheel">
    <svg viewBox="0 0 440 440" role="group" aria-label={`${copy.sky}: ${words.monthName(month.key, true)}`}>
      {Array.from({ length: 12 }, (_, index) => {
        const sign = (moonSign + index) % 12
        const angle = index * 30
        const [labelX, labelY] = point(angle, 198)
        return <g key={sign}>
          <path d={sector(angle - 15, angle + 15, 182, 216)} className="outlook-sign-ring" />
          <path d={sector(angle - 15, angle + 15, 62, 182)}
            className={`outlook-sector${aspected.includes(sign) ? ' aspected' : ''}${vedhaHouse === index + 1 ? ' vedha' : ''}`} />
          <text x={labelX} y={labelY - 2} className="outlook-sign-name">{words.words.signShort[sign]}</text>
          <text x={labelX} y={labelY + 11} className="outlook-house-number">{number(index + 1)}</text>
        </g>
      })}
      <circle cx={center} cy={center} r="100" className="outlook-natal-edge" />
      {aspected.map(sign => {
        const [x1, y1] = places.get(planet)!
        const [x2, y2] = point(angleOfSign(sign), 101)
        return <line key={sign} x1={x1} y1={y1} x2={x2} y2={y2} className="outlook-aspect" />
      })}
      {/* Birth planets and the birth Lagna. */}
      {Array.from({ length: 12 }, (_, sign) => {
        const names = [
          ...(sign === ascendantSign ? [copy.ascShort] : []),
          ...Object.values(natal).filter(item => item.sign === sign).map(item => words.words.planetShort[item.id]),
        ]
        const [x, y] = point(angleOfSign(sign), 82)
        const rows = names.reduce<string[]>((result, name, index) => {
          if (index % 2) result[result.length - 1] += ` ${name}`
          else result.push(name)
          return result
        }, [])
        return <text key={sign} className="outlook-natal">{rows.map((row, index) => (
          <tspan key={row} x={x} y={y + (index - (rows.length - 1) / 2) * 11}>{row}</tspan>
        ))}</text>
      })}
      {transits.map(item => {
        const [x, y] = places.get(item.id)!
        const band = factorBand(month.transits.find(entry => entry.id === item.id)!.value)
        const label = `${words.words.planets[item.id]}, ${words.words.signs[item.sign]}: ${copy.bands[band + 2]}`
        return <g key={item.id} role="button" tabIndex={0} aria-label={label} aria-pressed={item.id === planet}
          className={`outlook-chip band${band}`} style={{ transform: `translate(${x}px, ${y}px)` }}
          onClick={() => onSelect(item.id)} onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            onSelect(item.id)
          }}>
          <title>{label}</title>
          <circle r="13" />
          <text y="-2">{words.words.planetShort[item.id]}</text>
          {item.retrograde && !isNode(item.id) && <text x="15" y="10" className="outlook-retrograde">℞</text>}
          <text y="7" className="outlook-chip-mark">{bandSymbol(band)}</text>
        </g>
      })}
      <text x={center} y={center - 16} className="outlook-center">{words.monthName(month.key, true)}</text>
      {month.periods.length > 0 && <>
        <text x={center} y={center + 4} className="outlook-center">{copy.layers[1][0]}</text>
        <text x={center} y={center + 21} className="outlook-center-lord">{(['maha', 'bhukti'] as const)
          .flatMap(level => month.periods.filter(item => item.level === level).map(item => words.words.planets[item.id])).join(' – ')}</text>
      </>}
    </svg>
    <div className="outlook-planet" aria-live={announce ? 'polite' : 'off'}>
      <h4>{words.words.planets[planet]} <small>{copy.themes[planet]}</small></h4>
      <p><Pill band={factorBand(factor.value)} words={words} /></p>
      <p>{words.words.signs[position.sign]} · {copy.fromMoon(house, number)} · {copy.fromLagna(houseFrom(position.sign, ascendantSign), number)}</p>
      <Reasons reasons={factor.reasons} words={words} />
      <p className="hint">{copy.birthPlanet}: {words.words.signs[natal[planet].sign]} · {copy.house(natal[planet].house, number)}</p>
    </div>
  </div>
}
