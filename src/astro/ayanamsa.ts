import { asciiDigits } from '../shared/digits.ts'

export const defaultAyanamsaMethod = 'lahiri'
export const ayanamsaMethods = [defaultAyanamsaMethod, 'true-lahiri', 'raman'] as const
export type AyanamsaMethod = typeof ayanamsaMethods[number]

export interface CustomAyanamsa {
  id: string
  name: string
  base: AyanamsaMethod
  correctionArcseconds: number
}

export type AyanamsaSelection = AyanamsaMethod | CustomAyanamsa

export function isAyanamsaMethod(value: unknown): value is AyanamsaMethod {
  return ayanamsaMethods.some(method => method === value)
}

export function isAyanamsaCorrection(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 360 * 3600
}

export function resolveAyanamsa(id: string, customs: readonly CustomAyanamsa[]): AyanamsaSelection {
  return isAyanamsaMethod(id) ? id : customs.find(custom => custom.id === id) ?? defaultAyanamsaMethod
}

export function parseAyanamsaCorrection(degrees: string, minutes: string, seconds: string) {
  const [d, m, s] = [degrees, minutes, seconds.replace(/[,٫]/g, '.')].map(value => asciiDigits(value) || '0')
  if (!/^\d+$/.test(d) || !/^\d+$/.test(m) || !/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(s) ||
    Number(d) >= 360 || Number(m) >= 60 || Number(s) >= 60) return null
  return Number(d) * 3600 + Number(m) * 60 + Number(s)
}
