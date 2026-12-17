-import type { GameStatus, GameSummary } from './api/types'

// Games you can join come before games you can only look at.
const STATUS_RANK: Record<GameStatus, number> = {
  WAITING_FOR_PLAYERS: 0,
  IN_PROGRESS: 1,
  FINISHED: 2,
}

/**
 * The order the lobby lists games in: your own games first (the ones with a Rejoin button), then
 * games waiting for players, in progress, and finished. Newest first within each group.
 *
 * A plain function of its inputs, so it is tested without React. It returns a new array: sort()
 * would reorder the one it was given, and the lobby's state must not be changed in place.
 */
export function lobbyOrder(games: GameSummary[], isMine: (gameId: string) => boolean): GameSummary[] {
  const group = (game: GameSummary) => (isMine(game.id) ? -1 : STATUS_RANK[game.status])
  // Compare times as numbers: as strings, "...:47Z" and "...:47.5Z" would sort wrongly.
  const created = (game: GameSummary) => Date.parse(game.createdAt)
  return games.toSorted((a, b) => group(a) - group(b) || created(b) - created(a))
}
