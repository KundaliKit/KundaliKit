import type { ChartPlacement } from '../astro/horoscope.ts'

export function chartDegreeWithinSign(longitude: number) {
  return Math.min(29.99, longitude % 30)
}

/** A longitude to print with two decimals beside its sign: 59.996° stays 59.99° in Taurus instead of rounding to 60.00°. */
export function longitudeWithinSign(longitude: number) {
  return Math.floor(longitude / 30) * 30 + chartDegreeWithinSign(longitude)
}

export function northChartHouses(placements: ChartPlacement[]) {
  const ascendant = placements.find(item => item.id === 'ascendant')?.cell ?? 0
  return Array.from({ length: 12 }, (_, house) => {
    const cell = (ascendant + house) % 12
    return { house: house + 1, cell, placements: placements.filter(item => item.cell === cell) }
  })
}
