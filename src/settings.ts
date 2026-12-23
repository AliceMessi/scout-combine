/** Booth settings that survive a reload. Storage failures never break the game. */
export type Settings = {
  sound: boolean
  /** Digits asked before the operator menu opens; empty = no PIN. It keeps visitors out, it is not a security lock. */
  pin: string
}
export const DEFAULT_SETTINGS: Settings = { sound: true, pin: '' }
const KEY = 'scout-combine:settings'

export const isPin = (s: string) => /^\d{4,8}$/.test(s)

export function loadSettings(ls: Storage = localStorage): Settings {
  try {
    const raw = ls.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const v = JSON.parse(raw) as Partial<Settings>
    if (typeof v.sound !== 'boolean') return { ...DEFAULT_SETTINGS }
    return { sound: v.sound, pin: typeof v.pin === 'string' && isPin(v.pin) ? v.pin : '' }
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
