import type { LiveMsg } from './live'
import type { RunRecord } from './store'

function compareRuns(
  a: RunRecord,
  b: RunRecord,
  scoreGetter: (r: RunRecord) => number,
): number {
  const scoreDiff = scoreGetter(b) - scoreGetter(a)
  if (scoreDiff !== 0) return scoreDiff
  const timeDiff = a.endedAt - b.endedAt
  if (timeDiff !== 0) return timeDiff
  return a.id.localeCompare(b.id)
}

function drillLabel(drill: 'reaction' | 'flick' | 'lasthit'): string {
  switch (drill) {
    case 'reaction':
      return 'REACTION'
    case 'flick':
      return 'FLICK'
    case 'lasthit':
      return 'LAST HIT'
  }
}

/** The table on the board window has this many rows: one per tag. */
export const BOARD_ROWS = 8

export function boardState(
  today: RunRecord[],
  live: LiveMsg | null,
): {
  top: RunRecord[]
  best: { reaction: RunRecord | null; flick: RunRecord | null; lastHit: RunRecord | null }
  count: number
  nowPlaying: string | null
} {
  const sortedOverall = [...today].sort((a, b) =>
    compareRuns(a, b, r => r.scores.overall),
  )

  // Sorted best first, so the first run seen for a tag is its best.
  const seen = new Set<string>()
  const top: RunRecord[] = []
  for (const r of sortedOverall) {
    if (seen.has(r.tag)) continue
    seen.add(r.tag)
    top.push(r)
    if (top.length === BOARD_ROWS) break
  }

  let bestReaction: RunRecord | null = null
  let bestFlick: RunRecord | null = null
  let bestLastHit: RunRecord | null = null

  if (today.length > 0) {
    bestReaction = [...today].sort((a, b) =>
      compareRuns(a, b, r => r.scores.reaction),
    )[0]
    bestFlick = [...today].sort((a, b) =>
      compareRuns(a, b, r => r.scores.flick),
    )[0]
    bestLastHit = [...today].sort((a, b) =>
      compareRuns(a, b, r => r.scores.lastHit),
    )[0]
  }

  // Nobody holds a record of 0.
  if (!bestReaction?.scores.reaction) bestReaction = null
  if (!bestFlick?.scores.flick) bestFlick = null
  if (!bestLastHit?.scores.lastHit) bestLastHit = null

  let nowPlaying: string | null = null
  if (live) {
    if (live.type === 'drill') {
      nowPlaying = `${live.tag} \u2014 ${drillLabel(live.drill)}`
    } else if (live.type === 'run-start') {
      nowPlaying = live.tag
    } else if (live.type === 'duel') {
      nowPlaying = `DUEL \u2014 BLUE ${live.score[0]} : ${live.score[1]} GOLD`
    } else if (live.type === 'run-end' || live.type === 'idle') {
      nowPlaying = null
    }
  }

  return {
    top,
    best: {
      reaction: bestReaction,
      flick: bestFlick,
      lastHit: bestLastHit,
    },
    count: today.length,
    nowPlaying,
  }
}

export type DataStatus = 'loading' | 'ok' | 'stale' | 'unavailable'

/** What the board may claim about its data. A failed read is never shown as an empty board. */
export function dataStatus(loadedOnce: boolean, lastReadFailed: boolean): DataStatus {
  if (lastReadFailed) return loadedOnce ? 'stale' : 'unavailable'
  return loadedOnce ? 'ok' : 'loading'
}

export const DUEL_STALE_MS = 60_000

export type DuelBoard = {
  stage: 'join' | 'quickdraw' | 'steal' | 'sudden' | 'result'
  title: string // 'WAITING FOR A RIVAL' | 'QUICK DRAW' | 'STEAL THE LAST HIT' | 'SUDDEN DEATH' | 'BLUE WINS' | 'GOLD WINS'
  blue: number
  gold: number
  leader: 0 | 1 | null // null when level
  streak: string | null // 'BLUE · 3 IN A ROW', only when streak.n >= 2
}

function duelTitle(live: Extract<LiveMsg, { type: 'duel' }>): string {
  switch (live.stage) {
    case 'join':
      return 'WAITING FOR A RIVAL'
    case 'quickdraw':
      return 'QUICK DRAW'
    case 'steal':
      return 'STEAL THE LAST HIT'
    case 'sudden':
      return 'SUDDEN DEATH'
    case 'result':
      return live.winner === 0 ? 'BLUE WINS' : live.winner === 1 ? 'GOLD WINS' : live.score[0] > live.score[1] ? 'BLUE WINS' : 'GOLD WINS'
  }
}

/** null when the last message is not a duel, or arrived DUEL_STALE_MS or more ago. */
export function duelBoard(live: LiveMsg | null, ageMs: number): DuelBoard | null {
  if (!live || live.type !== 'duel' || ageMs >= DUEL_STALE_MS) {
    return null
  }
  const blue = live.score[0]
  const gold = live.score[1]
  const leader: 0 | 1 | null = blue > gold ? 0 : gold > blue ? 1 : null
  const streak =
    live.streak && live.streak.n >= 2
      ? `${live.streak.seat === 0 ? 'BLUE' : 'GOLD'} \u00b7 ${live.streak.n} IN A ROW`
      : null

  return {
    stage: live.stage,
    title: duelTitle(live),
    blue,
    gold,
    leader,
    streak,
  }
}
