import { useEffect, useState } from 'react'
import { getGame, messageOf, startGame } from '../api/client'
import type { Game, Player } from '../api/types'
import { CalledNumbers } from './CalledNumbers'
import { Card } from './Card'
import { PlayerList } from './PlayerList'

interface GameScreenProps {
  gameId: string
  player: Player
  onLeave: () => void
}

// The game screen. It owns the game's state and hands pieces of it to the components below
// as props: a "container" over "presentational" components. When `game` changes, React
// redraws this component and passes the new values down, so the children never fetch.
//
// For now the state comes only from the REST game view: once on arrival, after Start, and on
// Refresh. Live events replace the Refresh button in the next step.
export function GameScreen({ gameId, player, onLeave }: GameScreenProps) {
  const [game, setGame] = useState<Game | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    try {
      setGame(await getGame(gameId))
      setError(null)
    } catch (e) {
      setError(messageOf(e))
    }
  }

  // [gameId] is the dependency list: React runs the effect when the screen first appears and
  // again whenever gameId changes (it cannot here, but React wants every value the effect uses
  // listed, so the effect never works with a stale one).
  useEffect(() => {
    let ignore = false
    getGame(gameId).then(
      (latest) => !ignore && setGame(latest),
      (e) => !ignore && setError(messageOf(e)),
    )
    return () => {
      ignore = true
    }
  }, [gameId])

  async function handleStart() {
    setBusy(true)
    try {
      setGame(await startGame(gameId)) // the response is the game, now IN_PROGRESS
      setError(null)
    } catch (e) {
      setError(messageOf(e)) // for example, someone else started it first (409)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="game-title">
        <h2>Game {gameId.slice(0, 8)}</h2>
        <button type="button" onClick={onLeave}>
          Back to lobby
        </button>
      </div>
      {error && <p className="error">{error}</p>}

      {game === null ? (
        <p>Loading…</p>
      ) : (
        <>
          <p className="status">
            <Status game={game} />{' '}
            {game.status === 'WAITING_FOR_PLAYERS' && (
              <button type="button" onClick={handleStart} disabled={busy}>
                Start game
              </button>
            )}{' '}
            {game.status !== 'FINISHED' && (
              <button type="button" onClick={refresh}>
                Refresh
              </button>
            )}
          </p>

          <div className="game-layout">
            <Card card={player.card} />
            <CalledNumbers calledNumbers={game.calledNumbers} />
          </div>
          <PlayerList players={game.players} disqualified={game.disqualified} you={player.name} winner={game.winner} />
        </>
      )}
    </section>
  )
}

// A component can be this small. Keeping it separate keeps the status rules out of the layout.
function Status({ game }: { game: Game }) {
  switch (game.status) {
    case 'WAITING_FOR_PLAYERS':
      return <>Waiting for players. Anyone can start the game.</>
    case 'IN_PROGRESS':
      return game.lastChanceUntil ? <>All numbers called: last chance to claim!</> : <>In progress.</>
    case 'FINISHED':
      if (game.winner === null) return <>Game over: everyone was disqualified.</>
      return (
        <>
          Game over: <strong>{game.winner}</strong> won{game.winClaimed ? '' : ' (no one claimed, so the first card to complete a line won)'}.
        </>
      )
  }
}
