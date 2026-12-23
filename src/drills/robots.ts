import type { Rng } from '../rng'

export type RobotKind = 'scout' | 'standard' | 'heavy'

/** How the allies take one robot down. */
export type LastHitTuning = {
  intervalMin: number // ms between ally hits, chosen per robot
  intervalSpread: number
  jitter: number // +- ms on each hit
  chunkMin: number // hp per ally hit, chosen per robot
  chunkSpread: number
  chunkJitter: number // +- hp on each hit
}

/**
 * Three robots, so nobody can win by counting hits: the bar crosses the line after 2 hits on a scout,
 * 3 to 5 on a standard robot and 6 to 8 on a heavy one. The size of the first drop tells which.
 */
export const ROBOTS: Record<RobotKind, LastHitTuning> = {
  scout: { intervalMin: 480, intervalSpread: 160, jitter: 40, chunkMin: 36, chunkSpread: 8, chunkJitter: 1 },
  standard: { intervalMin: 350, intervalSpread: 200, jitter: 40, chunkMin: 17, chunkSpread: 7, chunkJitter: 1 },
  heavy: { intervalMin: 240, intervalSpread: 80, jitter: 25, chunkMin: 9.5, chunkSpread: 3, chunkJitter: 0.5 },
}

export type Robot = { kind: RobotKind; interval: number; chunk: number; tuning: LastHitTuning }

/** The next robots, shuffled in groups of three. A fixed `tuning` (tests) makes them all standard. */
export function createRobots(rng: Rng, tuning?: LastHitTuning): () => Robot {
  let bag: RobotKind[] = []
  return () => {
    if (!bag.length) bag = ['scout', 'standard', 'heavy']
    const kind = tuning ? 'standard' : bag.splice(Math.floor(rng() * bag.length), 1)[0]
    const k = tuning ?? ROBOTS[kind]
    return { kind, interval: k.intervalMin + rng() * k.intervalSpread, chunk: k.chunkMin + rng() * k.chunkSpread, tuning: k }
  }
}
export const nextHitAt = (r: Robot, from: number, rng: Rng) => from + r.interval + (rng() * 2 - 1) * r.tuning.jitter
export const hitSize = (r: Robot, rng: Rng) => r.chunk + (rng() * 2 - 1) * r.tuning.chunkJitter
