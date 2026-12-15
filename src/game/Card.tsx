import { COLUMNS, FREE } from './bingo'

interface CardProps {
  /** Five rows, top to bottom; each row is B, I, N, G, O (see Player.card). */
  card: number[][]
}

// A presentational component: it only draws what its props say, holds no state, and fetches
// nothing. Marking squares comes in a later step.
export function Card({ card }: CardProps) {
  return (
    // One CSS grid of 5 columns: the 5 header letters, then the 25 squares, filling row by row.
    <div className="card" role="grid" aria-label="Your card">
      {COLUMNS.map((letter) => (
        <div key={letter} className="card-header" role="columnheader">
          {letter}
        </div>
      ))}
      {/* flatMap turns the 5 rows into one list of 25 squares. A key only has to be unique
          among siblings; the square's row and column always are. */}
      {card.flatMap((row, r) =>
        row.map((n, c) => (
          <div key={`${r}-${c}`} className={n === FREE ? 'square free' : 'square'} role="gridcell">
            {n === FREE ? 'FREE' : n}
          </div>
        )),
      )}
    </div>
  )
}
