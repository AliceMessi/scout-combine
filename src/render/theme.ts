export const C = {
  bg: '#0b1530',
  bgLow: '#16306a',
  cyan: '#4fc3f7',
  cyanDim: '#2a6f96',
  white: '#f4f8ff',
  dim: '#8fa3c7',
  gold: '#ffc94d',
  green: '#3ee08f',
  red: '#ff5a6e',
  orange: '#ff9f43',
  panel: 'rgba(12, 26, 60, 0.82)',
}

const FAMILY = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
export const font = (px: number, weight = 800) => `${weight} ${px}px ${FAMILY}`

type TextOpts = { align?: CanvasTextAlign; weight?: number; alpha?: number; glow?: string; baseline?: CanvasTextBaseline; spacing?: number }

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, o: TextOpts = {}) {
  ctx.save()
  ctx.font = font(px, o.weight ?? 800)
  ctx.textAlign = o.align ?? 'center'
  ctx.textBaseline = o.baseline ?? 'middle'
  ctx.globalAlpha = o.alpha ?? 1
  if (o.spacing) ctx.letterSpacing = `${o.spacing}px`
  if (o.glow) {
    ctx.shadowColor = o.glow
    ctx.shadowBlur = px * 0.45
  }
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
  ctx.restore()
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke = C.cyanDim) {
  roundRect(ctx, x, y, w, h, 22)
  ctx.fillStyle = C.panel
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = stroke
  ctx.stroke()
}
