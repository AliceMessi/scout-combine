import type { DrillEvent } from '../drills/types'
import { WINDUP_MS } from '../drills/lasthit'
import { DUEL_RULE_MS, RESULT_GUARD_MS, RESULT_MS, JOIN_MS, type Duel } from '../duel/duel'
import type { QuickDrawView } from '../duel/quickdraw'
import { STEAL_MS, type StealView } from '../duel/steal'
import { other, SEAT_KEY, SEAT_NAME, type Seat } from '../duel/types'
import { say, TOUCH } from '../words'
import { scrim, shadow } from './arena'
import { drawHealth, drawRobot, FLOAT_Y } from './drills'
import { drawExample, EXAMPLE_STILL } from './example'
import type { Fx } from './fx'
import { C, panel, roundRect, text } from './theme'

const SEAT_COLOR = [C.cyan, C.gold] as const
const SEAT_X = [250, 1350] as const
const UNIT = { x: 800, y: 610 }
const GUN_Y = 610
const DRONES = [{ x: 470, y: 400 }, { x: 1130, y: 400 }]
const SEATS: Seat[] = [0, 1]

const RULE = {
  quickdraw: ['QUICK DRAW', 'PRESS WHEN IT TURNS GREEN', 'TOO EARLY? THE OTHER PLAYER SCORES'],
  steal: ['STEAL', 'PRESS JUST BEFORE THE BAR REACHES THE LINE', 'THE SHOT TAKES A MOMENT TO LAND  ·  ONE SHOT EACH PER ROBOT'],
  sudden: ['SUDDEN DEATH', 'THE NEXT POINT WINS', 'PRESS WHEN IT TURNS GREEN'],
} as const
const GAME = { quickdraw: 'GAME 1 OF 2', steal: 'GAME 2 OF 2', sudden: 'ALL LEVEL' } as const
/** What is printed on each player's button: the key, or the side number where there are no keys. */
const LABEL = TOUCH ? ['1', '2'] : SEAT_KEY
const press = (s: Seat) => (TOUCH ? 'TAP THIS SIDE' : `PRESS ${SEAT_KEY[s]}`)

export function createDuelRenderer(fx: Fx, calm = false) {
  let prevHp = 100
  let prevUnit = -1
  let flash = 0
  let droneShot = 0
  let drone = 0
  let last = 0

  function keycap(ctx: CanvasRenderingContext2D, seat: Seat, x: number, y: number, lit: boolean, size = 150) {
    ctx.save()
    if (lit) {
      ctx.shadowColor = SEAT_COLOR[seat]
      ctx.shadowBlur = 40
    }
    roundRect(ctx, x - size / 2, y - size / 2, size, size, size * 0.2)
    ctx.fillStyle = lit ? SEAT_COLOR[seat] : C.panel
    ctx.fill()
    ctx.restore()
    ctx.lineWidth = 6
    ctx.strokeStyle = SEAT_COLOR[seat]
    ctx.stroke()
    text(ctx, LABEL[seat], x, y + size * 0.03, size * 0.6, lit ? C.bg : C.white, { weight: 900 })
  }

  function scoreline(ctx: CanvasRenderingContext2D, d: Duel) {
    const s = d.score()
    text(ctx, SEAT_NAME[0], 40, 50, 34, SEAT_COLOR[0], { align: 'left', weight: 900, spacing: 4 })
    text(ctx, `${s[0]}`, 200, 54, 76, C.white, { align: 'left', weight: 900 })
    text(ctx, SEAT_NAME[1], 1560, 50, 34, SEAT_COLOR[1], { align: 'right', weight: 900, spacing: 4 })
    text(ctx, `${s[1]}`, 1400, 54, 76, C.white, { align: 'right', weight: 900 })
  }

  function join(ctx: CanvasRenderingContext2D, d: Duel, t: number) {
    const ready = d.ready()
    scrim(ctx, 0.6)
    text(ctx, 'DUEL', 800, 190, 150, C.white, { weight: 900, glow: C.cyan, spacing: 14 })
    text(ctx, TOUCH ? 'ONE SIDE OF THE SCREEN EACH  ·  ONE MINUTE' : 'ONE KEY EACH  ·  ONE MINUTE', 800, 300, 34, C.white, { weight: 700, spacing: 4 })
    for (const s of SEATS) {
      const x = s === 0 ? 500 : 1100
      panel(ctx, x - 220, 370, 440, 380, SEAT_COLOR[s])
      text(ctx, SEAT_NAME[s], x, 430, 50, SEAT_COLOR[s], { weight: 900, spacing: 6 })
      keycap(ctx, s, x, 560, ready[s])
      const pulse = 0.85 + 0.15 * Math.sin(t / 200)
      text(ctx, ready[s] ? 'READY' : press(s), x, 695, 40, ready[s] ? C.green : C.white, { weight: 900, alpha: ready[s] ? 1 : pulse })
    }
    text(ctx, `${TOUCH ? 'BACK IN' : 'CLICK OR ENTER TO PLAY ALONE  ·'}  ${Math.max(0, Math.ceil((JOIN_MS - d.phaseMs) / 1000))}`, 800, 825, 26, C.dim, { weight: 700, spacing: 3 })
  }

  function rule(ctx: CanvasRenderingContext2D, d: Duel) {
    const [title, line, note] = RULE[d.stage]
    const ease = 1 - Math.pow(1 - Math.min(1, d.phaseMs / 260), 3)
    scrim(ctx, 0.7)
    text(ctx, GAME[d.stage], 800, 130, 40, C.cyan, { weight: 800, spacing: 8 })
    text(ctx, title, 800, 230, 118 * (0.8 + 0.2 * ease), C.white, { weight: 900, glow: C.cyan, spacing: 6 })
    text(ctx, say(line), 800, 646, 54, C.gold, { weight: 900 })
    text(ctx, say(note), 800, 710, 30, C.white, { weight: 700, spacing: 2 })
    const kind = d.stage === 'steal' ? 'lasthit' : 'reaction'
    drawExample(ctx, kind, calm ? EXAMPLE_STILL[kind] : d.phaseMs, LABEL[0])
    for (const s of SEATS) keycap(ctx, s, s === 0 ? 390 : 1210, 450, true, 130)
    const k = Math.min(1, d.phaseMs / DUEL_RULE_MS)
    roundRect(ctx, 500, 770, 600, 14, 7)
    ctx.fillStyle = 'rgba(79,195,247,0.2)'
    ctx.fill()
    roundRect(ctx, 500, 770, 600 * k, 14, 7)
    ctx.fillStyle = C.cyan
    ctx.fill()
  }

  function quickdraw(ctx: CanvasRenderingContext2D, v: QuickDrawView, sudden: boolean) {
    const cx = 800, cy = 470
    if (v.phase === 'feedback' && v.winner !== null) {
      // The winner's half lights up, so the crowd sees it from the back.
      ctx.save()
      ctx.globalAlpha = 0.22
      ctx.fillStyle = SEAT_COLOR[v.winner]
      ctx.fillRect(v.winner === 0 ? 0 : 800, 0, 800, 900)
      ctx.restore()
    }
    for (const s of SEATS) keycap(ctx, s, SEAT_X[s], cy, v.phase === 'feedback' && v.winner === s, 170)
    if (v.phase === 'signal') {
      ctx.save()
      ctx.shadowColor = C.green
      ctx.shadowBlur = 60
      ctx.fillStyle = C.green
      ctx.beginPath()
      ctx.moveTo(cx, cy - 210); ctx.lineTo(cx + 210, cy); ctx.lineTo(cx, cy + 210); ctx.lineTo(cx - 210, cy)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      text(ctx, 'NOW!', cx, cy + 4, 104, C.bg, { weight: 900 })
    } else {
      ctx.beginPath()
      ctx.arc(cx, cy, 190, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(79,195,247,0.12)'
      ctx.fill()
      ctx.lineWidth = 8
      ctx.strokeStyle = v.phase === 'feedback' && v.winner !== null ? SEAT_COLOR[v.winner] : C.cyanDim
      ctx.stroke()
      if (v.phase === 'wait') text(ctx, 'WAIT…', cx, cy, 64, C.dim, { weight: 800, spacing: 6 })
      else if (v.winner === null) text(ctx, v.early ? 'BOTH TOO EARLY' : 'NOBODY', cx, cy, v.early ? 38 : 60, v.early ? C.orange : C.dim, { weight: 900 })
      else {
        text(ctx, SEAT_NAME[v.winner], cx, cy - 22, 80, SEAT_COLOR[v.winner], { weight: 900, spacing: 4 })
        text(ctx, v.early ? `${SEAT_NAME[other(v.winner)]} TOO EARLY` : `${Math.round(v.ms ?? 0)} ms`, cx, cy + 50, v.early ? 28 : 42, v.early ? C.orange : C.white, { weight: 800 })
      }
    }
    if (v.phase === 'feedback' && v.winner !== null && !v.early) ruler(ctx, v)
    text(ctx, sudden ? 'NEXT POINT WINS' : `ROUND ${v.round} / ${v.rounds}`, 800, 52, 34, C.white, { weight: 800, spacing: 4 })
  }

  /** Both reaction times on one 0-500 ms ruler, so a close round looks close. */
  function ruler(ctx: CanvasRenderingContext2D, v: QuickDrawView) {
    const x0 = 420, w = 760, y = 790
    panel(ctx, x0 - 60, y - 92, w + 120, 150)
    ctx.strokeStyle = C.dim
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y)
    for (let i = 0; i <= 5; i++) {
      ctx.moveTo(x0 + (w * i) / 5, y - 10); ctx.lineTo(x0 + (w * i) / 5, y + 10)
    }
    ctx.stroke()
    for (const i of [0, 5]) text(ctx, `${i * 100}`, x0 + (w * i) / 5, y + 34, 24, C.dim, { weight: 700 })
    const [a, b] = v.times
    for (const s of SEATS) {
      const ms = v.times[s]
      if (ms === null) continue
      const x = x0 + (w * Math.min(500, ms)) / 500
      ctx.fillStyle = SEAT_COLOR[s]
      ctx.beginPath()
      ctx.moveTo(x, y - 4); ctx.lineTo(x - 15, y - 34); ctx.lineTo(x + 15, y - 34)
      ctx.closePath()
      ctx.fill()
    }
    const won = v.winner!
    const gap = a !== null && b !== null ? Math.round(Math.abs(a - b)) : null
    text(ctx, gap === null ? `${SEAT_NAME[won]}  ${Math.round(v.ms ?? 0)} ms` : `${SEAT_NAME[won]} BY ${gap} ms`, 800, y - 62, 34, SEAT_COLOR[won], { weight: 900, spacing: 2 })
  }

  function steal(ctx: CanvasRenderingContext2D, v: StealView, t: number) {
    const dt = Math.max(0, t - last)
    flash = Math.max(0, flash - dt)
    droneShot = Math.max(0, droneShot - dt)
    if (v.unitId !== prevUnit) {
      prevUnit = v.unitId
      prevHp = v.hp
    }
    if (v.hp < prevHp - 0.01 && v.hp > 0) {
      flash = 90
      droneShot = 110
      drone = 1 - drone
      fx.burst(UNIT.x, UNIT.y - 60, C.white, 6, 260)
    }
    prevHp = v.hp
    for (const s of SEATS) shadow(ctx, SEAT_X[s] + (s === 0 ? 10 : -10), 688, 100)
    if (v.hp > 0) shadow(ctx, UNIT.x, 672, v.kind === 'heavy' ? 170 : 105)
    DRONES.forEach((a, i) => {
      const y = a.y + Math.sin(t / 240 + i * 2) * 8
      ctx.fillStyle = C.dim
      ctx.beginPath()
      ctx.arc(a.x, y, 22, 0, Math.PI * 2)
      ctx.fill()
      if (droneShot > 0 && i === drone && v.hp > 0) {
        ctx.save()
        ctx.globalAlpha = droneShot / 110
        ctx.strokeStyle = C.white
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(a.x, y)
        ctx.lineTo(UNIT.x, UNIT.y - 70)
        ctx.stroke()
        ctx.restore()
      }
    })
    for (const s of SEATS) {
      const x = SEAT_X[s], dir = s === 0 ? 1 : -1
      ctx.fillStyle = SEAT_COLOR[s]
      ctx.beginPath()
      for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos((i * Math.PI) / 3) * 70, GUN_Y + Math.sin((i * Math.PI) / 3) * 70)
      ctx.closePath()
      ctx.fill()
      ctx.fillRect(dir === 1 ? x + 40 : x - 130, GUN_Y - 16, 90, 32)
      text(ctx, LABEL[s], x, GUN_Y + 3, 64, C.bg, { weight: 900 })
      text(ctx, SEAT_NAME[s], x, GUN_Y + 126, 34, SEAT_COLOR[s], { weight: 900, spacing: 4 })
      const me = v.seats[s]
      if (me.spent && me.shotInFlightMs === null && v.hp > 0) text(ctx, 'WAIT FOR THE NEXT ONE', x, GUN_Y - 110, 28, C.orange, { weight: 900 })
      if (me.shotInFlightMs !== null) {
        const k = 1 - me.shotInFlightMs / WINDUP_MS
        const from = x + dir * 130
        ctx.save()
        ctx.shadowColor = SEAT_COLOR[s]
        ctx.shadowBlur = 24
        ctx.fillStyle = SEAT_COLOR[s]
        ctx.beginPath()
        ctx.arc(from + (UNIT.x - dir * 90 - from) * k, GUN_Y, 18, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    if (v.hp > 0) {
      const enter = Math.min(1, v.unitAgeMs / 260)
      drawRobot(ctx, UNIT.x, UNIT.y - (1 - enter) * 400, t, flash > 0, v.kind)
      drawHealth(ctx, UNIT.x, v.hp, v.markHp, v.hp < 100 ? v.chunk : 0)
    }
    const left = Math.ceil(v.remainingMs / 1000)
    ctx.fillStyle = 'rgba(255,255,255,0.15)'
    ctx.fillRect(0, 0, 1600, 8)
    ctx.fillStyle = left <= 5 ? C.orange : C.white
    ctx.fillRect(0, 0, (1600 * v.remainingMs) / STEAL_MS, 8)
    text(ctx, `${left}`, 800, 56, 52, left <= 5 ? C.orange : C.white, { weight: 900 })
    text(ctx, say('PRESS JUST BEFORE THE BAR REACHES THE LINE'), 800, 820, 32, C.white, { weight: 700, spacing: 2 })
  }

  function result(ctx: CanvasRenderingContext2D, d: Duel, t: number) {
    const w = d.winner()
    const s = d.score()
    const streak = d.streak()
    const ready = d.ready()
    if (w !== null) {
      ctx.save()
      ctx.globalAlpha = 0.16
      ctx.fillStyle = SEAT_COLOR[w]
      ctx.fillRect(0, 0, 1600, 900)
      ctx.restore()
    }
    scrim(ctx, 0.6)
    // Level: neutral white, no colour and no glow for either side.
    if (w === null) text(ctx, 'LEVEL', 800, 180, 150, C.white, { weight: 900, spacing: 8 })
    else text(ctx, `${SEAT_NAME[w]} WINS`, 800, 180, 150, SEAT_COLOR[w], { weight: 900, glow: SEAT_COLOR[w], spacing: 8 })
    text(ctx, `${s[0]}`, 725, 380, 200, SEAT_COLOR[0], { align: 'right', weight: 900 })
    text(ctx, '–', 800, 370, 120, C.dim, { weight: 900 })
    text(ctx, `${s[1]}`, 875, 380, 200, SEAT_COLOR[1], { align: 'left', weight: 900 })
    const prompt = w === null ? 'NOBODY TAKES IT — PLAY AGAIN?' : streak && streak.n > 1 ? `${streak.n} WINS IN A ROW — WHO CAN STOP ${SEAT_NAME[w]}?` : 'THE WINNER PLAYS AGAIN — WHO IS NEXT?'
    text(ctx, prompt, 800, 530, 40, C.white, { weight: 800, spacing: 2 })
    if (d.phaseMs < RESULT_GUARD_MS) return
    for (const q of SEATS) {
      const x = q === 0 ? 560 : 1040
      keycap(ctx, q, x, 670, ready[q], 120)
      text(ctx, ready[q] ? 'READY' : press(q), x, 765, 30, ready[q] ? C.green : C.white, { weight: 900, alpha: ready[q] ? 1 : 0.85 + 0.15 * Math.sin(t / 200) })
    }
    text(ctx, `${Math.max(0, Math.ceil((RESULT_MS - d.phaseMs) / 1000))}`, 800, 670, 60, C.dim, { weight: 900 })
  }

  return {
    reset() {
      prevHp = 100
      prevUnit = -1
      flash = droneShot = 0
    },
    onEvent(d: Duel, e: DrillEvent) {
      const seat = e.seat as Seat | null | undefined
      if (d.phase === 'quickdraw' || d.phase === 'sudden') {
        if (e.type === 'hit') fx.burst(SEAT_X[seat!], 470, SEAT_COLOR[seat!], 36, 560)
        else if (e.type === 'early') fx.shake(10)
      } else if (d.phase === 'steal') {
        if (e.type === 'last') {
          fx.burst(UNIT.x, UNIT.y - 60, SEAT_COLOR[seat!], 44, 600)
          fx.float(`${SEAT_NAME[seat!]} +1`, UNIT.x, FLOAT_Y, SEAT_COLOR[seat!], 64)
        } else if (e.type === 'missed') fx.float('NOBODY HIT IT', UNIT.x, FLOAT_Y, C.white, 48)
        else if (e.type === 'early') {
          fx.float('TOO EARLY', SEAT_X[seat!], GUN_Y - 160, C.orange, 40)
          fx.shake(5)
        }
      }
    },
    draw(ctx: CanvasRenderingContext2D, d: Duel, t: number) {
      if (d.phase === 'join') join(ctx, d, t)
      else if (d.phase === 'result') result(ctx, d, t)
      else {
        const q = d.quickdraw()
        const s = d.steal()
        if (d.phase === 'rule') rule(ctx, d)
        else if (q) quickdraw(ctx, q.view(), d.stage === 'sudden')
        else if (s) steal(ctx, s.view(), t)
        scoreline(ctx, d)
      }
      last = t
    },
  }
}
