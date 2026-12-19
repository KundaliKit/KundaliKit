import { Temporal } from '@js-temporal/polyfill'
import { Observer } from 'astronomy-engine'
import { calculateVedicDay, horaLords, kaala, weekdayLords } from './birth-panchanga.ts'
import type { PlanetId } from './ephemeris.ts'
import { dailyPeriodSegments } from './panchanga-moment.ts'

export const clockModes = ['muhurta', 'hora', 'choghadiya', 'kaala'] as const
export type ClockMode = (typeof clockModes)[number]
export type SegmentTone = 'good' | 'neutral' | 'avoid' | 'best'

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

export const choghadiyaKinds = ['udveg', 'amrit', 'rog', 'labh', 'shubh', 'chal', 'kaal'] as const
export type ChoghadiyaKind = (typeof choghadiyaKinds)[number]

export interface ChoghadiyaSegment extends LordSegment {
  kind: ChoghadiyaKind
  tone: SegmentTone
}

export type InauspiciousPeriodId = 'rahu' | 'yamaganda' | 'gulika'

export interface InauspiciousPeriod {
  id: InauspiciousPeriodId
  start: number
  end: number
}

export interface VedicDayClock {
  location: { latitude: number; longitude: number; timeZone: string }
  /** Vedic weekday of the day: 0 for Sunday. */
  weekday: number
  /** Geometric sunrise, sunset and the following sunrise, in epoch milliseconds. */
  sunrise: number
  sunset: number
  nextSunrise: number
  /** Thirty muhurtas: fifteen between sunrise and sunset, fifteen between sunset and the next sunrise. */
  muhurta: MuhurtaSegment[]
  /** Twenty-four equal horas from sunrise to the next sunrise. */
  hora: LordSegment[]
  /** Eight daytime and eight nighttime choghadiyas. */
  choghadiya: ChoghadiyaSegment[]
  /** Eight daytime and eight nighttime kaalas. */
  kaala: LordSegment[]
  /** Rahu Kala, Yamaganda and Gulika Kala: one eighth of the day each, so they share the daytime kaala boundaries. */
  periods: InauspiciousPeriod[]
}

// The 8th daytime muhurta is Abhijit and the 29th of the day and night is Brahma.
const bestMuhurtas = new Set([7, 28])
const choghadiyaTones: Record<ChoghadiyaKind, SegmentTone> = {
  amrit: 'good', shubh: 'good', labh: 'good', chal: 'neutral', udveg: 'avoid', kaal: 'avoid', rog: 'avoid',
}

function divide(start: number, end: number, count: number, offset = 0, night = false) {
  // Whole milliseconds, with each boundary computed once so neighbouring segments share it exactly.
  const boundary = (step: number) => step === 0 ? start : step === count ? end : Math.round(start + (end - start) * step / count)
  return Array.from({ length: count }, (_, index) => ({ index: offset + index, start: boundary(index), end: boundary(index + 1), night }))
}

function halves(sunrise: number, sunset: number, nextSunrise: number, count: number) {
  return [...divide(sunrise, sunset, count), ...divide(sunset, nextSunrise, count, count, true)]
}

export function buildDaySegments(weekday: number, sunrise: number, sunset: number, nextSunrise: number) {
  const firstHora = horaLords.indexOf(weekdayLords[weekday])
  const dayEighths = divide(sunrise, sunset, 8)
  return {
    periods: (['rahu', 'yamaganda', 'gulika'] as const).map(id => {
      const { start, end } = dayEighths[dailyPeriodSegments[id][weekday] - 1]
      return { id, start, end }
    }),
    muhurta: halves(sunrise, sunset, nextSunrise, 15).map(segment => ({
      ...segment, tone: bestMuhurtas.has(segment.index) ? 'best' as const : 'neutral' as const,
    })),
    hora: divide(sunrise, nextSunrise, 24).map(segment => ({
      ...segment, lord: horaLords[(firstHora + segment.index) % horaLords.length],
    })),
    // Each choghadiya is named for the planet that rules it. The day cycle starts with the weekday lord and steps
    // five weekdays at a time; the night cycle starts four weekdays later and steps four at a time.
    choghadiya: halves(sunrise, sunset, nextSunrise, 8).map(segment => {
      const slot = segment.index % 8
      const lordIndex = segment.night ? (weekday + 4 + 4 * slot) % 7 : (weekday + 5 * slot) % 7
      const kind = choghadiyaKinds[lordIndex]
      return { ...segment, lord: weekdayLords[lordIndex], kind, tone: choghadiyaTones[kind] }
    }),
    kaala: halves(sunrise, sunset, nextSunrise, 8).map(segment => ({
      ...segment, lord: kaala(weekday, segment.index % 8, !segment.night),
    })),
  }
}

/** The clock for the Vedic day containing the instant, or null where the Sun does not rise and set. */
export function calculateVedicDayClock(instant: Date, location: { latitude: number; longitude: number; timeZone: string }): VedicDayClock | null {
  const { latitude, longitude, timeZone } = location
  const { sunrise, sunset, nextSunrise } = calculateVedicDay(instant, new Observer(latitude, longitude, 0))
  if (!sunrise || !sunset || !nextSunrise) return null
  const weekday = Temporal.Instant.fromEpochMilliseconds(sunrise.getTime()).toZonedDateTimeISO(timeZone).dayOfWeek % 7
  const [rise, set, next] = [sunrise.getTime(), sunset.getTime(), nextSunrise.getTime()]
  return { location, weekday, sunrise: rise, sunset: set, nextSunrise: next, ...buildDaySegments(weekday, rise, set, next) }
}

export function segmentAt<Segment extends Pick<Span, 'start' | 'end'>>(segments: Segment[], epoch: number) {
  return segments.find(segment => segment.start <= epoch && epoch < segment.end) ?? null
}
