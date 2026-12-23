import { describe, expect, it, vi } from 'vitest'
import { boardState, DUEL_STALE_MS, duelBoard, type DuelBoard } from '../src/boardState'
import type { LiveMsg } from '../src/live'
import { drawDuelBoard, duelBoardLine } from '../src/render/duelBoard'
import type { RunRecord } from '../src/store'

const rec: RunRecord = {
  id: '1',
  day: '2026-11-24',
  endedAt: 1000,
  tag: 'ABC',
  role: 'Flex',
  scores: { reaction: 50, flick: 50, lastHit: 50, overall: 50 },
  metrics: {
    reaction: { medianMs: 250, trials: 9, falseStarts: 0 },
    flick: { throughput: 4.5, hits: 20, misses: 1 },
    lastHit: { lastHits: 8, early: 2, missed: 4, units: 12 },
  },
}

describe('duelBoard', () => {
  it('DUEL_STALE_MS is 60_000', () => {
    expect(DUEL_STALE_MS).toBe(60_000)
  })

  it('returns null for solo messages, idle, no message, and at or above DUEL_STALE_MS', () => {
    const duelMsg: LiveMsg = {
      type: 'duel',
      stage: 'quickdraw',
      score: [1, 0],
      winner: null,
      streak: null,
    }

    expect(duelBoard(null, 0)).toBeNull()
    expect(duelBoard({ type: 'idle' }, 0)).toBeNull()
    expect(duelBoard({ type: 'run-start', tag: 'ABC' }, 0)).toBeNull()
    expect(duelBoard({ type: 'drill', tag: 'ABC', drill: 'reaction' }, 0)).toBeNull()
    expect(duelBoard({ type: 'run-end', record: rec }, 0)).toBeNull()

    // At exactly DUEL_STALE_MS and above
    expect(duelBoard(duelMsg, DUEL_STALE_MS)).toBeNull()
    expect(duelBoard(duelMsg, DUEL_STALE_MS + 1)).toBeNull()
    expect(duelBoard(duelMsg, DUEL_STALE_MS + 10_000)).toBeNull()

    // Valid age under DUEL_STALE_MS
    expect(duelBoard(duelMsg, 0)).not.toBeNull()
    expect(duelBoard(duelMsg, DUEL_STALE_MS - 1)).not.toBeNull()
  })

  it('produces the exact title for every duel stage', () => {
    const base = {
      type: 'duel' as const,
      score: [0, 0] as [number, number],
      winner: null as 0 | 1 | null,
      streak: null,
    }

    expect(duelBoard({ ...base, stage: 'join' }, 0)?.title).toBe('WAITING FOR A RIVAL')
    expect(duelBoard({ ...base, stage: 'quickdraw' }, 0)?.title).toBe('QUICK DRAW')
    expect(duelBoard({ ...base, stage: 'steal' }, 0)?.title).toBe('STEAL THE LAST HIT')
    expect(duelBoard({ ...base, stage: 'sudden' }, 0)?.title).toBe('SUDDEN DEATH')
    expect(duelBoard({ ...base, stage: 'result', winner: 0 }, 0)?.title).toBe('BLUE WINS')
    expect(duelBoard({ ...base, stage: 'result', winner: 1 }, 0)?.title).toBe('GOLD WINS')
  })

  it('a level result is titled LEVEL, whatever the score', () => {
    const msg: LiveMsg = { type: 'duel', stage: 'result', score: [3, 3], winner: null, streak: null }
    const d = duelBoard(msg, 0)!
    expect(d.title).toBe('LEVEL')
    expect(d.leader).toBeNull()
    expect(d.streak).toBeNull()
  })

  it('determines leader correctly and returns null when level', () => {
    const msg = (score: [number, number]): LiveMsg => ({
      type: 'duel',
      stage: 'steal',
      score,
      winner: null,
      streak: null,
    })

    const blueLeading = duelBoard(msg([3, 1]), 0)
    expect(blueLeading?.blue).toBe(3)
    expect(blueLeading?.gold).toBe(1)
    expect(blueLeading?.leader).toBe(0)

    const goldLeading = duelBoard(msg([2, 5]), 0)
    expect(goldLeading?.blue).toBe(2)
    expect(goldLeading?.gold).toBe(5)
    expect(goldLeading?.leader).toBe(1)

    const level = duelBoard(msg([2, 2]), 0)
    expect(level?.blue).toBe(2)
    expect(level?.gold).toBe(2)
    expect(level?.leader).toBeNull()

    const zeroZero = duelBoard(msg([0, 0]), 0)
    expect(zeroZero?.blue).toBe(0)
    expect(zeroZero?.gold).toBe(0)
    expect(zeroZero?.leader).toBeNull()
  })

  it('streak is hidden at 1 and shown at 2 or more', () => {
    const msg = (streak: { seat: 0 | 1; n: number } | null): LiveMsg => ({
      type: 'duel',
      stage: 'result',
      score: [3, 1],
      winner: 0,
      streak,
    })

    expect(duelBoard(msg(null), 0)?.streak).toBeNull()
    expect(duelBoard(msg({ seat: 0, n: 1 }), 0)?.streak).toBeNull()
    expect(duelBoard(msg({ seat: 1, n: 1 }), 0)?.streak).toBeNull()
    expect(duelBoard(msg({ seat: 0, n: 2 }), 0)?.streak).toBe('BLUE \u00b7 2 IN A ROW')
    expect(duelBoard(msg({ seat: 0, n: 3 }), 0)?.streak).toBe('BLUE \u00b7 3 IN A ROW')
    expect(duelBoard(msg({ seat: 1, n: 2 }), 0)?.streak).toBe('GOLD \u00b7 2 IN A ROW')
    expect(duelBoard(msg({ seat: 1, n: 4 }), 0)?.streak).toBe('GOLD \u00b7 4 IN A ROW')
  })

  it('boardState nowPlaying text for duel messages', () => {
    const duelMsg: LiveMsg = {
      type: 'duel',
      stage: 'quickdraw',
      score: [3, 2],
      winner: null,
      streak: null,
    }
    expect(boardState([], duelMsg).nowPlaying).toBe('DUEL \u2014 BLUE 3 : 2 GOLD')

    const duelMsg0: LiveMsg = {
      type: 'duel',
      stage: 'join',
      score: [0, 0],
      winner: null,
      streak: null,
    }
    expect(boardState([], duelMsg0).nowPlaying).toBe('DUEL \u2014 BLUE 0 : 0 GOLD')
  })
})

describe('duelBoardLine', () => {
  const board = (over: Partial<DuelBoard>): DuelBoard => ({
    stage: 'quickdraw',
    title: 'QUICK DRAW',
    blue: 0,
    gold: 0,
    leader: null,
    streak: null,
    ...over,
  })

  it('invites the crowd to join, without speaking of a winner', () => {
    const line = duelBoardLine(board({ stage: 'join', title: 'WAITING FOR A RIVAL' }))
    expect(line).toBe('ONE KEY EACH, ONE MINUTE \u2014 WHO PLAYS?')
    expect(line).not.toMatch(/WINNER/)
  })
  it('says LIVE DUEL while it is played', () => {
    for (const stage of ['quickdraw', 'steal', 'sudden'] as const) {
      expect(duelBoardLine(board({ stage, blue: 2, gold: 1, leader: 0 }))).toBe('LIVE DUEL')
    }
  })
  it('asks the winner to play again after a result with a winner', () => {
    expect(duelBoardLine(board({ stage: 'result', title: 'GOLD WINS', blue: 1, gold: 5, leader: 1 }))).toBe('THE WINNER PLAYS AGAIN \u2014 WHO IS NEXT?')
  })
  it('asks to play again after a level result, with no winner', () => {
    const line = duelBoardLine(board({ stage: 'result', title: 'LEVEL', blue: 3, gold: 3, leader: null }))
    expect(line).toBe('LEVEL \u2014 PLAY AGAIN?')
    expect(line).not.toMatch(/WINNER/)
  })
  it('shows a running streak first', () => {
    const streak = 'GOLD \u00b7 3 IN A ROW'
    expect(duelBoardLine(board({ stage: 'result', title: 'GOLD WINS', gold: 5, leader: 1, streak }))).toBe(streak)
    expect(duelBoardLine(board({ stage: 'join', streak }))).toBe(streak)
  })
})

describe('drawDuelBoard', () => {
  function makeMockCtx() {
    const textCalls: { text: string; x: number; y: number }[] = []
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      roundRect: vi.fn(),
      clip: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn((text: string, x: number, y: number) => {
        textCalls.push({ text, x, y })
      }),
      font: '',
      textAlign: '',
      textBaseline: '',
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      shadowColor: '',
      shadowBlur: 0,
      letterSpacing: '',
    } as unknown as CanvasRenderingContext2D
    return { ctx, textCalls }
  }

  it('draws title, BLUE, GOLD, scores, and streak line', () => {
    const d: DuelBoard = {
      stage: 'result',
      title: 'BLUE WINS',
      blue: 3,
      gold: 1,
      leader: 0,
      streak: 'BLUE \u00b7 2 IN A ROW',
    }
    const { ctx, textCalls } = makeMockCtx()
    drawDuelBoard(ctx, d, 'ok')

    const strings = textCalls.map(c => c.text)
    expect(strings).toContain('BLUE WINS')
    expect(strings).toContain('BLUE')
    expect(strings).toContain('GOLD')
    expect(strings).toContain('3')
    expect(strings).toContain('1')
    expect(strings).toContain('BLUE \u00b7 2 IN A ROW')
    expect(strings).not.toContain('STORAGE ERROR \u2014 TELL THE BOOTH STAFF')
  })

  it('draws the line chosen by duelBoardLine', () => {
    const d: DuelBoard = { stage: 'result', title: 'LEVEL', blue: 3, gold: 3, leader: null, streak: null }
    const { ctx, textCalls } = makeMockCtx()
    drawDuelBoard(ctx, d, 'ok')
    const strings = textCalls.map(c => c.text)
    expect(strings).toContain('LEVEL')
    expect(strings).toContain('LEVEL \u2014 PLAY AGAIN?')
    expect(strings.join('|')).not.toMatch(/WINNER/)
  })

  it('draws storage error line when status is stale or unavailable', () => {
    const d: DuelBoard = {
      stage: 'quickdraw',
      title: 'QUICK DRAW',
      blue: 0,
      gold: 0,
      leader: null,
      streak: null,
    }

    const { ctx: ctxStale, textCalls: callsStale } = makeMockCtx()
    drawDuelBoard(ctxStale, d, 'stale')
    expect(callsStale.map(c => c.text)).toContain('STORAGE ERROR \u2014 TELL THE BOOTH STAFF')

    const { ctx: ctxUnavail, textCalls: callsUnavail } = makeMockCtx()
    drawDuelBoard(ctxUnavail, d, 'unavailable')
    expect(callsUnavail.map(c => c.text)).toContain('STORAGE ERROR \u2014 TELL THE BOOTH STAFF')
  })
})
