import { Temporal } from '@js-temporal/polyfill'
import lookupTimeZone from '@photostructure/tz-lookup'
import { asciiDigits } from '../shared/digits.ts'

export const minBirthYear = 1800
export const maxBirthYear = 2199

type CoordinateInput = string | number

export interface BirthInput {
  date: string
  time: string
  latitude: CoordinateInput
  longitude: CoordinateInput
  timeZone?: string
  disambiguation?: 'earlier' | 'later'
}

export type BirthErrorCode = 'coordinates' | 'date' | 'time' | 'timeZone' | 'ambiguousTime'

export class BirthInputError extends Error {
  readonly code: BirthErrorCode

  constructor(code: BirthErrorCode) {
    super(code)
    this.code = code
  }
}

export function formatBirthTime(hour: string, minute: string, second = '') {
  const hours = asciiDigits(hour)
  const minutes = asciiDigits(minute)
  const seconds = asciiDigits(second)
  if (!/^\d{1,2}$/.test(hours) || Number(hours) > 23 || !/^\d{1,2}$/.test(minutes) || Number(minutes) > 59 ||
      (seconds !== '' && (!/^\d{1,2}$/.test(seconds) || Number(seconds) > 59))) {
    throw new BirthInputError('time')
  }
  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}${seconds ? `:${seconds.padStart(2, '0')}` : ''}`
}

export function readCoordinates(latitude: CoordinateInput, longitude: CoordinateInput) {
  const parse = (value: CoordinateInput) => {
    if (typeof value === 'number') return value
    const decimal = asciiDigits(value).replace('−', '-')
    return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(decimal) ? Number(decimal) : NaN
  }
  const lat = parse(latitude)
  const lon = parse(longitude)
  if (!Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) {
    throw new BirthInputError('coordinates')
  }
  return { latitude: lat, longitude: lon }
}

export function suggestedTimeZone(latitude: CoordinateInput, longitude: CoordinateInput) {
  try {
    const point = readCoordinates(latitude, longitude)
    return lookupTimeZone(point.latitude, point.longitude)
  } catch {
    return ''
  }
}

export function resolveTimeZone(point: { latitude: number; longitude: number }, override?: string) {
  const timeZone = override?.trim() || lookupTimeZone(point.latitude, point.longitude)
  try {
    if (/^[+-]/.test(timeZone) && !/^[+-]\d{2}:\d{2}$/.test(timeZone)) throw new RangeError()
    return Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(timeZone).timeZoneId
  } catch {
    throw new BirthInputError('timeZone')
  }
}

export function currentLocalTime(instant: Date, timeZone: string) {
  const zoned = Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(timeZone)
  const local = zoned.toPlainDateTime().with({ second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 })
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' })
  return {
    date: local.toPlainDate().toString(),
    hour: String(local.hour).padStart(2, '0'), minute: String(local.minute).padStart(2, '0'),
    disambiguation: earlier.offset === zoned.offset ? 'earlier' as const : 'later' as const,
  }
}

export function parseBirthDate(value: string) {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError()
    const date = Temporal.PlainDate.from(value)
    if (date.year < minBirthYear || date.year > maxBirthYear) throw new RangeError()
    return date
  } catch {
    throw new BirthInputError('date')
  }
}

export function resolveBirth(input: BirthInput) {
  const point = readCoordinates(input.latitude, input.longitude)
  const date = parseBirthDate(input.date)

  let time
  try {
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(input.time)) throw new RangeError()
    time = Temporal.PlainTime.from(input.time)
    const seconds = Number(input.time.split(':')[2] ?? 0)
    if (time.second !== seconds) throw new RangeError()
  } catch {
    throw new BirthInputError('time')
  }

  const local = date.toPlainDateTime(time)
  const timeZone = resolveTimeZone(point, input.timeZone)

  try {
    const zoned = local.toZonedDateTime(timeZone, { disambiguation: input.disambiguation ?? 'reject' })
    // A disambiguation choice selects an occurrence of a repeated time. Temporal also
    // applies it to skipped times, which would silently change the entered clock time.
    if (!zoned.toPlainDateTime().equals(local)) throw new RangeError()
    return { ...point, timeZone: zoned.timeZoneId, offset: zoned.offset, instant: new Date(zoned.epochMilliseconds), weekday: local.dayOfWeek }
  } catch {
    throw new BirthInputError('ambiguousTime')
  }
}
