import { describe, expect, it } from 'vitest'
import { createSteal, STEAL_MS } from '../src/duel/steal'
import type { LastHitTuning } from '../src/drills/lasthit'

// One ally hit of 20 hp every 500 ms: 100, 80, 60, 40, 20 (at 2000 ms), dead at 2500 ms.
const T: LastHitTuning = { intervalMin: 500, intervalSpread: 0, jitter: 0, chunkMin: 20, chunkSpread: 0, chunkJitter: 0 }
const make = () => createSteal(() => 0.5, T)
const run = (s: ReturnType<typeof make>, ms: number) => {
  for (let i = 0; i < ms; i += 4) s.step(4, [])
}

describe('steal', () => {
  it('the shot that lands under the line takes the point', () => {
    const s = make()
    run(s, 1800)
    s.step(4, [1]) // lands at ~2154, hp 20
    run(s, 400)
    expect(s.points()).toEqual([0, 1])
  })
  it('both shots in the air: the first to land takes it, the other is lost', () => {
    const s = make()
    run(s, 1800)
    s.step(4, [0])
    run(s, 40)
    s.step(4, [1])
    run(s, 500)
    expect(s.points()).toEqual([1, 0])
    expect(s.view().seats[1].shotInFlightMs).toBeNull()
  })
  it('same instant: the press delivered first wins', () => {
    const s = make()
    run(s, 1800)
    s.step(4, [1, 0])
    run(s, 400)
    expect(s.points()).toEqual([0, 1])
  })
  it('an early shot does nothing, and only that seat has to wait for the next robot', () => {
    const s = make()
    run(s, 1200) // hp 60
    s.step(4, [0]) // lands at ~1554, hp 40
    run(s, 356)
    expect(s.points()).toEqual([0, 0])
    expect(s.view().hp).toBeCloseTo(40)
    expect(s.view().seats.map(x => x.spent)).toEqual([true, false])
    run(s, 240) // t = 1800: now a shot would land under the line
    s.step(4, [0, 1])
    expect(s.view().seats[0].shotInFlightMs).toBeNull()
    run(s, 400)
    expect(s.points()).toEqual([0, 1])
  })
  it('the drones finish it: nobody scores, a new robot comes', () => {
    const s = make()
    run(s, 2520)
    expect(s.view().lastOutcome).toEqual({ kind: 'missed', seat: null })
    run(s, 400)
    expect(s.view().unitId).toBe(2)
    expect(s.points()).toEqual([0, 0])
  })
  it('ends after 30 s', () => {
    const s = make()
    run(s, STEAL_MS)
    expect(s.done()).toBe(true)
    expect(s.step(8, [0])).toEqual([])
  })
})
