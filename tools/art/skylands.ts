import { Pixels, blend } from './paint.ts'
import type { Palette } from './palettes.ts'

export function heavens(p: Pixels, c: Palette) {
  // Long overlapping ribbons of polar light, or an illuminated storm front.
  if (c.id === 6 || c.id === 7) {
    const color = c.id === 6 ? '#7affce' : '#f883d6'
    for (let x = 0; x < 768; x += 2) {
      const crest = 48 + 15 * Math.sin(x / 47) + 8 * Math.sin(x / 28)
      const h = 20 + 7 * Math.sin(x / 20) + p.int(0, 9)
      const k = p.int(9, 20)
      for (let i = 0; i < 6; i++)
        p.rect(
          color +
            Math.round(k * (6 - i) * 0.79)
              .toString(16)
              .padStart(2, '0'),
          x,
          crest - (h * (i + 1)) / 6,
          2,
          Math.floor(h / 6) + 1,
        )
      p.rect(color + '30', x, crest, 2, 2)
    }
  }
  if (c.id === 7) {
    for (const x of [170, 492, 687]) {
      let u = x
      for (let y = 40; y < 117; y += 7) {
        const next = u + p.int(-12, 6)
        p.line('#a18bd773', u, y, next, y + 7, 3)
        p.line('#ffeeff', u + 1, y + 1, next + 1, y + 8)
        if (p.random() < 0.24) p.line('#cbaae5', u + 1, y + 1, u + 13, y + 9)
        u = next
      }
    }
  }
  if (c.id === 8) {
    for (let i = 0; i < 170; i++) {
      const x = p.int(0, 767),
        y = p.int(0, 104)
      p.rect(i % 2 ? '#fffad3' : '#dfd8ff', x, y)
      if (i % 12 === 0) {
        p.rect('#fffdbc9c', x - 2, y, 5)
        p.rect('#fffdbc9c', x, y - 3, 1, 7)
      }
    }
    for (const [x, y, n] of [
      [86, 20, 42],
      [281, 7, 27],
      [470, 15, 49],
      [627, 31, 30],
      [222, 49, 23],
    ]) {
      for (let i = 0; i < n; i++)
        p.rect(
          '#fffce7' +
            Math.round((1 - i / n) * 180)
              .toString(16)
              .padStart(2, '0'),
          x + i,
          y - i * 0.52,
          1,
          2,
        )
      p.rect('#fffce0', x - 2, y, 5)
      p.rect('#fffce0', x, y - 2, 1, 5)
    }
    for (let i = 0; i < 120; i++) {
      const dy = 16 * Math.cos((((i - 60) / 60) * Math.PI) / 2) * 0.58
      p.rect('#ffefa984', 485 + i, 66 - (i - 60) * 0.27 + dy, 1, 3)
    }
  }
}

function ice(p: Pixels, c: Palette, x: number, y: number, w: number) {
  const base = 190
  for (let i = -w; i <= w; i++) {
    const top = Math.floor(y + (base - y) * Math.pow(Math.abs(i / w), 0.88) + p.int(0, 2))
    const face = i < 0 ? blend(c.far, c.sky, 0.36) : c.far
    p.rect(face, x + i, top, 1, base - top + 1)
    const edge = 18 + Math.floor(Math.sin(i / 2.8) * 6 + Math.sin(i / 7) * 9)
    if (top - y < edge + 28)
      p.rect(i < 0 ? '#effaff' : '#c2daf7', x + i, top, 1, Math.max(2, Math.round((edge + 28 - top + y) * 0.6)))
    if (i > 0 && i % 6 === 0) p.line(c.mid + '4c', x + i, top + 17, x + i + 4, top + 33, 2)
  }
}

function lighthouse(p: Pixels, c: Palette, x: number, y: number) {
  const color = blend(c.far, c.near, 0.28)
  const light = blend(c.haze, '#ffffff', 0.45)
  for (let i = 0; i < 40; i++) {
    const w = 5 + Math.floor(i / 10)
    p.rect(color, x - w, y + i, 2 * w)
    if (i % 14 < 7) p.rect(light, x - w + 1, y + i, w + 2)
    else p.rect('#d88886', x - w + 1, y + i, w + 2)
  }
  p.rect(color, x - 9, y - 2, 18, 3)
  p.rect(color, x - 6, y - 12, 12, 10)
  p.rect('#fff2b1', x - 4, y - 10, 8, 7)
  p.rect(color, x - 1, y - 10, 2, 7)
  for (let i = 0; i < 6; i++) p.rect(color, x - 2 - i, y - 18 + i, 5 + i * 2)
  p.rect(color, x, y - 26, 1, 8)
  p.rect('#f36860', x + 1, y - 26, 8, 5)
}

function floating(p: Pixels, c: Palette, x: number, y: number, n: number) {
  for (let j = 0; j < Math.floor(n * 0.8); j++) {
    const span = Math.max(1, Math.round(n - j * 1.2))
    const u = x - Math.floor(span / 2)
    p.rect(blend(c.near, c.mid, 0.3), u, y + j, span)
    if (j % 6 < 4) p.rect(c.mid, u + 2, y + j, span * 0.46)
    if (j < 5) p.rect(c.far, u - 2, y + j, span + 4)
    if (j === 1) p.rect('#94e7cc', u - 2, y + j, span + 4)
  }
  for (let i = 0; i < 10; i++) {
    const x0 = x + p.int(-n / 2, n / 2)
    p.rect(c.mid, x0, y + 2, 1, p.int(2, n * 0.45))
    p.oval(c.far, x0, y - 2, p.int(2, 5), p.int(2, 5))
  }
  for (const dx of [-0.22, 0.14]) {
    const u = x + dx * n
    const h = Math.floor(n * 0.47)
    p.rect(c.mid, u - 3, y - h, 7, h)
    p.rect(c.far, u - 2, y - h, 3, h - 3)
    for (let j = 0; j < 9; j++) p.rect(c.near, u - 4 + Math.floor(j / 2), y - h - j, 9 - 2 * Math.floor(j / 2))
    p.rect('#fff3ad', u, y - h + 3, 2, 4)
  }
}

export function distantWorld(p: Pixels, c: Palette) {
  switch (c.id) {
    case 5:
      for (const [x, y] of [
        [84, 103],
        [231, 78],
        [464, 73],
        [676, 86],
      ])
        lighthouse(p, c, x, y)
      break
    case 6:
      for (const [x, y, w] of [
        [18, 85, 63],
        [117, 69, 112],
        [222, 93, 79],
        [320, 58, 117],
        [414, 81, 77],
        [521, 46, 116],
        [633, 93, 68],
        [717, 58, 95],
      ])
        ice(p, c, x, y, w)
      break
    case 7:
    case 8:
      for (const [x, y, w] of [
        [59, 85, 43],
        [235, 89, 40],
        [476, 113, 28],
        [588, 103, 42],
        [695, 85, 36],
      ])
        floating(p, c, x, y, w)
      break
  }
}
