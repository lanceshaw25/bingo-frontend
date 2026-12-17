import { describe, expect, it } from 'vitest'
import type { GameStatus, GameSummary } from './api/types'
import { lobbyOrder } from './lobbyOrder'

function game(id: string, status: GameStatus, createdAt: string): GameSummary {
  return { id, status, playerCount: 1, calledCount: 0, createdAt }
}

describe('lobbyOrder', () => {
  it('puts your games first, then waiting, in progress, and finished, newest first', () => {
    const games = [
      game('finished', 'FINISHED', '2026-12-16T10:05:00Z'),
      game('old-waiting', 'WAITING_FOR_PLAYERS', '2026-12-16T10:00:00Z'),
      game('mine-old', 'FINISHED', '2026-12-16T09:00:00Z'),
      game('playing', 'IN_PROGRESS', '2026-12-16T10:03:00Z'),
      game('new-waiting', 'WAITING_FOR_PLAYERS', '2026-12-16T10:01:00Z'),
      game('mine-new', 'IN_PROGRESS', '2026-12-16T09:30:00Z'),
    ]
    const mine = new Set(['mine-old', 'mine-new'])

    expect(lobbyOrder(games, (id) => mine.has(id)).map((g) => g.id)).toEqual([
      'mine-new',
      'mine-old',
      'new-waiting',
      'old-waiting',
      'playing',
      'finished',
    ])
  })

  it('compares times, not their text', () => {
    const games = [game('a', 'FINISHED', '2026-12-16T10:00:00Z'), game('b', 'FINISHED', '2026-12-16T10:00:00.5Z')]
    expect(lobbyOrder(games, () => false).map((g) => g.id)).toEqual(['b', 'a'])
  })

  it('leaves the given list as it was', () => {
    const games = [game('a', 'FINISHED', '2026-12-16T10:00:00Z'), game('b', 'WAITING_FOR_PLAYERS', '2026-12-16T09:00:00Z')]
    lobbyOrder(games, () => false)
    expect(games.map((g) => g.id)).toEqual(['a', 'b'])
  })
})
