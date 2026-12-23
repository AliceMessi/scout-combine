import { encode } from 'uqr'

const PX = 10 // canvas pixels per module: drawn large once, scaled down on the card

/** A QR code as a ready-made canvas, black on white with the 4-module quiet zone scanners need. */
export function qrCanvas(data: string): HTMLCanvasElement {
  const { data: rows, size } = encode(data, { ecc: 'M', border: 4 })
  const c = document.createElement('canvas')
  c.width = c.height = size * PX
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#000'
  rows.forEach((row, y) => row.forEach((on, x) => on && g.fillRect(x * PX, y * PX, PX, PX)))
  return c
}
