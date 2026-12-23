import { describe, expect, it } from 'vitest'
import { createQuickDraw } from '../src/duel/quickdraw'
import type { Seat } from '../src/duel/types'

const mid = () => 0.5 // every wait lasts 2000 ms
const run = (q: ReturnType<typeof createQuickDraw>, ms: number) => {
  for (let i = 0; i < ms; i += 8) q.step(8, [])
}

describe('quick draw', () => {
  it('first press after the signal wins the round', () => {
    const q = createQuickDraw(mid, 5)
    run(q, 2000)
    expect(q.view().phase).toBe('signal')
    run(q, 200)
    q.step(8, [1, 0])
    expect(q.points()).toEqual([0, 1])
    expect(q.view()).toMatchObject({ phase: 'feedback', winner: 1, early: false })
    expect(q.view().ms).toBeCloseTo(208, 0)
  })
  it('a press before the signal gives the point to the rival', () => {
    const q = createQuickDraw(mid, 5)
    q.step(8, [0])
    expect(q.points()).toEqual([0, 1])
    expect(q.view()).toMatchObject({ winner: 1, early: true })
  })
  it('a press under 100 ms after the signal is a guess', () => {
    const q = createQuickDraw(mid, 5)
    run(q, 2000)
    q.step(8, [1])
    expect(q.points()).toEqual([1, 0])
    expect(q.view().early).toBe(true)
  })
  it('nobody presses: no point, next round', () => {
    const q = createQuickDraw(mid, 5)
    run(q, 2000 + 2000)
    expect(q.view()).toMatchObject({ phase: 'feedback', winner: null })
    expect(q.points()).toEqual([0, 0])
  })
  it.each([[[0, 1]], [[1, 0]]] as [Seat[]][])('both early at nearly the same time (%j): nobody scores', order => {
    const q = createQuickDraw(mid, 5)
    q.step(8, [order[0]])
    q.step(8, [order[0]]) // the same player again changes nothing
    expect(q.points()).toEqual(order[0] === 0 ? [0, 1] : [1, 0])
    q.step(8, [order[1]])
    expect(q.points()).toEqual([0, 0])
    expect(q.view()).toMatchObject({ winner: null, early: true })
    q.step(8, [order[1], order[0]])
    expect(q.points()).toEqual([0, 0])
  })
  it('a fair win is not undone by the slower press', () => {
    const q = createQuickDraw(mid, 5)
    run(q, 2200)
    q.step(8, [0, 1, 0])
    expect(q.points()).toEqual([1, 0])
  })
  it('presses during feedback are ignored and it ends after the last round', () => {
    const q = createQuickDraw(mid, 2)
    q.step(8, [0])
    run(q, 300)
    q.step(8, [0, 0, 1])
    expect(q.points()).toEqual([0, 1])
    run(q, 1200)
    expect(q.view()).toMatchObject({ phase: 'wait', round: 2 })
    q.step(8, [1])
    expect(q.done()).toBe(false)
    run(q, 1500)
    expect(q.done()).toBe(true)
    expect(q.points()).toEqual([1, 1])
  })
  it('keeps the slower time of a fair round for the ruler, without giving a point', () => {
    const q = createQuickDraw(mid, 5)
    run(q, 2200)
    q.step(8, [0])
    expect(q.view().times).toEqual([208, null])
    run(q, 40)
    q.step(8, [1])
    q.step(8, [1, 0])
    expect(q.view().times).toEqual([208, 256])
    expect(q.points()).toEqual([1, 0])
  })
  it('an early round has no times', () => {
    const q = createQuickDraw(mid, 5)
    q.step(8, [0])
    q.step(8, [1])
    expect(q.view().times).toEqual([null, null])
  })
})
