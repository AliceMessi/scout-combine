import { describe, expect, it } from 'vitest'
import { createLastHit } from '../src/drills/lasthit'
import { mulberry32 } from '../src/rng'
import type { Press } from '../src/drills/types'

const P: Press = { x: 800, y: 450, source: 'pointer' }
const K: Press = { x: 0, y: 0, source: 'key' }
// rng always 0.5: every unit gets allies hitting for exactly 20 hp every 450 ms
// (interval 350 + 0.5 * 200, no jitter; chunk 18 + 0.5 * 4, no jitter).
// hp: 100 -> 80 @450 -> 60 @900 -> 40 @1350 -> 20 @1800 -> dead @2250
const half = () => 0.5

describe('Last Hit drill', () => {
  it('allies kill an untouched unit: missed', () => {
    const d = createLastHit(half)
    d.step(2249, [])
    expect(d.view().hp).toBe(20)
    d.step(1, [])
    expect(d.metrics()).toEqual({ lastHits: 0, early: 0, missed: 1, units: 1 })
    expect(d.view().lastOutcome).toBe('missed')
  })
  it('an early shot does no damage and was the only one for this unit', () => {
    const d = createLastHit(half)
    d.step(0, [P])
    d.step(100, [P]) // ignored
    d.step(250, [])
    expect(d.view().hp).toBe(100)
    expect(d.metrics().early).toBe(1)
    expect(d.view()).toMatchObject({ lastOutcome: 'early', spent: true })
    d.step(1150, [P]) // t = 1500: a perfect moment, but the shot is gone
    expect(d.view().shotInFlightMs).toBeNull()
    d.step(1050, []) // dead at 2250, the next unit comes at 2550
    expect(d.view()).toMatchObject({ unitId: 2, spent: false })
    d.step(0, [P])
    expect(d.view().shotInFlightMs).toBe(350)
  })
  it('clicking as fast as possible scores nothing', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const d = createLastHit(mulberry32(seed))
      while (!d.done()) d.step(8, [P])
      expect(d.metrics().lastHits).toBe(0)
    }
  })
  it('a shot landing at or under the mark is a last hit', () => {
    const d = createLastHit(half)
    d.step(1500, [P]) // lands at 1850, after the 1800 ally hit: hp 20
    d.step(350, [])
    expect(d.metrics()).toEqual({ lastHits: 1, early: 0, missed: 0, units: 1 })
    expect(d.view().lastOutcome).toBe('last')
  })
  it('a shot landing with an ally hit lands first', () => {
    const d = createLastHit(half)
    d.step(1000, [P]) // lands at 1350 with hp 60 -> early, then the ally hit -> 40
    d.step(350, [])
    expect(d.metrics().early).toBe(1)
    expect(d.view().hp).toBe(40)
  })
  it('allies stealing the kill while the shot flies: missed, shot discarded', () => {
    const d = createLastHit(half)
    d.step(2000, [P]) // would land at 2350; allies kill at 2250
    d.step(400, [])
    expect(d.metrics()).toEqual({ lastHits: 0, early: 0, missed: 1, units: 1 })
    expect(d.view().shotInFlightMs).toBeNull()
  })
  it('the action key fires too', () => {
    const d = createLastHit(half)
    d.step(1500, [K])
    d.step(350, [])
    expect(d.metrics().lastHits).toBe(1)
  })
  it('a new unit comes 300 ms after a death', () => {
    const d = createLastHit(half)
    d.step(1500, [P])
    d.step(350, []) // dies at 1850
    expect(d.view().hp).toBe(0)
    d.step(299, [])
    expect(d.view().hp).toBe(0)
    d.step(1, [])
    expect(d.view().hp).toBe(100)
  })
  it('ends after 35 s; units still alive are not counted', () => {
    const d = createLastHit(half)
    d.step(34999, [])
    expect(d.done()).toBe(false)
    d.step(1, [])
    expect(d.done()).toBe(true)
    const m = d.metrics()
    expect(m.units).toBe(m.lastHits + m.missed)
    // 2250 ms to die + 300 ms gap = 2550 per unit -> 13 deaths in 35 s
    expect(m.units).toBe(13)
    d.step(10, [P])
    expect(d.metrics()).toEqual(m)
  })
})
