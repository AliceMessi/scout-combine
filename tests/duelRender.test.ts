import { describe, expect, it } from 'vitest'
import { createDuel, RESULT_GUARD_MS, type Duel } from '../src/duel/duel'
import { createDuelRenderer } from '../src/render/duel'
import { createFx } from '../src/render/fx'
import { C } from '../src/render/theme'
import { mulberry32 } from '../src/rng'

type Text = { text: string; color: string }

function recordingCtx() {
  const texts: Text[] = []
  const fills: string[] = []
  const state: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k === 'fillText') return (s: string) => void texts.push({ text: s, color: String(t.fillStyle) })
      if (k === 'fillRect') return () => void fills.push(String(t.fillStyle))
      if (k === 'measureText') return () => ({ width: 10 })
      if (k === 'createRadialGradient') return () => ({ addColorStop() {} })
      if (k in t) return t[k]
      return () => undefined
    },
    set(t, k: string, v) {
      t[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, texts, fills }
}

function levelResult(): Duel {
  const d = createDuel(() => 0.5, 0)
  d.step(8, [1])
  for (let ms = 0; d.phase !== 'result' && d.phase !== 'over' && ms < 300_000; ms += 96) d.step(96, [0, 1])
  return d
}

describe('duel result screen', () => {
  it('a level duel says LEVEL in white, without a winner highlight', () => {
    const d = levelResult()
    expect(d.phase).toBe('result')
    for (let i = 0; i < RESULT_GUARD_MS; i += 100) d.step(100, [])
    const { ctx, texts, fills } = recordingCtx()
    createDuelRenderer(createFx(true), true).draw(ctx, d, 3000)
    const title = texts.find(t => t.text === 'LEVEL')
    expect(title).toBeDefined()
    expect(title!.color).toBe(C.white)
    expect(texts.some(t => /WINS|WINNER/.test(t.text))).toBe(false)
    expect(fills).not.toContain(C.cyan)
    expect(fills).not.toContain(C.gold)
    expect(texts.some(t => t.text === 'READY' || t.text.startsWith('PRESS') || t.text.startsWith('TAP'))).toBe(true)
  })
  it('a win still names the winner', () => {
    const d = createDuel(mulberry32(1), 0)
    d.step(8, [1])
    for (let i = 0; i < 20000 && d.phase !== 'result'; i++) d.step(8, d.phase === 'quickdraw' && i % 50 === 0 ? [0] : d.phase === 'steal' && i % 1000 === 0 ? [0] : [])
    const { ctx, texts } = recordingCtx()
    createDuelRenderer(createFx(true), true).draw(ctx, d, 3000)
    expect(texts.some(t => t.text === 'GOLD WINS')).toBe(true)
  })
})
