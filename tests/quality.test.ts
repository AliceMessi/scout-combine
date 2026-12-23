import { describe, expect, it } from 'vitest'
import { createQuality } from '../src/quality'

const feed = (gaps: number[], times: number) => {
  let calls = 0
  const q = createQuality(() => calls++)
  for (let i = 0; i < times; i++) for (const g of gaps) q.frame(g)
  return { lite: q.lite(), calls }
}

describe('light drawing on slow PCs', () => {
  it('stays off at 60 frames a second, with an odd late frame', () => {
    expect(feed([...Array(20).fill(16.7), 33.3], 100)).toEqual({ lite: false, calls: 0 })
  })
  it('turns on once when frames keep coming late, and stays on', () => {
    expect(feed([16.7, 33.3], 45)).toEqual({ lite: true, calls: 1 })
    expect(feed([33.3], 1000)).toEqual({ lite: true, calls: 1 })
  })
  it('a hidden tab is not a slow PC', () => {
    expect(feed([5000], 500)).toEqual({ lite: false, calls: 0 })
  })
})
