import { Temporal } from '@js-temporal/polyfill'
import { Observer } from 'astronomy-engine'
import type { AyanamsaSelection } from '../astro/ayanamsa.ts'
import { calculateBirthTiming } from '../astro/birth-panchanga.ts'
import { parseBirthDate, resolveBirth, type BirthInput } from '../astro/birth.ts'
import { calculateVedicDayClock, segmentAt } from '../astro/day-segments.ts'
import { calculateGhatiTiming, geometricSunrisesOnDate, resolveGhatiReading, type SunriseLocation } from '../astro/geometric-sunrise.ts'
import { splitVedicTime } from '../astro/ghati-time.ts'
import { calculateDailyPanchanga, calculatePanchangaMoment, dailyPanchangaGhatis, panchangaDateSample } from '../astro/panchanga-moment.ts'
import { calculateRiseSet } from '../astro/rise-set.ts'
import { nextRashiChanges, rashiChanges, rashiFrame } from '../astro/rashi.ts'
import { ghatiMessages } from '../ghati/ghatiLanguage.ts'
import type { Language } from '../shared/language.ts'

type DateSelection = Partial<Pick<BirthInput, 'date' | 'time' | 'disambiguation'>>

function localAt(instant: Date, timeZone: string) {
  return Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(timeZone)
}

// An omitted date is the explicit --now form, validated by the CLI.
function dateAndInstant(selection: DateSelection, location: SunriseLocation) {
  if (selection.date === undefined) {
    const instant = new Date()
    return { instant, date: localAt(instant, location.timeZone).toPlainDate() }
  }
  const date = parseBirthDate(selection.date)
  const instant = selection.time === undefined ? panchangaDateSample(date, location.timeZone)
    : resolveBirth({ ...location, date: selection.date, time: selection.time, disambiguation: selection.disambiguation }).instant
  return { instant, date }
}

export function dailyPanchanga(selection: DateSelection, location: SunriseLocation, method: AyanamsaSelection) {
  const { date, instant } = dateAndInstant(selection, location)
  const { timeZone, latitude, longitude } = location
  const day = calculateDailyPanchanga(date, timeZone, method, location)
  const riseSet = calculateRiseSet(date.toString(), location)
  const window = day.windows.find(({ start, end }) => instant && start <= instant.getTime() && instant.getTime() < end)
  return {
    mode: 'daily-panchanga', date, location, method, instant,
    moment: instant && calculatePanchangaMoment(instant, method, date.dayOfWeek % 7),
    chakra: instant && window ? {
      ...rashiFrame(instant, location, method),
      next: nextRashiChanges(rashiChanges(window.start, window.end, location, method), instant.getTime()),
    } : null,
    day, riseSet,
    apparentGhatis: dailyPanchangaGhatis(date, location, riseSet, day.periods),
    geometricSunrises: geometricSunrisesOnDate(date, location),
    ghatiTiming: instant && calculateGhatiTiming(instant, new Observer(latitude, longitude, 0)),
  }
}

export function vedicClock(selection: DateSelection, location: SunriseLocation) {
  const { date, instant } = dateAndInstant(selection, location)
  const clock = instant && calculateVedicDayClock(instant, location)
  const sunrise = instant && calculateBirthTiming({ ...location, instant }).sunrise
  const epoch = instant?.getTime()
  return {
    mode: 'vedic-clock', date, location, instant, clock,
    reading: sunrise && instant ? splitVedicTime(instant.getTime() - sunrise.getTime()) : null,
    readingSunrise: sunrise,
    active: clock && epoch !== undefined ? {
      hora: segmentAt(clock.hora, epoch), muhurta: segmentAt(clock.muhurta, epoch), period: segmentAt(clock.periods, epoch),
    } : null,
  }
}

function ghatiResult(instant: Date, sunrise: Date, location: SunriseLocation) {
  const local = localAt(instant, location.timeZone)
  const elapsedMilliseconds = Math.max(0, instant.getTime() - sunrise.getTime())
  return {
    mode: 'ghati', location, instant, sunrise, elapsedMilliseconds,
    sunriseDate: localAt(sunrise, location.timeZone).toPlainDate(),
    local: { date: local.toPlainDate(), time: local.toPlainTime(), offset: local.offset },
    reading: splitVedicTime(elapsedMilliseconds),
  }
}

export function clockToGhati(selection: DateSelection, location: SunriseLocation, language: Language) {
  const { instant } = dateAndInstant(selection, location)
  const timing = instant && calculateGhatiTiming(instant, new Observer(location.latitude, location.longitude, 0))
  if (!instant || !timing) throw new Error(ghatiMessages[language].noSunrise)
  return { ...ghatiResult(instant, timing.sunrise, location), direction: 'clock-to-ghati' }
}

export function ghatiToClock(date: string, reading: { ghati: string; vighati: string; vipala: string },
  location: SunriseLocation, language: Language) {
  const { ghati, vighati, vipala } = reading
  const result = resolveGhatiReading(parseBirthDate(date), location, ghati, vighati, vipala)
  if ('instant' in result) return {
    ...ghatiResult(result.instant, result.sunrise, location), direction: 'ghati-to-clock', nextSunrise: result.nextSunrise,
  }
  const words = ghatiMessages[language]
  if (result.error === 'afterNextSunrise') {
    const day = splitVedicTime(result.dayLength)
    throw new Error(words.afterNextSunrise(words.reading(String(day.ghati), String(day.vighati), String(day.vipala))))
  }
  throw new Error(words[result.error])
}
