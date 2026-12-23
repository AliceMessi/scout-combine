import { createBot, type Bot, type BotLevel } from '../bot'
import type { LastHitView } from '../drills/lasthit'
import type { ReactionView } from '../drills/reaction'
import { mulberry32, type Rng } from '../rng'
import { createDuel, type Duel } from './duel'
import type { Seat } from './types'

/** The solo bots, sitting at one seat of a duel: they see their own shot and the shared robot. */
export function createDuelBot(level: BotLevel, seat: Seat, rng: Rng): (d: Duel, nowMs: number) => boolean {
  const bot: Bot = createBot(level, rng)
  return (d, now) => {
    if (d.phase === 'join' || d.phase === 'result') return !d.ready()[seat] && d.phaseMs > 2500
    const q = d.quickdraw()?.view()
    if (q) {
      const v: ReactionView = { phase: q.phase, lastMs: q.ms, tooEarly: q.early, remainingMs: 1 }
      return bot.presses('reaction', v, now).length > 0
    }
    const s = d.steal()?.view()
    if (!s) return false
    const v: LastHitView = {
      hp: s.hp, markHp: s.markHp, ...s.seats[seat], remainingMs: s.remainingMs,
      lastOutcome: null, unitId: s.unitId, unitAgeMs: s.unitAgeMs, kind: s.kind, chunk: s.chunk,
    }
    return bot.presses('lasthit', v, now).length > 0
  }
}

/** Presses of both bots at this moment; who is asked first is random, so no seat gets the edge. */
export function duelPresses(bots: ReturnType<typeof createDuelBot>[], d: Duel, now: number, rng: Rng): Seat[] {
  const order: Seat[] = rng() < 0.5 ? [0, 1] : [1, 0]
  return order.filter(s => bots[s](d, now))
}

/** One match with two bots, no rendering, 8 ms steps. `ms` runs from both ready to the result; `winner` is null for a level result. */
export function playDuelHeadless(levels: [BotLevel | 'masher', BotLevel | 'masher'], seed: number): { winner: Seat | null; score: [number, number]; ms: number } {
  const rng = mulberry32(seed)
  const d = createDuel(rng, 0)
  const bots = levels.map((l, i) =>
    // The masher hits its key ten times a second and never looks.
    l === 'masher' ? (_: Duel, now: number) => now % 96 === 0 : createDuelBot(l, i as Seat, mulberry32(seed * 7919 + i + 1)),
  )
  const coin = mulberry32(seed ^ 0x5bd1e995)
  d.step(8, [1])
  let now = 0
  while (d.phase !== 'result' && now < 300_000) {
    now += 8
    d.step(8, duelPresses(bots, d, now, coin))
    if (d.phase === 'over') break
  }
  if (d.phase !== 'result') throw new Error(`headless duel ended in phase ${d.phase}`)
  return { winner: d.winner(), score: d.score(), ms: now }
}
