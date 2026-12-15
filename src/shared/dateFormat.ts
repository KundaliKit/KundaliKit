import type { DateFormat } from '../settings/settings.ts'

export function formatDateParts(date: { year: number; month: number; day: number }, format: DateFormat, locale: string) {
  const two = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const year = new Intl.NumberFormat(locale, { minimumIntegerDigits: 4, useGrouping: false })
  const day = two.format(date.day), month = two.format(date.month)
  return `${format === 'dmy' ? `${day}/${month}` : `${month}/${day}`}/${year.format(date.year)}`
}

export function parseDateEntry(value: string, format: DateFormat) {
  const ascii = value.trim().replace(/[೦-೯०-९]/g, digit => String(digit.charCodeAt(0) - (digit >= '೦' ? '೦' : '०').charCodeAt(0)))
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ascii)
  if (!match) return ''
  const [, first, second, year] = match
  const day = format === 'dmy' ? first : second, month = format === 'dmy' ? second : first
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

export function shouldPreserveDateDraft(draft: string, value: string, format: DateFormat, displaySettingsChanged: boolean) {
  if (displaySettingsChanged && !value && draft.trim()) return true
  return !displaySettingsChanged && parseDateEntry(draft, format) === value
}
