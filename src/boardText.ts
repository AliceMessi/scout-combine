import type { boardState, DataStatus, DuelBoard } from './boardState'
import type { RunRecord } from './store'

const STALE_PREFIX = 'Storage error, showing the last saved data. '

/** 'STEAL THE LAST HIT' -> 'Steal the last hit' */
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()

/** The board as plain text for screen readers. */
export function boardText(
  state: ReturnType<typeof boardState>,
  duel: DuelBoard | null,
  status: DataStatus,
  names: { event: string; sponsor: string },
): { heading: string; notice: string; rows: string[]; best: string[] } {
  const heading = names.event ? `Today's scouts, ${names.event}` : "Today's scouts"

  const rows =
    status === 'loading' || status === 'unavailable'
      ? []
      : state.top.map(r => `${r.tag}, ${r.role}, ${r.scores.overall} out of 100`)

  const best: string[] = []
  const line = (label: string, r: RunRecord | null, score: number | undefined) => {
    if (r && score !== undefined) best.push(`Best ${label}: ${r.tag}, ${score}`)
  }
  line('reaction', state.best.reaction, state.best.reaction?.scores.reaction)
  line('flick', state.best.flick, state.best.flick?.scores.flick)
  line('last hit', state.best.lastHit, state.best.lastHit?.scores.lastHit)

  let notice = ''
  if (duel) notice = `Duel: ${sentence(duel.title)}, blue ${duel.blue}, gold ${duel.gold}`
  else if (status === 'unavailable') notice = 'Leaderboard unavailable, storage error'
  else if (status === 'loading') notice = 'Loading'
  else if (state.top.length === 0) notice = 'No scouts yet today, be the first'
  else if (state.nowPlaying) notice = `Now playing: ${state.nowPlaying}`

  if (status === 'stale') notice = STALE_PREFIX + notice

  return { heading, notice, rows, best }
}
