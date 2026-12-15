// 75-ball Bingo facts the screens need. Plain functions, no React.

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
