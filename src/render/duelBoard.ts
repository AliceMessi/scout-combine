import type { DataStatus, DuelBoard } from '../boardState'
import { C, panel, roundRect, text } from './theme'

/** The bottom line: a running streak, or what the crowd should do next. */
export function duelBoardLine(d: DuelBoard): string {
  if (d.streak) return d.streak
  if (d.stage === 'join') return 'ONE KEY EACH, ONE MINUTE \u2014 WHO PLAYS?'
  if (d.stage === 'result') return d.leader === null ? 'LEVEL \u2014 PLAY AGAIN?' : 'THE WINNER PLAYS AGAIN \u2014 WHO IS NEXT?'
  return 'LIVE DUEL'
}

export function drawDuelBoard(
  ctx: CanvasRenderingContext2D,
  d: DuelBoard,
  status: DataStatus,
): void {
  // Title top center
  text(ctx, d.title, 800, 70, 50, C.white, { weight: 900, glow: C.cyan, spacing: 3 })

  // Storage error warning top right if offline/stale
  if (status === 'stale' || status === 'unavailable') {
    text(ctx, 'STORAGE ERROR \u2014 TELL THE BOOTH STAFF', 1530, 50, 22, C.orange, {
      align: 'right',
      weight: 700,
    })
  }

  // Left half: BLUE
  const leftX = 80
  const cardY = 120
  const cardW = 680
  const cardH = 480
  panel(ctx, leftX, cardY, cardW, cardH, d.leader === 0 ? C.cyan : C.cyanDim)
  text(ctx, 'BLUE', leftX + cardW / 2, cardY + 70, 48, C.cyan, {
    weight: 900,
    glow: C.cyan,
    spacing: 4,
  })
  text(ctx, String(d.blue), leftX + cardW / 2, cardY + 280, 320, C.cyan, {
    weight: 900,
    glow: d.leader === 0 ? C.cyan : undefined,
  })

  // Right half: GOLD
  const rightX = 840
  panel(ctx, rightX, cardY, cardW, cardH, d.leader === 1 ? C.gold : C.cyanDim)
  text(ctx, 'GOLD', rightX + cardW / 2, cardY + 70, 48, C.gold, {
    weight: 900,
    glow: C.gold,
    spacing: 4,
  })
  text(ctx, String(d.gold), rightX + cardW / 2, cardY + 280, 320, C.gold, {
    weight: 900,
    glow: d.leader === 1 ? C.gold : undefined,
  })

  // Horizontal tug-of-war bar
  const total = d.blue + d.gold
  const blueShare = total === 0 ? 0.5 : d.blue / total
  const barX = 100
  const barY = 640
  const barW = 1400
  const barH = 36
  const r = 18
  const splitX = barX + barW * blueShare

  ctx.save()
  roundRect(ctx, barX, barY, barW, barH, r)
  ctx.clip()

  // Left side (BLUE)
  ctx.fillStyle = C.cyan
  ctx.fillRect(barX, barY, barW * blueShare, barH)

  // Right side (GOLD)
  ctx.fillStyle = C.gold
  ctx.fillRect(splitX, barY, barW * (1 - blueShare), barH)
  ctx.restore()

  ctx.save()
  roundRect(ctx, barX, barY, barW, barH, r)
  ctx.lineWidth = 3
  ctx.strokeStyle = C.cyanDim
  ctx.stroke()
  ctx.restore()

  // Bottom line: the streak, or the invitation to the crowd
  const streakGlow = d.streak?.startsWith('BLUE') ? C.cyan : C.gold
  text(ctx, duelBoardLine(d), 800, 780, 48, C.white, {
    weight: 900,
    glow: d.streak ? streakGlow : undefined,
    spacing: 3,
  })
}
