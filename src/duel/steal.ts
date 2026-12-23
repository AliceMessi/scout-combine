import { GAP_MS, MARK_HP, WINDUP_MS } from '../drills/lasthit'
import { createRobots, hitSize, nextHitAt, type LastHitTuning, type RobotKind } from '../drills/robots'
import type { DrillEvent } from '../drills/types'
import type { Rng } from '../rng'
import type { Seat } from './types'

export const STEAL_MS = 30000

export type StealView = {
  hp: number
  markHp: number
  seats: [{ shotInFlightMs: number | null; spent: boolean }, { shotInFlightMs: number | null; spent: boolean }]
  remainingMs: number
  lastOutcome: { kind: 'last' | 'early' | 'missed'; seat: Seat | null } | null
  unitId: number
  unitAgeMs: number
  kind: RobotKind
  chunk: number
}

/** Last Hit with one robot, two shooters and one shot each: whoever lands the shot under the line takes the point. */
export function createSteal(rng: Rng, tuning?: LastHitTuning) {
  let t = 0
  let hp = 100
  let alive = true
  let unitId = 1
  let unitStart = 0
  let spawnAt = Infinity
  let presses = 0 // orders shots that would land at the same instant
  const seats = [
    { shotAt: Infinity, order: 0, spent: false },
    { shotAt: Infinity, order: 0, spent: false },
  ]
  let lastOutcome: StealView['lastOutcome'] = null
  const points: [number, number] = [0, 0]
  const nextRobot = createRobots(rng, tuning)
  let robot = nextRobot()
  let nextAlly = nextHitAt(robot, 0, rng)

  function die(at: number, seat: Seat | null, events: DrillEvent[]) {
    alive = false
    hp = 0
    if (seat !== null) points[seat]++
    lastOutcome = { kind: seat === null ? 'missed' : 'last', seat }
    seats[0].shotAt = seats[1].shotAt = Infinity
    spawnAt = at + GAP_MS
    unitStart = at
    events.push({ type: lastOutcome.kind, seat })
  }
  const done = () => t >= STEAL_MS

  return {
    step(dtMs: number, pressed: Seat[]): DrillEvent[] {
      const events: DrillEvent[] = []
      if (done()) return events
      const end = Math.min(STEAL_MS, t + dtMs)
      // Timed events in order up to `end`. A landing shot goes before an ally hit at the same instant.
      for (;;) {
        const [a, b] = seats
        const first: Seat = a.shotAt < b.shotAt || (a.shotAt === b.shotAt && a.order < b.order) ? 0 : 1
        const land = seats[first].shotAt
        const next = Math.min(land, alive ? nextAlly : spawnAt)
        if (next > end) break
        if (next === land) {
          seats[first].shotAt = Infinity
          if (hp <= MARK_HP) die(land, first, events)
          else {
            lastOutcome = { kind: 'early', seat: first }
            events.push({ type: 'early', seat: first })
          }
        } else if (alive) {
          hp -= hitSize(robot, rng)
          if (hp <= 0) die(nextAlly, null, events)
          else nextAlly = nextHitAt(robot, nextAlly, rng)
        } else {
          alive = true
          hp = 100
          seats[0].spent = seats[1].spent = false
          unitId++
          unitStart = spawnAt
          robot = nextRobot()
          nextAlly = nextHitAt(robot, spawnAt, rng)
          events.push({ type: 'spawn' })
        }
      }
      t = end
      if (done()) return events
      for (const s of pressed) {
        const me = seats[s]
        if (alive && !me.spent) {
          me.spent = true
          me.shotAt = t + WINDUP_MS
          me.order = ++presses
          events.push({ type: 'shoot', seat: s })
        }
      }
      return events
    },
    done,
    points: (): [number, number] => [points[0], points[1]],
    view(): StealView {
      const seat = (s: Seat) => ({
        shotInFlightMs: seats[s].shotAt === Infinity ? null : seats[s].shotAt - t,
        spent: seats[s].spent,
      })
      return {
        hp: Math.max(0, hp),
        markHp: MARK_HP,
        seats: [seat(0), seat(1)],
        remainingMs: Math.max(0, STEAL_MS - t),
        lastOutcome,
        unitId,
        unitAgeMs: t - unitStart,
        kind: robot.kind,
        chunk: robot.chunk,
      }
    },
  }
}
export type Steal = ReturnType<typeof createSteal>
