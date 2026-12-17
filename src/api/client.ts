// A thin wrapper around fetch for each REST endpoint in API.md. Components call these functions
// and never build URLs themselves.

import type { ClaimResponse, Game, GameSummary, Player, Problem } from './types'

// Vite replaces import.meta.env.VITE_* with values from the environment or a .env file when it
// serves or builds the app. Only variables starting with VITE_ reach the browser code.
//
// Unset: the dev setup, with the backend on localhost:8080. Set to empty (VITE_BINGO_URL=):
// the server is wherever this page came from, as when deployed, where one address serves both
// the page and the API (CloudFront sends /api and /ws on to the backend).
const configuredUrl: string = import.meta.env.VITE_BINGO_URL ?? 'http://localhost:8080'
export const BASE_URL = configuredUrl === '' ? window.location.origin : configuredUrl

/**
 * The STOMP-over-WebSocket endpoint on the same server: http://host:8080 becomes
 * ws://host:8080/ws, and https://host becomes wss://host/ws (encrypted, like https).
 */
export const WS_URL = BASE_URL.replace(/^http/, 'ws') + '/ws'

/**
 * A request the server answered with an error status. `message` is the problem's detail when
 * there is one, which is written to be shown to people.
 */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** The text to show for something a request threw. */
export function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(BASE_URL + path, {
      method,
      // Only send a JSON content type when there is a body. A POST with this header makes the
      // browser send a CORS preflight (OPTIONS) first; the backend allows it either way.
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    // fetch only rejects when no response arrived at all: the server is down, or the browser
    // blocked the response (for example, an origin the backend does not allow).
    throw new ApiError(0, `Cannot reach the Bingo server at ${BASE_URL}.`)
  }

  if (!response.ok) {
    // Errors are application/problem+json; fall back to the status text if the body is not.
    const problem = (await response.json().catch(() => null)) as Problem | null
    throw new ApiError(response.status, problem?.detail ?? problem?.title ?? response.statusText)
  }
  return (await response.json()) as T
}

export const listGames = () => request<GameSummary[]>('GET', '/api/games')

export const createGame = () => request<Game>('POST', '/api/games')

export const getGame = (gameId: string) => request<Game>('GET', `/api/games/${gameId}`)

export const joinGame = (gameId: string, name: string) =>
  request<Player>('POST', `/api/games/${gameId}/players`, { name })

export const getPlayer = (gameId: string, playerId: string) =>
  request<Player>('GET', `/api/games/${gameId}/players/${playerId}`)

export const startGame = (gameId: string) => request<Game>('POST', `/api/games/${gameId}/start`)

export const claimBingo = (gameId: string, playerId: string) =>
  request<ClaimResponse>('POST', `/api/games/${gameId}/players/${playerId}/claims`)
