/** Booth settings that survive a reload. Storage failures never break the game. */
export type Settings = {
  sound: boolean
  /** Digits asked before the operator menu opens; empty = no PIN. It keeps visitors out, it is not a security lock. */
  pin: string
  /** Name of the event, shown at the top right of the board window. */
  event: string
  /** Sponsor line, shown at the bottom of the board window. */
  sponsor: string
}
export const DEFAULT_SETTINGS: Settings = { sound: true, pin: '', event: '', sponsor: '' }
export const SETTINGS_KEY = 'scout-combine:settings'
const KEY = SETTINGS_KEY
export const EVENT_MAX = 28
export const SPONSOR_MAX = 40

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter() : null

/** Control characters become spaces, white space collapses, and the cut never splits an emoji. */
export function cleanLabel(s: string, max: number): string {
  const flat = s
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (flat.length <= max) return flat
  let out = ''
  const parts = segmenter ? Array.from(segmenter.segment(flat), p => p.segment) : Array.from(flat)
  for (const part of parts) {
    if (out.length + part.length > max) break
    out += part
  }
  return out.trim()
}

export const isPin = (s: string) => /^\d{4,8}$/.test(s)

export function loadSettings(ls: Storage = localStorage): Settings {
  try {
    const raw = ls.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const v = JSON.parse(raw) as Partial<Settings>
    if (typeof v.sound !== 'boolean') return { ...DEFAULT_SETTINGS }
    return {
      sound: v.sound,
      pin: typeof v.pin === 'string' && isPin(v.pin) ? v.pin : '',
      event: typeof v.event === 'string' ? cleanLabel(v.event, EVENT_MAX) : '',
      sponsor: typeof v.sponsor === 'string' ? cleanLabel(v.sponsor, SPONSOR_MAX) : '',
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(s: Settings, ls: Storage = localStorage): void {
  try {
    ls.setItem(KEY, JSON.stringify(s))
  } catch {
    // private mode or quota: keep the in-memory value
  }
}
