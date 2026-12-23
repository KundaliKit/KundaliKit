import { Temporal } from '@js-temporal/polyfill'
import { Body, Observer, SearchAltitude } from 'astronomy-engine'
import { fraction } from './angles.ts'
import type { AyanamsaSelection } from './ayanamsa.ts'
import { ayanaOf, calculateLunarCalendar, rituOf } from './lunar-calendar.ts'
import { calculateGhatiTiming, searchGeometricSunrise } from './geometric-sunrise.ts'
import { calculateUpagrahaInstants } from './upagraha.ts'

const hourMilliseconds = 3_600_000
const dayMilliseconds = 24 * hourMilliseconds

export const weekdayLords = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const
export const horaLords = ['saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon'] as const
export const kaalaLords = ['sun', 'mars', 'jupiter', 'mercury', 'venus', 'saturn', 'moon', 'rahu'] as const
/** The lord of a civil weekday numbered as in ISO 8601 (Monday = 1, Sunday = 7). */
export function civilWeekdayLord(isoWeekday: number) {
  return weekdayLords[isoWeekday % weekdayLords.length]
}

const dayHoraSigns = [10, 11, 7, 4, 6, 5, 4]
const nightHoraSigns = [9, 8, 0, 3, 1, 2, 3]
const nakshatraLords = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'] as const
const tithiLords = [...weekdayLords, 'rahu'] as const
const karanaLords = ['mercury', ...weekdayLords, 'mars', 'saturn', 'mars'] as const

function hora(weekday: number, elapsedHoras: number, daytime: boolean) {
  const index = (horaLords.indexOf(weekdayLords[weekday]) + Math.floor(elapsedHoras)) % horaLords.length
  const firstSign = (daytime ? dayHoraSigns : nightHoraSigns)[index]
  return { lord: horaLords[index], sign: (firstSign + Math.floor(fraction(elapsedHoras) * 12)) % 12 }
}

export function kaala(weekday: number, segment: number, daytime: boolean) {
  const first = kaalaLords.indexOf(weekdayLords[weekday]) + (daytime ? 0 : 4)
  return kaalaLords[(first + segment) % kaalaLords.length]
}

function clockInterval(localMilliseconds: number) {
  // A fixed-clock day turns over at 06:00 in the applicable clock.
  const startAtMidnight = localMilliseconds - 6 * hourMilliseconds
  const weekday = new Date(startAtMidnight).getUTCDay()
  const hours = ((startAtMidnight % dayMilliseconds + dayMilliseconds) % dayMilliseconds) / hourMilliseconds
  return { weekday, hours, daytime: hours < 12 }
}

interface BirthClock {
  instant: Date
  latitude: number
  longitude: number
  timeZone: string
}

/** The Vedic day containing the instant: the latest geometric sunrise, the sunset after it, and the next sunrise. */
export function calculateVedicDay(instant: Date, observer: Observer) {
  // The reference report uses the geometric center of the Sun on the horizon.
  const ghatiTiming = calculateGhatiTiming(instant, observer)
  const sunrise = ghatiTiming?.sunrise ?? null
  const afterSunrise = sunrise ? new Date(Math.max(instant.getTime(), sunrise.getTime() + 1000)) : instant
  const nextSunrise = searchGeometricSunrise(afterSunrise, observer, 2)
  const candidate = sunrise && SearchAltitude(Body.Sun, observer, -1, sunrise, 2, 0)?.date
  const sunset = candidate && (!nextSunrise || candidate < nextSunrise) ? candidate : null
  return { ghatiTiming, sunrise, sunset, nextSunrise }
}

export function calculateBirthTiming(birth: BirthClock) {
  const { instant, latitude, longitude, timeZone } = birth
  const epoch = instant.getTime()
  const toLocal = (date: Date) => Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(timeZone)
  const observer = new Observer(latitude, longitude, 0)
  const { ghatiTiming, sunrise, sunset, nextSunrise } = calculateVedicDay(instant, observer)
  const vedicWeekday = sunrise ? toLocal(sunrise).dayOfWeek % 7 : null
  const janmaGhatis = ghatiTiming?.elapsedGhatis ?? null

  // Mahakala Hora uses 06:00 local mean solar time. Mahakala Kaala uses the civil clock.
  const meanClock = clockInterval(epoch + longitude * 240_000)
  const civilClock = clockInterval(epoch + toLocal(instant).offsetNanoseconds / 1_000_000)
  const mahakalaHora = hora(meanClock.weekday, meanClock.hours, meanClock.daytime)
  const mahakalaKaala = kaala(civilClock.weekday, Math.floor((civilClock.hours % 12) / 1.5), civilClock.daytime)
  const weekdayLord = vedicWeekday === null ? null : weekdayLords[vedicWeekday]
  const timing = { sunrise, sunset, nextSunrise, vedicWeekday, weekdayLord, janmaGhatis, mahakalaHora, mahakalaKaala }

  if (!sunrise || !sunset || vedicWeekday === null) {
    return { ...timing, hora: null, kaala: null, upagrahaInstants: [] }
  }
  const daytime = instant < sunset
  const segmentStart = daytime ? sunrise : sunset
  const segmentEnd = daytime ? sunset : nextSunrise
  const upagrahaInstants = calculateUpagrahaInstants(vedicWeekday, daytime, segmentStart, segmentEnd)
  const kaalaLord = segmentEnd
    ? kaala(vedicWeekday, Math.floor(8 * Math.max(0, epoch - segmentStart.getTime()) / (segmentEnd.getTime() - segmentStart.getTime())), daytime)
    : null
  const elapsedHoras = nextSunrise ? 24 * Math.max(0, epoch - sunrise.getTime()) / (nextSunrise.getTime() - sunrise.getTime()) : null
  return { ...timing, hora: elapsedHoras === null ? null : hora(vedicWeekday, elapsedHoras, daytime), kaala: kaalaLord, upagrahaInstants }
}

interface PanchangaPhase {
  tithi: number
  tithiValue: number
  nakshatra: number
  nakshatraValue: number
  yoga: number
  yogaValue: number
  karana: number
}

export function calculateBirthPanchanga(birth: BirthClock, selection: AyanamsaSelection, phase: PanchangaPhase, sunLongitude: number) {
  const lunarCalendar = calculateLunarCalendar(birth.instant, selection)
  const timing = calculateBirthTiming(birth)
  const tithiInPaksha = phase.tithi % 15
  const tithiLord = phase.tithi === 29 ? 'rahu' : tithiLords[tithiInPaksha % 8]
  return {
    lunarCalendar, ayana: ayanaOf(sunLongitude), ritu: rituOf(lunarCalendar.month), ...timing,
    tithi: { nitya: tithiInPaksha, lord: tithiLord, remaining: 1 - fraction(phase.tithiValue) },
    nakshatra: { lord: nakshatraLords[phase.nakshatra % 9], remaining: 1 - fraction(phase.nakshatraValue) },
    yoga: { lord: nakshatraLords[(phase.yoga + 7) % 9], remaining: 1 - fraction(phase.yogaValue) },
    karana: { lord: karanaLords[phase.karana], remaining: 1 - fraction(phase.tithiValue * 2) },
  }
}
