import { fraction, nakshatraPosition } from './angles.ts'
import { houseFrom, signLords } from './gochara.ts'

const lords = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'] as const
const years = [7, 20, 6, 10, 7, 18, 16, 19, 17]
export const dashaYearDays = 365.25
const millisecondsPerDashaYear = dashaYearDays * 86_400_000
const bhuktiUnit = millisecondsPerDashaYear / 120

// Ashtottari's longitude arcs in units of 13°20′, sorted by starting longitude.
const ashtottariLords = ['venus', 'sun', 'moon', 'mars', 'mercury', 'saturn', 'jupiter', 'rahu'] as const
const ashtottariYears = [21, 6, 15, 8, 17, 10, 19, 12]
const ashtottariArcStarts = [2, 5, 9, 12, 16, 19, 22, 25]
const ashtottariKendrasAndTrikonas = [1, 4, 5, 7, 9, 10]

type DashaLord = (typeof lords)[number]

interface Bhukti {
  lord: DashaLord
  start: Date
  end: Date
}

export interface DashaPeriod extends Bhukti {
  subperiods: Bhukti[]
}

/** Pratyantardashas of one Bhukti, clipped to it (the Bhukti running at birth has already begun). */
export function calculatePratyantars(major: DashaLord, bhukti: Bhukti): Bhukti[] {
  const first = lords.indexOf(bhukti.lord)
  const length = years[lords.indexOf(major)] * years[first] * bhuktiUnit
  let end = bhukti.end.getTime() - length
  return lords.flatMap((_, step) => {
    const index = (first + step) % lords.length
    const start = Math.max(end, bhukti.start.getTime())
    end += length * years[index] / 120
    return end <= start ? [] : [{ lord: lords[index], start: new Date(start), end: new Date(end) }]
  })
}

export function calculateDashas(moon: number, birthInstant: Date): DashaPeriod[] {
  const position = nakshatraPosition(moon)
  const first = Math.floor(position) % lords.length
  const elapsed = Math.round(fraction(position) * years[first] * millisecondsPerDashaYear)
  return dashaSchedule(lords, years, bhuktiUnit, first, elapsed, birthInstant.getTime(), lords.length)
}

/** Ashtottari applies when Rahu is outside Lagna and in a kendra or trikona from its lord. */
export function calculateAshtottari(moon: number, birthInstant: Date, signs: Readonly<Record<DashaLord | 'ascendant', number>>) {
  const { ascendant, rahu } = signs
  const lagnaLordSign = signs[signLords[ascendant]]
  if (rahu === ascendant || !ashtottariKendrasAndTrikonas.includes(houseFrom(rahu, lagnaLordSign))) return null

  // Keep the full-precision longitude across the Aries wrap and include each arc's start.
  const position = nakshatraPosition(moon)
  const index = ashtottariArcStarts.findLastIndex(start => start <= position)
  const first = index < 0 ? ashtottariLords.length - 1 : index
  const start = ashtottariArcStarts[first]
  const end = ashtottariArcStarts[first + 1] ?? ashtottariArcStarts[0] + 27
  const elapsedArc = (index < 0 ? position + 27 : position) - start
  const elapsed = Math.round(elapsedArc / (end - start) * ashtottariYears[first] * millisecondsPerDashaYear)
  // The 108-year scheme can return to its opening lord before the report horizon.
  return dashaSchedule(ashtottariLords, ashtottariYears, millisecondsPerDashaYear / 108,
    first, elapsed, birthInstant.getTime(), ashtottariLords.length + 1)
}

function dashaSchedule(order: readonly DashaLord[], lengths: readonly number[], subperiodUnit: number,
  first: number, elapsed: number, birth: number, limit: number) {
  const horizon = birth + 100 * millisecondsPerDashaYear
  let end = birth - elapsed
  const periods: DashaPeriod[] = []

  for (let index = 0; index < limit; index += 1) {
    const major = (first + index) % order.length
    const subperiods: Bhukti[] = []
    for (let step = 0; step < order.length; step += 1) {
      const minor = (major + step) % order.length
      const start = Math.max(end, birth)
      end += lengths[major] * lengths[minor] * subperiodUnit
      if (end <= start) continue
      subperiods.push({ lord: order[minor], start: new Date(start), end: new Date(end) })
    }

    const last = subperiods.at(-1)
    if (last) periods.push({ lord: order[major], start: subperiods[0].start, end: last.end, subperiods })
    if (end > horizon) break
  }
  return periods
}
