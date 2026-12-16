import { useEffect, useState } from 'react'
import { claimBingo, messageOf, startGame } from '../api/client'
import type { ClaimResponse, Game, Player } from '../api/types'
import type { Connection } from '../live/sync'
import { useLiveGame } from '../live/useLiveGame'
import { savedMarks, saveMarks } from '../session'
import { lineSquares } from './bingo'
import { CalledNumbers } from './CalledNumbers'
import { Card } from './Card'
import { Countdown } from './Countdown'
import { EventFeed } from './EventFeed'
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
  const { game, connection, log, error: liveError, applySnapshot } = useLiveGame(gameId)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false) // a Start or Bingo request is under way
  const [claimMessage, setClaimMessage] = useState<string | null>(null)
  // A function passed to useState runs once, for the first value: read localStorage when the
  // screen opens, not on every redraw.
  const [marked, setMarked] = useState(() => savedMarks(gameId))
  const error = actionError ?? liveError

  function toggleMark(n: number) {
    // Pass the setter a function of the previous value, not a value computed from `marked`.
    // `marked` is whatever it was when this component last drew; two taps before the next draw
    // would both start from it, and the second would undo the first. React hands the function
    // the latest value instead. The function must stay pure (React may call it twice; StrictMode
    // does, to catch impure ones), so it builds a new Set and saving happens in the effect below.
    setMarked((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })
  }

  // Save the marks whenever they change (and once when the screen opens, which is harmless).
  useEffect(() => saveMarks(gameId, marked), [gameId, marked])

  async function handleStart() {
    setBusy(true)
    try {
      // The response is the game, now IN_PROGRESS. The GameStarted event will say the same;
      // whichever arrives second changes nothing.
      applySnapshot(await startGame(gameId))
      setActionError(null)
    } catch (e) {
      setActionError(messageOf(e)) // for example, someone else started it first (409)
    } finally {
      setBusy(false)
    }
  }

  async function handleClaim() {
    setBusy(true)
    try {
      // The server checks the claim against its own called numbers, not our marks. The events
      // that follow (ClaimRejected or GameWon) update the feed, strikes, and status.
      setClaimMessage(claimText(await claimBingo(gameId, player.playerId)))
      setActionError(null)
    } catch (e) {
      setActionError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  if (game === null) {
    return (
      <section>
        <GameTitle gameId={gameId} connection={connection} onLeave={onLeave} />
        {error && <p className="error">{error}</p>}
        <p>Loading…</p>
      </section>
    )
  }

  // Derived from the game and the event log on every render, never stored separately.
  const you = player.name
  const disqualified = game.disqualified.includes(you)
  // Strikes: the latest rejected claim of ours since the screen opened, else what the server
  // said when we joined or rejoined.
  const lastStrike = log.findLast((e) => e.type === 'ClaimRejected' && e.name === you)
  const strikes = lastStrike?.type === 'ClaimRejected' ? lastStrike.strikes : player.strikes
  const strikesLeft = lastStrike?.type === 'ClaimRejected' ? lastStrike.strikesLeft : null
  // If we won and saw it happen, light up the winning lines on our card.
  const won = log.findLast((e) => e.type === 'GameWon')
  const winning = new Set(
    won?.type === 'GameWon' && won.winner === you
      ? won.lines.flatMap(lineSquares).map(([r, c]) => `${r}-${c}`)
      : [],
  )

  return (
    <section>
      <GameTitle gameId={gameId} connection={connection} onLeave={onLeave} />
      {error && <p className="error">{error}</p>}

      <div className={game.status === 'FINISHED' ? 'status finished' : 'status'}>
        <Status game={game} you={you} />
        {game.status === 'WAITING_FOR_PLAYERS' && (
          <button type="button" onClick={handleStart} disabled={busy}>
            Start game
          </button>
        )}
      </div>

      <div className="game-layout">
        <div>
          <Card
            card={player.card}
            marked={marked}
            winning={winning}
            onToggle={game.status === 'IN_PROGRESS' ? toggleMark : undefined}
          />
          {game.status === 'IN_PROGRESS' && (
            <div className="claim">
              <button type="button" className="bingo-button" onClick={handleClaim} disabled={busy || disqualified}>
                BINGO!
              </button>
              {disqualified ? (
                <p>You are disqualified. You can keep watching, but not claim.</p>
              ) : (
                strikes > 0 && (
                  <p className="strikes">
                    Strikes: {strikes}
                    {strikesLeft !== null && ` (${strikesLeft} left)`}
                  </p>
                )
              )}
              {claimMessage && !disqualified && <p className="claim-message">{claimMessage}</p>}
            </div>
          )}
        </div>
        <CalledNumbers calledNumbers={game.calledNumbers} />
      </div>

      <div className="game-layout">
        <PlayerList players={game.players} disqualified={game.disqualified} you={you} winner={game.winner} />
        <EventFeed log={log} you={you} />
      </div>
    </section>
  )
}

/** What to tell the player about their own claim. */
function claimText(response: ClaimResponse): string {
  switch (response.result) {
    case 'WON':
      return 'BINGO! You won!'
    case 'NO_BINGO':
      return response.strikesLeft === 0
        ? 'No Bingo. That was your last strike: you are disqualified.'
        : `No Bingo yet! That is a strike; ${response.strikesLeft} left.`
    case 'DISQUALIFIED':
      return 'You are disqualified and cannot claim.'
    case 'GAME_NOT_IN_PROGRESS':
      return 'The game is not in progress.'
  }
}

function GameTitle({ gameId, connection, onLeave }: { gameId: string; connection: Connection; onLeave: () => void }) {
  return (
    <div className="game-title">
      <h2>Game {gameId.slice(0, 8)}</h2>
      <ConnectionBadge connection={connection} />
      <button type="button" onClick={onLeave}>
        Back to lobby
      </button>
    </div>
  )
}

// A component can be this small. Keeping it separate keeps the status rules out of the layout.
function Status({ game, you }: { game: Game; you: string }) {
  switch (game.status) {
    case 'WAITING_FOR_PLAYERS':
      return <p>Waiting for players. Anyone can start the game.</p>
    case 'IN_PROGRESS':
      return game.lastChanceUntil ? (
        <p>
          All 75 numbers called. Last chance to claim: <Countdown until={game.lastChanceUntil} />
        </p>
      ) : (
        <p>In progress. Mark your numbers as they are called.</p>
      )
    case 'FINISHED':
      if (game.winner === null) return <p>Game over: everyone was disqualified, so no one won.</p>
      return (
        <p>
          Game over: {game.winner === you ? <strong>you won! 🎉</strong> : <><strong>{game.winner}</strong> won.</>}
          {!game.winClaimed && ' No one claimed in time, so the first card to complete a line won.'}
        </p>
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
