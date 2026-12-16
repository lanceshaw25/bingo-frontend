// 75-ball Bingo facts the screens need. Plain functions, no React.
import type { LineName } from '../api/types'

export const COLUMNS = ['B', 'I', 'N', 'G', 'O'] as const
export type Column = (typeof COLUMNS)[number]

/** The free center square's value in a card. */
export const FREE = 0

/** B = 1-15, I = 16-30, N = 31-45, G = 46-60, O = 61-75. */
export function columnOf(n: number): Column {
  return COLUMNS[Math.floor((n - 1) / 15)]
}

/** The numbers in a column, in order: B gives 1 to 15. */
export function numbersIn(column: Column): number[] {
  const first = COLUMNS.indexOf(column) * 15 + 1
  return Array.from({ length: 15 }, (_, i) => first + i)
}

/** A square's row and column on the card, each 0 to 4: row 0 is the top, column 0 is B. */
export type Square = readonly [row: number, column: number]

/** The five squares of a line, as named in API.md: ROW_1 is the top row, DIAGONAL_UP starts bottom left. */
export function lineSquares(line: LineName): Square[] {
  const five = [0, 1, 2, 3, 4]
  if (line.startsWith('ROW_')) {
    const row = Number(line.slice(4)) - 1
    return five.map((c) => [row, c])
  }
  if (line.startsWith('COLUMN_')) {
    const column = COLUMNS.indexOf(line.slice(7) as Column)
    return five.map((r) => [r, column])
  }
  if (line === 'DIAGONAL_DOWN') return five.map((i) => [i, i])
  return five.map((i) => [4 - i, i]) // DIAGONAL_UP
}
