import { useState, type FormEvent } from 'react'
import { joinGame, messageOf } from './api/client'
import type { Player } from './api/types'
import { rememberPlayer } from './session'

interface JoinGameProps {
  gameId: string
  onJoined: (player: Player) => void
  onCancel: () => void
}

export function JoinGame({ gameId, onJoined, onCancel }: JoinGameProps) {
  // A "controlled" input: React state holds the text, and the input shows the state. Each
  // keystroke calls setName, which redraws the input with the new value.
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // A form's default is to submit by loading a new page. Stop that; we send JSON ourselves.
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const player = await joinGame(gameId, name)
      rememberPlayer(gameId, player.playerId)
      onJoined(player)
    } catch (e) {
      // The server's message is meant for people: "Name 'Lance' is already taken", or that
      // the game has already started.
      setError(messageOf(e))
      setBusy(false)
    }
  }

  return (
    <section>
      <h2>Join game {gameId.slice(0, 8)}</h2>
      {/* Pressing Enter in the input submits the form, so it calls handleSubmit too. */}
      <form onSubmit={handleSubmit}>
        <label>
          Your name{' '}
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
        </label>{' '}
        <button type="submit" disabled={busy || name.trim() === ''}>
          Join
        </button>{' '}
        <button type="button" onClick={onCancel}>
          Back
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
