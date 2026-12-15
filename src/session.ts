// Remembers which games this browser has joined, so a reload can reconnect. The player ID is
// the player's only credential (API.md, "Player IDs are secret"), so it stays in this browser.
//
// localStorage is a small string-to-string store the browser keeps per origin
// (http://localhost:5173 here). It survives reloads and restarts, and other sites cannot read it.

const KEY = 'bingo.players' // { [gameId]: playerId }

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>
  } catch {
    return {} // missing or corrupt: start over
  }
}

function save(players: Record<string, string>) {
  localStorage.setItem(KEY, JSON.stringify(players))
}

export function savedPlayerId(gameId: string): string | undefined {
  return load()[gameId]
}

export function rememberPlayer(gameId: string, playerId: string) {
  save({ ...load(), [gameId]: playerId })
}

export function forgetPlayer(gameId: string) {
  const { [gameId]: _, ...rest } = load()
  save(rest)
}

/** Forgets games the server no longer has, for example after it restarts (games are in memory). */
export function forgetAllExcept(gameIds: string[]) {
  const keep = new Set(gameIds)
  save(Object.fromEntries(Object.entries(load()).filter(([gameId]) => keep.has(gameId))))
}
