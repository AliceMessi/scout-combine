import { describe, expect, it } from 'vitest'
import { cleanLabel, EVENT_MAX, SPONSOR_MAX, loadSettings, saveSettings, DEFAULT_SETTINGS } from '../src/settings'

function memStorage(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init))
  return {
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: k => void m.delete(k),
    clear: () => m.clear(),
    key: i => [...m.keys()][i] ?? null,
    get length() { return m.size },
  }
}
const throwing = {
  getItem() { throw new Error('denied') },
  setItem() { throw new Error('denied') },
} as unknown as Storage

describe('settings', () => {
  it('defaults when storage throws', () => {
    expect(loadSettings(throwing)).toEqual(DEFAULT_SETTINGS)
    expect(() => saveSettings({ sound: false, pin: '', event: '', sponsor: '' }, throwing)).not.toThrow()
  })
  it('defaults on junk', () => {
    expect(loadSettings(memStorage({ 'scout-combine:settings': '{bad' }))).toEqual(DEFAULT_SETTINGS)
    expect(loadSettings(memStorage({ 'scout-combine:settings': '{"sound":"yes"}' }))).toEqual(DEFAULT_SETTINGS)
  })
  it('round-trips', () => {
    const s = memStorage()
    saveSettings({ sound: false, pin: '4821', event: 'Summer Cup', sponsor: 'Thanks to Acme' }, s)
    expect(loadSettings(s)).toEqual({ sound: false, pin: '4821', event: 'Summer Cup', sponsor: 'Thanks to Acme' })
  })
  it('settings saved before the PIN existed, or with a bad PIN, have none', () => {
    expect(loadSettings(memStorage({ 'scout-combine:settings': '{"sound":false}' }))).toEqual({ sound: false, pin: '', event: '', sponsor: '' })
    expect(loadSettings(memStorage({ 'scout-combine:settings': '{"sound":true,"pin":"12"}' })).pin).toBe('')
  })
  it('defaults have empty names', () => {
    expect(DEFAULT_SETTINGS).toEqual({ sound: true, pin: '', event: '', sponsor: '' })
  })
  it('settings saved before the names existed load with empty names and keep sound and PIN', () => {
    const old = memStorage({ 'scout-combine:settings': '{"sound":false,"pin":"4821"}' })
    expect(loadSettings(old)).toEqual({ sound: false, pin: '4821', event: '', sponsor: '' })
  })
  it('names that are not strings are ignored, sound and PIN are kept', () => {
    const s = memStorage({ 'scout-combine:settings': '{"sound":false,"pin":"4821","event":5,"sponsor":{"a":1}}' })
    expect(loadSettings(s)).toEqual({ sound: false, pin: '4821', event: '', sponsor: '' })
    const t = memStorage({ 'scout-combine:settings': '{"sound":true,"pin":"4821","event":null,"sponsor":["x"]}' })
    expect(loadSettings(t)).toEqual({ sound: true, pin: '4821', event: '', sponsor: '' })
  })
  it('loadSettings cleans both names', () => {
    const raw = JSON.stringify({ sound: true, pin: '', event: '  Summer \n\n Cup\u0007 ', sponsor: 'x'.repeat(60) })
    const s = loadSettings(memStorage({ 'scout-combine:settings': raw }))
    expect(s.event).toBe('Summer Cup')
    expect(s.sponsor).toBe('x'.repeat(SPONSOR_MAX))
  })
})

describe('cleanLabel', () => {
  it('exports the limits', () => {
    expect(EVENT_MAX).toBe(28)
    expect(SPONSOR_MAX).toBe(40)
  })
  it('turns control characters into spaces', () => {
    expect(cleanLabel('a\u0000b\u001fc\u007fd\u009fe', 40)).toBe('a b c d e')
    expect(cleanLabel('a\tb\nc\rd', 40)).toBe('a b c d')
  })
  it('collapses runs of white space and trims', () => {
    expect(cleanLabel('   Summer    Cup \u00a0 2026   ', 40)).toBe('Summer Cup 2026')
    expect(cleanLabel(' \n\t ', 40)).toBe('')
  })
  it('cuts to max characters and trims again', () => {
    expect(cleanLabel('abcdefghij', 4)).toBe('abcd')
    expect(cleanLabel('abc def', 4)).toBe('abc')
    expect(cleanLabel('abc', 4)).toBe('abc')
  })
  it('never splits an emoji', () => {
    const out = cleanLabel('ab\u{1F600}\u{1F600}', 3)
    expect(out).toBe('ab')
    expect(cleanLabel('\u{1F600}\u{1F600}', 2)).toBe('\u{1F600}')
    expect(cleanLabel('a\u{1F468}\u200D\u{1F469}\u200D\u{1F467}b', 5)).toBe('a')
    for (let n = 0; n < 8; n++) {
      expect(cleanLabel('a\u{1F600}b\u{1F1E8}\u{1F1E6}c', n)).not.toMatch(/[\uD800-\uDBFF]$|^[\uDC00-\uDFFF]/)
    }
  })
  it('is not fooled by a lone control character at the cut', () => {
    expect(cleanLabel('abc\u0001def', 4)).toBe('abc')
  })
  it('returns an empty string for empty input', () => {
    expect(cleanLabel('', 10)).toBe('')
  })
})
