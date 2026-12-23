import type { DrillEvent } from '../drills/types'
import type { Rng } from '../rng'
import { other, type Seat } from './types'

export type QuickDrawView = {
  phase: 'wait' | 'signal' | 'feedback'
  round: number // 1-based
  rounds: number
  winner: Seat | null // of the round being shown in feedback
  early: boolean // the round was lost by a press before (or too close to) the signal
  ms: number | null // the winning reaction time
}

const FEEDBACK_MS = 1000
const SIGNAL_MS = 2000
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
  let done = false
  const points: [number, number] = [0, 0]

  function delay() {
    return 1000 + rng() * 2000
  }
  function settle(at: number, w: Seat | null, wasEarly: boolean, time: number | null) {
    winner = w
    early = wasEarly
    ms = time
    if (w !== null) points[w]++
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
        if (done || phase === 'feedback') break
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
    view: (): QuickDrawView => ({ phase, round, rounds, winner, early, ms }),
  }
}
export type QuickDraw = ReturnType<typeof createQuickDraw>
