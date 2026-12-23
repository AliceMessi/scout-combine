import { COOLDOWN_MS, GAP_MS, LASTHIT_TUNING, MARK_HP, WINDUP_MS, type LastHitTuning } from '../drills/lasthit'
import type { DrillEvent } from '../drills/types'
import type { Rng } from '../rng'
import type { Seat } from './types'

export const STEAL_MS = 30000

export type StealView = {
  hp: number
  markHp: number
  seats: [{ shotInFlightMs: number | null; cooldownMs: number }, { shotInFlightMs: number | null; cooldownMs: number }]
  remainingMs: number
  lastOutcome: { kind: 'last' | 'early' | 'missed'; seat: Seat | null } | null
  unitId: number
  unitAgeMs: number
}

/** Last Hit with one robot and two shooters: whoever lands the shot under the line takes the point. */
export function createSteal(rng: Rng, tuning: LastHitTuning = LASTHIT_TUNING) {
  let t = 0
  let hp = 100
  let alive = true
  let unitId = 1
  let unitStart = 0
  let interval = 0
  let chunk = 0
  let spawnAt = Infinity
  let presses = 0 // orders shots that would land at the same instant
  const seats = [
    { shotAt: Infinity, order: 0, readyAt: 0 },
    { shotAt: Infinity, order: 0, readyAt: 0 },
  ]
  let lastOutcome: StealView['lastOutcome'] = null
  const points: [number, number] = [0, 0]
  rhythm()
  let nextAlly = allyHit(0)

  function rhythm() {
    interval = tuning.intervalMin + rng() * tuning.intervalSpread
    chunk = tuning.chunkMin + rng() * tuning.chunkSpread
  }
  function allyHit(from: number) {
    return from + interval + (rng() * 2 - 1) * tuning.jitter
  }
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
            hp -= MARK_HP
            seats[first].readyAt = land + COOLDOWN_MS
            lastOutcome = { kind: 'early', seat: first }
            events.push({ type: 'early', seat: first })
          }
        } else if (alive) {
          hp -= chunk + (rng() * 2 - 1) * tuning.chunkJitter
          if (hp <= 0) die(nextAlly, null, events)
          else nextAlly = allyHit(nextAlly)
        } else {
          alive = true
          hp = 100
          unitId++
          unitStart = spawnAt
          rhythm()
          nextAlly = allyHit(spawnAt)
          events.push({ type: 'spawn' })
        }
      }
      t = end
      if (done()) return events
      for (const s of pressed) {
        const me = seats[s]
        if (alive && me.shotAt === Infinity && t >= me.readyAt) {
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
        cooldownMs: Math.max(0, seats[s].readyAt - t),
      })
      return {
        hp: Math.max(0, hp),
        markHp: MARK_HP,
        seats: [seat(0), seat(1)],
        remainingMs: Math.max(0, STEAL_MS - t),
        lastOutcome,
        unitId,
        unitAgeMs: t - unitStart,
      }
    },
  }
}
export type Steal = ReturnType<typeof createSteal>
