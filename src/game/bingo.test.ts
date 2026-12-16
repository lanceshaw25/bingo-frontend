import { describe, expect, it } from 'vitest'
import { columnOf, lineSquares, numbersIn } from './bingo'

describe('columns', () => {
  it('puts each number in its column', () => {
    expect([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(columnOf)).toEqual(['B', 'B', 'I', 'I', 'N', 'N', 'G', 'G', 'O', 'O'])
  })

  it('lists a column’s numbers', () => {
    expect(numbersIn('G')).toEqual(Array.from({ length: 15 }, (_, i) => 46 + i))
  })
})

describe('lineSquares', () => {
  it('maps rows top to bottom and columns B to O', () => {
    expect(lineSquares('ROW_1')).toEqual([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]])
    expect(lineSquares('ROW_5')[0]).toEqual([4, 0])
    expect(lineSquares('COLUMN_N')).toEqual([[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]])
  })

  it('maps the diagonals', () => {
    expect(lineSquares('DIAGONAL_DOWN')).toEqual([[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]])
    expect(lineSquares('DIAGONAL_UP')).toEqual([[4, 0], [3, 1], [2, 2], [1, 3], [0, 4]])
  })
})
