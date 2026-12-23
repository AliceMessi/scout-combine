import { describe, expect, it } from 'vitest'
import { playHeadless } from '../src/bot'
import { CARD_BASE, cardUrl, decodeCard, encodeCard } from '../src/cardLink'
import type { RunResult } from '../src/run'

const sampleResult: RunResult = {
  tag: 'PRO',
  scores: { reaction: 71, flick: 76, lastHit: 75, overall: 74 },
  role: 'Flex',
  metrics: {
    reaction: { medianMs: 210, trials: 12, falseStarts: 1 },
    flick: { throughput: 5.8, hits: 24, misses: 2 },
    lastHit: { lastHits: 15, early: 2, missed: 3, units: 20 },
  },
}

describe('cardLink', () => {
  it('round trip of a full result', () => {
    const encoded = encodeCard(sampleResult)
    expect(encoded).toBe('1.PRO.71.76.75.210.1.58.24.2.15.20')

    const decoded = decodeCard(encoded)
    expect(decoded).not.toBeNull()
    expect(decoded).toEqual({
      tag: 'PRO',
      scores: {
        reaction: 71,
        flick: 76,
        lastHit: 75,
        overall: 74, // (71 + 76 + 75) / 3
      },
      role: 'Flex',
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
      scores: { reaction: 0, flick: 76, lastHit: 75, overall: 50 },
      metrics: {
        ...sampleResult.metrics,
        reaction: { medianMs: null, trials: 0, falseStarts: 3 },
      },
    }
    const encoded = encodeCard(noReaction)
    expect(encoded).toBe('1.PRO.0.76.75.x.3.58.24.2.15.20')

    const decoded = decodeCard(encoded)
    expect(decoded).not.toBeNull()
    expect(decoded!.metrics.reaction.medianMs).toBeNull()
    expect(decoded!.metrics.reaction.falseStarts).toBe(3)
  })

  it('recomputes overall score and role from the individual scores', () => {
    // 275 ms, no early press -> 50; 4.5 bit/s, no miss -> 50; 10/20 -> 50
    const decoded = decodeCard('1.BOT.50.50.50.275.0.45.20.0.10.20')
    expect(decoded!.scores.overall).toBe(50)
    expect(decoded!.role).toBe('Marksman') // 50 is harder to get in Flick than in the other two

    // 175 ms -> 90
    const opener = decodeCard('1.BOT.90.50.50.175.0.45.20.0.10.20')
    expect(opener!.scores.overall).toBe(63)
    expect(opener!.role).toBe('Opener')
  })

  it('every real result survives the rounding of the link', () => {
    for (const level of ['casual', 'average', 'sharp'] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const r = playHeadless(level, seed)
        const d = decodeCard(encodeCard(r))
        expect(d, encodeCard(r)).not.toBeNull()
        expect(d!.scores).toEqual(r.scores)
        expect(d!.role).toBe(r.role)
      }
    }
  })

  it('refuses scores that do not follow from the measurements', () => {
    expect(decodeCard('1.PRO.100.76.75.210.1.58.24.2.15.20')).toBeNull() // reaction raised
    expect(decodeCard('1.PRO.71.100.75.210.1.58.24.2.15.20')).toBeNull() // flick raised
    expect(decodeCard('1.PRO.71.76.100.210.1.58.24.2.15.20')).toBeNull() // last hit raised
    expect(decodeCard('1.PRO.71.76.100.210.1.58.24.2.18.6')).toBeNull() // more hits than units
    expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.2')).toBeNull() // last character cut off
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
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.20.99')).toBeNull()
    })

    it('null for a blocked or invalid tag', () => {
      expect(decodeCard('1.ASS.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PR.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.pro.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.P12.85.90.75.210.1.58.24.2.15.20')).toBeNull()
    })

    it('null for score 101 or negative scores', () => {
      expect(decodeCard('1.PRO.101.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.101.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.90.101.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.-1.90.75.210.1.58.24.2.15.20')).toBeNull()
    })

    it('null for negative numbers, decimals, or letters in number fields', () => {
      expect(decodeCard('1.PRO.71.76.75.-210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.-1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.-20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.5.8.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.85a.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210x.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.20a')).toBeNull()
    })

    it('null for median out of range (100-9999 or x)', () => {
      expect(decodeCard('1.PRO.71.76.75.99.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.10000.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.0.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.y.1.58.24.2.15.20')).toBeNull()
    })

    it('null for counts exceeding 999', () => {
      expect(decodeCard('1.PRO.71.76.75.210.1000.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.1000.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.1000.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.1000.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.1000.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.1000')).toBeNull()
    })

    it('null for script tags or injection strings', () => {
      expect(decodeCard('<script>alert(1)</script>')).toBeNull()
      expect(decodeCard('#<script>')).toBeNull()
      expect(decodeCard('1.<script>.85.90.75.210.1.58.24.2.15.20')).toBeNull()
      expect(decodeCard('1.PRO.71.76.75.210.1.58.24.2.15.<script>')).toBeNull()
    })
  })
  it('a run with a thousand misses still opens on the phone', () => {
    const d = decodeCard('1.PRO.0.0.0.x.0.0.0.1000.0.0')
    expect(d?.metrics.flick.misses).toBe(1000)
  })
})
