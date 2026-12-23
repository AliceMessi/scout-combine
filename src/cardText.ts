import type { RunResult } from './run'
import { levelOf } from './scoring'

export const TIPS = {
  reaction: "Don't guess the signal: every early press costs 5 points.",
  flick: 'Move first, then click: a miss costs more than a slow hit.',
  lastHit: 'Your shot takes 350 ms. Look how big one hit is, then fire just before the line.',
} as const

/** The tip for the weakest drill (ties: Reaction, then Flick, then Last Hit). */
export function tipFor(r: RunResult): string {
  const s = r.scores
  const [re, fl, lh] = [levelOf('reaction', s.reaction), levelOf('flick', s.flick), levelOf('lastHit', s.lastHit)]
  const worst = re <= fl && re <= lh ? 'reaction' : fl <= lh ? 'flick' : 'lastHit'
  return TIPS[worst]
}

const PRAISE = {
  Opener: 'Fast hands. You start the fight.',
  Marksman: 'Clean aim. You take the long shots.',
  Finisher: 'Perfect timing. You close it out.',
  Flex: 'Balanced. You fit any role.',
} as const

/** What the role means; no praise for a role won with a low score. */
export function roleLine(r: RunResult): string {
  const { reaction, flick, lastHit, overall } = r.scores
  const own = { Opener: reaction, Marksman: flick, Finisher: lastHit, Flex: overall }[r.role]
  if (own >= 50) return PRAISE[r.role]
  return r.role === 'Flex' ? 'Good try. Play again!' : 'Your strongest side. Try again to raise it!'
}

/** The raw measurement behind each score, so the score is never a black box. */
export function metricLines(r: RunResult): { reaction: string; flick: string; lastHit: string } {
  const { reaction: re, flick: fl, lastHit: lh } = r.metrics
  const shots = fl.hits + fl.misses
  const tries = re.trials ? ` in ${re.trials} ${re.trials === 1 ? 'try' : 'tries'}` : '' // the card link doesn't carry it
  return {
    reaction:
      re.medianMs === null
        ? 'no valid reaction'
        : `typical ${Math.round(re.medianMs)} ms${tries}` + (re.falseStarts ? ` · ${re.falseStarts} early` : ''),
    flick: shots === 0 ? 'no targets hit' : `${fl.hits} targets · ${Math.round((100 * fl.hits) / shots)}% on target · ${fl.throughput.toFixed(1)} bit/s`,
    lastHit: `${lh.lastHits}/${lh.units} last hits`,
  }
}
