import { Temporal } from '@js-temporal/polyfill'
import { Body, Observer, SearchRiseSet } from 'astronomy-engine'
import { calculateVedicDay, horaLords, weekdayLords } from './birth-panchanga.ts'
import type { PlanetId } from './ephemeris.ts'
import { dailyPeriodSegments } from './panchanga-moment.ts'
import { settleSunEvent } from './rise-set.ts'

const hourMilliseconds = 3_600_000

export const clockModes = ['muhurta', 'hora'] as const
export type ClockMode = (typeof clockModes)[number]
export type SegmentTone = 'neutral' | 'best'

interface Span {
  index: number
  start: number
  end: number
}

export interface DaySegment extends Span {
  night: boolean
}

export interface MuhurtaSegment extends DaySegment {
  tone: SegmentTone
}

export interface LordSegment extends DaySegment {
  lord: PlanetId
}

export type InauspiciousPeriodId = 'rahu' | 'yamaganda' | 'gulika'

export interface InauspiciousPeriod {
  id: InauspiciousPeriodId
  start: number
  end: number
}

export interface DayBoundaries {
  sunrise: number
  sunset: number
  nextSunrise: number
}

export interface VedicDayClock {
  location: { latitude: number; longitude: number; timeZone: string }
  /** Vedic weekday of the day: 0 for Sunday. */
  weekday: number
  /** Geometric sunrise, sunset and the following sunrise, in epoch milliseconds. The dial, Ghati and Hora count from these. */
  sunrise: number
  sunset: number
  nextSunrise: number
  /** Apparent (upper limb, refracted) sunrise, sunset and the following sunrise, as almanacs and the daily Panchanga card use. */
  apparent: DayBoundaries
  /** Thirty muhurtas: fifteen between apparent sunrise and sunset, fifteen between sunset and the next sunrise. */
  muhurta: MuhurtaSegment[]
  /** Twenty-four equal horas from geometric sunrise to the next geometric sunrise; those starting at or after geometric sunset are night horas. */
  hora: LordSegment[]
  /** Rahu Kala, Yamaganda and Gulika Kala: one eighth of the apparent daytime each. */
  periods: InauspiciousPeriod[]
}

// The 8th daytime muhurta is Abhijit and the 29th of the day and night is Brahma.
const bestMuhurtas = new Set([7, 28])

function divide(start: number, end: number, count: number, offset = 0, night = false) {
  // Whole milliseconds, with each boundary computed once so neighbouring segments share it exactly.
  const boundary = (step: number) => step === 0 ? start : step === count ? end : Math.round(start + (end - start) * step / count)
  return Array.from({ length: count }, (_, index) => ({ index: offset + index, start: boundary(index), end: boundary(index + 1), night }))
}

function halves(sunrise: number, sunset: number, nextSunrise: number, count: number) {
  return [...divide(sunrise, sunset, count), ...divide(sunset, nextSunrise, count, count, true)]
}

/** Periods and muhurtas follow the apparent horizon; horas follow the geometric one. */
export function buildDaySegments(weekday: number, geometric: DayBoundaries, apparent: DayBoundaries) {
  const firstHora = horaLords.indexOf(weekdayLords[weekday])
  const dayEighths = divide(apparent.sunrise, apparent.sunset, 8)
  return {
    periods: (['rahu', 'yamaganda', 'gulika'] as const).map(id => {
      const { start, end } = dayEighths[dailyPeriodSegments[id][weekday] - 1]
      return { id, start, end }
    }),
    muhurta: halves(apparent.sunrise, apparent.sunset, apparent.nextSunrise, 15).map(segment => ({
      ...segment, tone: bestMuhurtas.has(segment.index) ? 'best' as const : 'neutral' as const,
    })),
    // Horas do not split evenly at sunset, so a hora belongs to the night when it starts at or after geometric sunset.
    hora: divide(geometric.sunrise, geometric.nextSunrise, 24).map(segment => ({
      ...segment, night: segment.start >= geometric.sunset, lord: horaLords[(firstHora + segment.index) % horaLords.length],
    })),
  }
}

/** The clock for the Vedic day containing the instant, or null where the Sun does not rise and set. */
export function calculateVedicDayClock(instant: Date, location: { latitude: number; longitude: number; timeZone: string }): VedicDayClock | null {
  const { latitude, longitude, timeZone } = location
  const { sunrise, sunset, nextSunrise } = calculateVedicDay(instant, new Observer(latitude, longitude, 0))
  if (!sunrise || !sunset || !nextSunrise) return null
  const weekday = Temporal.Instant.fromEpochMilliseconds(sunrise.getTime()).toZonedDateTimeISO(timeZone).dayOfWeek % 7
  const geometric = { sunrise: sunrise.getTime(), sunset: sunset.getTime(), nextSunrise: nextSunrise.getTime() }
  const observer = new Observer(latitude, longitude, 0)
  // The apparent Sun rises a few minutes before its centre crosses the geometric horizon and sets a few minutes after.
  // Near the polar edge the two can differ a lot, so an apparent event far from its geometric twin is not trusted.
  const maxShift = 2 * hourMilliseconds
  // Settled events match the daily Panchanga card to the millisecond.
  const near = (direction: 1 | -1, geometricTime: number) => {
    const event = SearchRiseSet(Body.Sun, observer, direction, new Date(geometricTime - maxShift), 1)?.date
    const apparent = event && settleSunEvent(observer, direction, event).getTime()
    return apparent !== undefined && Math.abs(apparent - geometricTime) <= maxShift ? apparent : geometricTime
  }
  const apparent = {
    sunrise: near(1, geometric.sunrise),
    sunset: near(-1, geometric.sunset),
    nextSunrise: near(1, geometric.nextSunrise),
  }
  return { location, weekday, ...geometric, apparent, ...buildDaySegments(weekday, geometric, apparent) }
}

export function segmentAt<Segment extends Pick<Span, 'start' | 'end'>>(segments: Segment[], epoch: number) {
  return segments.find(segment => segment.start <= epoch && epoch < segment.end) ?? null
}
