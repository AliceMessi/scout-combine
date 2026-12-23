import { decodeCard } from './cardLink'
import { metricLines, tipFor } from './cardText'
import type { RunResult } from './run'
import { C, roundRect, text } from './render/theme'

export function drawCardCanvas(r: RunResult): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // Background gradient
  const g = ctx.createLinearGradient(0, 0, 0, 1350)
  g.addColorStop(0, C.bg)
  g.addColorStop(1, C.bgLow)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1080, 1350)

  // Main Card Panel
  panelBox(ctx, 60, 60, 960, 1230, C.cyan)

  // Header & Tag
  text(ctx, 'SCOUTING REPORT', 120, 130, 32, C.cyan, { align: 'left', weight: 800, spacing: 6 })
  text(ctx, r.tag, 120, 230, 100, C.white, { align: 'left', weight: 900, spacing: 8 })

  // Role Badge
  roundRect(ctx, 120, 275, 280, 56, 28)
  ctx.fillStyle = C.gold
  ctx.fill()
  text(ctx, r.role.toUpperCase(), 260, 303, 30, C.bg, { weight: 900, spacing: 4 })

  // Overall Score
  text(ctx, 'OVERALL, OUT OF 100', 120, 390, 26, C.dim, { align: 'left', weight: 800, spacing: 4 })
  text(ctx, String(r.scores.overall), 120, 480, 100, C.gold, { align: 'left', weight: 900, glow: C.gold })

  // Radar Chart
  drawRadar(ctx, 770, 320, 140, [r.scores.reaction, r.scores.flick, r.scores.lastHit])

  // Drill Scores & Metrics
  const lines = metricLines(r)
  const drills: [string, number, string][] = [
    ['REACTION', r.scores.reaction, lines.reaction],
    ['FLICK', r.scores.flick, lines.flick],
    ['LAST HIT', r.scores.lastHit, lines.lastHit],
  ]

  drills.forEach(([name, score, metric], i) => {
    const y = 620 + i * 125
    text(ctx, name, 120, y, 30, C.white, { align: 'left', weight: 800, spacing: 2 })
    text(ctx, String(score), 960, y, 36, C.white, { align: 'right', weight: 900 })
    text(ctx, metric, 120, y + 34, 22, C.dim, { align: 'left', weight: 600 })

    // Bar track
    roundRect(ctx, 120, y + 54, 840, 18, 9)
    ctx.fillStyle = 'rgba(79, 195, 247, 0.18)'
    ctx.fill()

    // Bar fill
    if (score > 0) {
      roundRect(ctx, 120, y + 54, 8.4 * score, 18, 9)
      ctx.fillStyle = C.cyan
      ctx.fill()
    }
  })

  // Tip
  const tipText = `TIP  ${tipFor(r)}`
  text(ctx, tipText, 120, 1030, 22, C.gold, { align: 'left', weight: 700 })

  text(ctx, 'SOUVENIR  ·  NOT AN OFFICIAL SCORE', 540, 1235, 20, C.dim, { weight: 700, spacing: 2 })

  // Where to play: the picture travels without its link
  text(
    ctx,
    'CAN YOU BEAT IT?  scout-combine-hoken-tech.pages.dev',
    540,
    1180,
    28,
    C.white,
    { align: 'center', weight: 700 }
  )

  return canvas
}

function panelBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke = C.cyanDim) {
  roundRect(ctx, x, y, w, h, 28)
  ctx.fillStyle = C.panel
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = stroke
  ctx.stroke()
}

function drawRadar(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, values: number[]) {
  const labels = ['REACTION', 'FLICK', 'LAST HIT']
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / 3
  ctx.lineWidth = 2
  for (const f of [0.33, 0.66, 1]) {
    ctx.beginPath()
    for (let i = 0; i < 3; i++) ctx.lineTo(cx + Math.cos(ang(i)) * R * f, cy + Math.sin(ang(i)) * R * f)
    ctx.closePath()
    ctx.strokeStyle = 'rgba(79,195,247,0.25)'
    ctx.stroke()
  }
  ctx.beginPath()
  values.forEach((v, i) => {
    const r = (R * Math.max(4, v)) / 100
    ctx.lineTo(cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r)
  })
  ctx.closePath()
  ctx.fillStyle = 'rgba(255,201,77,0.35)'
  ctx.fill()
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 3
  ctx.stroke()
  labels.forEach((l, i) => {
    const x = cx + Math.cos(ang(i)) * (R + 42)
    const y = cy + Math.sin(ang(i)) * (R + 25)
    text(ctx, l, x, y, 20, C.white, { weight: 800 })
  })
}

export function renderCardToDom(r: RunResult | null) {
  const cardEl = document.getElementById('card')
  const errorEl = document.getElementById('error')

  if (!cardEl || !errorEl) return

  if (!r) {
    cardEl.hidden = true
    errorEl.hidden = false
    errorEl.textContent = 'This card link is incomplete. Scan the code at the booth again.'
    return
  }

  errorEl.hidden = true
  cardEl.hidden = false

  const tagEl = document.getElementById('tag')
  if (tagEl) tagEl.textContent = r.tag

  const roleEl = document.getElementById('role')
  if (roleEl) roleEl.textContent = r.role.toUpperCase()

  const overallEl = document.getElementById('overall-score')
  if (overallEl) overallEl.textContent = String(r.scores.overall)

  const lines = metricLines(r)

  const reScoreEl = document.getElementById('reaction-score')
  if (reScoreEl) reScoreEl.textContent = String(r.scores.reaction)
  const reBarEl = document.getElementById('reaction-bar')
  if (reBarEl) reBarEl.style.width = `${r.scores.reaction}%`
  const reMetricEl = document.getElementById('reaction-metric')
  if (reMetricEl) reMetricEl.textContent = lines.reaction

  const flScoreEl = document.getElementById('flick-score')
  if (flScoreEl) flScoreEl.textContent = String(r.scores.flick)
  const flBarEl = document.getElementById('flick-bar')
  if (flBarEl) flBarEl.style.width = `${r.scores.flick}%`
  const flMetricEl = document.getElementById('flick-metric')
  if (flMetricEl) flMetricEl.textContent = lines.flick

  const lhScoreEl = document.getElementById('lasthit-score')
  if (lhScoreEl) lhScoreEl.textContent = String(r.scores.lastHit)
  const lhBarEl = document.getElementById('lasthit-bar')
  if (lhBarEl) lhBarEl.style.width = `${r.scores.lastHit}%`
  const lhMetricEl = document.getElementById('lasthit-metric')
  if (lhMetricEl) lhMetricEl.textContent = lines.lastHit

  const tipEl = document.getElementById('tip')
  if (tipEl) tipEl.textContent = `TIP  ${tipFor(r)}`

  const saveBtn = document.getElementById('save-btn') as HTMLButtonElement | null
  if (saveBtn) {
    saveBtn.onclick = () => {
      void saveCardImage(r).then(saved => {
        if (!saved) return
        saveBtn.textContent = 'Saved'
        setTimeout(() => (saveBtn.textContent = 'Save image'), 2500)
      })
    }
  }
}

/** Resolves to true once the image was shared or downloaded. */
export async function saveCardImage(r: RunResult, canvas: HTMLCanvasElement = drawCardCanvas(r)): Promise<boolean> {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return false

  const filename = `scout-combine-${r.tag}.png`
  const file = new File([blob], filename, { type: 'image/png' })

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `Scout Combine — ${r.tag}`,
      })
      return true
    } catch (err: unknown) {
      // Closing the share sheet is a choice; any other failure falls back to the download.
      if ((err as Error)?.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return true
}

export function updateCard(hash?: string) {
  const h = typeof hash === 'string' ? hash : typeof window !== 'undefined' ? window.location.hash : ''
  const result = decodeCard(h)
  renderCardToDom(result)
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => updateCard())
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => updateCard())
  } else {
    updateCard()
  }
}
