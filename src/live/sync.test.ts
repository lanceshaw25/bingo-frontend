import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../api/events'
import type { Game } from '../api/types'
import { LOG_LIMIT, applyEvent, initialSyncState, syncReducer, type SyncAction, type SyncState } from './sync'

// --- Test data --------------------------------------------------------------------------------

function game(overrides: Partial<Game> = {}): Game {
  return {
    id: 'g1',
    status: 'WAITING_FOR_PLAYERS',
    players: [],
    calledNumbers: [],
    disqualified: [],
    winner: null,
    winClaimed: null,
    lastChanceUntil: null,
    sequence: 1,
    ...overrides,
  }
}

// The fields every event has, so each test only spells out what matters.
function base(sequence: number) {
  return { eventId: `e${sequence}`, gameId: 'g1', sequence, occurredAt: '2026-12-15T00:00:00Z' }
}

const called = (sequence: number, number: number): GameEvent => ({
  ...base(sequence),
  type: 'NumberCalled',
  number,
  column: 'B',
  calledCount: 0,
})

/** Runs actions through the reducer, starting from `state`. */
function run(state: SyncState, ...actions: SyncAction[]): SyncState {
  return actions.reduce(syncReducer, state)
}

/** Connected and in sync with `view`. */
function live(view: Game): SyncState {
  return run(initialSyncState, { type: 'connected' }, { type: 'snapshot', game: view })
}

const event = (e: GameEvent): SyncAction => ({ type: 'event', event: e })

// --- applyEvent -------------------------------------------------------------------------------

describe('applyEvent', () => {
  it('adds a joining player', () => {
    const next = applyEvent(game({ players: ['Ann'] }), { ...base(2), type: 'PlayerJoined', name: 'Bob' })
    expect(next.players).toEqual(['Ann', 'Bob'])
    expect(next.sequence).toBe(2)
  })

  it('starts the game', () => {
    const next = applyEvent(game({ players: ['Ann'] }), { ...base(2), type: 'GameStarted', players: ['Ann'] })
    expect(next.status).toBe('IN_PROGRESS')
  })

  it('appends a called number, keeping the call order', () => {
    const next = applyEvent(game({ calledNumbers: [70, 3] }), called(2, 42))
    expect(next.calledNumbers).toEqual([70, 3, 42])
  })

  it('records a disqualification and the last chance', () => {
    const g = applyEvent(game(), { ...base(2), type: 'PlayerDisqualified', name: 'Ann' })
    const h = applyEvent(g, { ...base(3), type: 'LastChance', until: '2026-12-15T00:01:00Z' })
    expect(h.disqualified).toEqual(['Ann'])
    expect(h.lastChanceUntil).toBe('2026-12-15T00:01:00Z')
  })

  it('finishes the game with a winner', () => {
    const next = applyEvent(game({ status: 'IN_PROGRESS' }), {
      ...base(2),
      type: 'GameWon',
      winner: 'Bob',
      lines: ['ROW_1'],
      claimed: false,
    })
    expect(next).toMatchObject({ status: 'FINISHED', winner: 'Bob', winClaimed: false })
  })

  it('finishes the game with no winner', () => {
    const next = applyEvent(game({ status: 'IN_PROGRESS' }), { ...base(2), type: 'GameEnded' })
    expect(next).toMatchObject({ status: 'FINISHED', winner: null })
  })

  it('only moves the sequence on for a rejected claim', () => {
    const before = game({ status: 'IN_PROGRESS' })
    const next = applyEvent(before, { ...base(2), type: 'ClaimRejected', name: 'Ann', strikes: 1, strikesLeft: 2 })
    expect(next).toEqual({ ...before, sequence: 2 })
  })

  it('skips an unknown event type but keeps counting', () => {
    const unknown = { ...base(2), type: 'SomethingNew' } as unknown as GameEvent
    expect(applyEvent(game(), unknown)).toEqual(game({ sequence: 2 }))
  })

  it('does not change the game it was given', () => {
    const before = game({ calledNumbers: [1] })
    applyEvent(before, called(2, 2))
    expect(before.calledNumbers).toEqual([1])
  })
})

// --- syncReducer ------------------------------------------------------------------------------

describe('syncReducer', () => {
  it('holds events until the game view arrives, then applies only the newer ones', () => {
    const state = run(
      initialSyncState,
      { type: 'connected' },
      event(called(4, 10)), // arrives before the view, which already includes it
      event(called(5, 11)),
      event(called(6, 12)),
      { type: 'snapshot', game: game({ status: 'IN_PROGRESS', calledNumbers: [9, 10], sequence: 4 }) },
    )
    expect(state.waiting).toBe(false)
    expect(state.held).toEqual([])
    expect(state.game?.calledNumbers).toEqual([9, 10, 11, 12])
    expect(state.game?.sequence).toBe(6)
  })

  it('applies held events in sequence order, whatever order they arrived in', () => {
    const state = run(
      initialSyncState,
      { type: 'connected' },
      event(called(3, 30)),
      event(called(2, 20)),
      { type: 'snapshot', game: game({ sequence: 1 }) },
    )
    expect(state.game?.calledNumbers).toEqual([20, 30])
  })

  it('applies the next event straight away once in sync', () => {
    const state = run(live(game({ sequence: 3 })), event(called(4, 44)))
    expect(state.game?.calledNumbers).toEqual([44])
  })

  it('ignores an event it already has, returning the same state', () => {
    const before = run(live(game({ sequence: 3 })), event(called(4, 44)))
    expect(syncReducer(before, event(called(4, 44)))).toBe(before)
    expect(syncReducer(before, event(called(2, 22)))).toBe(before)
  })

  it('asks for a fresh view on a gap, then catches up from it', () => {
    const before = live(game({ sequence: 3 }))
    const gap = run(before, event(called(5, 55))) // 4 never arrived
    expect(gap.waiting).toBe(true)
    expect(gap.snapshotRequest).toBe(before.snapshotRequest + 1)
    expect(gap.game?.calledNumbers).toEqual([]) // shows what it had until the view arrives

    const after = run(
      gap,
      event(called(6, 66)),
      { type: 'snapshot', game: game({ calledNumbers: [44, 55], sequence: 5 }) },
    )
    expect(after.waiting).toBe(false)
    expect(after.game?.calledNumbers).toEqual([44, 55, 66])
  })

  it('asks again if the fresh view still leaves a gap', () => {
    const state = run(
      initialSyncState,
      { type: 'connected' },
      event(called(7, 70)),
      { type: 'snapshot', game: game({ sequence: 5 }) }, // 6 is missing
    )
    expect(state.waiting).toBe(true)
    expect(state.snapshotRequest).toBe(1)
    expect(state.held.map((e) => e.sequence)).toEqual([7])
  })

  it('keeps the newer game when an older view arrives late', () => {
    const before = run(live(game({ sequence: 3 })), event(called(4, 44)))
    const after = run(before, { type: 'snapshot', game: game({ sequence: 3 }) })
    expect(after.game).toBe(before.game)
  })

  it('holds events again after reconnecting, until a fresh view', () => {
    const state = run(
      live(game({ sequence: 3 })),
      { type: 'disconnected' },
      { type: 'connected' },
      event(called(9, 90)), // 4 to 8 happened while disconnected
    )
    expect(state.waiting).toBe(true)
    expect(state.game?.sequence).toBe(3)
    expect(state.held.map((e) => e.sequence)).toEqual([9])
  })

  it('logs each applied event once, in sequence order, and not those the view included', () => {
    const state = run(
      initialSyncState,
      { type: 'connected' },
      event(called(3, 30)), // included in the view below
      event(called(5, 50)),
      event(called(4, 40)),
      { type: 'snapshot', game: game({ sequence: 3 }) },
      event(called(5, 50)), // a duplicate
      event(called(6, 60)),
    )
    expect(state.log.map((e) => e.sequence)).toEqual([4, 5, 6])
  })

  it('keeps only the most recent events in the log', () => {
    let state = live(game({ sequence: 0 }))
    for (let seq = 1; seq <= LOG_LIMIT + 5; seq++) state = syncReducer(state, event(called(seq, 1)))
    expect(state.log).toHaveLength(LOG_LIMIT)
    expect(state.log[0].sequence).toBe(6)
  })

  it('reports reconnecting only after having been live', () => {
    expect(run(initialSyncState, { type: 'disconnected' }).connection).toBe('connecting')
    expect(run(live(game()), { type: 'disconnected' }).connection).toBe('reconnecting')
  })
})
