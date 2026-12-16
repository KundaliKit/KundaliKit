import { Temporal } from '@js-temporal/polyfill'
import { Body, Illumination, Observer } from 'astronomy-engine'
import { maxBirthYear, minBirthYear } from './birth.ts'
import { civilDayWindows } from './civil-days.ts'
import { lunarElongation } from './ephemeris.ts'
import { ephemerisTime } from './ephemeris-time.ts'
import { calculateRiseSetInWindows } from './rise-set.ts'
import { calculateTithiIntervals, degreesPerTithi, type TithiInterval } from './tithi.ts'

export interface CalendarLocation {
  latitude: number
  longitude: number
  timeZone: string
}

export interface CalendarDay {
  date: Temporal.PlainDate
  atSunrise: boolean
  phase: { instant: Date; tithi: number; illuminated: number; waxing: boolean } | null
  tithis: TithiInterval[]
  riseSet: ReturnType<typeof calculateRiseSetInWindows>
}

export function calculatePanchangaMonth(month: Temporal.PlainYearMonth, { latitude, longitude, timeZone }: CalendarLocation) {
  if (month.year < minBirthYear || month.year > maxBirthYear || month.calendarId !== 'iso8601') {
    throw new RangeError('Calendar month lies outside the supported ISO date range')
  }
  const firstDay = month.toPlainDate({ day: 1 })
  const windows = civilDayWindows(firstDay, month.daysInMonth, timeZone)
  const observer = new Observer(latitude, longitude, 0)
  return windows.map((day, index): CalendarDay => {
    const date = firstDay.add({ days: index })
    const riseSet = calculateRiseSetInWindows(day, observer)
    if (day.length === 0) return { date, atSunrise: false, phase: null, tithis: [], riseSet }
    const [sunrise] = riseSet.sunrise
    const instant = sunrise ?? new Date(day[0].start)
    const sample = ephemerisTime(instant)
    const elongation = lunarElongation(sample)
    const phase = {
      instant,
      tithi: Math.floor(elongation / degreesPerTithi),
      illuminated: Illumination(Body.Moon, sample).phase_fraction,
      waxing: elongation < 180,
    }
    const tithis = day.flatMap(({ start, end }) => calculateTithiIntervals(start, end))
    return { date, atSunrise: sunrise !== undefined, phase, tithis, riseSet }
  })
}
