export const pi = 3.14159265359
export const radians = pi / 180

export function fraction(value: number) {
  return value - Math.trunc(value)
}

export function normalizeDegrees(angle: number) {
  const wrapped = angle % 360
  if (wrapped < 0) return (wrapped + 360) % 360
  return wrapped === 0 ? 0 : wrapped
}

export function nakshatraPosition(longitude: number) {
  return normalizeDegrees(longitude) * 3 / 40
}

export function centuriesSince1900(instant: Date) {
  return (instant.getTime() - Date.UTC(1899, 11, 31, 12)) / 86_400_000 / 36_525
}
