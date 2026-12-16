const ghatiUpagrahaRules = [
  // Phaladipika 25.2 gives weekday offsets from Sunday for a 30-ghati interval.
  { id: 'mandi', dayGhatis: [26, 22, 18, 14, 10, 6, 2], nightGhatis: [10, 6, 2, 26, 22, 18, 14] },
] as const

export type UpagrahaId = (typeof ghatiUpagrahaRules)[number]['id']

export function calculateGhatiUpagrahaInstants(weekday: number, daytime: boolean, start: Date, end: Date | null) {
  if (!end) return []
  const epoch = start.getTime()
  const duration = end.getTime() - epoch
  return ghatiUpagrahaRules.map(({ id, dayGhatis, nightGhatis }) => {
    const offset = (daytime ? dayGhatis : nightGhatis)[weekday]
    return { id, instant: new Date(epoch + duration * offset / 30) }
  })
}
