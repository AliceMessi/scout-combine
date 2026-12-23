import { createAudio, type Sound } from './audio'
import { autoPresses, createBot, type Bot, type BotLevel } from './bot'
import { createClock } from './clock'
import type { FlickMetrics, FlickView } from './drills/flick'
import type { LastHitMetrics, LastHitView } from './drills/lasthit'
import type { ReactionMetrics, ReactionView } from './drills/reaction'
import type { DrillEvent, DrillName, Press } from './drills/types'
import { PLAY_H, PLAY_W } from './drills/types'
import { createInput } from './input'
import { createDuelBot, duelPresses } from './duel/bot'
import { createDuel, type Duel } from './duel/duel'
import type { Seat } from './duel/types'
import { createDuelRenderer } from './render/duel'
import { createDrillRenderer } from './render/drills'
import { createFx } from './render/fx'
import { qrCanvas } from './render/qr'
import { cardUrl, encodeCard } from './cardLink'
import { DRILL_RULE, drawAttract, drawCard, drawDemoFrame, drawHud, drawIdleWarning, drawRule, drawScore, drawTag, onDuelChoice, QR_BOX, STAMP_MS } from './render/screens'
import { arenaLite, arenaLook, arenaReact, drawArena } from './render/arena'
import { isPhone, say, TOUCH } from './words'
import { C } from './render/theme'
import { mulberry32 } from './rng'
import { CARD_GUARD_MS, createRun, DRILL_ORDER, type Run, type RunResult } from './run'
import { localDay } from './day'
import { percentile } from './scoring'
import { openStore, type RunRecord, type Store } from './store'
import { createOperatorMenu } from './operator'
import { cleanLabel, EVENT_MAX, loadSettings, saveSettings, SPONSOR_MAX } from './settings'
import { createLive } from './live'
import { createCardLine } from './cardLine'
import { createQuality } from './quality'
import { isAllowedTag } from './tag'
import { createDemo } from './demo'
import { exportCsv } from './exportCsv'

const canvas = document.getElementById('game') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const params = new URLSearchParams(location.search)
const speed = Math.max(0.1, Number(params.get('speed')) || 1)
const levelParam = params.get('autoplay')
/** URL `?autoplay=casual|average|sharp`: a bot plays real runs (e2e tests, soak test, demos). */
const autoplay: BotLevel | null = levelParam === 'casual' || levelParam === 'average' || levelParam === 'sharp' ? levelParam : null
/** URL `?duel=sharp,average`: two bots play duels back to back (blue seat first). */
const duelLevels = (params.get('duel') ?? '').split(',').filter((l): l is BotLevel => l === 'casual' || l === 'average' || l === 'sharp')
const autoDuel: [BotLevel, BotLevel] | null = duelLevels.length === 2 ? [duelLevels[0], duelLevels[1]] : null
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

const clock = createClock({ scale: speed })
const rng = mulberry32((Math.random() * 2 ** 32) >>> 0)
const input = createInput(canvas)
const audio = createAudio()
const fx = createFx(reducedMotion)
const drills = createDrillRenderer(fx)
const duelView = createDuelRenderer(fx, reducedMotion)
const settings = loadSettings()
audio.setEnabled(settings.sound)
const live = createLive()
// After a reload in the middle of a game the board must not keep showing that game.
live.post({ type: 'idle' })
/** Uncaught errors since start-up, shown in the operator menu. */
let errorCount = 0
window.addEventListener('error', () => void errorCount++)
window.addEventListener('unhandledrejection', () => void errorCount++)
/** A handled failure: logged and counted on the operator menu, so staff can see storage trouble. */
function fail(what: string, err: unknown) {
  console.error(`Scout Combine: ${what}`, err)
  errorCount++
}
/** Count a failed operator action, then let the menu show it. */
const counted = <T>(what: string, p: Promise<T>) =>
  p.catch(err => {
    fail(what, err)
    throw err
  })

let run: Run | null = null
let runBot: Bot | null = null
let duel: Duel | null = null
let duelBots: ReturnType<typeof createDuelBot>[] | null = null
let duelsPlayed = 0
/** What the attract screen shows while nobody plays. */
let demo: ReturnType<typeof createDemo> | null = null
/** The line under the overall score on the card; updated once the run is saved. */
const cardLine = createCardLine()
/** The QR code of the finished run; null if it could not be made (the card is still shown). */
let cardQr: HTMLCanvasElement | null = null
let savedRuns = 0
const storeReady: Promise<Store | null> = openStore().catch(err => {
  fail('storage unavailable', err)
  return null
})

/** Settles when the last run is stored, or could not be. */
let saving: Promise<void> = Promise.resolve()

async function saveRun(r: RunResult) {
  // A slow save of the last player must not write on the next player's card.
  const show = cardLine.begin()
  show('SAVING…')
  const rec: RunRecord = { id: crypto.randomUUID(), day: localDay(new Date()), endedAt: Date.now(), ...r }
  const store = await storeReady
  try {
    if (!store) throw new Error('no storage')
    await store.save(rec)
    savedRuns++
    live.post({ type: 'run-end', record: rec })
  } catch (err) {
    fail('run not saved', err)
    show('NOT SAVED — TELL THE BOOTH STAFF')
    return
  }
  try {
    const today = await store.byDay(rec.day)
    const p = percentile(rec.scores.overall, today.map(x => x.scores.overall))
    show(p === null ? 'FIRST PLAYERS TODAY — NO RANKING YET' : `BETTER THAN ${p}% OF TODAY'S PLAYERS`)
  } catch (err) {
    fail('could not read today', err)
    show('SAVED')
  }
}
const operator = createOperatorMenu({
  sound: () => settings.sound,
  setSound(on) {
    settings.sound = on
    saveSettings(settings)
    audio.setEnabled(on)
  },
  pin: () => settings.pin,
  setPin(pin) {
    settings.pin = pin
    saveSettings(settings)
  },
  names: () => ({ event: settings.event, sponsor: settings.sponsor }),
  setNames(n) {
    settings.event = cleanLabel(n.event, EVENT_MAX)
    settings.sponsor = cleanLabel(n.sponsor, SPONSOR_MAX)
    saveSettings(settings)
  },
  clearToday: () =>
    counted(
      'clear today failed',
      (async () => {
        const store = await storeReady
        if (!store) throw new Error('storage unavailable')
        const day = localDay(new Date())
        const n = (await store.byDay(day)).length
        await store.clearDay(day)
        return n
      })(),
    ),
  errors: () => errorCount,
  savedRuns: () => savedRuns,
  extra: [
    {
      label: 'Export CSV',
      run: () =>
        counted(
          'CSV export failed',
          storeReady.then(s => {
            if (!s) throw new Error('storage unavailable')
            return exportCsv(s)
          }),
        ),
    },
  ],
})

let gameMs = 0
let last = performance.now()
let view = { s: 1, ox: 0, oy: 0, dpr: 1 }

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = window.innerWidth, h = window.innerHeight
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const s = Math.min(w / PLAY_W, h / PLAY_H)
  view = { s, ox: (w - PLAY_W * s) / 2, oy: (h - PLAY_H * s) / 2, dpr }
}
window.addEventListener('resize', resize)
resize()

const DRILL_SOUND: Record<string, Sound | undefined> = {
  hit: 'hit', miss: 'miss', early: 'early', signal: 'signal', shoot: 'shoot', last: 'last', missed: 'missed',
}

/** Small moments make the scouts jump or take a note. */
function react(e: DrillEvent) {
  if (e.type === 'last' || e.type === 'hit') arenaReact('cheer', 650)
  else if (e.type === 'miss' || e.type === 'missed' || e.type === 'early') arenaReact('note', 1100)
}

/** The scouts follow what matters: the target, the robot, or the pointer. */
function gaze() {
  const show = demo?.show()
  const r = run ?? (show?.kind === 'drill' ? show.run : null)
  if (!duel && r?.phase === 'drill') {
    if (r.drill === 'flick') return (r.current()!.view() as FlickView).target.x
    if (r.drill === 'lasthit') return 1060
  }
  return duel || r || show?.kind === 'duel' ? 800 : 800 + 500 * Math.sin(gameMs / 1700)
}

let stamped = false
function handle(events: DrillEvent[], drill: DrillName | null) {
  const play = (s: Sound) => audio.play(s)
  for (const e of events) {
    if (e.type === 'phase') {
      if (e.phase === 'score' || e.phase === 'card') fx.clear() // no message of the last drill over the new screen
      if (e.phase === 'rule') play('drill')
      if (e.phase === 'drill') drills.reset()
      if (e.phase === 'score') {
        play('go')
        stamped = false
      }
      if (e.phase === 'card') {
        play('card')
        arenaReact('cheer', 3000)
      }
      continue
    }
    if (e.type === 'tick') play('tick')
    else if (e.type === 'refused') play('refused')
    else if (drill) {
      const s = DRILL_SOUND[e.type]
      if (s) play(s)
      drills.onEvent(drill, e)
      react(e)
    }
  }
}

function startRun() {
  demo = null
  fx.clear()
  drills.reset()
  // Bot runs are tagged BOT so they are easy to spot (and clear) on a real booth's board.
  const botTag = params.get('tag') ?? 'BOT'
  run = createRun(rng, autoplay ? (isAllowedTag(botTag) ? botTag : 'BOT') : 'AAA')
  runBot = autoplay ? createBot(autoplay, rng) : null
  audio.play('go')
}

function startDuel(first: Seat | null) {
  demo = null
  fx.clear()
  duelView.reset()
  duel = createDuel(rng, first)
  duelBots = autoDuel ? autoDuel.map((l, i) => createDuelBot(l, i as Seat, rng)) : null
  audio.play('go')
  postDuel(duel)
}

/** Tell the board window what the crowd should see. */
function postDuel(d: Duel) {
  if (d.phase === 'over') return
  const stage = d.phase === 'join' || d.phase === 'result' ? d.phase : d.stage
  live.post({ type: 'duel', stage, score: d.score(), winner: d.phase === 'result' ? d.winner() : null, streak: d.streak() })
}

const DUEL_SOUND: Record<string, Sound | undefined> = {
  ready: 'tick', signal: 'signal', hit: 'hit', miss: 'miss', early: 'early', shoot: 'shoot', last: 'last', missed: 'missed',
}

function stepDuel(d: Duel, dt: number, seats: Seat[]) {
  const before = d.score().join()
  const events = d.step(dt, duelBots ? [...seats, ...duelPresses(duelBots, d, gameMs, rng)] : seats)
  for (const e of events) {
    if (e.type === 'phase') {
      if (e.phase === 'rule' || e.phase === 'result') fx.clear() // no message of the last game over the new screen
      if (e.phase === 'rule') audio.play('drill')
      if (e.phase === 'result') {
        audio.play('card')
        arenaReact('cheer', 3000)
        duelsPlayed++
      }
    } else {
      const s = DUEL_SOUND[e.type]
      if (s) audio.play(s)
      react(e)
    }
    duelView.onEvent(d, e)
  }
  if (d.phase === 'over') {
    live.post({ type: 'idle' })
    duel = null
    duelBots = null
    fx.clear()
  } else if (d.score().join() !== before || events.some(e => e.type === 'phase' || e.type === 'ready')) postDuel(d)
}

function stepDemo(dt: number) {
  demo ??= createDemo(rng, reducedMotion)
  const { events, changed } = demo.step(dt)
  if (changed) {
    drills.reset()
    duelView.reset()
    fx.clear()
  }
  // Silent, and only the good moments: no shaking screen while nobody plays.
  const show = demo.show()
  for (const e of events) {
    if (e.type !== 'hit' && e.type !== 'last') continue
    react(e)
    if (show.kind === 'duel') duelView.onEvent(show.duel, e)
    else if (show.kind === 'drill') drills.onEvent('flick', e)
  }
}

const inQr = (p: Press) =>
  p.source === 'pointer' && p.x >= QR_BOX.x && p.x <= QR_BOX.x + QR_BOX.size && p.y >= QR_BOX.y && p.y <= QR_BOX.y + QR_BOX.size

function update(realDt: number) {
  const steps = clock.tick(realDt)
  if (steps.length === 0) return
  const { presses, arrows, seats, typed } = input.drain()
  if (presses.length || arrows.length || seats.length || typed.length) audio.unlock()
  steps.forEach((dt, i) => {
    let p: Press[] = i === 0 ? presses : []
    const a = i === 0 ? arrows : []
    gameMs += dt
    // In a duel on a touch screen each player has one half.
    const taps = duel ? p.filter(x => x.touch).map((x): Seat => (x.x < PLAY_W / 2 ? 0 : 1)) : []
    if (taps.length) p = p.filter(x => !x.touch)
    const k = i === 0 ? [...seats, ...taps] : []
    // A click, Enter or Space while waiting for a rival means: play alone after all.
    if (duel && duel.phase === 'join' && p.length) {
      duel = null
      duelBots = null
      live.post({ type: 'idle' })
    }
    if (duel) {
      stepDuel(duel, dt, k)
      return
    }
    if (!run) {
      // Opening the duel with a click or a tap is not a choice of side yet.
      if (p.some(x => x.source === 'pointer' && onDuelChoice(x))) startDuel(null)
      else if (p.length || autoplay) startRun()
      else if (k.length || autoDuel) {
        startDuel(k[0] ?? 0)
        if (duel && k.length > 1) stepDuel(duel, 0, k.slice(1))
      }
      else stepDemo(dt)
      return
    }
    if (run.phase === 'card' && p.some(inQr)) {
      // Not with a tap left over from the last drill, and not before the run is stored (or 2 s have passed).
      if (isPhone() && run.phaseMs >= CARD_GUARD_MS) {
        const to = `card.html#${encodeCard(run.result()!)}`
        void Promise.race([saving, new Promise(r => setTimeout(r, 2000))]).then(() => location.assign(to))
      }
      p = p.filter(x => !inQr(x))
    }
    const all = runBot ? [...p, ...autoPresses(run, runBot, gameMs)] : p
    const drill = run.drill
    const events = run.step(dt, all, a, i === 0 ? typed : [])
    handle(events, drill)
    if (run.phase === 'score' && !stamped && run.phaseMs >= STAMP_MS) {
      stamped = true
      audio.play('last')
      if (run.lastScore()!.grade !== 'ROOKIE') arenaReact('cheer', 1100)
    }
    for (const e of events) {
      if (e.type === 'phase' && e.phase === 'rule') {
        const tagStr = run.tag.letters.join('')
        if (run.drillIndex === 0) {
          live.post({ type: 'run-start', tag: tagStr })
        }
        if (run.drill) {
          live.post({ type: 'drill', tag: tagStr, drill: run.drill })
        }
      }
    }
    if (events.some(e => e.type === 'phase' && e.phase === 'card')) {
      const r = run.result()!
      saving = saveRun(r)
      try {
        cardQr = qrCanvas(cardUrl(r))
      } catch (err) {
        cardQr = null
        fail('card QR code', err)
      }
    }
    if (run.phase === 'over' || run.phase === 'abandoned') {
      live.post({ type: 'idle' })
      run = null
      runBot = null
      fx.clear()
    }
  })
  fx.update(steps.reduce((x, y) => x + y, 0))
}

function drawDrill(r: Run) {
  const d = r.current()!
  if (d.name === 'reaction') {
    const v = d.view() as ReactionView
    drills.reaction(ctx, v, d.metrics() as ReactionMetrics, gameMs)
    drawHud(ctx, r, v.remainingMs, d.durationMs, '')
  } else if (d.name === 'flick') {
    const v = d.view() as FlickView
    drills.flick(ctx, v, d.metrics() as FlickMetrics, r === run ? input.pointer() : { x: -100, y: -100 }, gameMs)
    drawHud(ctx, r, v.remainingMs, d.durationMs, '')
  } else {
    const v = d.view() as LastHitView
    drills.lasthit(ctx, v, d.metrics() as LastHitMetrics, gameMs)
    drawHud(ctx, r, v.remainingMs, d.durationMs, '')
  }
}

function draw() {
  const { s, ox, oy, dpr } = view
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const sh = fx.offset()
  ctx.setTransform(s * dpr, 0, 0, s * dpr, (ox + sh.x * s) * dpr, (oy + sh.y * s) * dpr)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, PLAY_W, PLAY_H)
  ctx.clip()
  arenaLook(gaze())
  drawArena(ctx, gameMs, reducedMotion, duel !== null || run !== null)
  if (duel) duelView.draw(ctx, duel, gameMs)
  else if (!run) {
    const show = demo?.show() ?? { kind: 'title' }
    if (show.kind !== 'title') {
      drawDemoFrame(ctx, () => {
        drawArena(ctx, gameMs, reducedMotion, true)
        if (show.kind === 'duel') duelView.draw(ctx, show.duel, gameMs)
        else drawDrill(show.run)
        fx.draw(ctx)
      })
    }
    drawAttract(ctx, gameMs, show.kind === 'title')
  } else {
    switch (run.phase) {
      case 'tag': drawTag(ctx, run, gameMs); break
      case 'rule': drawRule(ctx, run, reducedMotion); break
      case 'score': drawScore(ctx, run.lastScore()!, run.phaseMs, reducedMotion); break
      case 'drill': drawDrill(run); break
      case 'card': drawCard(ctx, run.result()!, run.phaseMs, cardLine.text(), cardQr, reducedMotion); break
    }
  }
  if (duel || run) fx.draw(ctx)
  const idle = (duel ?? run)?.idleLeft() ?? null
  if (idle !== null) drawIdleWarning(ctx, idle, duel ? (TOUCH ? 'TAP' : 'PRESS A OR L') : say('CLICK'))
  ctx.restore()
  announce()
}

/** The canvas says nothing to a screen reader: this line repeats each new screen in words. */
const status = document.getElementById('status')!
let announced = ''
function announce() {
  const key = duel ? `duel-${duel.phase}-${duel.stage}` : run ? `${run.phase}-${run.drillIndex}` : 'attract'
  if (key === announced) return
  announced = key
  if (duel) {
    const w = duel.winner()
    status.textContent = duel.phase === 'result' ? `${w === null ? 'Level' : w === 0 ? 'Blue wins' : 'Gold wins'}, ${duel.score().join(' to ')}.` : `Duel: ${duel.phase}. Blue is the A key, gold is the L key.`
  }
  else if (!run) status.textContent = 'Scout Combine. Press Enter to play alone, or A and L for two players.'
  else if (run.phase === 'tag') status.textContent = 'Type three letters, then press Enter.'
  else if (run.phase === 'rule') status.textContent = `Drill ${run.drillIndex + 1} of 3. ${DRILL_RULE[DRILL_ORDER[run.drillIndex]].toLowerCase()}.`
  else if (run.phase === 'score') status.textContent = `Time. Your score: ${run.lastScore()!.score} out of 100, ${run.lastScore()!.grade.toLowerCase()}.`
  else if (run.phase === 'card') {
    const r = run.result()!
    status.textContent = `Your report: ${r.role}, overall ${r.scores.overall} out of 100. Reaction ${r.scores.reaction}, flick ${r.scores.flick}, last hit ${r.scores.lastHit}.`
  }
}

const quality = createQuality(() => {
  arenaLite()
  // Glows are the slowest thing to draw without a graphics card: from here on this canvas ignores them.
  Object.defineProperty(ctx, 'shadowBlur', { get: () => 0, set() {} })
})

// Read-only hook for end-to-end tests and the soak test.
;(window as unknown as { __scout: object }).__scout = {
  phase: () => (duel ? `duel-${duel.phase}` : run ? run.phase : 'attract'),
  duels: () => duelsPlayed,
  duelScore: () => duel?.score() ?? null,
  drill: () => run?.drill ?? null,
  runs: () => savedRuns,
  lite: quality.lite,
}

// The loop sleeps while the tab is hidden and while the operator menu is open: no game time passes.
let hidden = document.hidden
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden
  last = performance.now()
})

function frame(now: number) {
  if (!hidden) quality.frame(now - last)
  if (!hidden && !operator.isOpen()) update(now - last)
  else input.drain()
  last = now
  draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(t => {
  last = t
  frame(t)
})
