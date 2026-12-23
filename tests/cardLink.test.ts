import { describe, expect, it } from 'vitest'
import { CARD_BASE, cardUrl, decodeCard, encodeCard } from '../src/cardLink'
import type { RunResult } from '../src/run'

const sampleResult: RunResult = {
  tag: 'PRO',
  scores: { reaction: 85, flick: 90, lastHit: 75, overall: 83 },
  role: 'Marksman',
  metrics: {
    reaction: { medianMs: 210, trials: 12, falseStarts: 1 },
    flick: { throughput: 5.8, hits: 24, misses: 2 },
    lastHit: { lastHits: 15, early: 2, missed: 3, units: 20 },
  },
}

describe('cardLink', () => {
  it('round trip of a full result', () => {
    const encoded = encodeCard(sampleResult)
    expect(encoded).toBe('1.PRO.85.90.75.210.1.58.24.2.15.20')

    const decoded = decodeCard(encoded)
    expect(decoded).not.toBeNull()
    expect(decoded).toEqual({
      tag: 'PRO',
      scores: {
        reaction: 85,
        flick: 90,
        lastHit: 75,
        overall: 83, // overallScore({85, 90, 75}) = Math.round(250/3) = 83
      },
      role: 'Marksman',
      metrics: {
        reaction: { medianMs: 210, trials: 0, falseStarts: 1 },
        flick: { throughput: 5.8, hits: 24, misses: 2 },
        lastHit: { lastHits: 15, early: 0, missed: 0, units: 20 },
      },
    })
  })

  it('handles no valid reaction (x)', () => {
    const noReaction: RunResult = {
      ...sampleResult,
      scores: { reaction: 0, flick: 80, lastHit: 60, overall: 47 },
      metrics: {
        ...sampleResult.metrics,
        reaction: { medianMs: null, trials: 0, falseStarts: 3 },
      },
    }
    const encoded = encodeCard(noReaction)
    expect(encoded).toBe('1.PRO.0.80.60.x.3.58.24.2.15.20')

    const decoded = decodeCard(encoded)
    expect(decoded).not.toBeNull()
    expect(decoded!.metrics.reaction.medianMs).toBeNull()
    expect(decoded!.metrics.reaction.falseStarts).toBe(3)
  })

  it('recomputes overall score and role from the individual scores', () => {
    // reaction: 50, flick: 50, lastHit: 50 -> overall: 50, role: 'Flex'
    const decoded = decodeCard('1.BOT.50.50.50.250.0.40.15.5.10.20')
    expect(decoded).not.toBeNull()
    expect(decoded!.scores.overall).toBe(50)
    expect(decoded!.role).toBe('Flex')

    // reaction: 90, flick: 50, lastHit: 50 -> overall: 63, role: 'Opener'
    const decodedOpener = decodeCard('1.BOT.90.50.50.150.0.40.15.5.10.20')
    expect(decodedOpener).not.toBeNull()
    expect(decodedOpener!.scores.overall).toBe(63)
    expect(decodedOpener!.role).toBe('Opener')
  })

  it('generates a URL under 120 characters', () => {
    const url = cardUrl(sampleResult)
    expect(url.startsWith(CARD_BASE + '#')).toBe(true)
    expect(url.length).toBeLessThan(120)
  })

  it('accepts hash with or without leading #', () => {
    const encoded = encodeCard(sampleResult)
    const decodedWithout = decodeCard(encoded)
    const decodedWith = decodeCard('#' + encoded)
    expect(decodedWithout).toEqual(decodedWith)
    expect(decodedWith).not.toBeNull()
  })

  describe('returns null for malformed or invalid links', () => {
    it('null for empty text', () => {
      expect(decodeCard('')).toBeNull()
      expect(decodeCard('#')).toBeNull()
    })

    it('null for wrong version', () => {
      expect(decodeCard('2.PRO.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('0.PRO.85.90.75.210.1.58.24.2.15.20')).toBeNull()
    })

    it('null for 11 or 13 parts', () => {
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15.20.99')).toBeNull()
    })

    it('null for a blocked or invalid tag', () => {
      expect(decodeCard('1.ASS.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PR.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.pro.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.P12.85.90.75.210.1.58.24.2.15.20')).toBeNull()
    })

    it('null for score 101 or negative scores', () => {
      expect(decodeCard('1.PRO.101.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.101.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.101.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.-1.90.75.210.1.58.24.2.15.20')).toBeNull()
    })

    it('null for negative numbers, decimals, or letters in number fields', () => {
      expect(decodeCard('1.PRO.85.90.75.-210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.-1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15.-20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.5.8.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85a.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210x.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15.20a')).toBeNull()
    })

    it('null for median out of range (100-9999 or x)', () => {
      expect(decodeCard('1.PRO.85.90.75.99.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.10000.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.0.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.y.1.58.24.2.15.20')).toBeNull()
    })

    it('null for counts exceeding 999', () => {
      expect(decodeCard('1.PRO.85.90.75.210.1000.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.1000.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.1000.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.1000.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.1000.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15.1000')).toBeNull()
    })

    it('null for script tags or injection strings', () => {
      expect(decodeCard('<script>alert(1)</script>')).toBeNull()
      expect(decodeCard('#<script>')).toBeNull()
      expect(decodeCard('1.<script>.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85.90.75.210.1.58.24.2.15.<script>')).toBeNull()
    })
  })
})
