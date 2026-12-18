import type { Temporal } from '@js-temporal/polyfill'
import { formatBirthTime } from '../astro/birth.ts'
import type { TimeFormat } from '../settings/settings.ts'
import { asciiDigits } from './digits.ts'

export interface ClockDraft {
  hour: string
  minute: string
  second: string
  period: 'am' | 'pm'
}

export function formatClockTime(time: Temporal.PlainTime, locale: string, format: TimeFormat, timeStyle: 'short' | 'medium' = 'short') {
  // Spell the fields out so every language shows 12-hour clocks as 7:23, not 07:23 (Kannada pads by default).
  return time.toLocaleString(locale, {
    hour: format === '12h' ? 'numeric' : '2-digit', minute: '2-digit', second: timeStyle === 'medium' ? '2-digit' : undefined,
    hourCycle: format === '12h' ? 'h12' : 'h23'
  })
}

export function clockHourFields(hour: number, format: TimeFormat): Pick<ClockDraft, 'hour' | 'period'> {
  const clockHour = format === '12h' ? hour % 12 || 12 : hour
  return { hour: String(clockHour).padStart(2, '0'), period: hour >= 12 ? 'pm' : 'am' }
}

export function readClockHour(hour: string, period: ClockDraft['period'], format: TimeFormat) {
  const digits = asciiDigits(hour)
  if (!/^\d{1,2}$/.test(digits)) return null
  const value = Number(digits)
  if (format === '24h') return value <= 23 ? value : null
  return value >= 1 && value <= 12 ? value % 12 + (period === 'pm' ? 12 : 0) : null
}

export function clockInputTime({ hour, minute, second, period }: ClockDraft, format: TimeFormat) {
  return formatBirthTime(String(readClockHour(hour, period, format) ?? ''), minute, second)
}
