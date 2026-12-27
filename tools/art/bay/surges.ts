import { surgeFrames } from '../../../src/art/bay/frames.ts'
import { Brush, figure, foam, type Pair } from './paint.ts'

const jetSkin = '#53eaff'
const jetCore = '#e1ffff'
const spray = '#197ffc'
const storm = '#0b4ca7'

function wave(p: Brush, n: number) {
  const { fill, line } = figure(p, 0, 0)
  const offset = Math.sin((n * Math.PI) / 4)
  p.rect(storm, 0, 0, 40, 29)
  for (let j = 0; j < 10; j++) p.rect('#0bbfe6', 2 + p.int(0, 31), 4 + p.int(0, 20), p.int(2, 6))
  fill(jetCore, [
    [0, 19],
    [9, 21, 11, 4, 22, 3 + offset],
    [30, 1, 39, 6, 37, 15],
    [30, 7, 24, 16, 30, 20],
    [35, 23],
    [40, 19],
    [40, 29],
    [0, 29],
  ])
  fill(jetSkin, [
    [0, 22],
    [10, 22, 17, 8, 22, 6 + offset],
    [32, 2, 34, 10, 35, 12],
    [26, 6, 19, 17, 30, 23],
    [38, 25],
    [40, 29],
    [0, 29],
  ])
  fill(spray, [
    [0, 25],
    [19, 22, 17, 8, 25, 9 + offset],
    [17, 16, 21, 24, 30, 26],
    [40, 28],
    [0, 29],
  ])
  line(foam, [
    [11, 24],
    [22, 15],
  ])
  line(jetCore, [
    [2, 27],
    [9, 27],
    [16, 24],
  ])
  for (let i = 0; i < 7; i++) {
    const j = (n + i * 3) % 8
    p.oval(foam, 16 + i * 3, 7 + Math.round(offset - j * 0.5), i % 2 ? 1 : 2)
    p.rect(jetCore, 4 + i * 3, Math.floor(19 - i * 1.7 - j), 2, 2)
  }
}

function bolt(p: Brush, n: number, w: number, h: number) {
  p.rect('#9b34c1b0', 0, 0, w, h)
  const { line } = figure(p, 0, 0)
  const path: Pair[] = [[18, 0]]
  for (let y = 0; y < h; y += 16) {
    const x = 18 + (y % 32 ? -1 : 1) * p.int(3, 10)
    path.push([x, y + 10], [x + Math.floor(Math.cos(n + y) * 5), y + 14])
    const side = x > 18 ? -1 : 1
    line(
      '#eb8bfd',
      [
        [x, y + 14],
        [x + side * 16, y + 22],
        [x + side * 13, y + 27],
        [x + side * 22, y + 31],
      ],
      1,
    )
    p.glint(x, y + 8, foam, 2)
  }
  for (const [color, width] of [
    ['#fa5395ac', 19],
    ['#ff9125', 11],
    ['#ffe94f', 7],
    ['#ffffe0', 4],
  ] as const)
    line(color, path, width)
}

function jet(p: Brush, n: number, w: number, h: number) {
  p.rect(storm, 0, 0, w, h)
  for (let y = 0; y < h; y++) {
    const offset = Math.floor(2 * Math.sin(y * 0.11 + (n * Math.PI) / 4))
    p.rect(spray, 2 + offset, y, 24)
    p.rect(jetSkin, 5 + offset, y, 17)
    p.rect(jetCore, 9 - offset, y, 7)
  }
  for (let i = 0; i < 41; i++) {
    const x = p.int(3, 24)
    const y = (i * 43 + 24 * (8 - n)) % h
    p.rect(i % 3 ? foam : jetSkin, x, y, p.int(1, 2), p.int(4, 25))
  }
  for (let i = 0; i < 10; i++) {
    const d = p.int(2, 6)
    p.oval(jetCore, i * 3, Math.round(5 + Math.sin(i + n) * 3), d, d)
    p.oval(jetSkin, i * 3, Math.round(12 + Math.sin(i + n) * 4), d - 2)
  }
}

export function surges() {
  const draw = { wave, bolt, jet }
  for (const type of Object.keys(surgeFrames) as (keyof typeof surgeFrames)[]) {
    const { width: w, height: h } = surgeFrames[type]
    const p = new Brush(w * 8, h, 871)
    for (let i = 0; i < 8; i++) {
      p.ctx.save()
      p.ctx.translate(w * i, 0)
      p.rect('#f62350ea', 0, 0, w, h)
      p.ctx.beginPath()
      p.ctx.rect(2, 2, w - 4, h - 4)
      p.ctx.clip()
      draw[type](p, i, w, h)
      p.ctx.restore()
    }
    p.write('surge-' + type)
  }
}
