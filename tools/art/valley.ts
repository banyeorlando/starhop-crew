import { heavens, distantWorld } from './skylands.ts'
import { Pixels, blend } from './paint.ts'
import { palette, type Palette } from './palettes.ts'

const W = 768,
  H = 270

function sky(p: Pixels, c: Palette) {
  for (let y = 0; y < H; y += 2) {
    p.rect(y < 94 ? blend(c.top, c.sky, y / 94) : blend(c.sky, c.haze, Math.min(1, (y - 94) / 110)), 0, y, W, 2)
  }
  if (c.stars) {
    for (let i = 0; i < 186; i++) {
      const x = p.int(0, W),
        y = p.int(0, 126)
      p.rect(i % 3 ? '#fffce1a0' : '#ffffff', x, y)
      if (i % 15 === 0) {
        p.rect('#ffffed96', x - 1, y, 3)
        p.rect('#ffffed96', x, y - 2, 1, 5)
      }
    }
  }
  for (const r of [64, 49, 38, 31, 27]) {
    p.oval(c.sun + '17', 545, 66, r)
  }
  p.oval(c.sun, 545, 66, 22)
  p.oval('#ffffff50', 544, 64, 20)
  if (c.stars) {
    p.oval(c.shade + '44', 534, 59, 4)
    p.oval(c.shade + '44', 548, 77, 6)
  }
  heavens(p, c)
  for (let i = 0; i < 38; i++) {
    const x = p.int(0, W),
      y = p.int(33, 121)
    p.rect('#ffffff27', x, y, p.int(9, 41))
    p.rect('#ffffff20', x + 4, y - 1, p.int(6, 19))
  }
}

// Layered cloud banks with scalloped sunlit tops and broken blue undersides.
function cloud(p: Pixels, c: Palette, x: number, y: number, size: number) {
  const white =
    c.id === 8 ? '#ffdda7' : c.id === 7 ? '#af79b9' : c.night ? '#a497bd' : blend('#ffffff', c.sun, 0.22)
  const base = blend(c.shade, white, 0.5)
  const lobes = []
  for (let i = -5; i <= 5; i++) {
    const r = Math.round((size * (1 - Math.abs(i) / 6) * p.int(6, 11)) / 10)
    lobes.push({ x: Math.round(x + i * size * 0.57), y: y - Math.floor(r * 0.6), r })
  }
  for (const l of lobes) p.oval(c.shade, l.x, l.y + 3, l.r + 2, l.r)
  for (const l of lobes) {
    p.oval(base, l.x, l.y, l.r + 1, l.r)
    p.oval(white, l.x - 1, l.y - 2, l.r, l.r)
  }
  for (const l of lobes) {
    if (l.r < 3) continue
    p.oval(base, l.x + 1, y, l.r, Math.round(l.r * 0.5))
    p.oval(c.shade, l.x + 4, y + 4, l.r, Math.round(l.r * 0.44))
    if (l.r > 9) p.oval(white, l.x - 4, y - Math.floor(l.r / 3), Math.floor(l.r / 3))
  }
  for (let i = 0; i < size; i++) {
    const u = x + p.int(-3 * size, 3 * size)
    const v = y + p.int(-5, size / 2)
    p.rect(i % 4 ? base : white, u, v, p.int(2, 17))
  }
}

function pine(p: Pixels, x: number, y: number, h: number, color: string, light: string) {
  p.rect(color, x, y - h, 1, h)
  for (let i = 1; i < h - 1; i++) {
    const w = Math.max(0, Math.round((i - (i % 3) * 0.9) * 0.25))
    p.rect(color, x - w, y - h + i, 2 * w + 1)
    if (w) p.rect(light, x + w - 1, y - h + i, 2)
  }
}

function ridge(p: Pixels, c: Palette, color: string, baseY: number, height: number) {
  let rough = 0
  const phase = p.int(0, 6)
  const v = (x: number) => Math.sin((x * Math.PI * 2) / W + phase)
  const lit = blend(color, c.haze, 0.18)
  for (let x = 0; x < W; x += 2) {
    rough = Math.max(-6, Math.min(6, rough + p.int(-2, 2)))
    const y = Math.floor(baseY + height * (v(x * 5) * 0.68 + v(x * 8) * 0.28 + v(x * 17) * 0.22)) + rough
    p.rect(color, x, y, 2, H - y)
    if (p.random() < 0.38) pine(p, x, y + 3, p.int(5, 14), color, lit)
    if (p.random() < 0.3) p.rect(lit, x, y + 3, p.int(1, 2), p.int(3, 13))
  }
}

function cliff(p: Pixels, c: Palette, x: number, y: number, width: number, color: string, waterfall = 0) {
  const light = blend(color, c.sky, 0.35)
  const mid = blend(color, c.sky, 0.14)
  const shade = blend(color, c.near, 0.4)
  const grass = blend(color, c.haze, 0.29)
  const stone = [color, color, light, mid, mid, shade]
  const left = x - Math.floor(width / 2)
  const right = x + Math.floor(width / 2)
  p.rect(color, left, y + 8, width, H - y - 8)
  for (let i = 0; i < width; i += 3) {
    const edge = Math.floor(Math.pow(Math.abs(i / width - 0.5) * 2, 4) * 10)
    const u = left + i,
      v = y + edge + p.int(0, 4)
    const face = stone[p.int(0, stone.length - 1)]
    p.rect(face, u, v, p.int(3, 9), p.int(28, 84))
    for (let j = 0; j < 6; j++) p.rect(face, u + p.int(-3, 5), v + p.int(0, 82), p.int(1, 3), p.int(4, 25))
    p.rect(mid, u, v, 4, p.int(3, 12))
    p.oval(grass, u, v, p.int(2, 5), p.int(1, 4))
    if (p.random() < 0.6) pine(p, u, v, p.int(7, 23), color, grass)
    p.rect(grass, u, v + p.int(0, 3), p.int(1, 3), p.int(4, 13))
  }
  for (const edge of [left, right]) {
    for (let j = 1; j < 5; j++) {
      const startY = y + j * 17 + p.int(-4, 4)
      const startX = edge + p.int(-10, 2)
      p.rect(j % 2 ? mid : color, startX, startY, 13, Math.max(2, H - startY))
      p.oval(grass, startX + 6, startY, 6, 2)
    }
  }
  if (waterfall) {
    const mist = blend(c.sky, '#ffffff', 0.7)
    p.rect(light, waterfall - 2, y + 1, 19, H - y)
    p.rect(blend(mist, light, 0.52), waterfall, y + 1, 14, H - y)
    for (const dx of [0, 3, 4, 5, 9, 13]) p.rect(mist, waterfall + dx, y + 2, 1, H - y)
    for (let i = 0; i < 42; i++) p.rect(mist, waterfall + p.int(-2, 16), p.int(y + 3, H), 1, p.int(1, 9))
    p.rect(mist, waterfall, y, 14, 5)
    p.rect(mist, waterfall - 2, y - 1, 17, 2)
    p.oval(mist, waterfall + 5, y, 4, 2)
  }
}

function haze(p: Pixels, color: string, y: number, amount: number) {
  for (let i = y; i < H; i += 2) {
    const opacity = Math.round((amount * (i - y)) / (H - y))
    p.rect(color + opacity.toString(16).padStart(2, '0'), 0, i, W, 2)
  }
}

export function valley(id: number) {
  const p = new Pixels(W, H * 3, 109 + id)
  const c = palette(id)
  // Atlas frames are independently tiled at different scroll speeds in Phaser.
  for (let frame = 0; frame < 3; frame++) {
    p.ctx.save()
    p.ctx.translate(0, frame * H)
    p.ctx.beginPath()
    p.ctx.rect(0, 0, W, H)
    p.ctx.clip()
    if (frame === 0) {
      sky(p, c)
      for (const [x, y, size] of [
        [75, 105, 24],
        [194, 89, 33],
        [272, 105, 23],
        [355, 121, 22],
        [477, 110, 26],
        [597, 100, 32],
        [702, 110, 19],
      ]) {
        cloud(p, c, x, y, size)
      }
      for (const [x, y, s] of [
        [93, 37, 7],
        [268, 42, 7],
        [491, 34, 5],
        [536, 83, 9],
        [690, 44, 12],
      ])
        cloud(p, c, x, y, s)
      for (const x of [0, 70, 145, 231, 307, 377, 476, 558, 668, 753])
        cloud(p, c, x, p.int(132, 152), p.int(13, 24))
    } else if (frame === 1) {
      distantWorld(p, c)
      ridge(p, c, blend(c.far, c.haze, 0.37), 146, 24)
      for (const [x, y, w] of [
        [98, 116, 48],
        [164, 126, 23],
        [229, 105, 32],
        [303, 116, 42],
        [405, 137, 30],
        [458, 97, 42],
        [532, 121, 42],
        [674, 102, 28],
      ]) {
        cliff(p, c, x, y + (id ? p.int(-12, 9) : 0), w, c.far)
      }
      ridge(p, c, c.far, 169, 13)
      haze(p, c.haze, 124, 158)
    } else {
      for (const [x, y, w, water] of [
        [55, 153, 70, 44],
        [162, 126, 59, 0],
        [254, 140, 71, 266],
        [340, 178, 45, 0],
        [443, 168, 50, 0],
        [528, 127, 61, 515],
        [612, 145, 41, 0],
        [704, 152, 62, 692],
      ]) {
        cliff(p, c, x, y, w, c.mid, water)
      }
      ridge(p, c, blend(c.mid, c.sky, 0.1), 212, 16)
      haze(p, c.sky, 144, 124)
      cliff(p, c, 78, 198, 110, c.near)
      cliff(p, c, 221, 183, 86, c.near)
      cliff(p, c, 489, 199, 44, c.near)
      cliff(p, c, 633, 164, 73, c.near, 614)
      ridge(p, c, c.near, 244, 20)
      haze(p, c.sky, 223, 84)
    }
    p.ctx.restore()
  }
  p.save('valley-' + id)
  return p
}
