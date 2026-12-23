import type { DrillEvent } from '../drills/types'
import type { Rng } from '../rng'
import { other, type Seat } from './types'

export type QuickDrawView = {
  phase: 'wait' | 'signal' | 'feedback'
  round: number // 1-based
  rounds: number
  winner: Seat | null // of the round being shown in feedback
  early: boolean // a press before (or too close to) the signal; winner null = both did it
  ms: number | null // the winning reaction time
  times: [number | null, number | null] // both reaction times of a fair round, for the ruler
}

const FEEDBACK_MS = 1500
/** Both guessing at nearly the same time is nobody's point, whoever's key arrived first. */
const BOTH_EARLY_MS = 250
const SIGNAL_MS = 2000
/** The slower player's key still counts for the ruler, never for the point. */
const LATE_MS = 900
const MIN_VALID_MS = 100

/** Both seats wait for one signal. The first valid press takes the round; a guess gives it to the rival. */
export function createQuickDraw(rng: Rng, rounds: number) {
  let t = 0
  let phase: QuickDrawView['phase'] = 'wait'
  let round = 1
  let phaseEnd = delay()
  let signalAt = 0
  let winner: Seat | null = null
  let early = false
  let ms: number | null = null
  let settledAt = 0
  let times: [number | null, number | null] = [null, null]
  let done = false
  const points: [number, number] = [0, 0]

  function delay() {
    return 1000 + rng() * 2000
  }
  function settle(at: number, w: Seat | null, wasEarly: boolean, time: number | null) {
    winner = w
    early = wasEarly
    ms = time
    times = [null, null]
    if (w !== null && time !== null) times[w] = time
    if (w !== null) points[w]++
    settledAt = at
    phase = 'feedback'
    phaseEnd = at + FEEDBACK_MS
  }

  return {
    step(dtMs: number, presses: Seat[]): DrillEvent[] {
      const events: DrillEvent[] = []
      if (done) return events
      t += dtMs
      while (!done && t >= phaseEnd) {
        if (phase === 'wait') {
          phase = 'signal'
          signalAt = phaseEnd
          phaseEnd = signalAt + SIGNAL_MS
          events.push({ type: 'signal' })
        } else if (phase === 'signal') {
          settle(phaseEnd, null, false, null)
          events.push({ type: 'miss' })
        } else if (round >= rounds) {
          done = true
        } else {
          round++
          phase = 'wait'
          phaseEnd += delay()
        }
      }
      for (const seat of presses) {
        if (done) break
        if (phase === 'feedback') {
          if (early && winner === seat && t - settledAt <= BOTH_EARLY_MS) {
            points[seat]--
            winner = null
            events.push({ type: 'early', seat })
          }
          if (!early && winner === other(seat) && times[seat] === null && t - settledAt <= LATE_MS) times[seat] = t - signalAt
          continue
        }
        const time = t - signalAt
        if (phase === 'wait' || time < MIN_VALID_MS) {
          settle(t, other(seat), true, null)
          events.push({ type: 'early', seat })
        } else {
          settle(t, seat, false, time)
          events.push({ type: 'hit', seat, ms: time })
        }
      }
      return events
    },
    done: () => done,
    points: (): [number, number] => [points[0], points[1]],
    view: (): QuickDrawView => ({ phase, round, rounds, winner, early, ms, times: [times[0], times[1]] }),
  }
}
export type QuickDraw = ReturnType<typeof createQuickDraw>
