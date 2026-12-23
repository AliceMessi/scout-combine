import type { DrillEvent } from '../drills/types'
import type { Rng } from '../rng'
import { createQuickDraw, type QuickDraw } from './quickdraw'
import { createSteal, type Steal } from './steal'
import type { Seat } from './types'

export type DuelStage = 'quickdraw' | 'steal' | 'sudden'
export type DuelPhase = 'join' | 'rule' | DuelStage | 'result' | 'over'

export const QUICKDRAW_ROUNDS = 5
/** Two players who only hammer their keys would draw sudden death for ever: after this many level rounds the duel ends level. */
export const SUDDEN_ROUNDS = 5
export const JOIN_MS = 12000
export const DUEL_RULE_MS = 4000
export const RESULT_MS = 15000
export const RESULT_GUARD_MS = 2500
/** On the result, a key asks for a rematch only after this long untouched: players who still hammer it must see who won. */
export const QUIET_MS = 800
export const IDLE_DUEL_MS = 15000
export const IDLE_DUEL_WARN_MS = 7000

export interface Duel {
  readonly phase: DuelPhase
  /** The game being played or announced. */
  readonly stage: DuelStage
  readonly phaseMs: number
  ready(): [boolean, boolean]
  /** Time left before an unattended duel is given up; null while there is nothing to warn about. */
  idleLeft(): number | null
  score(): [number, number]
  /** Set in the result phase; null there means the duel ended level. */
  winner(): Seat | null
  streak(): { seat: Seat; n: number } | null
  quickdraw(): QuickDraw | null
  steal(): Steal | null
  step(dtMs: number, presses: Seat[]): DrillEvent[]
}

/** One duel and its rematches, up to the return to the attract screen. `first` pressed a key to open it; null = opened by touch, nobody ready. */
export function createDuel(rng: Rng, first: Seat | null): Duel {
  let phase: DuelPhase = 'join'
  let stage: DuelStage = 'quickdraw'
  let phaseMs = 0
  let idleMs = 0
  let ready: [boolean, boolean] = [first === 0, first === 1]
  let banked: [number, number] = [0, 0] // points of the finished games
  let draw: QuickDraw | null = null
  let steal: Steal | null = null
  let suddenRounds = 0
  let quiet: [number, number] = [0, 0] // result: how long each key has been left alone
  let winner: Seat | null = null
  let streak: { seat: Seat; n: number } | null = null

  function go(p: DuelPhase, events: DrillEvent[]) {
    phase = p
    phaseMs = 0
    quiet = [0, 0]
    events.push({ type: 'phase', phase: p })
  }
  function announce(s: DuelStage, events: DrillEvent[]) {
    stage = s
    draw = null
    steal = null
    go('rule', events)
  }
  function begin(events: DrillEvent[]) {
    banked = [0, 0]
    winner = null
    idleMs = 0
    suddenRounds = 0
    announce('quickdraw', events)
  }
  const score = (): [number, number] => {
    const p = (draw ?? steal)?.points() ?? [0, 0]
    return [banked[0] + p[0], banked[1] + p[1]]
  }
  /** The current game is over: bank its points and choose what comes next. */
  function finishStage(events: DrillEvent[]) {
    banked = score()
    draw = null
    steal = null
    if (stage === 'quickdraw') announce('steal', events)
    else if (banked[0] === banked[1]) {
      if (stage !== 'sudden') announce('sudden', events)
      else if (++suddenRounds >= SUDDEN_ROUNDS) {
        // Still level after the last round: the players see how it ended, and may play again.
        winner = null
        streak = null
        ready = [false, false]
        go('result', events)
      } else draw = createQuickDraw(rng, 1) // still level: another round, no new rule card
    } else {
      const w: Seat = banked[0] > banked[1] ? 0 : 1
      winner = w
      streak = { seat: w, n: streak?.seat === w ? streak.n + 1 : 1 }
      ready = [false, false]
      go('result', events)
    }
  }
  function markReady(presses: Seat[], events: DrillEvent[]) {
    for (const s of presses) {
      if (ready[s]) continue
      ready[s] = true
      events.push({ type: 'ready', seat: s })
    }
    if (ready[0] && ready[1]) begin(events)
  }

  return {
    get phase() { return phase },
    get stage() { return stage },
    get phaseMs() { return phaseMs },
    ready: () => [ready[0], ready[1]],
    idleLeft: () => ((draw || steal) && idleMs >= IDLE_DUEL_MS - IDLE_DUEL_WARN_MS ? IDLE_DUEL_MS - idleMs : null),
    score,
    winner: () => winner,
    streak: () => streak,
    quickdraw: () => draw,
    steal: () => steal,
    step(dtMs, presses) {
      const events: DrillEvent[] = []
      if (phase === 'over') return events
      phaseMs += dtMs
      switch (phase) {
        case 'join':
          markReady(presses, events)
          if (phase === 'join' && phaseMs >= JOIN_MS) go('over', events)
          break
        case 'rule':
          if (phaseMs >= DUEL_RULE_MS) {
            if (stage === 'steal') steal = createSteal(rng)
            else draw = createQuickDraw(rng, stage === 'sudden' ? 1 : QUICKDRAW_ROUNDS)
            go(stage, events)
          }
          break
        case 'result':
          quiet = [quiet[0] + dtMs, quiet[1] + dtMs]
          if (phaseMs >= RESULT_GUARD_MS) markReady(presses.filter(s => quiet[s] >= QUIET_MS), events)
          if (phase === 'result') for (const s of presses) quiet[s] = 0
          if (phase === 'result' && phaseMs >= RESULT_MS) go('over', events)
          break
        default: {
          idleMs = presses.length ? 0 : idleMs + dtMs
          const game = (draw ?? steal)!
          events.push(...game.step(dtMs, presses))
          if (game.done()) finishStage(events)
          else if (idleMs >= IDLE_DUEL_MS) go('over', events)
        }
      }
      return events
    },
  }
}
