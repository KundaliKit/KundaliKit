import type { ChartPlacement } from '../astro/horoscope.ts'

export function chartDegreeWithinSign(longitude: number) {
  return Math.min(29.99, longitude % 30)
}

export function northChartHouses(placements: ChartPlacement[], houseBased = false) {
  const ascendant = houseBased ? 0 : placements.find(item => item.id === 'ascendant')?.cell ?? 0
  return Array.from({ length: 12 }, (_, house) => {
    const cell = houseBased ? house : (ascendant + house) % 12
    return { house: house + 1, cell, placements: placements.filter(item => item.cell === cell) }
  })
}
