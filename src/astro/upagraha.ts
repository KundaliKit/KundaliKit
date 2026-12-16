export type UpagrahaId = 'mandi'

export function calculateUpagrahaInstants(weekday: number, daytime: boolean, start: Date, end: Date | null) {
  if (!end) return []
  // The first seven eighths follow weekday order from the daytime lord or the fifth lord at night.
  const firstLord = (weekday + (daytime ? 0 : 4)) % 7
  const saturnPortion = 6 - firstLord
  const portion = (end.getTime() - start.getTime()) / 8
  return [{ id: 'mandi' as const, instant: new Date(start.getTime() + portion * (saturnPortion + 0.5)) }]
}
