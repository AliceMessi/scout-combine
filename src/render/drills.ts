import type { FlickMetrics, FlickView } from '../drills/flick'
import type { RobotKind } from '../drills/robots'
import { WINDUP_MS, type LastHitMetrics, type LastHitView } from '../drills/lasthit'
import type { ReactionMetrics, ReactionView } from '../drills/reaction'
import type { DrillEvent, DrillName } from '../drills/types'
import type { Fx } from './fx'
import { say } from '../words'
import { shadow } from './arena'
import { C, panel, roundRect, text } from './theme'

const TURRET = { x: 250, y: 610 }
const UNIT = { x: 1060, y: 610 }
const BAR = { x: 1060 - 240, y: 330, w: 480, h: 46 }
/** Pop-up words sit above the health bar, never on it. */
export const FLOAT_Y = 210
const ALLIES = [{ x: 520, y: 470 }, { x: 600, y: 560 }, { x: 520, y: 650 }]
let allyShot = 0
let ally = 0

export interface DrillRenderer {
  reaction(ctx: CanvasRenderingContext2D, v: ReactionView, m: ReactionMetrics, tMs: number): void
  flick(ctx: CanvasRenderingContext2D, v: FlickView, m: FlickMetrics, pointer: { x: number; y: number }, tMs: number): void
  lasthit(ctx: CanvasRenderingContext2D, v: LastHitView, m: LastHitMetrics, tMs: number): void
  onEvent(drill: DrillName, e: DrillEvent): void
  reset(): void
}

export function createDrillRenderer(fx: Fx): DrillRenderer {
  let targetBorn = 0
  let lastTargetKey = ''
  let prevHp = 100
  let prevUnit = -1
  let flash = 0 // ms of hit flash left on the unit
  let now = 0
  let streak = 0 // targets hit in a row
  const trail = Array.from({ length: 12 }, () => ({ x: -100, y: -100 }))

  return {
    reset() {
      lastTargetKey = ''
      prevHp = 100
      prevUnit = -1
      flash = 0
      streak = 0
      for (const p of trail) p.x = p.y = -100
    },

    reaction(ctx, v, m, t) {
      now = t
      const cx = 800, cy = 470
      if (v.phase === 'signal') {
        ctx.save()
        ctx.shadowColor = C.green
        ctx.shadowBlur = 60
        ctx.fillStyle = C.green
        ctx.beginPath()
        ctx.moveTo(cx, cy - 190); ctx.lineTo(cx + 190, cy); ctx.lineTo(cx, cy + 190); ctx.lineTo(cx - 190, cy)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
        text(ctx, 'NOW!', cx, cy + 4, 96, C.bg, { weight: 900 })
      } else {
        ctx.beginPath()
        ctx.arc(cx, cy, 170, 0, Math.PI * 2)
        ctx.fillStyle = v.phase === 'feedback' && v.tooEarly ? 'rgba(255,159,67,0.25)' : 'rgba(79,195,247,0.12)'
        ctx.fill()
        ctx.lineWidth = 8
        ctx.strokeStyle = v.phase === 'feedback' && v.tooEarly ? C.orange : C.cyanDim
        ctx.stroke()
        if (v.phase === 'feedback') {
          if (v.tooEarly) text(ctx, 'TOO EARLY', cx, cy, 56, C.orange, { weight: 900 })
          else if (v.lastMs !== null) {
            text(ctx, `${Math.round(v.lastMs)} ms`, cx, cy - 18, v.lastMs >= 1000 ? 66 : 84, C.white, { weight: 900 })
            text(ctx, grade(v.lastMs), cx, cy + 52, 32, C.gold, { weight: 800, spacing: 4 })
          }
        } else {
          text(ctx, 'WAIT…', cx, cy - 14, 64, C.dim, { weight: 800, spacing: 6 })
          text(ctx, say('CLICK ON GREEN'), cx, cy + 50, 28, C.dim, { weight: 800, spacing: 1 })
        }
      }
      const best = m.medianMs === null ? '—' : `${Math.round(m.medianMs)} ms`
      text(ctx, `TRIES ${m.trials}   ·   TYPICAL ${best}   ·   TOO EARLY ${m.falseStarts}`, 800, 800, 28, '#c3d0ee', { weight: 700, spacing: 2 })
    },

    flick(ctx, v, m, p, t) {
      now = t
      const key = `${v.target.x.toFixed(1)},${v.target.y.toFixed(1)}`
      if (key !== lastTargetKey) {
        lastTargetKey = key
        targetBorn = t
      }
      // It fades in at its real size: what you see is what you can hit.
      const r = v.target.r
      ctx.save()
      ctx.globalAlpha *= 0.35 + 0.65 * Math.min(1, (t - targetBorn) / 120)
      ctx.shadowColor = C.cyan
      ctx.shadowBlur = 30
      for (const [k, col] of [[1, C.cyan], [0.66, C.white], [0.33, C.cyan]] as const) {
        ctx.beginPath()
        ctx.arc(v.target.x, v.target.y, r * k, 0, Math.PI * 2)
        ctx.fillStyle = col
        ctx.fill()
      }
      ctx.restore()
      // where the pointer has just been, fading out
      const tail = trail.pop()!
      tail.x = p.x
      tail.y = p.y
      trail.unshift(tail)
      ctx.strokeStyle = C.gold
      ctx.lineCap = 'round'
      for (let i = 1; i < trail.length; i++) {
        if (trail[i].x < 0 || trail[i - 1].x < 0) break
        ctx.globalAlpha = 0.5 * (1 - i / trail.length)
        ctx.lineWidth = 12 * (1 - i / trail.length)
        ctx.beginPath()
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y)
        ctx.lineTo(trail[i].x, trail[i].y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.lineCap = 'butt'
      // ten hits in a row close the ring
      if (streak > 0 && p.x >= 0) {
        ctx.strokeStyle = streak >= 10 ? C.gold : C.white
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(p.x, p.y, 34, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(10, streak)) / 10)
        ctx.stroke()
      }
      // reticle
      ctx.strokeStyle = C.white
      ctx.lineWidth = 3
      ctx.beginPath()
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(p.x + dx * 8, p.y + dy * 8)
        ctx.lineTo(p.x + dx * 22, p.y + dy * 22)
      }
      ctx.stroke()
      const shots = m.hits + m.misses
      const acc = shots ? Math.round((100 * m.hits) / shots) : 100
      text(ctx, `HITS ${m.hits}   ·   ACCURACY ${acc}%`, 800, 860, 28, '#c3d0ee', { weight: 700, spacing: 2 })
    },

    lasthit(ctx, v, m, t) {
      const dt = t - now
      now = t
      flash = Math.max(0, flash - dt)
      if (v.unitId !== prevUnit) {
        prevUnit = v.unitId
        prevHp = v.hp
      }
      if (v.hp < prevHp - 0.01 && v.hp > 0) {
        fx.burst(UNIT.x + (Math.random() - 0.5) * 80, UNIT.y - 60, C.cyan, 6, 260)
        flash = 90
        allyShot = 110
        ally = (ally + 1) % ALLIES.length
      }
      allyShot = Math.max(0, allyShot - dt)
      prevHp = v.hp
      shadow(ctx, TURRET.x + 10, 688, 100)
      if (v.hp > 0) shadow(ctx, UNIT.x, 672, v.kind === 'heavy' ? 170 : 105)
      // turret (the player)
      ctx.fillStyle = C.gold
      hexagon(ctx, TURRET.x, TURRET.y, 70)
      ctx.fillRect(TURRET.x + 40, TURRET.y - 16, 90, 32)
      text(ctx, 'YOU', TURRET.x, TURRET.y + 122, 30, C.gold, { weight: 800, spacing: 4 })
      // allied drones: they wear the unit down in a steady rhythm
      ALLIES.forEach((a, i) => {
        const hover = Math.sin(t / 240 + i * 2) * 8
        ctx.fillStyle = C.cyan
        ctx.beginPath()
        ctx.arc(a.x, a.y + hover, 22, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = C.bg
        ctx.beginPath()
        ctx.arc(a.x + 6, a.y + hover, 8, 0, Math.PI * 2)
        ctx.fill()
        if (allyShot > 0 && i === ally && v.hp > 0) {
          ctx.strokeStyle = C.cyan
          ctx.globalAlpha = allyShot / 110
          ctx.lineWidth = 5
          ctx.beginPath()
          ctx.moveTo(a.x + 22, a.y + hover)
          ctx.lineTo(UNIT.x - 60, UNIT.y - 60)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      })
      // unit
      if (v.hp > 0) {
        const enter = Math.min(1, v.unitAgeMs / 260)
        drawRobot(ctx, UNIT.x + (1 - enter) * 500, UNIT.y, t, flash > 0, v.kind)
        drawHealth(ctx, UNIT.x, v.hp, v.markHp, prevHp < 100 ? v.chunk : 0)
        const mx = BAR.x + (BAR.w * v.markHp) / 100
        text(ctx, say('CLICK JUST BEFORE THE BAR GETS HERE'), mx, BAR.y - 44, 26, C.white, { weight: 700, align: 'left' })
      }
      // shot in flight
      if (v.shotInFlightMs !== null) {
        const k = 1 - v.shotInFlightMs / WINDUP_MS
        const x = TURRET.x + 130 + (UNIT.x - 90 - TURRET.x - 130) * k
        ctx.save()
        ctx.shadowColor = C.gold
        ctx.shadowBlur = 24
        ctx.fillStyle = C.gold
        ctx.beginPath()
        ctx.arc(x, TURRET.y, 16, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      if (v.spent && v.shotInFlightMs === null && v.hp > 0) text(ctx, 'WAIT FOR THE NEXT ONE', TURRET.x, TURRET.y - 110, 26, C.orange, { weight: 800 })
      text(ctx, `LAST HITS ${m.lastHits}   ·   MISSED ${m.missed}   ·   TOO EARLY ${m.early}`, 800, 820, 28, '#c3d0ee', { weight: 700, spacing: 2 })
    },

    onEvent(drill, e) {
      if (drill === 'flick') {
        if (e.type === 'hit') {
          streak++
          if (streak % 10 === 0) fx.float(`${streak} IN A ROW`, 800, 250, C.gold, 54)
          fx.burst(e.x as number, e.y as number, C.cyan, 22)
          fx.ring(e.x as number, e.y as number, C.white, e.r as number)
        } else if (e.type === 'miss') {
          streak = 0
          fx.float('×', e.x as number, e.y as number, C.red, 40)
          fx.shake(5)
        }
      } else if (drill === 'reaction') {
        if (e.type === 'hit') fx.burst(800, 470, C.green, 30, 520)
        else if (e.type === 'early') fx.shake(10)
      } else if (drill === 'lasthit') {
        if (e.type === 'last') {
          fx.burst(UNIT.x, UNIT.y - 60, C.gold, 40, 560)
          fx.float('LAST HIT', UNIT.x, FLOAT_Y, C.gold, 54)
        } else if (e.type === 'missed') {
          fx.burst(UNIT.x, UNIT.y - 60, C.red, 24)
          fx.float('MISSED', UNIT.x, FLOAT_Y, C.red, 48)
        } else if (e.type === 'early') {
          fx.float('TOO EARLY', UNIT.x, FLOAT_Y, C.orange, 44)
          fx.shake(6)
        }
      }
    },
  }
}

function grade(ms: number) {
  return ms <= 200 ? 'LIGHTNING' : ms <= 250 ? 'SHARP' : ms <= 300 ? 'GOOD' : 'KEEP GOING'
}

function hexagon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos((i * Math.PI) / 3) * r, y + Math.sin((i * Math.PI) / 3) * r)
  ctx.closePath()
  ctx.fill()
}

/** The shape tells how hard the allies hit it: small and thin = big drops, wide and plated = many small ones. */
const SHAPE = {
  scout: { w: 104, top: 128, h: 130, r: 44, eye: 24, foot: 26, body: '#3f7f8f', dark: '#23505c' },
  standard: { w: 170, top: 150, h: 190, r: 50, eye: 28, foot: 50, body: '#4b5fa3', dark: '#2d3c6e' },
  heavy: { w: 280, top: 176, h: 216, r: 34, eye: 24, foot: 84, body: '#75569f', dark: '#463061' },
} as const

/** The practice robot, feet about 60 below `y`. Shared by the solo drill, the duel and the examples. */
export function drawRobot(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, flash: boolean, kind: RobotKind = 'standard') {
  const s = SHAPE[kind]
  const bob = Math.sin(t / (kind === 'heavy' ? 320 : kind === 'scout' ? 110 : 180)) * (kind === 'heavy' ? 4 : 6)
  const body = flash ? C.white : s.body
  const top = y - s.top + bob
  ctx.fillStyle = s.dark
  for (const side of [-1, 1]) {
    if (kind === 'scout') {
      // long thin legs
      ctx.fillRect(x + side * 26 - 5, y - 10, 10, 56)
      roundRect(ctx, x + side * 26 - s.foot / 2 + side * 4, y + 44, s.foot, 18, 8)
    } else roundRect(ctx, x + side * (s.w / 2 - s.foot / 2 - 15) - s.foot / 2, y + 22, s.foot, 40, 14)
    ctx.fill()
  }
  // antennas: one, or two short ones on the heavy robot
  ctx.strokeStyle = body
  ctx.lineWidth = 6
  for (const [ax, lean, len] of kind === 'heavy' ? [[-60, -10, 26], [60, 10, 26]] : [[0, 18, kind === 'scout' ? 56 : 40]]) {
    ctx.beginPath()
    ctx.moveTo(x + ax, top + 4)
    ctx.lineTo(x + ax + lean, top - len)
    ctx.stroke()
    ctx.fillStyle = C.red
    ctx.beginPath()
    ctx.arc(x + ax + lean, top - len - 4, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  roundRect(ctx, x - s.w / 2, top, s.w, s.h, s.r)
  ctx.fillStyle = body
  ctx.fill()
  if (kind === 'heavy') {
    // shoulder plates and rivets
    for (const side of [-1, 1]) {
      roundRect(ctx, x + side * 138 - 42, top + 18, 84, 104, 20)
      ctx.fillStyle = flash ? C.white : '#9a7cc4'
      ctx.fill()
      ctx.fillStyle = s.dark
      for (const ry of [44, 96]) {
        ctx.beginPath()
        ctx.arc(x + side * 138, top + ry, 7, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  for (const ex of kind === 'heavy' ? [-44, 34] : [kind === 'scout' ? -10 : -16]) {
    const ey = top + (kind === 'scout' ? 52 : 75)
    ctx.save()
    ctx.shadowColor = C.red
    ctx.shadowBlur = 20
    ctx.beginPath()
    ctx.arc(x + ex, ey, s.eye, 0, Math.PI * 2)
    ctx.fillStyle = C.red
    ctx.fill()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(x + ex - 8, ey, 9, 0, Math.PI * 2)
    ctx.fillStyle = C.white
    ctx.fill()
  }
}

/** Health bar centred on `cx`, with the line under which a shot is a last hit. */
export function drawHealth(ctx: CanvasRenderingContext2D, cx: number, hp: number, markHp: number, chunk = 0) {
  const x0 = cx - BAR.w / 2
  // health bar
  panel(ctx, x0 - 8, BAR.y - 8, BAR.w + 16, BAR.h + 16)
  const k = hp / 100
  ctx.fillStyle = hp <= markHp ? C.white : C.green // white: shoot now. Gold and blue are the players.
  roundRect(ctx, x0, BAR.y, BAR.w * k, BAR.h, 10)
  ctx.fill()
  // After the first hit the bar shows the next ones as steps: read them to see which one crosses the line.
  if (chunk) {
    ctx.fillStyle = C.bg
    for (let h = hp - chunk; h > 0; h -= chunk) ctx.fillRect(x0 + (BAR.w * h) / 100 - 2, BAR.y, 4, BAR.h)
  }
  const mx = x0 + (BAR.w * markHp) / 100
  ctx.fillStyle = C.white
  ctx.fillRect(mx - 3, BAR.y - 22, 6, BAR.h + 44)
}
