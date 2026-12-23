import { Search, SearchMoonPhase, type AstroTime } from 'astronomy-engine'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { lunarElongation, siderealSunLongitude } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'

const refinementDays = 3 / 1440
// Years completed (gata) when the lunar year begins at Chaitra: Kali Yuga began 3102 BCE and the Shalivahana era in 78 CE.
const kaliYearOffset = 3101
const shakaYearOffset = 78

/** Nirayana Sun in Makara through Mithuna is Uttarayana (0); Karka through Dhanus is Dakshinayana (1). */
export function ayanaOf(sunLongitude: number) {
  return (Math.floor(sunLongitude / 30) + 3) % 12 < 6 ? 0 : 1
}

/** Lunar months pair into six ritus: Vasanta, Grishma, Varsha, Sharad, Hemanta, Shishira. */
export function rituOf(lunarMonth: number) {
  return Math.floor(lunarMonth / 2)
}

function newMoon(from: AstroTime, direction: 1 | -1) {
  const estimate = SearchMoonPhase(0, from, 35 * direction)
  if (!estimate) throw new RangeError('A lunation should contain a new moon')
  // Refine with the same geometric geocentric longitudes used to assign birth tithi.
  return Search(time => {
    const angle = lunarElongation(time)
    return angle < 180 ? angle : angle - 360
  }, estimate.AddDays(-refinementDays), estimate.AddDays(refinementDays), { dt_tolerance_seconds: 0.1 }) ?? estimate
}

export function calculateLunarCalendar(instant: Date, selection: AyanamsaSelection) {
  const time = ephemerisTime(instant)
  let start = newMoon(time.AddDays(refinementDays), -1)
  if (start.tt > time.tt) start = newMoon(start.AddDays(-1), -1)
  const previous = newMoon(start.AddDays(-1), -1)
  const next = newMoon(start.AddDays(1), 1)
  const monthAt = (moon: AstroTime) => (Math.floor(siderealSunLongitude(moon, selection) / 30) + 1) % 12
  const month = monthAt(start)
  const previousMonth = monthAt(previous)
  const nextMonth = monthAt(next)
  const kind: 'adhika' | 'nija' | 'regular' = nextMonth === month ? 'adhika' : previousMonth === month ? 'nija' : 'regular'
  // A lunation with two sankrantis keeps the name of its first and absorbs the next month, which is lost (kshaya).
  const kshayaMonth = (nextMonth - month + 12) % 12 === 2 ? (month + 1) % 12 : null

  // Walk to Chaitra, or the first surviving month if a solar ingress skipped Chaitra.
  let yearStart = start
  let yearMonth = month
  let earlier = previous
  while (yearMonth > 0) {
    const earlierMonth = monthAt(earlier)
    if (earlierMonth > yearMonth) break
    yearStart = earlier
    yearMonth = earlierMonth
    earlier = newMoon(earlier.AddDays(-1), -1)
  }
  const gregorianYear = yearStart.date.getUTCFullYear()
  const year = ((gregorianYear - 1987) % 60 + 60) % 60
  return { year, month, kind, kshayaMonth, kaliYear: gregorianYear + kaliYearOffset, shakaYear: gregorianYear - shakaYearOffset }
}
