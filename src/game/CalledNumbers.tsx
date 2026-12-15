import { COLUMNS, columnOf, numbersIn } from './bingo'

interface CalledNumbersProps {
  /** In the order they were called; the last is the most recent. */
  calledNumbers: number[]
}

// The latest number, large, above a board of all 75 numbers with the called ones lit, like
// the board in a Bingo hall.
export function CalledNumbers({ calledNumbers }: CalledNumbersProps) {
  // Derived values: computed from props on every render rather than kept in state. Storing them
  // in state as well would mean two copies that could disagree.
  const latest = calledNumbers.at(-1)
  const called = new Set(calledNumbers)

  return (
    <section className="called">
      <div className="latest" aria-live="polite">
        {latest === undefined ? (
          <span className="latest-none">No numbers called yet</span>
        ) : (
          <>
            {columnOf(latest)}-<strong>{latest}</strong>
          </>
        )}
      </div>
      <p>{calledNumbers.length} of 75 called</p>

      <div className="board">
        {COLUMNS.map((letter) => (
          <div key={letter} className="board-row">
            <span className="board-letter">{letter}</span>
            {numbersIn(letter).map((n) => (
              <span
                key={n}
                className={n === latest ? 'board-number latest-number' : called.has(n) ? 'board-number lit' : 'board-number'}
              >
                {n}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
