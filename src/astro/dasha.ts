import { fraction, nakshatraPosition } from './angles.ts'

const lords = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'] as const
const years = [7, 20, 6, 10, 7, 18, 16, 19, 17]
export const dashaYearDays = 365.25
const millisecondsPerDashaYear = dashaYearDays * 86_400_000
const bhuktiUnit = millisecondsPerDashaYear / 120

type DashaLord = (typeof lords)[number]

interface Bhukti {
  lord: DashaLord
  start: Date
  end: Date
}

interface DashaPeriod extends Bhukti {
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
  const birth = birthInstant.getTime()
  const elapsed = Math.round(fraction(position) * years[first] * millisecondsPerDashaYear)
  const horizon = birth + 100 * millisecondsPerDashaYear
  let end = birth - elapsed
  const periods: DashaPeriod[] = []

  for (let index = 0; index < lords.length; index += 1) {
    const major = (first + index) % lords.length
    const subperiods: Bhukti[] = []
    for (let step = 0; step < lords.length; step += 1) {
      const minor = (major + step) % lords.length
      const start = Math.max(end, birth)
      end += years[major] * years[minor] * bhuktiUnit
      if (end <= start) continue
      subperiods.push({ lord: lords[minor], start: new Date(start), end: new Date(end) })
    }

    const last = subperiods.at(-1)
    if (last) periods.push({ lord: lords[major], start: subperiods[0].start, end: last.end, subperiods })
    if (end > horizon) break
  }
  return periods
}
