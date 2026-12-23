/**
 * A booth PC without a graphics card draws glows and light beams slowly, and a reflex game must not stutter.
 * When more than a quarter of 90 frames in a row come late, the game switches to light drawing and stays there.
 */
const WINDOW = 90
const LATE_MS = 21
/** Longer gaps are a hidden tab or a moved window, not slow drawing. */
const PAUSE_MS = 250

export function createQuality(onLite: () => void) {
  let frames = 0
  let late = 0
  let lite = false
  return {
    lite: () => lite,
    frame(gapMs: number) {
      if (lite || gapMs > PAUSE_MS) return
      frames++
      if (gapMs > LATE_MS) late++
      if (frames < WINDOW) return
      if (late > WINDOW / 4) {
        lite = true
        onLite()
      }
      frames = late = 0
    },
  }
}
