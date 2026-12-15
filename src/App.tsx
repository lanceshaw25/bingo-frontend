import { useState } from 'react'
import type { Player } from './api/types'
import { JoinGame } from './JoinGame'
import { Lobby } from './Lobby'

// Which screen is showing, and the data it needs. A union type with a `name` tag, much like a
// Java sealed interface: once TypeScript sees screen.name === 'game', it knows screen.player
// exists. There is no router; the screen is just state.
type Screen =
  | { name: 'lobby' }
  | { name: 'join'; gameId: string }
  | { name: 'game'; gameId: string; player: Player }

// The root component. It owns the current screen and passes each screen callbacks to move on.
// A screen that is no longer drawn is removed along with its state and effects, so leaving the
// lobby also stops its refresh timer.
function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'lobby' })
  const toLobby = () => setScreen({ name: 'lobby' })

  return (
    <main>
      <h1>Bingo</h1>
      {screen.name === 'lobby' && (
        <Lobby
          onJoin={(gameId) => setScreen({ name: 'join', gameId })}
          onRejoin={(gameId, player) => setScreen({ name: 'game', gameId, player })}
        />
      )}
      {screen.name === 'join' && (
        <JoinGame
          gameId={screen.gameId}
          onJoined={(player) => setScreen({ name: 'game', gameId: screen.gameId, player })}
          onCancel={toLobby}
        />
      )}
      {screen.name === 'game' && (
        // A stand-in until step 3 builds the game screen.
        <section>
          <h2>Game {screen.gameId.slice(0, 8)}</h2>
          <p>
            Playing as <strong>{screen.player.name}</strong>. The card and live game come next.
          </p>
          <button type="button" onClick={toLobby}>
            Back to lobby
          </button>
        </section>
      )}
    </main>
  )
}

export default App
