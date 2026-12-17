import { useEffect, useState } from 'react'
import { ApiError, createGame, getPlayer, listGames, messageOf } from './api/client'
import type { GameStatus, GameSummary, Player } from './api/types'
import { lobbyOrder } from './lobbyOrder'
import { forgetAllExcept, forgetPlayer, savedPlayerId } from './session'

// Props are a component's inputs, like constructor parameters. The parent (App) passes these
// callbacks so the lobby can say "the user picked a game" without knowing what happens next.
interface LobbyProps {
  onJoin: (gameId: string) => void
  onRejoin: (gameId: string, player: Player) => void
}

const STATUS_LABELS: Record<GameStatus, string> = {
  WAITING_FOR_PLAYERS: 'Waiting for players',
  IN_PROGRESS: 'In progress',
  FINISHED: 'Finished',
}

// There is no event for new games (events are per game, and you subscribe by game ID), so the
// lobby polls the list instead.
const REFRESH_MS = 3000

export function Lobby({ onJoin, onRejoin }: LobbyProps) {
  // useState returns the current value and a setter. Calling the setter stores a new value and
  // makes React call Lobby() again to redraw. null means "not loaded yet".
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false) // a create or rejoin request is under way

  // useEffect runs code after React has drawn the component: the place for side effects such
  // as fetching, timers, and sockets. The empty array [] means "only when the lobby first
  // appears", not after every redraw. The function it returns is the cleanup, which React runs
  // when the lobby goes away (for example, after joining a game).
  useEffect(() => {
    // A response can arrive after the lobby is gone. `ignore` stops it updating state then.
    let ignore = false

    async function refresh() {
      try {
        const latest = await listGames()
        if (ignore) return
        setGames(latest)
        setError(null)
        forgetAllExcept(latest.map((game) => game.id))
      } catch (e) {
        if (!ignore) setError(messageOf(e))
      }
    }

    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    return () => {
      ignore = true
      clearInterval(timer)
    }
  }, [])

  async function handleCreate() {
    setBusy(true)
    try {
      const game = await createGame()
      onJoin(game.id) // App switches to the join screen; this lobby is removed
    } catch (e) {
      setError(messageOf(e))
      setBusy(false)
    }
  }

  async function handleRejoin(gameId: string, playerId: string) {
    setBusy(true)
    try {
      onRejoin(gameId, await getPlayer(gameId, playerId))
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) forgetPlayer(gameId)
      setError(messageOf(e))
      setBusy(false)
    }
  }

  // What to draw. JSX looks like HTML, but {...} holds any TypeScript expression. Attributes
  // use JavaScript names: className for class, onClick for onclick.
  return (
    <section>
      <h2>Games</h2>
      <button type="button" onClick={handleCreate} disabled={busy}>
        New game
      </button>

      {/* `condition && <x/>` draws <x/> only when the condition is true. */}
      {error && <p className="error">{error}</p>}

      {games === null ? (
        <p>Loading…</p>
      ) : games.length === 0 ? (
        <p>No games yet. Start one!</p>
      ) : (
        <ul className="games">
          {/* To draw a list, map each item to an element. `key` tells React which element is
              which item, so on the next refresh it can update rows instead of rebuilding them. */}
          {lobbyOrder(games, (id) => savedPlayerId(id) !== undefined).map((game) => {
            const playerId = savedPlayerId(game.id)
            return (
              <li key={game.id}>
                <span className="game-id">{game.id.slice(0, 8)}</span>
                <span>{STATUS_LABELS[game.status]}</span>
                <span>
                  {game.playerCount} {game.playerCount === 1 ? 'player' : 'players'}
                </span>
                {playerId ? (
                  <button type="button" disabled={busy} onClick={() => handleRejoin(game.id, playerId)}>
                    Rejoin
                  </button>
                ) : game.status === 'WAITING_FOR_PLAYERS' ? (
                  <button type="button" disabled={busy} onClick={() => onJoin(game.id)}>
                    Join
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
