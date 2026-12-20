import type { DateFormat } from '../settings/settings.ts'

const englishMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const parseLocales = ['en', 'hi', 'kn']
const monthLookups = new Map<string, Map<string, number>>()

const monthNameCache = new Map<string, string[]>()

function monthNames(locale: string, style: 'short' | 'long') {
  const key = `${locale}|${style}`
  let cached = monthNameCache.get(key)
  if (!cached) {
    const names = new Intl.DateTimeFormat(locale, { month: style, timeZone: 'UTC' })
    monthNameCache.set(key, cached = Array.from({ length: 12 }, (_, index) => names.format(new Date(Date.UTC(2001, index, 15)))))
  }
  return cached
}

const normalizeName = (name: string) => name.normalize('NFC').toLowerCase().replace(/[.॰]+$/, '')

function validIsoDate(year: string, month: string, day: string) {
  const [y, m, d] = [Number(year), Number(month), Number(day)]
  return m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate() ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : ''
}

function monthLookup(locale: string) {
  const key = locale.slice(0, 2)
  let lookup = monthLookups.get(key)
  if (!lookup) {
    const entries = new Map<string, number>([['sept', 9]])
    for (const source of new Set([...parseLocales, key])) {
      for (const names of [monthNames(source, 'short'), monthNames(source, 'long')]) {
        names.forEach((name, index) => entries.set(normalizeName(name), index + 1))
      }
    }
    englishMonths.forEach((name, index) => entries.set(name.toLowerCase(), index + 1))
    monthLookups.set(key, lookup = entries)
  }
  return lookup
}

const patterns: Record<string, Record<DateFormat, string>> = {
  en: { dmy: 'DD/MM/YYYY', mdy: 'MM/DD/YYYY' },
  hi: { dmy: 'दिन/माह/वर्ष', mdy: 'माह/दिन/वर्ष' },
  kn: { dmy: 'ದಿನ/ತಿಂಗಳು/ವರ್ಷ', mdy: 'ತಿಂಗಳು/ದಿನ/ವರ್ಷ' },
}

// The order a date is written in, such as DD/MM/YYYY, in the language of the locale.
export function dateFormatPattern(format: DateFormat, locale: string) {
  return (patterns[locale.slice(0, 2)] ?? patterns.en)[format]
}

// Numeric dates (15/08/1990 / 08/15/1990) in the selected numerals; month names are not used because they are hard to read in other languages.
export function formatDateParts(date: { year: number; month: number; day: number }, format: DateFormat, locale: string) {
  const two = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const year = new Intl.NumberFormat(locale, { minimumIntegerDigits: 4, useGrouping: false })
  const day = two.format(date.day), month = two.format(date.month)
  return `${format === 'dmy' ? `${day}/${month}` : `${month}/${day}`}/${year.format(date.year)}`
}

function toAsciiDigits(value: string) {
  return value.replace(/[೦-೯०-९]/g, digit => String(digit.charCodeAt(0) - (digit >= '೦' ? '೦' : '०').charCodeAt(0)))
}

export function parseDateEntry(value: string, format: DateFormat, locale = 'en') {
  const ascii = toAsciiDigits(value.trim())
  const numeric = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ascii)
  if (numeric) {
    const [, first, second, year] = numeric
    const day = format === 'dmy' ? first : second, month = format === 'dmy' ? second : first
    return validIsoDate(year, month, day)
  }
  const parts = ascii.split(/[\s,.\-/]+/).filter(Boolean)
  if (parts.length !== 3) return ''
  const lookup = monthLookup(locale)
  const monthKey = normalizeName
  const monthIndex = parts.findIndex(part => lookup.has(monthKey(part)))
  if (monthIndex < 0) return ''
  const others = parts.filter((_, index) => index !== monthIndex)
  const year = others.find(part => /^\d{4}$/.test(part))
  const day = others.find(part => part !== year && /^\d{1,2}$/.test(part))
  if (!year || !day) return ''
  return validIsoDate(year, String(lookup.get(monthKey(parts[monthIndex]))), day)
}

export function shouldPreserveDateDraft(draft: string, value: string, format: DateFormat, displaySettingsChanged: boolean, locale = 'en') {
  if (displaySettingsChanged && !value && draft.trim()) return true
  return !displaySettingsChanged && parseDateEntry(draft, format, locale) === value
}
