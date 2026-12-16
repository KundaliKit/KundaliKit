export function asciiDigits(value: string | number) {
  return String(value ?? '').trim().replace(/[೦-೯०-९]/g, digit => String(digit.charCodeAt(0) - (digit >= '೦' ? '೦' : '०').charCodeAt(0)))
}
