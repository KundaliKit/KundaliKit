import { Temporal } from '@js-temporal/polyfill'
import type { TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from './clockTime.ts'
import { localizeDigits } from './digits.ts'

export function formatCivilTime(epoch: number, timeZone: string, locale: string, timeFormat: TimeFormat,
  beforeClockChange = false, precision: 'short' | 'medium' = 'medium') {
  const reference = Temporal.Instant.fromEpochMilliseconds(epoch).toZonedDateTimeISO(timeZone)
  // At a window ending in a date rollback, display the endpoint on the clock that was just in effect.
  const wall = beforeClockChange ? reference.subtract({ milliseconds: 1 }) : reference
  const local = wall.toPlainDateTime().add({ milliseconds: beforeClockChange ? 1 : 0 })
  const earlierOffset = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' }).offset
  const laterOffset = local.toZonedDateTime(timeZone, { disambiguation: 'later' }).offset
  const time = formatClockTime(local.toPlainTime(), locale, timeFormat, precision)
  return earlierOffset !== laterOffset || wall.offset !== reference.offset ? `${time} (${localizeDigits(wall.offset, locale)})` : time
}

export function formatHorizonTime(event: Date, timeZone: string, locale: string, timeFormat: TimeFormat) {
  const exact = Temporal.Instant.fromEpochMilliseconds(event.getTime()).toZonedDateTimeISO(timeZone)
  const rounded = exact.round('minute')
  // Keep rounding from moving an event onto a different date or across a clock change.
  const wall = exact.toPlainDate().equals(rounded.toPlainDate()) && exact.offset === rounded.offset ? rounded : exact
  const local = wall.toPlainDateTime()
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' })
  const later = local.toZonedDateTime(timeZone, { disambiguation: 'later' })
  const time = formatClockTime(local.toPlainTime(), locale, timeFormat)
  return earlier.offset === later.offset ? time : `${time} (${localizeDigits(wall.offset, locale)})`
}

export function formatHorizonTimes(events: Date[], timeZone: string, locale: string, timeFormat: TimeFormat, noEvents: string) {
  if (!events.length) return noEvents
  const times = events.map(event => formatHorizonTime(event, timeZone, locale, timeFormat))
  return new Intl.ListFormat(locale, { type: 'unit' }).format(times)
}
