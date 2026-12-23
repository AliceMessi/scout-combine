import { TOUCH } from '../words'
import { drawHealth, drawRobot } from './drills'
import { C, panel, roundRect, text } from './theme'

export type ExampleKind = 'reaction' | 'flick' | 'lasthit'
const LOOP_MS = 2600
const BOX = { x: 520, y: 316, w: 560, h: 270 }
const span = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)))

/** Mouse arrow, or a fingertip on a touch screen, with a ring when it presses. */
function pointer(ctx: CanvasRenderingContext2D, x: number, y: number, sinceClick: number) {
  if (sinceClick >= 0 && sinceClick < 320) {
    ctx.strokeStyle = C.gold
    ctx.globalAlpha = 1 - sinceClick / 320
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(x, y, 14 + sinceClick / 7, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = C.white
  ctx.strokeStyle = C.bg
  ctx.lineWidth = 3
  ctx.beginPath()
  if (TOUCH) ctx.arc(x, y, 16, 0, Math.PI * 2)
  else for (const [a, b] of [[0, 0], [0, 40], [10, 31], [18, 47], [25, 43], [18, 28], [31, 28]]) ctx.lineTo(x + a, y + b)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

function key(ctx: CanvasRenderingContext2D, label: string, color: string, x: number, y: number, down: boolean) {
  roundRect(ctx, x - 34, y - 34 + (down ? 6 : 0), 68, 68, 14)
  ctx.fillStyle = down ? color : C.panel
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = color
  ctx.stroke()
  text(ctx, label, x, y + 2 + (down ? 6 : 0), 40, down ? C.bg : C.white, { weight: 900 })
}

/** Shows the right move once every 2.6 s. `duel`: the left player's key does it. */
export function drawExample(ctx: CanvasRenderingContext2D, kind: ExampleKind, ms: number, duel: string | null = null) {
  const t = ms % LOOP_MS
  const cx = BOX.x + BOX.w / 2, cy = BOX.y + BOX.h / 2
  panel(ctx, BOX.x, BOX.y, BOX.w, BOX.h)
  ctx.save()
  roundRect(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 22)
  ctx.clip()
  if (kind === 'reaction') {
    const on = t >= 1100, click = 1350
    ctx.beginPath()
    if (on) for (const [a, b] of [[0, -92], [92, 0], [0, 92], [-92, 0]]) ctx.lineTo(cx + a, cy + b)
    else ctx.arc(cx, cy, 80, 0, Math.PI * 2)
    ctx.closePath()
    ctx.fillStyle = on ? C.green : 'rgba(79,195,247,0.14)'
    ctx.fill()
    if (!on) {
      ctx.lineWidth = 5
      ctx.strokeStyle = C.cyanDim
      ctx.stroke()
    }
    text(ctx, on ? 'NOW!' : 'WAIT…', cx, cy, on ? 44 : 32, on ? C.bg : C.dim, { weight: 900 })
    if (t >= click) {
      text(ctx, 'YOUR TIME', cx + 185, cy - 36, 20, C.white, { weight: 700, spacing: 1 })
      text(ctx, '250 ms', cx + 185, cy, 40, C.gold, { weight: 900 })
    }
    if (duel) key(ctx, duel, C.cyan, cx - 190, cy, t >= click && t < click + 260)
    else pointer(ctx, cx - 170, cy + 10, t - click)
  } else if (kind === 'flick') {
    const spots = [[-170, 40], [30, -62], [185, 36], [-170, 40]]
    const leg = LOOP_MS / 3
    const i = Math.min(2, Math.floor(t / leg))
    const m = span(t - i * leg, 120, 560)
    const e = m * m * (3 - 2 * m)
    const [a, b] = [spots[i], spots[i + 1]]
    const [x, y] = [cx + b[0], cy + b[1]]
    const hit = t - i * leg - 620
    if (hit < 0) for (const [k, col] of [[1, C.cyan], [0.66, C.white], [0.33, C.cyan]] as const) {
      ctx.beginPath()
      ctx.arc(x, y, 38 * k, 0, Math.PI * 2)
      ctx.fillStyle = col
      ctx.fill()
    }
    pointer(ctx, cx + a[0] + (b[0] - a[0]) * e, cy + a[1] + (b[1] - a[1]) * e, hit)
  } else {
    // Three hits bring the bar under the line; the shot leaves before the third one.
    const click = 880, lands = 1230
    const hp = t < 380 ? 100 : t < 760 ? 76 : t < 1140 ? 52 : 28
    ctx.save()
    ctx.translate(cx + 30, BOX.y - 128)
    ctx.scale(0.58, 0.58)
    if (t < lands) {
      drawRobot(ctx, 0, 600, ms, [380, 760, 1140].some(h => t >= h && t < h + 90))
      drawHealth(ctx, 0, hp, 30, hp < 100 ? 24 : 0)
    }
    ctx.restore()
    if (t >= click && t < lands) {
      ctx.fillStyle = C.gold
      ctx.beginPath()
      ctx.arc(cx - 165 + 160 * span(t, click, lands), cy + 82, 10, 0, Math.PI * 2)
      ctx.fill()
    }
    if (t >= lands) text(ctx, duel ? '+1' : 'LAST HIT', cx + 30, cy, 56, C.gold, { weight: 900, glow: C.gold })
    if (duel) key(ctx, duel, C.cyan, cx - 215, cy + 76, t >= click && t < click + 260)
    else pointer(ctx, cx - 225, cy + 56, t - click)
  }
  ctx.restore()
}
/** The moment worth freezing for people who ask for less motion. */
export const EXAMPLE_STILL = { reaction: 1400, flick: 640, lasthit: 900 } as const
