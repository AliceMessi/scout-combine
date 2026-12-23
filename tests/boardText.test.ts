import { describe, expect, it } from 'vitest'
import { boardState, duelBoard, type DuelBoard } from '../src/boardState'
import { boardText } from '../src/boardText'
import type { LiveMsg } from '../src/live'
import type { RunRecord } from '../src/store'

const rec = (
  id: string,
  tag: string,
  role: RunRecord['role'],
  scores: { reaction: number; flick: number; lastHit: number; overall: number },
  endedAt = 1000,
): RunRecord => ({
  id,
  day: '2026-11-24',
  endedAt,
  tag,
  role,
  scores,
  metrics: {
    reaction: { medianMs: 250, trials: 9, falseStarts: 0 },
    flick: { throughput: 4.5, hits: 20, misses: 1 },
    lastHit: { lastHits: 8, early: 2, missed: 4, units: 12 },
  },
})

const none = { event: '', sponsor: '' }
const empty = boardState([], null)
const runs = [
  rec('1', 'AAA', 'Opener', { reaction: 90, flick: 60, lastHit: 70, overall: 82 }, 1000),
  rec('2', 'BBB', 'Marksman', { reaction: 50, flick: 88, lastHit: 40, overall: 61 }, 2000),
  rec('3', 'CCC', 'Finisher', { reaction: 40, flick: 30, lastHit: 95, overall: 55 }, 3000),
]
const full = boardState(runs, null)

const duel = (stage: DuelBoard['stage'], title: string, blue: number, gold: number): DuelBoard => ({
  stage,
  title,
  blue,
  gold,
  leader: blue > gold ? 0 : gold > blue ? 1 : null,
  streak: null,
})

describe('boardText heading', () => {
  it('is the title alone without an event name', () => {
    expect(boardText(empty, null, 'ok', none).heading).toBe("Today's scouts")
  })
  it('adds the event name', () => {
    expect(boardText(empty, null, 'ok', { event: 'Summer Cup', sponsor: 'Acme' }).heading).toBe("Today's scouts, Summer Cup")
  })
})

describe('boardText rows and best', () => {
  it('lists rows in order with tag, role and score', () => {
    expect(boardText(full, null, 'ok', none).rows).toEqual([
      'AAA, Opener, 82 out of 100',
      'BBB, Marksman, 61 out of 100',
      'CCC, Finisher, 55 out of 100',
    ])
  })
  it('has no rows while loading or when storage is unavailable', () => {
    expect(boardText(full, null, 'loading', none).rows).toEqual([])
    expect(boardText(full, null, 'unavailable', none).rows).toEqual([])
  })
  it('keeps the rows when the data is stale', () => {
    expect(boardText(full, null, 'stale', none).rows.length).toBe(3)
  })
  it('lists the best of each drill', () => {
    expect(boardText(full, null, 'ok', none).best).toEqual([
      'Best reaction: AAA, 90',
      'Best flick: BBB, 88',
      'Best last hit: CCC, 95',
    ])
  })
  it('gives no line for a missing record', () => {
    const only = boardState([rec('1', 'AAA', 'Flex', { reaction: 0, flick: 70, lastHit: 0, overall: 23 })], null)
    expect(boardText(only, null, 'ok', none).best).toEqual(['Best flick: AAA, 70'])
    expect(boardText(empty, null, 'ok', none).best).toEqual([])
  })
})

describe('boardText notice', () => {
  it('describes the duel before anything else', () => {
    const nowPlaying = boardState(runs, { type: 'drill', tag: 'AAA', drill: 'flick' })
    expect(boardText(nowPlaying, duel('steal', 'STEAL THE LAST HIT', 3, 5), 'ok', none).notice).toBe(
      'Duel: Steal the last hit, blue 3, gold 5',
    )
    expect(boardText(full, duel('result', 'BLUE WINS', 8, 5), 'ok', none).notice).toBe('Duel: Blue wins, blue 8, gold 5')
    expect(boardText(empty, duel('join', 'WAITING FOR A RIVAL', 0, 0), 'ok', none).notice).toBe(
      'Duel: Waiting for a rival, blue 0, gold 0',
    )
  })
  it('describes a level duel', () => {
    const msg: LiveMsg = { type: 'duel', stage: 'result', score: [3, 3], winner: null, streak: null }
    expect(boardText(full, duelBoard(msg, 0), 'ok', none).notice).toBe('Duel: Level, blue 3, gold 3')
  })
  it('works with a real duelBoard', () => {
    const msg: LiveMsg = { type: 'duel', stage: 'quickdraw', score: [1, 0], winner: null, streak: null }
    expect(boardText(full, duelBoard(msg, 0), 'ok', none).notice).toBe('Duel: Quick draw, blue 1, gold 0')
  })
  it('says when storage is unavailable or loading', () => {
    expect(boardText(empty, null, 'unavailable', none).notice).toBe('Leaderboard unavailable, storage error')
    expect(boardText(empty, null, 'loading', none).notice).toBe('Loading')
  })
  it('invites the first scout when the board is empty', () => {
    expect(boardText(empty, null, 'ok', none).notice).toBe('No scouts yet today, be the first')
  })
  it('says who is playing', () => {
    const playing = boardState(runs, { type: 'drill', tag: 'AAA', drill: 'flick' })
    expect(boardText(playing, null, 'ok', none).notice).toBe('Now playing: AAA \u2014 FLICK')
  })
  it('is empty when nobody is playing', () => {
    expect(boardText(full, null, 'ok', none).notice).toBe('')
  })
  it('starts with the storage error when the data is stale', () => {
    const prefix = 'Storage error, showing the last saved data. '
    expect(boardText(empty, null, 'stale', none).notice).toBe(prefix + 'No scouts yet today, be the first')
    const playing = boardState(runs, { type: 'drill', tag: 'AAA', drill: 'flick' })
    expect(boardText(playing, null, 'stale', none).notice).toBe(prefix + 'Now playing: AAA \u2014 FLICK')
    expect(boardText(full, duel('sudden', 'SUDDEN DEATH', 4, 4), 'stale', none).notice).toBe(prefix + 'Duel: Sudden death, blue 4, gold 4')
    expect(boardText(full, null, 'stale', none).notice.startsWith(prefix)).toBe(true)
  })
})
