import { mulberry32 } from '../rng'

/**
 * The hall behind every screen: two stands of scouts with tablets, light beams and a stage.
 * The still parts are painted once per screen size; beams and scouts move.
 */
const VP = { x: 800, y: 330 } // where the floor lines meet
const FLOOR_Y = 470
const LAMPS = [320, 460, 610, 990, 1140, 1280] // clear of the scores and the clock
const SIDE = ['#4fc3f7', '#ffc94d'] as const // left stand, right stand: the two players of a duel

type Scout = { x: number; y: number; k: number; side: 0 | 1; hair: number; phase: number; keen: number }
const rnd = mulberry32(21)
/** Two rows per stand, bigger towards the edges of the screen. */
const SCOUTS: Scout[] = [1, 0].flatMap(row =>
  ([0, 1] as const).flatMap(side =>
    Array.from({ length: 4 }, (_, i): Scout => {
      const d = 58 + i * 104 - i * i * 3 + row * 40
      const k = 1.2 - i * 0.14 - row * 0.14
      return { x: side ? 1600 - d : d, y: (row ? 318 : 458) - i * (row ? 6 : 14), k, side, hair: Math.floor(rnd() * 4), phase: rnd() * 6, keen: rnd() }
    }),
  ),
)

let lookX = 800
let mood: 'cheer' | 'note' = 'note'
let moodAt = -1e9
let moodMs = 1
let now = 0

/** The scouts react: they jump up for a good moment, or look down and write. */
export function arenaReact(kind: 'cheer' | 'note', ms = 700) {
  // A long cheer is not cut short by a small one.
  if (mood === 'cheer' && kind === 'note' && now - moodAt < moodMs * 0.6) return
  mood = kind
  moodAt = now
  moodMs = ms
}
/** Where the scouts look (logical x). */
export function arenaLook(x: number) {
  lookX = x
}

const poly = (c: CanvasRenderingContext2D, pts: number[]) => {
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.closePath()
}

function paintHall(c: CanvasRenderingContext2D) {
  const wall = c.createLinearGradient(0, 0, 0, FLOOR_Y)
  wall.addColorStop(0, '#060a1c')
  wall.addColorStop(1, '#1d2658')
  c.fillStyle = wall
  c.fillRect(0, 0, 1600, FLOOR_Y)
  // back wall: ribs and the gate the robots come from
  for (let x = 452; x <= 1148; x += 58) {
    c.fillStyle = 'rgba(130,160,255,0.05)'
    poly(c, [x, 150, x + 26, 150, x + 26, FLOOR_Y, x, FLOOR_Y])
    c.fill()
  }
  poly(c, [660, FLOOR_Y, 660, 300, 700, 256, 900, 256, 940, 300, 940, FLOOR_Y])
  const gate = c.createLinearGradient(0, 256, 0, FLOOR_Y)
  gate.addColorStop(0, '#0a0f28')
  gate.addColorStop(1, '#33438f')
  c.fillStyle = gate
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = 'rgba(150,185,255,0.35)'
  c.stroke()
  // floor
  const floor = c.createLinearGradient(0, FLOOR_Y, 0, 900)
  floor.addColorStop(0, '#2a3a80')
  floor.addColorStop(0.45, '#182252')
  floor.addColorStop(1, '#090e26')
  c.fillStyle = floor
  c.fillRect(0, FLOOR_Y, 1600, 900 - FLOOR_Y)
  c.save()
  c.beginPath()
  c.rect(0, FLOOR_Y, 1600, 900 - FLOOR_Y)
  c.clip()
  c.strokeStyle = 'rgba(150,185,255,0.10)'
  c.lineWidth = 2
  c.beginPath()
  for (let i = -14; i <= 14; i++) {
    c.moveTo(VP.x, VP.y)
    c.lineTo(VP.x + i * 260, 900)
  }
  for (let i = 0; i < 9; i++) {
    const y = FLOOR_Y + 430 * Math.pow(i / 9, 1.8)
    c.moveTo(0, y)
    c.lineTo(1600, y)
  }
  c.stroke()
  // stage
  c.beginPath()
  c.ellipse(800, 706, 770, 128, 0, 0, Math.PI * 2)
  const disc = c.createRadialGradient(800, 706, 40, 800, 706, 770)
  disc.addColorStop(0, 'rgba(120,150,255,0.36)')
  disc.addColorStop(1, 'rgba(60,85,190,0.14)')
  c.fillStyle = disc
  c.fill()
  c.lineWidth = 5
  const rim = c.createLinearGradient(30, 0, 1570, 0)
  rim.addColorStop(0, SIDE[0])
  rim.addColorStop(0.5, 'rgba(220,230,255,0.25)')
  rim.addColorStop(1, SIDE[1])
  c.strokeStyle = rim
  c.globalAlpha = 0.55
  c.stroke()
  c.globalAlpha = 1
  c.restore()
  // truss with its lamps
  c.strokeStyle = 'rgba(140,165,240,0.22)'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(0, 14); c.lineTo(1600, 14)
  c.moveTo(0, 44); c.lineTo(1600, 44)
  for (let x = 0; x < 1600; x += 40) {
    c.moveTo(x, x % 80 ? 14 : 44)
    c.lineTo(x + 40, x % 80 ? 44 : 14)
  }
  c.stroke()
  // stands: the back row first
  for (const s of [0, 1]) {
    c.save()
    if (s) {
      c.translate(1600, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = '#0c1233'
    poly(c, [0, 210, 470, 250, 470, FLOOR_Y, 0, FLOOR_Y + 90])
    c.fill()
    c.restore()
  }
}

/** The front of each row hides the scouts from the chest down. */
function paintRail(c: CanvasRenderingContext2D, s: number, row: number) {
  c.save()
  if (s) {
    c.translate(1600, 0)
    c.scale(-1, 1)
  }
  const [a, b, drop] = row ? [372, 346, 60] : [520, 446, 118]
  const g = c.createLinearGradient(0, b, 0, a + drop)
  g.addColorStop(0, '#26316e')
  g.addColorStop(1, '#10173c')
  c.fillStyle = g
  poly(c, [0, a, 470, b, 470, b + drop * 0.55, 0, a + drop])
  c.fill()
  c.strokeStyle = SIDE[s]
  c.globalAlpha = row ? 0.4 : 0.75
  c.lineWidth = row ? 3 : 5
  c.beginPath()
  c.moveTo(0, a)
  c.lineTo(470, b)
  c.stroke()
  c.restore()
}

function paintScout(c: CanvasRenderingContext2D, s: Scout, t: number, cheer: number, note: number) {
  const { k } = s
  // Keen scouts jump higher; everybody breathes.
  const jump = cheer * (0.35 + 0.65 * s.keen) * Math.abs(Math.sin(t / 110 + s.phase)) * 26 * k
  const y = s.y - jump + Math.sin(t / 900 + s.phase) * 2
  const skin = '#3b4688', cloth = '#1a2257'
  c.lineCap = 'round'
  // shoulders
  c.fillStyle = cloth
  c.beginPath()
  c.ellipse(s.x, y + 62 * k, 46 * k, 36 * k, 0, Math.PI, 0)
  c.lineTo(s.x + 46 * k, y + 110 * k)
  c.lineTo(s.x - 46 * k, y + 110 * k)
  c.fill()
  // arm up when cheering
  if (cheer > 0.05) {
    c.strokeStyle = cloth
    c.lineWidth = 15 * k
    for (const d of s.keen > 0.5 ? [-1, 1] : [s.side ? -1 : 1]) {
      c.beginPath()
      c.moveTo(s.x + d * 38 * k, y + 50 * k)
      c.lineTo(s.x + d * (46 + 8 * Math.sin(t / 90 + s.phase)) * k, y + (50 - 84 * cheer) * k)
      c.stroke()
    }
  }
  // head: nods down when writing
  const hy = y + note * 7 * k
  c.fillStyle = skin
  c.beginPath()
  c.ellipse(s.x, hy, 23 * k, 27 * k, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#0a0f2b'
  if (s.hair === 0) { // cap
    c.beginPath()
    c.arc(s.x, hy - 6 * k, 25 * k, Math.PI, 0)
    c.fill()
    c.fillRect(s.x - (s.side ? 38 : 0) * k, hy - 10 * k, 38 * k, 6 * k)
  } else if (s.hair === 1) { // long hair
    c.beginPath()
    c.arc(s.x, hy - 5 * k, 26 * k, Math.PI * 0.95, Math.PI * 0.05)
    c.fill()
    c.fillRect(s.x - 27 * k, hy - 8 * k, 9 * k, 40 * k)
    c.fillRect(s.x + 18 * k, hy - 8 * k, 9 * k, 40 * k)
  } else if (s.hair === 2) { // headset
    c.strokeStyle = SIDE[s.side]
    c.globalAlpha *= 0.8
    c.lineWidth = 5 * k
    c.beginPath()
    c.arc(s.x, hy - 2 * k, 27 * k, Math.PI, 0)
    c.stroke()
    c.fillStyle = SIDE[s.side]
    c.fillRect(s.x - 31 * k, hy - 6 * k, 9 * k, 17 * k)
    c.fillRect(s.x + 22 * k, hy - 6 * k, 9 * k, 17 * k)
    c.globalAlpha /= 0.8
  } else { // bun
    c.beginPath()
    c.arc(s.x, hy - 7 * k, 25 * k, Math.PI, 0)
    c.arc(s.x, hy - 34 * k, 10 * k, 0, Math.PI * 2)
    c.fill()
  }
  // eyes follow the action
  const gaze = Math.max(-1, Math.min(1, (lookX - s.x) / 500)) * 8 * k
  const blink = (t / 1000 + s.phase * 3) % 4.3 < 0.12
  c.fillStyle = '#e8f0ff'
  for (const d of [-7, 7]) {
    c.beginPath()
    c.ellipse(s.x + gaze + d * k, hy + (2 + note * 5) * k, 3.4 * k, blink ? 0.8 : 4.4 * k, 0, 0, Math.PI * 2)
    c.fill()
  }
  // tablet, its light on the chest
  const lift = cheer * 10 * k
  c.save()
  c.translate(s.x + (s.side ? -14 : 14) * k, y + 62 * k - lift)
  c.rotate((s.side ? -1 : 1) * 0.12)
  c.fillStyle = '#9fc4ff'
  c.globalAlpha *= 0.55 + 0.35 * note
  c.fillRect(-19 * k, -14 * k, 38 * k, 27 * k)
  c.fillStyle = '#26316e'
  c.fillRect(-14 * k, -8 * k, (12 + 12 * ((s.phase * 7 + t / 700) % 1)) * k, 4 * k)
  c.fillRect(-14 * k, 0, 20 * k, 4 * k)
  c.restore()
}

let still = false
/** Light drawing: the beams are painted into the hall and no longer move. */
export function arenaLite() {
  still = true
  halls.clear()
}

function paintBeams(c: CanvasRenderingContext2D, t: number, strength: number) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  LAMPS.forEach((x, i) => {
    const sway = Math.sin(t / 2600 + i * 1.7) * 90
    const to = 800 + (x - 800) * 0.55 + sway
    const g = c.createLinearGradient(x, 40, to, 760)
    const rgb = i < 2 ? '79,195,247' : i > 3 ? '255,201,77' : '190,205,255'
    g.addColorStop(0, `rgba(${rgb},${strength})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = g
    poly(c, [x - 9, 44, x + 9, 44, to + 120, 760, to - 120, 760])
    c.fill()
    c.fillStyle = `rgba(${rgb},0.9)`
    c.beginPath()
    c.arc(x, 46, 8, 0, Math.PI * 2)
    c.fill()
  })
  c.restore()
}

/** One painted hall per size: the full screen and the small demo screen. */
const halls = new Map<number, HTMLCanvasElement>()
function hall(scale: number): HTMLCanvasElement {
  const w = Math.max(320, Math.min(3840, Math.round(1600 * scale)))
  let cv = halls.get(w)
  if (!cv) {
    if (halls.size >= 3) halls.delete(halls.keys().next().value!)
    cv = document.createElement('canvas')
    cv.width = w
    cv.height = Math.round((w * 9) / 16)
    const c = cv.getContext('2d')!
    c.scale(w / 1600, w / 1600)
    paintHall(c)
    if (still) paintBeams(c, 0, 0.18)
    halls.set(w, cv)
  }
  return cv
}

/** `calm`: reduced motion. `dim`: something is being played or read in front of it. */
export function drawArena(ctx: CanvasRenderingContext2D, tMs: number, calm = false, dim = false) {
  now = tMs
  const t = calm ? 0 : tMs
  const k = Math.max(0, 1 - Math.max(0, tMs - moodAt) / moodMs)
  const ease = Math.min(1, k * 2)
  const cheer = !calm && mood === 'cheer' ? ease : 0
  const note = mood === 'note' ? ease : 0
  ctx.drawImage(hall(ctx.getTransform().a), 0, 0, 1600, 900)
  for (const row of [1, 0]) {
    for (const s of SCOUTS.slice(row ? 0 : 8, row ? 8 : 16)) {
      ctx.save()
      ctx.globalAlpha *= row ? 0.75 : 1
      paintScout(ctx, s, t, cheer, note)
      ctx.restore()
    }
    paintRail(ctx, 0, row)
    paintRail(ctx, 1, row)
  }
  if (!still) paintBeams(ctx, t, (dim ? 0.13 : 0.24) + 0.12 * cheer)
  if (dim) {
    ctx.fillStyle = 'rgba(6,10,28,0.26)'
    ctx.fillRect(0, 0, 1600, 900)
  }
}

/** Dark cloth behind words that lie straight on the hall. */
export function scrim(ctx: CanvasRenderingContext2D, alpha = 0.55) {
  const g = ctx.createRadialGradient(800, 430, 120, 800, 430, 820)
  g.addColorStop(0, `rgba(6,10,28,${alpha})`)
  g.addColorStop(0.6, `rgba(6,10,28,${alpha * 0.85})`)
  g.addColorStop(1, 'rgba(6,10,28,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1600, 900)
}

/** Soft contact shadow under whatever stands on the stage. */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number) {
  ctx.fillStyle = 'rgba(4,7,22,0.45)'
  ctx.beginPath()
  ctx.ellipse(x, y, rx, rx * 0.17, 0, 0, Math.PI * 2)
  ctx.fill()
}
