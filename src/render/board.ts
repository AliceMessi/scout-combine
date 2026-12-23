import type { RunRecord } from '../store'
import type { DataStatus } from '../boardState'
import { C, font, panel, text } from './theme'

export interface BoardNames {
  event: string
  sponsor: string
}

function measure(ctx: CanvasRenderingContext2D, s: string, px: number, weight: number): number {
  ctx.save()
  ctx.font = font(px, weight)
  const w = ctx.measureText(s).width
  ctx.restore()
  return w
}

/** The size at which `s` fits in `maxW`: `px` itself unless the text is too wide. */
function fitPx(ctx: CanvasRenderingContext2D, s: string, px: number, maxW: number, weight: number): number {
  const w = measure(ctx, s, px, weight)
  return w <= maxW ? px : Math.max(1, Math.floor((px * maxW) / w))
}

export interface BoardViewState {
  top: RunRecord[]
  best: { reaction: RunRecord | null; flick: RunRecord | null; lastHit: RunRecord | null }
  count: number
  nowPlaying: string | null
}

function drawDrillCard(
  ctx: CanvasRenderingContext2D,
  title: string,
  record: RunRecord | null,
  score: number | null,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  panel(ctx, x, y, w, h)
  text(ctx, title, x + 24, y + 38, 28, C.cyan, { align: 'left', spacing: 1 })

  if (record && score !== null) {
    text(ctx, record.tag, x + 24, y + 105, 42, C.white, { align: 'left', glow: C.cyan })
    text(ctx, record.role, x + 24, y + 160, 28, C.dim, { align: 'left' })
    text(ctx, String(score), x + w - 30, y + 115, 56, C.gold, { align: 'right', glow: C.gold })
  } else {
    text(ctx, '—', x + w / 2, y + h / 2 + 10, 48, C.dim)
  }
}

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  state: BoardViewState,
  status: DataStatus,
  names: BoardNames = { event: '', sponsor: '' },
) {
  // Title top left
  const title = "TODAY'S SCOUTS"
  text(ctx, title, 70, 58, 44, C.cyan, { align: 'left', glow: C.cyan })

  if (status === 'stale') {
    text(ctx, 'STORAGE ERROR — SHOWING THE LAST SAVED DATA', 1530, 58, 26, C.orange, {
      align: 'right',
      weight: 700,
    })
  } else if (names.event) {
    // The event name takes what the title leaves free, and shrinks to fit it.
    const room = 1530 - (70 + measure(ctx, title, 44, 800) + 40)
    if (room > 0) {
      const px = fitPx(ctx, names.event, 34, room, 800)
      text(ctx, names.event, 1530, 58, px, C.white, { align: 'right' })
    }
  }

  // Left 2/3: the table, one row per tag
  const tableX = 70
  const tableY = 100
  const tableW = 960
  const tableH = 710
  panel(ctx, tableX, tableY, tableW, tableH)

  // Table Headers
  text(ctx, 'RANK', tableX + 40, tableY + 35, 26, C.dim, { align: 'left' })
  text(ctx, 'TAG', tableX + 160, tableY + 35, 26, C.dim, { align: 'left' })
  text(ctx, 'ROLE', tableX + 400, tableY + 35, 26, C.dim, { align: 'left' })
  text(ctx, 'OVERALL', tableX + tableW - 40, tableY + 35, 26, C.dim, { align: 'right' })

  // Header separator line
  ctx.save()
  ctx.strokeStyle = C.cyanDim
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(tableX + 30, tableY + 60)
  ctx.lineTo(tableX + tableW - 30, tableY + 60)
  ctx.stroke()
  ctx.restore()

  if (status === 'unavailable' || status === 'loading') {
    text(
      ctx,
      status === 'loading' ? 'LOADING…' : 'LEADERBOARD UNAVAILABLE — STORAGE ERROR',
      tableX + tableW / 2,
      tableY + tableH / 2,
      36,
      status === 'loading' ? C.dim : C.orange,
    )
  } else if (state.top.length === 0 && state.nowPlaying) {
    // The first player of the day: the line must see that a game is on.
    text(ctx, state.nowPlaying, tableX + tableW / 2, tableY + tableH / 2 - 30, 84, C.green, { glow: C.green })
    text(ctx, 'PLAYING NOW — FIRST SCOUT OF THE DAY', tableX + tableW / 2, tableY + tableH / 2 + 60, 36, C.white)
  } else if (state.top.length === 0) {
    text(
      ctx,
      'NO SCOUTS YET TODAY — BE THE FIRST',
      tableX + tableW / 2,
      tableY + tableH / 2,
      32,
      C.dim,
    )
  } else {
    // Row 1 is 100 px tall (y 160-260), rows 2-8 are 74 px each (y 260-778); the panel ends at 810.
    const r1 = state.top[0]
    const row1Y = tableY + 110

    text(ctx, '#1', tableX + 40, row1Y, 60, C.gold, { align: 'left', glow: C.gold })
    text(ctx, r1.tag, tableX + 160, row1Y, 60, C.white, { align: 'left', glow: C.cyan })
    text(ctx, r1.role, tableX + 400, row1Y, 40, C.cyan, { align: 'left' })
    text(ctx, String(r1.scores.overall), tableX + tableW - 40, row1Y, 60, C.gold, {
      align: 'right',
      glow: C.gold,
    })

    for (let i = 1; i < state.top.length; i++) {
      const r = state.top[i]
      const rowY = tableY + 160 + (i - 1) * 74 + 37
      const rankColor = i < 3 ? C.gold : C.dim
      const scoreColor = i < 3 ? C.gold : C.white

      text(ctx, `#${i + 1}`, tableX + 40, rowY, 40, rankColor, { align: 'left' })
      text(ctx, r.tag, tableX + 160, rowY, 46, C.white, { align: 'left' })
      text(ctx, r.role, tableX + 400, rowY, 32, C.dim, { align: 'left' })
      text(ctx, String(r.scores.overall), tableX + tableW - 40, rowY, 48, scoreColor, {
        align: 'right',
      })
    }
  }

  // Right 1/3: Best cards
  const cardX = 1060
  const cardW = 470
  const cardH = 220

  drawDrillCard(
    ctx,
    'BEST REACTION',
    state.best.reaction,
    state.best.reaction?.scores.reaction ?? null,
    cardX,
    100,
    cardW,
    cardH,
  )

  drawDrillCard(
    ctx,
    'BEST FLICK',
    state.best.flick,
    state.best.flick?.scores.flick ?? null,
    cardX,
    345,
    cardW,
    cardH,
  )

  drawDrillCard(
    ctx,
    'BEST LAST HIT',
    state.best.lastHit,
    state.best.lastHit?.scores.lastHit ?? null,
    cardX,
    590,
    cardW,
    cardH,
  )

  // Bottom row: Runs today and Now Playing
  const runsText = status === 'unavailable' || status === 'loading' ? 'RUNS TODAY: —' : `RUNS TODAY: ${state.count}`
  text(ctx, runsText, 70, 855, 30, C.dim, {
    align: 'left',
    weight: 700,
  })

  const nowText = state.nowPlaying ? `NOW PLAYING: ${state.nowPlaying}` : 'NOW PLAYING: —'
  if (state.nowPlaying) {
    text(ctx, nowText, 1530, 855, 30, C.green, {
      align: 'right',
      glow: C.green,
    })
  } else {
    text(ctx, nowText, 1530, 855, 30, C.dim, { align: 'right' })
  }

  if (names.sponsor) {
    // Centred on the screen when it fits, else slid into the gap between the two texts.
    const left = 70 + measure(ctx, runsText, 30, 700) + 30
    const right = 1530 - measure(ctx, nowText, 30, 800) - 30
    const room = right - left
    if (room > 0) {
      const px = fitPx(ctx, names.sponsor, 28, room, 700)
      const w = measure(ctx, names.sponsor, px, 700)
      const cx = Math.min(Math.max(800, left + w / 2), right - w / 2)
      text(ctx, names.sponsor, cx, 855, px, C.cyan, { weight: 700 })
    }
  }
}
