export function asciiDigits(value: string | number) {
  return String(value ?? '').trim().replace(/[೦-೯०-९]/g, digit => String(digit.charCodeAt(0) - (digit >= '೦' ? '೦' : '०').charCodeAt(0)))
}

/** Writes the ASCII digits in a fixed text, such as UTC+05:30 or a note about 06:00, in the locale's numbering system. */
export function localizeDigits(text: string, locale: string) {
  const format = new Intl.NumberFormat(locale, { useGrouping: false })
  return text.replace(/[0-9]/g, digit => format.format(Number(digit)))
}
