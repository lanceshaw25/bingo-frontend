// The live game events, as described in bingo-backend's EVENTS.md.
//
// GameEvent is a "discriminated union": every member has a `type` with a different literal
// value. After `if (event.type === 'NumberCalled')` or a `case 'NumberCalled':`, TypeScript knows
// the event has `number`, `column`, and `calledCount`. It plays the part of a sealed interface
// with one record per event type, checked by a switch.

import type { LineName } from './types'

/** Fields every event has. */
interface EventBase {
  eventId: string
  gameId: string
  /** 1 for a game's first event, then 2, 3, ... with no gaps. */
  sequence: number
  occurredAt: string
}

export type GameEvent = EventBase &
  (
    | { type: 'GameCreated' }
    | { type: 'PlayerJoined'; name: string }
    | { type: 'GameStarted'; players: string[] }
    | { type: 'NumberCalled'; number: number; column: 'B' | 'I' | 'N' | 'G' | 'O'; calledCount: number }
    | { type: 'ClaimRejected'; name: string; strikes: number; strikesLeft: number }
    | { type: 'PlayerDisqualified'; name: string }
    | { type: 'LastChance'; until: string }
    | { type: 'GameWon'; winner: string; lines: LineName[]; claimed: boolean }
    | { type: 'GameEnded' }
  )
