import { Client } from '@stomp/stompjs'
import { useEffect, useReducer, useState } from 'react'
import type { GameEvent } from '../api/events'
import { WS_URL, getGame, messageOf } from '../api/client'
import type { Game } from '../api/types'
import { initialSyncState, syncReducer } from './sync'

const RETRY_MS = 2000

/**
 * A custom hook: a function whose name starts with "use" and that calls React's hooks. It packs
 * the live-game plumbing (a STOMP connection, fetching, and the sync reducer) behind one call,
 * so GameScreen only sees the result: the current game and the connection state.
 */
export function useLiveGame(gameId: string) {
  // useReducer is useState for state that changes by rules: instead of setting the next state,
  // components dispatch actions, and syncReducer works out the next state.
  const [state, dispatch] = useReducer(syncReducer, initialSyncState)
  const [error, setError] = useState<string | null>(null)

  // Effect 1: the STOMP connection, for as long as this game is on screen.
  useEffect(() => {
    // The cleanup sets this to false. The client can still call back after that (the socket
    // closes asynchronously), and those late calls must be ignored. StrictMode makes this
    // visible: in development it connects, cleans up, and connects again straight away.
    let active = true
    let receipts = 0 // numbers this connection's receipt IDs; each reconnect subscribes again

    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: RETRY_MS, // after a drop, reconnect every 2 s until it works
      // Heartbeats (these are the defaults, written out to show them): each side sends a
      // newline every 10 s on a quiet connection. If nothing at all arrives for twice that,
      // stompjs decides the connection is dead. Without them a connection that died silently (a
      // laptop asleep, a phone changing networks) would look live for minutes.
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      // ...and then drops it at once. Closing a WebSocket politely is a handshake, which never
      // finishes on a dead network, so onWebSocketClose would not fire and no reconnect would
      // start until the network came back.
      discardWebsocketOnCommFailure: true,
      // Logs each frame sent and received; open the browser console to see the protocol.
      debug: (message) => console.debug(`[STOMP] ${message}`),
    })

    // Called after each CONNECTED frame: the first connection and every reconnect.
    client.onConnect = () => {
      if (!active) return
      dispatch({ type: 'connected' })
      // The `receipt` header asks the server to answer with a RECEIPT frame once the subscription
      // is in place. Only then is it safe to fetch the game view: any event after that reaches
      // us, and the reducer holds events until the view arrives. watchForReceipt must be set up
      // before subscribing, so the RECEIPT cannot come back before anyone is listening for it.
      const receipt = `subscribed-${++receipts}`
      client.watchForReceipt(receipt, () => {
        if (active) dispatch({ type: 'requestSnapshot' })
      })
      client.subscribe(
        `/topic/games/${gameId}`,
        (message) => {
          if (active) dispatch({ type: 'event', event: JSON.parse(message.body) as GameEvent })
        },
        { receipt },
      )
    }
    client.onWebSocketClose = () => {
      if (active) dispatch({ type: 'disconnected' })
    }
    client.onStompError = (frame) => {
      if (active) setError(`Live updates failed: ${frame.headers.message ?? 'unknown error'}`)
    }

    client.activate() // opens the WebSocket, sends CONNECT, and keeps reconnecting
    return () => {
      active = false
      void client.deactivate() // sends DISCONNECT and closes the socket; stops reconnecting
    }
  }, [gameId])

  // Effect 2: fetch the game view whenever the reducer asks for one. The reducer stays pure; it
  // records the request in state, and this effect carries it out. snapshotRequest starts at 0,
  // before anything has asked.
  const { snapshotRequest } = state
  useEffect(() => {
    if (snapshotRequest === 0) return
    let active = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    getGame(gameId).then(
      (game) => {
        if (!active) return
        dispatch({ type: 'snapshot', game })
        setError(null)
      },
      (e) => {
        if (!active) return
        setError(messageOf(e))
        retryTimer = setTimeout(() => dispatch({ type: 'requestSnapshot' }), RETRY_MS)
      },
    )
    return () => {
      active = false
      clearTimeout(retryTimer)
    }
  }, [gameId, snapshotRequest])

  return {
    game: state.game,
    connection: state.connection,
    /** Events applied since the screen opened, oldest first, for the event feed. */
    log: state.log,
    error,
    /** Use a game view from elsewhere, such as the Start response. */
    applySnapshot: (game: Game) => dispatch({ type: 'snapshot', game }),
  }
}
