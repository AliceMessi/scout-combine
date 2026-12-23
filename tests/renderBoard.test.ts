import { describe, expect, it, vi } from 'vitest'
import { boardState } from '../src/boardState'
import { drawBoard } from '../src/render/board'
import type { RunRecord } from '../src/store'

type Call = { text: string; x: number; y: number; px: number; align: string }

/** A canvas that records every fillText with its size, and measures text as 0.6 x size per character. */
function makeCtx() {
  const calls: Call[] = []
  const pxOf = (font: string) => Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 0)
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(function (this: { font: string; textAlign: string }, text: string, x: number, y: number) {
      calls.push({ text, x, y, px: pxOf(this.font), align: this.textAlign })
    }),
    measureText(this: { font: string }, s: string) {
      return { width: [...s].length * pxOf(this.font) * 0.6 }
    },
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    shadowColor: '',
    shadowBlur: 0,
    letterSpacing: '',
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

const box = (c: Call) => {
  const w = [...c.text].length * c.px * 0.6
  const left = c.align === 'right' ? c.x - w : c.align === 'left' ? c.x : c.x - w / 2
  return { left, right: left + w, top: c.y - c.px / 2, bottom: c.y + c.px / 2 }
}
const overlap = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

const ROLES: RunRecord['role'][] = ['Opener', 'Marksman', 'Finisher', 'Flex']
const rec = (i: number): RunRecord => ({
  id: String(i),
  day: '2026-11-24',
  endedAt: 1000 + i,
  tag: `XA${String.fromCharCode(65 + i)}`,
  role: ROLES[i % 4],
  scores: { reaction: 50, flick: 50, lastHit: 50, overall: 100 - i },
  metrics: {
    reaction: { medianMs: 250, trials: 9, falseStarts: 0 },
    flick: { throughput: 4.5, hits: 20, misses: 1 },
    lastHit: { lastHits: 8, early: 2, missed: 4, units: 12 },
  },
})
const eight = Array.from({ length: 8 }, (_, i) => rec(i))
const none = { event: '', sponsor: '' }

const PANEL = { left: 70, right: 70 + 960, top: 100, bottom: 100 + 710 }
const tableCalls = (calls: Call[]) => calls.filter(c => c.y > PANEL.top + 60 && c.y < PANEL.bottom && c.x < PANEL.right)

describe('drawBoard table', () => {
  const draw = () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, boardState(eight, null), 'ok', none)
    return calls
  }

  it('draws all eight rows', () => {
    const calls = tableCalls(draw())
    for (const r of eight) expect(calls.filter(c => c.text === r.tag).length).toBe(1)
  })

  it('row 1: tag and score are at least 60 px', () => {
    const calls = draw()
    expect(calls.find(c => c.text === eight[0].tag)!.px).toBeGreaterThanOrEqual(60)
    expect(calls.find(c => c.text === String(eight[0].scores.overall))!.px).toBeGreaterThanOrEqual(60)
  })

  it('rows 2-8: tag 46, score 48, role 32 and rank 40 px at least', () => {
    const calls = draw()
    for (let i = 1; i < 8; i++) {
      const r = eight[i]
      const tag = calls.find(c => c.text === r.tag)!
      const score = calls.find(c => c.text === String(r.scores.overall) && Math.abs(c.y - tag.y) < 1)!
      const role = calls.find(c => c.text === r.role && Math.abs(c.y - tag.y) < 1)!
      const rank = calls.find(c => c.text === `#${i + 1}`)!
      expect(tag.px).toBeGreaterThanOrEqual(46)
      expect(score.px).toBeGreaterThanOrEqual(48)
      expect(role.px).toBeGreaterThanOrEqual(32)
      expect(rank.px).toBeGreaterThanOrEqual(40)
    }
  })

  it('rows are in order from top to bottom', () => {
    const calls = draw()
    const ys = eight.map(r => calls.find(c => c.text === r.tag)!.y)
    expect([...ys].sort((a, b) => a - b)).toEqual(ys)
  })

  it('nothing in the table leaves the panel or overlaps', () => {
    const items = tableCalls(draw())
    expect(items.length).toBe(8 * 4)
    const boxes = items.map(box)
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(PANEL.left)
      expect(b.right).toBeLessThanOrEqual(PANEL.right)
      expect(b.top).toBeGreaterThanOrEqual(PANEL.top + 60)
      expect(b.bottom).toBeLessThanOrEqual(PANEL.bottom)
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i], boxes[j])).toBe(false)
    }
  })

  it('keeps the column headers', () => {
    const texts = draw().map(c => c.text)
    for (const h of ['RANK', 'TAG', 'ROLE', 'OVERALL']) expect(texts).toContain(h)
  })

  it('a single run still draws row 1 only', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, boardState([eight[0]], null), 'ok', none)
    expect(calls.some(c => c.text === '#2')).toBe(false)
    expect(calls.some(c => c.text === '#1')).toBe(true)
  })
})

describe('drawBoard names', () => {
  const state = boardState(eight, { type: 'drill', tag: 'XAA', drill: 'flick' })

  it('draws nothing for empty names', () => {
    const a = makeCtx()
    drawBoard(a.ctx, state, 'ok', none)
    const b = makeCtx()
    drawBoard(b.ctx, state, 'ok', { event: 'Summer Cup', sponsor: 'Acme' })
    expect(b.calls.length).toBe(a.calls.length + 2)
    expect(a.calls.some(c => c.text === 'Summer Cup' || c.text === 'Acme')).toBe(false)
  })

  it('draws the event name at the top right, right aligned', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, state, 'ok', { event: 'Summer Cup', sponsor: '' })
    const e = calls.find(c => c.text === 'Summer Cup')!
    expect(e.align).toBe('right')
    expect(e.x).toBe(1530)
    expect(e.y).toBeLessThan(100)
  })

  it('does not draw the event name where the storage error message is', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, state, 'stale', { event: 'Summer Cup', sponsor: '' })
    expect(calls.some(c => c.text === 'Summer Cup')).toBe(false)
    expect(calls.some(c => c.text.startsWith('STORAGE ERROR'))).toBe(true)
  })

  it('a wide event name shrinks and stays clear of the title', () => {
    const { ctx, calls } = makeCtx()
    const wide = 'W'.repeat(60)
    drawBoard(ctx, state, 'ok', { event: wide, sponsor: '' })
    const e = calls.find(c => c.text === wide)!
    const title = calls.find(c => c.text === "TODAY'S SCOUTS")!
    const normal = makeCtx()
    drawBoard(normal.ctx, state, 'ok', { event: 'A', sponsor: '' })
    expect(e.px).toBeLessThan(normal.calls.find(c => c.text === 'A')!.px)
    expect(box(e).right).toBeLessThanOrEqual(1530.001)
    expect(box(e).left).toBeGreaterThan(box(title).right)
    expect(overlap(box(e), box(title))).toBe(false)
  })

  it('a short event name is not shrunk below its normal size', () => {
    const a = makeCtx()
    drawBoard(a.ctx, state, 'ok', { event: 'A', sponsor: '' })
    const b = makeCtx()
    drawBoard(b.ctx, state, 'ok', { event: 'Summer Cup', sponsor: '' })
    expect(a.calls.find(c => c.text === 'A')!.px).toBe(b.calls.find(c => c.text === 'Summer Cup')!.px)
  })

  it('draws the sponsor line at the bottom, between RUNS TODAY and NOW PLAYING', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, state, 'ok', { event: '', sponsor: 'Thanks to Acme' })
    const s = calls.find(c => c.text === 'Thanks to Acme')!
    const runs = calls.find(c => c.text.startsWith('RUNS TODAY'))!
    const now = calls.find(c => c.text.startsWith('NOW PLAYING'))!
    expect(s.y).toBeGreaterThan(800)
    expect(box(s).left).toBeGreaterThan(box(runs).right)
    expect(box(s).right).toBeLessThan(box(now).left)
    expect(s.x).toBe(800)
    expect(s.align).toBe('center')
  })

  it('a wide sponsor line shrinks to fit between its neighbours', () => {
    const { ctx, calls } = makeCtx()
    const wide = 'W'.repeat(60)
    drawBoard(ctx, state, 'ok', { event: '', sponsor: wide })
    const normal = makeCtx()
    drawBoard(normal.ctx, state, 'ok', { event: '', sponsor: 'A' })
    const normalPx = normal.calls.find(c => c.text === 'A')!.px
    const s = calls.find(c => c.text === wide)!
    const runs = calls.find(c => c.text.startsWith('RUNS TODAY'))!
    const now = calls.find(c => c.text.startsWith('NOW PLAYING'))!
    expect(s.px).toBeGreaterThan(0)
    expect(s.px).toBeLessThan(normalPx)
    expect(box(s).left).toBeGreaterThanOrEqual(box(runs).right)
    expect(box(s).right).toBeLessThanOrEqual(box(now).left)
    expect(overlap(box(s), box(runs))).toBe(false)
    expect(overlap(box(s), box(now))).toBe(false)
  })

  it('names are drawn as text only, whatever they contain', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, state, 'ok', { event: '<img src=x onerror=alert(1)>', sponsor: '<b>x</b>' })
    expect(calls.some(c => c.text === '<img src=x onerror=alert(1)>')).toBe(true)
    expect(calls.some(c => c.text === '<b>x</b>')).toBe(true)
  })
  it('the first player of the day is announced large instead of an empty table', () => {
    const { ctx, calls } = makeCtx()
    drawBoard(ctx, boardState([], { type: 'drill', tag: 'KAT', drill: 'flick' }), 'ok', { event: '', sponsor: '' })
    expect(calls.find(c => c.text === 'KAT — FLICK')!.px).toBeGreaterThanOrEqual(80)
    expect(calls.some(c => c.text.startsWith('NO SCOUTS YET'))).toBe(false)
  })
})
