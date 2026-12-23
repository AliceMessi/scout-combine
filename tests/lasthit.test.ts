import { describe, expect, it } from 'vitest'
import { createLastHit } from '../src/drills/lasthit'
import { ROBOTS, type LastHitTuning, type RobotKind } from '../src/drills/robots'
import { mulberry32 } from '../src/rng'
import type { Press } from '../src/drills/types'

const P: Press = { x: 800, y: 450, source: 'pointer' }
const K: Press = { x: 0, y: 0, source: 'key' }
// rng always 0.5: every unit gets allies hitting for exactly 20 hp every 450 ms
// (interval 350 + 0.5 * 200, no jitter; chunk 18 + 0.5 * 4, no jitter).
// hp: 100 -> 80 @450 -> 60 @900 -> 40 @1350 -> 20 @1800 -> dead @2250
const half = () => 0.5
const T: LastHitTuning = { intervalMin: 350, intervalSpread: 200, jitter: 40, chunkMin: 18, chunkSpread: 4, chunkJitter: 1 }

describe('Last Hit drill', () => {
  it('allies kill an untouched unit: missed', () => {
    const d = createLastHit(half, T)
    d.step(2249, [])
    expect(d.view().hp).toBe(20)
    d.step(1, [])
    expect(d.metrics()).toEqual({ lastHits: 0, early: 0, missed: 1, units: 1 })
    expect(d.view().lastOutcome).toBe('missed')
  })
  it('an early shot does no damage and was the only one for this unit', () => {
    const d = createLastHit(half, T)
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
    const d = createLastHit(half, T)
    d.step(1500, [P]) // lands at 1850, after the 1800 ally hit: hp 20
    d.step(350, [])
    expect(d.metrics()).toEqual({ lastHits: 1, early: 0, missed: 0, units: 1 })
    expect(d.view().lastOutcome).toBe('last')
  })
  it('a shot landing with an ally hit lands first', () => {
    const d = createLastHit(half, T)
    d.step(1000, [P]) // lands at 1350 with hp 60 -> early, then the ally hit -> 40
    d.step(350, [])
    expect(d.metrics().early).toBe(1)
    expect(d.view().hp).toBe(40)
  })
  it('allies stealing the kill while the shot flies: missed, shot discarded', () => {
    const d = createLastHit(half, T)
    d.step(2000, [P]) // would land at 2350; allies kill at 2250
    d.step(400, [])
    expect(d.metrics()).toEqual({ lastHits: 0, early: 0, missed: 1, units: 1 })
    expect(d.view().shotInFlightMs).toBeNull()
  })
  it('the action key fires too', () => {
    const d = createLastHit(half, T)
    d.step(1500, [K])
    d.step(350, [])
    expect(d.metrics().lastHits).toBe(1)
  })
  it('a new unit comes 300 ms after a death', () => {
    const d = createLastHit(half, T)
    d.step(1500, [P])
    d.step(350, []) // dies at 1850
    expect(d.view().hp).toBe(0)
    d.step(299, [])
    expect(d.view().hp).toBe(0)
    d.step(1, [])
    expect(d.view().hp).toBe(100)
  })
  it('ends after 35 s; units still alive are not counted', () => {
    const d = createLastHit(half, T)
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
  it('three kinds of robot in every group of three, each hit as hard as its kind says', () => {
    const d = createLastHit(mulberry32(3))
    const kinds: RobotKind[] = []
    let id = 0
    while (!d.done()) {
      const v = d.view()
      if (v.unitId !== id) {
        id = v.unitId
        kinds.push(v.kind)
        const k = ROBOTS[v.kind]
        expect(v.chunk).toBeGreaterThanOrEqual(k.chunkMin)
        expect(v.chunk).toBeLessThanOrEqual(k.chunkMin + k.chunkSpread)
      }
      d.step(8, [])
    }
    for (let i = 0; i + 3 <= kinds.length; i += 3) expect(new Set(kinds.slice(i, i + 3)).size).toBe(3)
  })
  it('counting the same number of hits on every robot does not work', () => {
    const score = (seed: number, count: number, delay: number) => {
      const d = createLastHit(mulberry32(seed))
      let hits = 0, hp = 100, id = -1, at = Infinity
      for (let t = 0; !d.done(); t += 8) {
        const v = d.view()
        if (v.unitId !== id) [id, hits, hp, at] = [v.unitId, 0, 100, Infinity]
        if (v.hp > 0 && v.hp < hp - 0.01) {
          hp = v.hp
          if (++hits === count) at = t + delay
        }
        const press = t >= at
        if (press) at = Infinity
        d.step(8, press ? [K] : [])
      }
      return d.metrics().lastHits / d.metrics().units
    }
    for (const count of [1, 2, 3, 4, 5, 6]) for (const delay of [0, 100, 200, 300]) {
      const mean = Array.from({ length: 40 }, (_, i) => score(i + 1, count, delay)).reduce((a, b) => a + b) / 40
      expect(mean, `${count} hits + ${delay} ms`).toBeLessThan(0.45)
    }
  })
  it('every robot can be hit: the bar stops between 0 and the line for at least one beat', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const d = createLastHit(mulberry32(seed))
      let id = 1, reachable = false
      while (!d.done()) {
        const v = d.view()
        if (v.unitId !== id) {
          expect(reachable).toBe(true)
          id = v.unitId
          reachable = false
        }
        if (v.hp > 0 && v.hp <= v.markHp) reachable = true
        d.step(8, [])
      }
    }
  })
})
