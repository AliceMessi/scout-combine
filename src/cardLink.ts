import type { RunResult } from './run'
import { flickScore, lastHitScore, overallScore, reactionScore, roleOf } from './scoring'
import { isAllowedTag } from './tag'

export const CARD_BASE = 'https://scout-combine-hoken-tech.pages.dev/card.html'

/** '1.TAG.reaction.flick.lastHit.medianMs|x.falseStarts.throughputX10.hits.misses.lastHits.units', all integers */
export function encodeCard(r: RunResult): string {
  const { reaction: re, flick: fl, lastHit: lh } = r.metrics
  const med = re.medianMs === null ? 'x' : Math.round(re.medianMs)
  const tp10 = Math.round(fl.throughput * 10)
  return [
    '1',
    r.tag,
    Math.round(r.scores.reaction),
    Math.round(r.scores.flick),
    Math.round(r.scores.lastHit),
    med,
    Math.round(re.falseStarts),
    tp10,
    Math.round(fl.hits),
    Math.round(fl.misses),
    Math.round(lh.lastHits),
    Math.round(lh.units),
  ].join('.')
}

function parseStrictInt(s: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  if (n < min || n > max) return null
  return n
}

/** Accepts the text with or without a leading '#'. null for anything malformed or out of range. */
export function decodeCard(hash: string): RunResult | null {
  if (!hash) return null
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw) return null

  const parts = raw.split('.')
  if (parts.length !== 12) return null
  if (parts[0] !== '1') return null

  const tag = parts[1]
  if (!isAllowedTag(tag)) return null

  const reaction = parseStrictInt(parts[2], 0, 100)
  const flick = parseStrictInt(parts[3], 0, 100)
  const lastHit = parseStrictInt(parts[4], 0, 100)
  if (reaction === null || flick === null || lastHit === null) return null

  let medianMs: number | null = null
  if (parts[5] === 'x') {
    medianMs = null
  } else {
    const med = parseStrictInt(parts[5], 100, 9999)
    if (med === null) return null
    medianMs = med
  }

  const falseStarts = parseStrictInt(parts[6], 0, 999)
  const throughputX10 = parseStrictInt(parts[7], 0, 999)
  const hits = parseStrictInt(parts[8], 0, 999)
  const misses = parseStrictInt(parts[9], 0, 9999) // somebody hammering the button for 35 s
  const lastHits = parseStrictInt(parts[10], 0, 999)
  const units = parseStrictInt(parts[11], 0, 999)

  if (
    falseStarts === null ||
    throughputX10 === null ||
    hits === null ||
    misses === null ||
    lastHits === null ||
    units === null
  ) {
    return null
  }

  // The scores must follow from the measurements (a small tolerance: the link rounds them).
  // This catches cut-off links and careless edits. It is not proof: anyone can compute a valid link.
  if (
    lastHits > units ||
    lastHitScore(lastHits, units) !== lastHit ||
    Math.abs(reactionScore(medianMs, falseStarts) - reaction) > 1 ||
    Math.abs(flickScore(throughputX10 / 10, hits, misses) - flick) > 2
  ) {
    return null
  }

  const scores = {
    reaction,
    flick,
    lastHit,
    overall: overallScore({ reaction, flick, lastHit }),
  }
  const role = roleOf(scores)

  return {
    tag,
    scores,
    role,
    metrics: {
      reaction: {
        medianMs,
        trials: 0,
        falseStarts,
      },
      flick: {
        throughput: throughputX10 / 10,
        hits,
        misses,
      },
      lastHit: {
        lastHits,
        early: 0,
        missed: 0,
        units,
      },
    },
  }
}

export function cardUrl(r: RunResult): string {
  return CARD_BASE + '#' + encodeCard(r)
}
