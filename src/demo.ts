import { autoPresses, createBot } from './bot'
import type { DrillEvent } from './drills/types'
import { createDuelBot, duelPresses } from './duel/bot'
import { createDuel, type Duel } from './duel/duel'
import type { Rng } from './rng'
import { createRun, type Run } from './run'

export const TITLE_MS = 7000
export const SHOW_MS = 12000

export type Show = { kind: 'title' } | { kind: 'duel'; duel: Duel } | { kind: 'drill'; run: Run }

/**
 * What an unattended screen shows: the title and real games played by bots, in turn,
 * so people walking past see the game itself. Each game starts at its most watchable part.
 */
export function createDemo(rng: Rng, titleOnly = false) {
  const scenes = ['title', 'duel', 'title', 'drill'] as const
  let scene = 0
  let sceneMs = 0
  let now = 0
  let show: Show = { kind: 'title' }
  let play: (dt: number) => DrillEvent[] = () => []

  function open() {
    sceneMs = 0
    const kind = scenes[scene % scenes.length]
    if (kind === 'title') {
      show = { kind }
      play = () => []
    } else if (kind === 'duel') {
      const duel = createDuel(rng, 0)
      const bots = [0, 1].map(s => createDuelBot('sharp', s as 0 | 1, rng))
      show = { kind, duel }
      play = dt => {
        now += dt
        return duel.step(dt, duelPresses(bots, duel, now, rng))
      }
      duel.step(0, [1])
      while (duel.phase !== 'steal') play(8)
    } else {
      const run = createRun(rng, 'BOT')
      const bot = createBot('sharp', rng)
      show = { kind, run }
      play = dt => {
        now += dt
        return run.step(dt, autoPresses(run, bot, now), [])
      }
      while (!(run.phase === 'drill' && run.drill === 'flick')) play(8)
    }
  }

  return {
    show: () => show,
    /** Events of the game on screen; `changed` is true when another scene has just started. */
    step(dt: number): { events: DrillEvent[]; changed: boolean } {
      sceneMs += dt
      if (!titleOnly && sceneMs >= (show.kind === 'title' ? TITLE_MS : SHOW_MS)) {
        scene++
        open()
        return { events: [], changed: true }
      }
      return { events: play(dt), changed: false }
    },
  }
}
