// The JSON shapes of the REST API, as described in bingo-backend's API.md.
// These are compile-time only: TypeScript erases them, and nothing checks at run time that the
// server really sent this shape. They describe what we expect, like a Java record we never
// validate.

export type GameStatus = 'WAITING_FOR_PLAYERS' | 'IN_PROGRESS' | 'FINISHED'

/** One entry of GET /api/games. */
export interface GameSummary {
  id: string
  status: GameStatus
  playerCount: number
  calledCount: number
  /** ISO-8601 time, such as "2026-12-16T21:25:47.055Z". */
  createdAt: string
}

/** The public game view: GET /api/games/{gameId}, and the body of create and start. */
export interface Game {
  id: string
  status: GameStatus
  players: string[]
  calledNumbers: number[]
  disqualified: string[]
  winner: string | null
  winClaimed: boolean | null
  lastChanceUntil: string | null
  sequence: number
}

/** A player, with their secret ID and card: the body of join and GET .../players/{playerId}. */
export interface Player {
  playerId: string
  name: string
  /** Five rows, top to bottom; each row is B, I, N, G, O. 0 is the free center square. */
  card: number[][]
  strikes: number
  disqualified: boolean
}

export type LineName =
  | 'ROW_1' | 'ROW_2' | 'ROW_3' | 'ROW_4' | 'ROW_5'
  | 'COLUMN_B' | 'COLUMN_I' | 'COLUMN_N' | 'COLUMN_G' | 'COLUMN_O'
  | 'DIAGONAL_DOWN' | 'DIAGONAL_UP'

/** The response to POST .../claims. */
export interface ClaimResponse {
  result: 'WON' | 'NO_BINGO' | 'DISQUALIFIED' | 'GAME_NOT_IN_PROGRESS'
  lines: LineName[]
  strikes: number | null
  strikesLeft: number | null
}

/** An error body in the RFC 9457 problem format. */
export interface Problem {
  status: number
  title: string
  detail?: string
  instance?: string
}
