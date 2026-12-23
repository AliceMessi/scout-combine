/** The title, drawn as shapes: slanted block letters with cut corners, thick sides and a lit face. */
const G: Record<string, number[][]> = {
  S: [[4, 0, 1, 0, 0, 1, 0, 2, 1, 3, 3, 3, 4, 4, 4, 5, 3, 6, 0, 6]],
  C: [[4, 0, 1, 0, 0, 1, 0, 5, 1, 6, 4, 6]],
  O: [[1, 0, 3, 0, 4, 1, 4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 1.4, 0]],
  U: [[0, -0.5, 0, 5, 1, 6, 3, 6, 4, 5, 4, -0.5]],
  T: [[-0.4, 0, 4.4, 0], [2, 0, 2, 6.5]],
  M: [[0, 6.5, 0, 0, 2, 3, 4, 0, 4, 6.5]],
  B: [[0, 3, 3, 3, 4, 2, 4, 1, 3, 0, 0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3]],
  I: [[0, -0.5, 0, 6.5]],
  N: [[0, 6.5, 0, 0, 4, 6, 4, -0.5]],
  E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3.3, 3]],
}
const width = (ch: string) => (ch === 'I' ? 0 : 4)

/** `x`,`y` = centre, `h` = letter height. */
export function drawLogo(ctx: CanvasRenderingContext2D, word: string, x: number, y: number, h: number, top: string, low: string) {
  const u = h / 7.1
  const gap = 2.3
  const total = [...word].reduce((a, c) => a + width(c) + gap, -gap)
  const path = new Path2D()
  let cx = -total / 2
  for (const ch of word) {
    for (const line of G[ch] ?? []) for (let i = 0; i < line.length; i += 2) path[i ? 'lineTo' : 'moveTo']((cx + line[i]) * u, (line[i + 1] - 3) * u)
    cx += width(ch) + gap
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.transform(1, 0, -0.14, 1, 0, 0)
  ctx.lineJoin = 'miter'
  ctx.miterLimit = 2.2 // sharp corners are cut, not drawn out into spikes
  ctx.lineWidth = u * 1.45
  ctx.strokeStyle = '#050818'
  for (let d = 5; d >= 1; d--) {
    ctx.save()
    ctx.translate(d * u * 0.11, d * u * 0.13)
    if (d === 5) {
      ctx.shadowColor = low
      ctx.shadowBlur = u * 2.4
    }
    ctx.stroke(path)
    ctx.restore()
  }
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2)
  g.addColorStop(0, top)
  g.addColorStop(0.52, top)
  g.addColorStop(0.53, low)
  g.addColorStop(1, low)
  ctx.lineWidth = u * 1.25
  ctx.strokeStyle = g
  ctx.stroke(path)
  ctx.restore()
}
