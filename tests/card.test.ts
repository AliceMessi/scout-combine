import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderCardToDom, saveCardImage } from '../src/card'
import type { RunResult } from '../src/run'

const sampleResult: RunResult = {
  tag: 'PRO',
  scores: { reaction: 85, flick: 90, lastHit: 75, overall: 83 },
  role: 'Marksman',
  metrics: {
    reaction: { medianMs: 210, trials: 0, falseStarts: 1 },
    flick: { throughput: 5.8, hits: 24, misses: 2 },
    lastHit: { lastHits: 15, early: 0, missed: 0, units: 20 },
  },
}

describe('card page', () => {
  let elements: Record<string, { textContent: string; hidden: boolean; style: { width: string }; onclick: (() => void) | null }>

  beforeEach(() => {
    elements = {
      card: { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      error: { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      tag: { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      role: { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'overall-score': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'reaction-score': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'reaction-bar': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'reaction-metric': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'flick-score': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'flick-bar': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'flick-metric': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'lasthit-score': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'lasthit-bar': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'lasthit-metric': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      tip: { textContent: '', hidden: false, style: { width: '' }, onclick: null },
      'save-btn': { textContent: '', hidden: false, style: { width: '' }, onclick: null },
    }

    vi.stubGlobal('document', {
      getElementById: (id: string) => elements[id] ?? null,
    })
  })

  it('renders valid card data to DOM elements using textContent', () => {
    renderCardToDom(sampleResult)

    expect(elements.card.hidden).toBe(false)
    expect(elements.error.hidden).toBe(true)
    expect(elements.tag.textContent).toBe('PRO')
    expect(elements.role.textContent).toBe('MARKSMAN')
    expect(elements['overall-score'].textContent).toBe('83')
    expect(elements['reaction-score'].textContent).toBe('85')
    expect(elements['reaction-bar'].style.width).toBe('85%')
    expect(elements['reaction-metric'].textContent).toBe('typical 210 ms · 1 early')
    expect(elements['flick-score'].textContent).toBe('90')
    expect(elements['flick-bar'].style.width).toBe('90%')
    expect(elements['flick-metric'].textContent).toBe('24 targets · 92% on target · 5.8 bit/s')
    expect(elements['lasthit-score'].textContent).toBe('75')
    expect(elements['lasthit-bar'].style.width).toBe('75%')
    expect(elements['lasthit-metric'].textContent).toBe('15/20 last hits')
    expect(elements.tip.textContent).toContain("Look how big one hit is, then fire just before the line.")
  })

  it('shows error message and hides card for invalid/null result', () => {
    renderCardToDom(null)

    expect(elements.card.hidden).toBe(true)
    expect(elements.error.hidden).toBe(false)
    expect(elements.error.textContent).toBe('This card link is incomplete. Scan the code at the booth again.')
  })

  it('saveCardImage downloads PNG when navigator.canShare is not available', async () => {
    const blob = new Blob(['png-bytes'], { type: 'image/png' })
    const canvas = {
      toBlob: (cb: (b: Blob | null) => void) => cb(blob),
      width: 1080,
      height: 1350,
    } as unknown as HTMLCanvasElement

    const createObjectURL = vi.fn().mockReturnValue('blob:png-url')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })

    const clickSpy = vi.fn()
    const removeSpy = vi.fn()
    const anchor = {
      href: '',
      download: '',
      click: clickSpy,
      remove: removeSpy,
    } as unknown as HTMLAnchorElement

    const appendChildSpy = vi.fn()
    vi.stubGlobal('document', {
      ...document,
      createElement: vi.fn().mockReturnValue(anchor),
      body: { appendChild: appendChildSpy },
    })

    vi.stubGlobal('navigator', {})

    await saveCardImage(sampleResult, canvas)

    expect(anchor.download).toBe('scout-combine-PRO.png')
    expect(anchor.href).toBe('blob:png-url')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:png-url')

    vi.unstubAllGlobals()
  })

  it('saveCardImage shares with navigator.share when canShare accepts files', async () => {
    const blob = new Blob(['png-bytes'], { type: 'image/png' })
    const canvas = {
      toBlob: (cb: (b: Blob | null) => void) => cb(blob),
      width: 1080,
      height: 1350,
    } as unknown as HTMLCanvasElement

    const shareSpy = vi.fn().mockResolvedValue(undefined)
    const canShareSpy = vi.fn().mockReturnValue(true)

    vi.stubGlobal('navigator', {
      canShare: canShareSpy,
      share: shareSpy,
    })

    await saveCardImage(sampleResult, canvas)

    expect(canShareSpy).toHaveBeenCalled()
    expect(shareSpy).toHaveBeenCalledTimes(1)

    vi.unstubAllGlobals()
  })

  it.each([
    ['NotAllowedError', 1],
    ['AbortError', 0],
  ])('when sharing fails with %s, downloads %i time(s)', async (name, downloads) => {
    const canvas = { toBlob: (cb: (b: Blob | null) => void) => cb(new Blob(['x'])) } as unknown as HTMLCanvasElement
    const click = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() })
    vi.stubGlobal('document', { createElement: () => ({ click, remove: vi.fn() }), body: { appendChild: vi.fn() } })
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(Object.assign(new Error(), { name })) })
    await saveCardImage(sampleResult, canvas)
    expect(click).toHaveBeenCalledTimes(downloads)
    vi.unstubAllGlobals()
  })
})
