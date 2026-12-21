import type { ChartPlacement } from '../astro/horoscope.ts'

/**
 * Moves Bhava chart placements, whose cells are house numbers minus one, into sign cells so the chart reads like every other
 * chart: house h sits in the cell of the sign h - 1 after the Lagna sign. Unlike placing each house by its midpoint's sign,
 * which puts two houses in one sign when unequal houses are long or short, this keeps one house to each sign.
 */
export function bhavaPlacementsBySign(placements: ChartPlacement[], lagnaSign: number): ChartPlacement[] {
  return placements.map(({ id, cell }) => ({ id, cell: (lagnaSign + cell) % 12 }))
}

/** The house number (1 to 12) shown in a sign cell of a chart whose first house is in the Lagna sign. */
export function houseInSignCell(cell: number, lagnaSign: number) {
  return (cell - lagnaSign + 12) % 12 + 1
}
