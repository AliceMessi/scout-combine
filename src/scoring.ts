export type Scores = { reaction: number; flick: number; lastHit: number }
export type Role = 'Opener' | 'Marksman' | 'Finisher' | 'Flex'

const clamp100 = (v: number) => Math.min(100, Math.max(0, v))

/** Median 150 ms -> 100, 400 ms -> 0, minus 5 per false start. */
export function reactionScore(medianMs: number | null, falseStarts: number): number {
  if (medianMs === null) return 0
  const base = clamp100(((400 - medianMs) / 250) * 100)
  return Math.round(Math.max(0, base - 5 * falseStarts))
}

/** Mean throughput 2.5 bit/s -> 0, 6.5 bit/s -> 100, times accuracy. Fewer than 3 hits -> 0. */
export function flickScore(meanTp: number, hits: number, misses: number): number {
  if (hits < 3) return 0
  const base = clamp100(((meanTp - 2.5) / 4) * 100)
  return Math.round(base * (hits / (hits + misses)))
}

export function lastHitScore(lastHits: number, units: number): number {
  if (units <= 0) return 0
  return Math.round(clamp100((100 * lastHits) / units))
}

/** Fitts throughput (Shannon formulation), bits per second. */
export function fittsTp(distance: number, width: number, mtMs: number): number {
  return Math.log2(distance / width + 1) / (mtMs / 1000)
}

export function overallScore(s: Scores): number {
  return Math.round((s.reaction + s.flick + s.lastHit) / 3)
}

/**
 * 70 points are not equally hard in every drill, so drills are compared by level, not by points.
 * Median scores of the casual, average and sharp bots (docs/BALANCE.md) mark levels 1, 2 and 3.
 */
const TYPICAL: Record<keyof Scores, readonly number[]> = {
  reaction: [0, 19, 48, 73, 100],
  flick: [0, 9, 43, 81, 100],
  lastHit: [0, 47, 64, 75, 100],
}
export function levelOf(drill: keyof Scores, score: number): number {
  const m = TYPICAL[drill]
  let i = 1
  while (i < m.length - 1 && score > m[i]) i++
  return i - 1 + (score - m[i - 1]) / (m[i] - m[i - 1])
}
export type Grade = 'ROOKIE' | 'SOLID' | 'PRO' | 'ELITE'
/** The word stamped after each drill: at least a typical casual, average or sharp score. */
export function gradeOf(drill: keyof Scores, score: number): Grade {
  const l = levelOf(drill, score)
  return l >= 3 ? 'ELITE' : l >= 2 ? 'PRO' : l >= 1 ? 'SOLID' : 'ROOKIE'
}
/** All drills within this many levels: no speciality. */
const FLEX_SPREAD = 0.3
/** Last Hit changes most from run to run, so it has to lead by a little more to give the role. */
const FINISHER_LEAD = 0.2

export function roleOf(s: Scores): Role {
  const order: [number, Role][] = [[levelOf('reaction', s.reaction), 'Opener'], [levelOf('flick', s.flick), 'Marksman'], [levelOf('lastHit', s.lastHit) - FINISHER_LEAD, 'Finisher']]
  const values = order.map(([v]) => v)
  if (Math.max(...values) - Math.min(...values) <= FLEX_SPREAD) return 'Flex'
  let best = order[0]
  for (const o of order) if (o[0] > best[0]) best = o
  return best[1]
}

/** Share (0-100) of today's runs with a lower overall score; null with fewer than 5 runs. */
export function percentile(overall: number, today: number[]): number | null {
  if (today.length < 5) return null
  return Math.round((100 * today.filter(x => x < overall).length) / today.length)
}

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
