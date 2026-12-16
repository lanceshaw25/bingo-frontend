// Remembers, per game, what this browser needs to carry on after a reload: the player ID and the
// squares the player has marked. The player ID is the player's only credential (API.md, "Player
// IDs are secret"), so it stays in this browser. Marks are only for the player's own eyes: the
// server never sees them and checks claims against its own record of called numbers.
//
// localStorage is a small string-to-string store the browser keeps per origin
// (http://localhost:5173 here). It survives reloads and restarts, and other sites cannot read it.

/** A localStorage entry holding one JSON value per game ID. */
function perGame<T>(key: string) {
  const load = (): Record<string, T> => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, T>
    } catch {
      return {} // missing or corrupt: start over
    }
  }
  const save = (entries: Record<string, T>) => localStorage.setItem(key, JSON.stringify(entries))
  return {
    get: (gameId: string): T | undefined => load()[gameId],
    set: (gameId: string, value: T) => save({ ...load(), [gameId]: value }),
    remove: (gameId: string) => {
      const { [gameId]: _, ...rest } = load()
      save(rest)
    },
    keepOnly: (gameIds: Set<string>) =>
      save(Object.fromEntries(Object.entries(load()).filter(([gameId]) => gameIds.has(gameId)))),
  }
}

const players = perGame<string>('bingo.players') // the player ID
const marks = perGame<number[]>('bingo.marks') // the marked numbers on the card

export function savedPlayerId(gameId: string): string | undefined {
  return players.get(gameId)
}

export function rememberPlayer(gameId: string, playerId: string) {
  players.set(gameId, playerId)
}

export function forgetPlayer(gameId: string) {
  players.remove(gameId)
  marks.remove(gameId)
}

/** Forgets games the server no longer has, for example after it restarts (games are in memory). */
export function forgetAllExcept(gameIds: string[]) {
  const keep = new Set(gameIds)
  players.keepOnly(keep)
  marks.keepOnly(keep)
}

export function savedMarks(gameId: string): Set<number> {
  return new Set(marks.get(gameId) ?? [])
}

export function saveMarks(gameId: string, marked: Set<number>) {
  marks.set(gameId, [...marked])
}
