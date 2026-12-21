import type { OutlookMonth, Reason } from '../astro/outlook.ts'
import type { HoroscopeTerms } from '../shared/language.ts'
import type { OutlookCopy } from './outlookLanguage.ts'

export type Band = -2 | -1 | 0 | 1 | 2

export interface Words {
  copy: OutlookCopy
  words: HoroscopeTerms
  number: (value: number) => string
  list: (values: number[]) => string
  date: (value: Date) => string
  monthName: (key: string, long?: boolean) => string
  expert: boolean
}

function band(raw: number, mild: number, strong: number): Band {
  // Sums such as -0.55 + 0.1 must land on the band edge, not a hair inside it.
  const value = Math.round(raw * 1e6) / 1e6
  return value >= strong ? 2 : value >= mild ? 1 : value <= -strong ? -2 : value <= -mild ? -1 : 0
}

/** Bands for blended scores, which sit close to the middle. */
export const scoreBand = (value: number) => band(value, 0.05, 0.15)
/** Bands for a single planet's value, which spreads much wider. */
export const factorBand = (value: number) => band(value, 0.15, 0.45)

/** Position of an instant, in percent, on a scale where every month is equally wide like the columns above it. */
export function monthScale(months: OutlookMonth[]) {
  return (time: number) => {
    const found = months.findIndex(month => time < month.end.getTime())
    const index = found < 0 ? months.length - 1 : found
    const { start, end } = months[index]
    const within = (time - start.getTime()) / (end.getTime() - start.getTime())
    return Math.max(0, Math.min(100, (index + within) / months.length * 100))
  }
}

export const bandSymbol = (value: Band) => ['▼▼', '▼', '●', '▲', '▲▲'][value + 2]

export const points = (value: number, words: Words) => {
  const rounded = Math.round(value * 100)
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${words.number(Math.abs(rounded))}`
}

export function reasonText(reason: Reason, { copy, words, number, list }: Words): string {
  const planet = (id: keyof HoroscopeTerms['planets']) => words.planets[id]
  switch (reason.code) {
    case 'rules': return copy.rules(list(reason.houses))
    case 'yogakaraka': return copy.yogakaraka
    case 'placed': return copy.placed(copy.inHouse(reason.house, number), copy.houseThemes[reason.house - 1])
    case 'dignity': return copy.dignities[reason.dignity]
    case 'combust': return copy.combust
    case 'node': return copy.node(planet(reason.dispositor))
    case 'relation': return copy.relation(reason.house, copy.levels[reason.fromLevel], planet(reason.from), number)
    case 'gochara': return copy.gochara(reason.house, number)
    case 'vedha': return copy.vedha(reason.by.map(planet).join(', '))
    case 'bindus': return copy.bindus(number(reason.count))
    case 'sadeSati': return copy.shaniPhase(number(reason.phase))
    case 'shani': return reason.house === 4 ? copy.ardhashtama : copy.ashtama
    case 'aspects': return copy.aspects(list(reason.houses))
    case 'retrograde': return copy.retrograde
    case 'kendradhipati': return copy.kendradhipati
    case 'areaRules': return copy.areaRules(copy.inHouse(reason.house, number))
    case 'areaSits': return copy.areaSits(copy.inHouse(reason.house, number))
    case 'areaAspects': return copy.areaAspects(copy.inHouse(reason.house, number))
    case 'areaFrom': return copy.areaFrom(copy.house(reason.house, number), reason.from, number)
  }
}
