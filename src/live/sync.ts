// Keeping a game view in step with live events: the steps in EVENTS.md, "Using sequence to stay
// in sync", as pure functions. Nothing here touches React, the network, or timers, so it is all
// unit-tested (sync.test.ts). useLiveGame.ts connects it to STOMP and fetch.

import type { GameEvent } from '../api/events'
import type { Game } from '../api/types'

/**
 * The game view after one more event: the same change the server made to its own state. The
 * event must be the next one, `game.sequence + 1`.
 *
 * Never changes `game`: it returns a new object with new arrays. React decides what to redraw by
 * comparing references (`old !== new`), so state must be replaced, never modified in place.
 */
export function applyEvent(game: Game, event: GameEvent): Game {
  const next = { ...game, sequence: event.sequence }
  switch (event.type) {
    case 'GameCreated':
      return next
    case 'PlayerJoined':
      return { ...next, players: [...game.players, event.name] }
    case 'GameStarted':
      return { ...next, status: 'IN_PROGRESS', players: event.players }
    case 'NumberCalled':
      return { ...next, calledNumbers: [...game.calledNumbers, event.number] }
    case 'ClaimRejected':
      return next // strikes are not part of the game view
    case 'PlayerDisqualified':
      return { ...next, disqualified: [...game.disqualified, event.name] }
    case 'LastChance':
      return { ...next, lastChanceUntil: event.until }
    case 'GameWon':
      return { ...next, status: 'FINISHED', winner: event.winner, winClaimed: event.claimed }
    case 'GameEnded':
      return { ...next, status: 'FINISHED' }
    default:
      // An event type this client does not know, from a newer server. Skip it but keep counting,
      // so the next event is not mistaken for a gap.
      return next
  }
}

export type Connection = 'connecting' | 'live' | 'reconnecting'

export interface SyncState {
  /** The game as far as we know; null until the first game view arrives. */
  game: Game | null
  /**
   * True while events cannot be applied yet: after (re)subscribing or a gap, until a fresh game
   * view arrives. Events meanwhile are held.
   */
  waiting: boolean
  held: GameEvent[]
  /**
   * Bumped each time a fresh game view is needed. The reducer cannot fetch (it must stay pure),
   * so it asks: useLiveGame fetches whenever this number changes.
   */
  snapshotRequest: number
  connection: Connection
  /**
   * The events applied so far, oldest first, for the event feed: each event once, in sequence
   * order. Starts at the first event after the first game view; earlier history is only in the
   * view itself.
   */
  log: GameEvent[]
}

/** How many events the log keeps. */
export const LOG_LIMIT = 100

export const initialSyncState: SyncState = {
  game: null,
  waiting: true,
  held: [],
  snapshotRequest: 0,
  connection: 'connecting',
  log: [],
}

/** Everything that can happen, as plain objects. */
export type SyncAction =
  | { type: 'connected' } // the WebSocket is open and the subscription has been sent
  | { type: 'disconnected' }
  | { type: 'requestSnapshot' } // the subscription has had time to take effect, or a fetch failed
  | { type: 'event'; event: GameEvent }
  | { type: 'snapshot'; game: Game } // a game view from the REST API

/**
 * A reducer: (current state, action) → next state. React's useReducer calls it for each
 * dispatched action. Like applyEvent it must be pure: no fetching, no timers, no changing its
 * arguments. Given the same state and action, it always returns the same result.
 */
export function syncReducer(state: SyncState, action: SyncAction): SyncState {
  switch (action.type) {
    case 'connected':
      // Step 1: start holding events. Anything from before this connection may have been missed,
      // so even an up-to-date game needs a fresh view before applying events again.
      return { ...state, connection: 'live', waiting: true, held: [] }

    case 'disconnected':
      return { ...state, connection: state.connection === 'live' ? 'reconnecting' : state.connection }

    case 'requestSnapshot':
      return { ...state, snapshotRequest: state.snapshotRequest + 1 }

    case 'event': {
      const { event } = action
      if (state.waiting || state.game === null) {
        return { ...state, held: [...state.held, event] }
      }
      if (event.sequence <= state.game.sequence) {
        return state // already included, or a duplicate. Returning the same object: no redraw.
      }
      if (event.sequence === state.game.sequence + 1) {
        return { ...state, game: applyEvent(state.game, event), log: appendLog(state.log, [event]) }
      }
      // A gap: some event never arrived. Hold this one and ask for a fresh view.
      return { ...state, waiting: true, held: [event], snapshotRequest: state.snapshotRequest + 1 }
    }

    case 'snapshot':
      return catchUp(state, action.game)
  }
}

/** Steps 2 and 3: take a game view, then apply the held events it does not include yet. */
function catchUp(state: SyncState, view: Game): SyncState {
  // Views can arrive out of order (the Start response and a fetch, say). Keep the newer one.
  let game = state.game !== null && state.game.sequence > view.sequence ? state.game : view

  const held = [...state.held].sort((a, b) => a.sequence - b.sequence)
  const applied: GameEvent[] = []
  for (let i = 0; i < held.length; i++) {
    const event = held[i]
    if (event.sequence <= game.sequence) continue // already in the view
    if (event.sequence !== game.sequence + 1) {
      // Still a gap after this view: keep holding from here and ask again.
      return {
        ...state,
        game,
        waiting: true,
        held: held.slice(i),
        snapshotRequest: state.snapshotRequest + 1,
        log: appendLog(state.log, applied),
      }
    }
    game = applyEvent(game, event)
    applied.push(event)
  }
  return { ...state, game, waiting: false, held: [], log: appendLog(state.log, applied) }
}

function appendLog(log: GameEvent[], events: GameEvent[]): GameEvent[] {
  return events.length === 0 ? log : [...log, ...events].slice(-LOG_LIMIT)
}
