import { describe, expect, it } from 'vitest'
import { createDuel, DUEL_RULE_MS, IDLE_DUEL_MS, JOIN_MS, QUIET_MS, RESULT_GUARD_MS, RESULT_MS, type Duel } from '../src/duel/duel'
import { playDuelHeadless } from '../src/duel/bot'
import { mulberry32 } from '../src/rng'

const run = (d: Duel, ms: number, until?: () => boolean) => {
  for (let i = 0; i < ms && !until?.(); i += 8) d.step(8, [])
}
/** Blue keeps guessing early, so Gold wins every quick draw round and nobody shoots in Steal. */
function toResult(d: Duel) {
  for (let i = 0; i < 20000 && d.phase !== 'result'; i++) d.step(8, d.phase === 'quickdraw' && i % 50 === 0 ? [0] : d.phase === 'steal' && i % 1000 === 0 ? [0] : [])
}

/** Both players hammer their keys together until the duel reaches the result (or the end). */
function hammer(d: Duel) {
  for (let ms = 0; d.phase !== 'result' && d.phase !== 'over' && ms < 300_000; ms += 96) d.step(96, [0, 1])
}
/** A duel that both players hammer into a level result. */
function levelDuel() {
  const d = createDuel(() => 0.5, 0)
  d.step(8, [1])
  hammer(d)
  return d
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
    for (; d.phase !== 'result' && d.phase !== 'over' && ms < 300_000; ms += 96) d.step(96, [0, 1])
    expect(d.phase).toBe('result')
    expect(d.score()).toEqual([0, 0])
    expect(ms).toBeLessThan(100_000)
  })
})

describe('duel level result', () => {
  it('a level duel after the last sudden-death round ends in a result with no winner', () => {
    const d = levelDuel()
    expect(d.phase).toBe('result')
    expect(d.winner()).toBeNull()
    expect(d.score()[0]).toBe(d.score()[1])
    expect(d.streak()).toBeNull()
  })
  it('emits the result phase event, not over', () => {
    const d = createDuel(() => 0.5, 0)
    d.step(8, [1])
    const phases: string[] = []
    for (let ms = 0; d.phase !== 'result' && d.phase !== 'over' && ms < 300_000; ms += 96) {
      for (const e of d.step(96, [0, 1])) if (e.type === 'phase') phases.push(e.phase as string)
    }
    expect(phases.at(-1)).toBe('result')
    expect(phases).not.toContain('over')
  })
  it('both seats pressing again start a rematch, as after a win', () => {
    const d = levelDuel()
    d.step(8, [0, 1])
    expect(d.phase).toBe('result')
    run(d, RESULT_GUARD_MS)
    d.step(8, [0])
    expect(d.ready()).toEqual([true, false])
    expect(d.phase).toBe('result')
    d.step(8, [1])
    expect(d.phase).toBe('rule')
    expect(d.stage).toBe('quickdraw')
    expect(d.score()).toEqual([0, 0])
    expect(d.winner()).toBeNull()
  })
  it('the level result closes by itself after RESULT_MS', () => {
    const d = levelDuel()
    run(d, RESULT_MS - 100)
    expect(d.phase).toBe('result')
    run(d, 200)
    expect(d.phase).toBe('over')
  })
  it('a level duel after a win forgets the streak', () => {
    let level = false
    const base = mulberry32(1)
    const d = createDuel(() => (level ? 0.5 : base()), 0)
    d.step(8, [1])
    toResult(d)
    expect(d.streak()).toEqual({ seat: 1, n: 1 })
    run(d, RESULT_GUARD_MS)
    d.step(8, [0, 1])
    expect(d.phase).toBe('rule')
    level = true
    hammer(d)
    expect(d.phase).toBe('result')
    expect(d.winner()).toBeNull()
    expect(d.streak()).toBeNull()
  })
  it('headless play reports a level duel with no winner', () => {
    const r = playDuelHeadless(['masher', 'masher'], 1)
    expect(r.winner).toBeNull()
    expect(r.score[0]).toBe(r.score[1])
  })
  it('keys still hammered after the end do not start a rematch: the result stays', () => {
    const d = levelDuel()
    for (let ms = 0; ms < 8000; ms += 96) d.step(96, ms % 192 === 0 ? [0, 1] : [])
    expect(d.phase).toBe('result')
    expect(d.ready()).toEqual([false, false])
    run(d, QUIET_MS)
    d.step(8, [0, 1])
    expect(d.phase).toBe('rule')
  })
  it('one player who hammers does not block the other from being ready', () => {
    const d = levelDuel()
    for (let ms = 0; ms < RESULT_GUARD_MS + 200; ms += 96) d.step(96, [0])
    d.step(8, [1])
    expect(d.ready()).toEqual([false, true])
  })
})
