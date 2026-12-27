import { writeFileSync } from 'node:fs'
import { Pixels, blend } from '../paint.ts'

export type Pair = [number, number]
export type Path = (Pair | [number, number, number, number, number, number])[]
export const ink = '#141a44'
export const ivory = '#fff9d9'
export const foam = '#d9fff7'

// A scanline fill keeps diagonal sails, fins and curved silhouettes on integer pixels.
export class Brush extends Pixels {
  polygon(color: string, path: Pair[]) {
    const ys = path.map((v) => v[1])
    const end = Math.ceil(Math.max(...ys))
    for (let row = Math.floor(Math.min(...ys)); row < end; row++) {
      const y = row + 0.5
      const xs = []
      let [x0, y0] = path.at(-1)!
      for (const [x1, y1] of path) {
        if (y0 < y !== y1 < y) xs.push(Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)))
        x0 = x1
        y0 = y1
      }
      xs.sort((a, b) => a - b)
      for (let j = 0; j + 1 < xs.length; j += 2) this.rect(color, xs[j], row, xs[j + 1] - xs[j])
    }
  }

  band(top: string, bottom: string, y0: number, y1: number, stride = 2) {
    for (let y = y0; y < y1; y += stride) {
      this.rect(blend(top, bottom, (y - y0) / (y1 - y0)), 0, y, this.canvas.width, Math.min(stride, y1 - y))
    }
  }

  glow(x: number, y: number, r: number, color: string) {
    for (let i = 1; i <= 6; i++) this.oval(color + '13', x, y, Math.round((r * i) / 6))
  }

  glint(x: number, y: number, color: string, size = 2) {
    this.rect(color, x - size, y, 1 + 2 * size)
    this.rect(color, x, y - size - 1, 1, 3 + 2 * size)
    if (size >= 3) this.rect(color, x - 1, y - 1, 3, 3)
  }

  write(name: string) {
    const file = new URL('../../../public/assets/original/bay/' + name + '.png', import.meta.url)
    writeFileSync(file, this.canvas.toBuffer('image/png'))
  }
}

// Coordinates describe a chain of line segments or cubic Beziers in object space.
export function figure(p: Brush, x: number, y: number, scale = 1, angle = 0) {
  const u = Math.cos(angle) * scale,
    v = Math.sin(angle) * scale
  const pos = (a: number, b: number): Pair => [x + a * u - b * v, y + a * v + b * u]
  function points(path: Path) {
    const pts: Pair[] = []
    let ax = 0,
      ay = 0
    for (const segment of path) {
      if (segment.length === 2) {
        ;[ax, ay] = segment
        pts.push(pos(ax, ay))
      } else {
        const [bx, by, cx, cy, dx, dy] = segment
        for (let i = 1; i <= 18; i++) {
          const t = i / 18,
            s = 1 - t
          pts.push(
            pos(
              s ** 3 * ax + 3 * t * s * s * bx + 3 * t * t * s * cx + t ** 3 * dx,
              s ** 3 * ay + 3 * t * s * s * by + 3 * t * t * s * cy + t ** 3 * dy,
            ),
          )
        }
        ax = dx
        ay = dy
      }
    }
    return pts
  }
  const fill = (color: string, path: Path) => p.polygon(color, points(path))
  function line(color: string, path: Path, weight = 1) {
    const pts = points(path)
    const size = Math.max(1, Math.round(weight * scale))
    const offset = (size - 1) / 2
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1],
        [c, d] = pts[i]
      p.line(color, a - offset, b - offset, c - offset, d - offset, size)
    }
  }
  function dot(color: string, a: number, b: number, r = 0.7, h = r) {
    const [cx, cy] = pos(a, b)
    p.oval(color, cx, cy, Math.round((r - 0.1) * scale), Math.round((h - 0.1) * scale))
  }
  return { pos, fill, line, dot }
}
