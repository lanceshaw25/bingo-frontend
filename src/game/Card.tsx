import { COLUMNS, FREE } from './bingo'

interface CardProps {
  /** Five rows, top to bottom; each row is B, I, N, G, O (see Player.card). */
  card: number[][]
  /** Numbers called so far. Only these can be marked. */
  called: Set<number>
  marked: Set<number>
  /** Squares to highlight as a winning line, as "row-column" keys such as "2-4". */
  winning: Set<string>
  /** Called when the player taps a called number; absent when marking is over. */
  onToggle?: (n: number) => void
}

// Still a presentational component: it draws the card from props and reports taps through
// onToggle. Which numbers are marked lives in GameScreen, which saves them; the card does not
// know or care.
export function Card({ card, called, marked, winning, onToggle }: CardProps) {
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
        row.map((n, c) => {
          const key = `${r}-${c}`
          const classes = ['square']
          if (n === FREE) classes.push('free')
          else if (marked.has(n)) classes.push('marked')
          if (winning.has(key)) classes.push('winning')

          if (n === FREE) {
            return (
              <div key={key} className={classes.join(' ')} role="gridcell">
                FREE
              </div>
            )
          }
          // A real <button>, so it works with the keyboard and screen readers too.
          // aria-pressed tells assistive technology it is a toggle, and whether it is on.
          // A tap on a number not called yet does nothing. The square is not disabled, though:
          // disabled buttons look different, which would point out the called numbers, and
          // spotting them is the player's job.
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              className={classes.join(' ')}
              aria-pressed={marked.has(n)}
              disabled={!onToggle}
              onClick={() => called.has(n) && onToggle?.(n)}
            >
              {n}
            </button>
          )
        }),
      )}
    </div>
  )
}
