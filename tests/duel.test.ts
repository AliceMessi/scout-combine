import { describe, expect, it } from 'vitest'
import { createDuel, DUEL_RULE_MS, IDLE_DUEL_MS, JOIN_MS, RESULT_GUARD_MS, RESULT_MS, type Duel } from '../src/duel/duel'
import { playDuelHeadless } from '../src/duel/bot'
import { mulberry32 } from '../src/rng'

const run = (d: Duel, ms: number, until?: () => boolean) => {
  for (let i = 0; i < ms && !until?.(); i += 8) d.step(8, [])
}
/** Blue keeps guessing early, so Gold wins every quick draw round and nobody shoots in Steal. */
function toResult(d: Duel) {
  for (let i = 0; i < 20000 && d.phase !== 'result'; i++) d.step(8, d.phase === 'quickdraw' && i % 50 === 0 ? [0] : d.phase === 'steal' && i % 1000 === 0 ? [0] : [])
}

describe('duel', () => {
  it('opened by touch: nobody is ready until they tap their side', () => {
    const d = createDuel(mulberry32(1), null)
    expect(d.ready()).toEqual([false, false])
    d.step(8, [1])
    expect(d.phase).toBe('join')
    d.step(8, [0])
    expect(d.phase).toBe('rule')
  })
  it('opens with one seat ready and starts when both are', () => {
    const d = createDuel(mulberry32(1), 0)
    expect(d.ready()).toEqual([true, false])
    d.step(8, [0])
    expect(d.phase).toBe('join')
    d.step(8, [1])
    expect(d.phase).toBe('rule')
    expect(d.stage).toBe('quickdraw')
  })
  it('gives up when no rival comes', () => {
    const d = createDuel(mulberry32(1), 1)
    run(d, JOIN_MS + 16)
    expect(d.phase).toBe('over')
  })
  it('plays quick draw, steal, result; the score adds up', () => {
    const d = createDuel(mulberry32(1), 0)
    d.step(8, [1])
    toResult(d)
    expect(d.phase).toBe('result')
    expect(d.winner()).toBe(1)
    expect(d.score()[1]).toBeGreaterThanOrEqual(5)
    expect(d.streak()).toEqual({ seat: 1, n: 1 })
  })
  it('mashing at the end does not start a rematch, two ready presses do, and the streak grows', () => {
    const d = createDuel(mulberry32(1), 0)
    d.step(8, [1])
    toResult(d)
    d.step(8, [0, 1])
    expect(d.phase).toBe('result')
    run(d, RESULT_GUARD_MS)
    d.step(8, [0])
    expect(d.ready()).toEqual([true, false])
    d.step(8, [1])
    expect(d.phase).toBe('rule')
    expect(d.score()).toEqual([0, 0])
    toResult(d)
    expect(d.streak()).toEqual({ seat: 1, n: 2 })
  })
  it('the result closes by itself', () => {
    const d = createDuel(mulberry32(1), 0)
    d.step(8, [1])
    toResult(d)
    run(d, RESULT_MS + 16)
    expect(d.phase).toBe('over')
  })
  it('nobody plays: back to attract', () => {
    const d = createDuel(mulberry32(1), 0)
    d.step(8, [1])
    run(d, DUEL_RULE_MS + IDLE_DUEL_MS + 500, () => d.phase === 'over')
    expect(d.phase).toBe('over')
  })
  it('never ends level: sudden death decides', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = playDuelHeadless(['average', 'average'], seed)
      expect(r.score[0]).not.toBe(r.score[1])
    }
  })
  it('two players who only hammer their keys do not play for ever', () => {
    const d = createDuel(() => 0.5, 0)
    d.step(8, [1])
    let ms = 0
    for (; d.phase !== 'over' && ms < 300_000; ms += 96) d.step(96, [0, 1])
    expect(d.phase).toBe('over')
    expect(d.score()).toEqual([0, 0])
    expect(ms).toBeLessThan(100_000)
  })
})
