import type { GameEvent } from '../api/events'
import type { LineName } from '../api/types'

interface EventFeedProps {
  /** Applied events, oldest first. */
  log: GameEvent[]
  you: string
}

// What has happened in the game since you opened it, newest first. Called numbers are left out:
// the board already shows them, and they would push everything else off the list.
export function EventFeed({ log, you }: EventFeedProps) {
  const shown = log.filter((e) => e.type !== 'NumberCalled' && e.type !== 'GameCreated').reverse()
  if (shown.length === 0) return null

  return (
    <section>
      <h3>What's happening</h3>
      <ul className="feed">
        {/* eventId is unique per event: the natural key. */}
        {shown.map((event) => (
          <li key={event.eventId} className={event.type === 'ClaimRejected' ? 'feed-strike' : undefined}>
            {describe(event, you)}
          </li>
        ))}
      </ul>
    </section>
  )
}

// The browser's built-in list formatting: ["row 2", "row 3", "column O"] becomes
// "row 2, row 3, and column O".
const LIST = new Intl.ListFormat('en', { type: 'conjunction' })

/** One event as a sentence. "you" replaces the player's own name. */
function describe(event: GameEvent, you: string): string {
  const who = (name: string) => (name === you ? 'You' : name)
  switch (event.type) {
    case 'GameCreated':
      return 'The game was created.'
    case 'PlayerJoined':
      return `${who(event.name)} joined.`
    case 'GameStarted':
      return `The game started with ${event.players.length} ${event.players.length === 1 ? 'player' : 'players'}.`
    case 'NumberCalled':
      return `${event.column}-${event.number} was called.`
    case 'ClaimRejected':
      return (
        `${who(event.name)} called Bingo without one! Strike ${event.strikes}` +
        (event.strikesLeft > 0 ? `, ${event.strikesLeft} left.` : '.')
      )
    case 'PlayerDisqualified':
      return `${who(event.name)} ${event.name === you ? 'are' : 'is'} disqualified.`
    case 'LastChance':
      return 'All 75 numbers are called. Last chance to claim!'
    case 'GameWon':
      return (
        `${who(event.winner)} won with ${LIST.format(event.lines.map(lineLabel))}` +
        (event.claimed ? '!' : ' (no one claimed, so the first card to complete a line won).')
      )
    case 'GameEnded':
      return 'Everyone was disqualified. No winner.'
    default:
      return 'Something happened that this version does not know about.'
  }
}

/** ROW_3 → "row 3", COLUMN_B → "column B", DIAGONAL_UP → "the up diagonal". */
function lineLabel(line: LineName): string {
  if (line.startsWith('ROW_')) return `row ${line.slice(4)}`
  if (line.startsWith('COLUMN_')) return `column ${line.slice(7)}`
  return line === 'DIAGONAL_DOWN' ? 'the down diagonal' : 'the up diagonal'
}
