import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

export class Pixels {
  readonly canvas
  readonly ctx
  private seed: number

  constructor(width: number, height: number, seed = 73) {
    this.canvas = createCanvas(width, height)
    this.ctx = this.canvas.getContext('2d')
    this.ctx.imageSmoothingEnabled = false
    this.seed = seed
  }

  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  int(lo: number, hi: number) {
    return lo + Math.floor(this.random() * (hi - lo + 1))
  }

  rect(color: string, x: number, y: number, w = 1, h = 1) {
    this.ctx.fillStyle = color
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  oval(color: string, x: number, y: number, rx: number, ry = rx) {
    for (let dy = -ry; dy <= ry; dy++) {
      const r = Math.floor(rx * Math.sqrt(1 - (dy / (ry + 0.12)) ** 2))
      this.rect(color, x - r, y + dy, 2 * r + 1)
    }
  }

  line(color: string, x: number, y: number, endX: number, endY: number, w = 1) {
    const steps = Math.max(1, Math.abs(endX - x), Math.abs(endY - y))
    for (let i = 0; i <= steps; i++) {
      this.rect(color, x + ((endX - x) * i) / steps, y + ((endY - y) * i) / steps, w, w)
    }
  }

  stamp(colors: Record<string, string>, x: number, y: number, rows: string[], scale = 1) {
    rows.forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (colors[v]) this.rect(colors[v], x + i * scale, y + j * scale, scale, scale)
      }),
    )
  }

  save(name: string, directory: 'scenery' | 'objects' = 'scenery') {
    writeFileSync(
      new URL('../../public/assets/original/' + directory + '/' + name + '.png', import.meta.url),
      this.canvas.toBuffer('image/png'),
    )
  }
}

export function blend(a: string, b: string, t: number) {
  const rgb = (color: string, i: number) => parseInt(color.slice(i, i + 2), 16)
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(rgb(a, i) * (1 - t) + rgb(b, i) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
