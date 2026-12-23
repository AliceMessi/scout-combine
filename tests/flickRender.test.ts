import { describe, expect, it } from 'vitest'
import { createFlick, type FlickView } from '../src/drills/flick'
import { createDrillRenderer } from '../src/render/drills'
import { createFx } from '../src/render/fx'
import { mulberry32 } from '../src/rng'

type Arc = { x: number; y: number; r: number }

/** A context that records every arc and ignores everything else. */
function recordingCtx() {
  const arcs: Arc[] = []
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k === 'arc') return (x: number, y: number, r: number) => void arcs.push({ x, y, r })
      if (k === 'measureText') return () => ({ width: 10 })
      if (k in t) return t[k]
      return () => undefined
    },
    set(t, k: string, v) {
      t[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, arcs }
}

const METRICS = { throughput: 0, hits: 0, misses: 0 }

function outerRadius(v: FlickView, tMs: number): number {
  const { ctx, arcs } = recordingCtx()
  createDrillRenderer(createFx(true)).flick(ctx, v, METRICS, { x: -100, y: -100 }, tMs)
  const rings = arcs.filter(a => a.x === v.target.x && a.y === v.target.y)
  expect(rings.length).toBe(3)
  return Math.max(...rings.map(a => a.r))
}

describe('flick renderer', () => {
  it('in the first frame after a target appears, the outer circle has the radius that counts as a hit', () => {
    const view: FlickView = { target: { x: 700, y: 400, r: 23.5 }, remainingMs: 20000, lastHit: null }
    expect(outerRadius(view, 5000)).toBe(23.5)
  })
  it('that radius is the real hit distance of the drill', () => {
    const press = (x: number, y: number) => [{ x, y, source: 'pointer' as const }]
    const drill = createFlick(mulberry32(3))
    const v = drill.view()
    const r = outerRadius(v, 1000)
    expect(r).toBe(v.target.r)
    const outside = createFlick(mulberry32(3))
    expect(outside.step(8, press(v.target.x + r + 1, v.target.y)).some(e => e.type === 'hit')).toBe(false)
    expect(drill.step(8, press(v.target.x + r, v.target.y)).some(e => e.type === 'hit')).toBe(true)
  })
})
