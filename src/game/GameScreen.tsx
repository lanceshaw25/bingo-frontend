import { useState } from 'react'
import { messageOf, startGame } from '../api/client'
import type { Game, Player } from '../api/types'
import type { Connection } from '../live/sync'
import { useLiveGame } from '../live/useLiveGame'
import { CalledNumbers } from './CalledNumbers'
import { Card } from './Card'
import { PlayerList } from './PlayerList'

interface GameScreenProps {
  gameId: string
  player: Player
  onLeave: () => void
}

// The game screen. It gets the game from useLiveGame, which keeps it up to date from live
// events, and hands pieces of it to the components below as props: a "container" over
// "presentational" components. Each event changes `game`, React redraws this component, and the
// new values flow down; the children never know where the data came from.
export function GameScreen({ gameId, player, onLeave }: GameScreenProps) {
  const { game, connection, error: liveError, applySnapshot } = useLiveGame(gameId)
  const [startError, setStartError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const error = startError ?? liveError

  async function handleStart() {
    setBusy(true)
    try {
      // The response is the game, now IN_PROGRESS. The GameStarted event will say the same;
      // whichever arrives second changes nothing.
      applySnapshot(await startGame(gameId))
      setStartError(null)
    } catch (e) {
      setStartError(messageOf(e)) // for example, someone else started it first (409)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="game-title">
        <h2>Game {gameId.slice(0, 8)}</h2>
        <ConnectionBadge connection={connection} />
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

const CONNECTION_LABELS: Record<Connection, string> = {
  connecting: 'Connecting…',
  live: 'Live',
  reconnecting: 'Reconnecting…',
}

function ConnectionBadge({ connection }: { connection: Connection }) {
  return <span className={`connection ${connection}`}>{CONNECTION_LABELS[connection]}</span>
}
