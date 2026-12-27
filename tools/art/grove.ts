import { Pixels } from './paint.ts'
import { leaves } from './palettes.ts'
import { frames, type Plant } from '../../src/art/frames.ts'

export function grove(id: number) {
  const p = new Pixels(512, 256, 340 + id)
  const leaf = leaves[id]
  const bark = ['#1b2543', '#422b43', '#6c3842', '#a95436', '#db813b', '#ffa944']

  function paint(frame: Plant, draw: (w: number, h: number) => void) {
    const [x, y, w, h] = frames[frame]
    p.ctx.save()
    p.ctx.translate(x, y)
    p.ctx.beginPath()
    p.ctx.rect(0, 0, w, h)
    p.ctx.clip()
    draw(w, h)
    p.ctx.restore()
  }

  function tuft(x: number, y: number, size: number, color: number) {
    for (let j = -2; j <= 2; j++) {
      const h = p.int(2, size)
      p.line(leaf[color], x, y, x + j * Math.round(h / 3), y - h, 2)
      p.line(leaf[color + 1], x, y, x + j * Math.round(h / 3), y - h)
    }
  }

  function vine(x: number, y: number, length: number, shade = 2) {
    p.rect(leaf[0], x - 1, y, 2, length)
    p.rect(leaf[shade], x, y, 1, length + 1)
    let side = 1
    for (let i = p.int(1, 6); i < length; i += p.int(5, 9)) {
      side *= -1
      const w = p.int(2, 4)
      const u = x + side * 2
      p.oval(leaf[shade - 1], u + side, y + i + 2, w, 2)
      p.rect(leaf[shade + 1], u - 1, y + i, 3, 2)
      p.rect(leaf[shade + 2], u, y + i, 2)
      p.rect(leaf[shade - 1], u + side * w, y + i + 3, 2, 2)
    }
  }

  function cluster(x: number, y: number, r: number, tone: number) {
    const ry = Math.round(r * 0.75)
    const tops: number[][] = []
    for (let i = -4; i <= 4; i++) {
      const u = Math.floor((i * r) / 5),
        v = Math.floor(ry * Math.sqrt(1 - (u * u) / (r * r)))
      tops.push([x + u, y - v + p.int(0, 3), p.int(2, Math.max(3, Math.floor(r / 3)))])
    }
    p.oval(leaf[tone], x, y + 2, r + 1, ry + 2)
    for (const [a, b, s] of tops) p.oval(leaf[tone], a, b, s + 1)
    p.oval(leaf[tone + 1], x, y, r, ry)
    p.oval(leaf[tone + 2], x + 1, y - 2, r - 2, Math.max(2, ry - 2))
    for (const [a, b, s] of tops) {
      p.oval(leaf[tone + 2], a, b + 1, s)
      p.oval(leaf[tone + 3], a + 1, b, Math.max(1, s - 1), Math.max(1, s - 2))
      if (p.random() < 0.55) p.rect(leaf[tone + 4], a, b - s + 2, p.int(1, 3))
    }
    for (let j = 0; j < r * 1.4; j++) {
      const u = x + p.int(-r + 1, r - 1),
        v = y + p.int(-ry + 1, ry)
      const toneAt = tone + (v > y + 1 ? 1 : p.int(2, 3))
      if (Math.abs(u - x) + Math.abs(v - y) < r) {
        p.rect(leaf[toneAt], u - 2, v, 4, 2)
        p.rect(leaf[toneAt], u, v - 1, 3)
        p.rect(leaf[toneAt + 1], u + 1, v - 1, 2)
      }
    }
  }

  function bush(x: number, y: number, w: number, h: number, tone: number) {
    p.oval(leaf[tone], x, y, Math.floor(w / 2), Math.floor(h / 2))
    for (const [u, v, r] of [
      [0, 0.55, 0.6],
      [-0.25, 0.3, 0.53],
      [0.25, 0.25, 0.49],
      [0.02, 0.05, 0.4],
    ]) {
      cluster(Math.round(x + u * w), Math.round(y - h * v), Math.max(4, Math.round(h * r)), tone)
    }
  }

  function branch(points: [number, number, number][]) {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0, w0] = points[i - 1],
        [x1, y1, w1] = points[i]
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
      for (let j = 0; j <= n; j++) {
        const t = j / n
        const x = Math.round(x0 + t * (x1 - x0))
        const y = Math.round(y0 + t * (y1 - y0))
        const w = Math.round(w0 + t * (w1 - w0))
        p.rect(bark[0], x - w, y, 2 * w + 2, 2)
        p.rect(bark[1], x - w + 1, y, 2 * w, 2)
        p.rect(bark[2], x - Math.round(w * 0.44), y, Math.round(w * 1.22), 2)
        p.rect(bark[3], x + Math.floor(w * 0.4), y, Math.ceil(w * 0.4), 2)
        if (w > 6) p.rect(bark[4], x + w - 2, y, 2, 2)
      }
    }
  }

  paint('tree', () => {
    for (const x of [24, 46, 102, 122, 134]) vine(x, 46, p.int(30, 61))
    branch([
      [67, 130, 10],
      [54, 94, 7],
      [33, 74, 5],
      [20, 45, 2],
    ])
    branch([
      [76, 115, 9],
      [94, 87, 7],
      [119, 70, 4],
      [127, 46, 2],
    ])
    branch([
      [85, 98, 5],
      [86, 78, 3],
      [103, 48, 1],
    ])
    branch([
      [70, 147, 29],
      [70, 133, 17],
      [72, 107, 12],
      [65, 84, 11],
      [70, 45, 6],
      [55, 21, 4],
    ])
    branch([
      [48, 146, 9],
      [71, 128, 4],
      [74, 100, 1],
    ])
    branch([
      [108, 146, 8],
      [84, 129, 4],
      [80, 113, 1],
    ])
    p.line(bark[1], 69, 129, 73, 111, 2)
    p.line(bark[1], 73, 111, 67, 97, 2)
    p.line(bark[3], 77, 118, 74, 128)
    for (const [x, y, r, t] of [
      [43, 62, 26, 0],
      [77, 65, 28, 0],
      [116, 58, 24, 0],
      [27, 44, 22, 1],
      [92, 35, 32, 1],
      [133, 44, 19, 2],
      [47, 31, 26, 2],
      [105, 29, 22, 3],
      [68, 23, 21, 3],
      [65, 50, 16, 2],
      [97, 56, 14, 2],
      [124, 58, 10, 2],
      [34, 58, 13, 2],
    ]) {
      cluster(x, y, r, t)
    }
    for (const [x, y] of [
      [28, 58],
      [98, 61],
      [71, 40],
      [122, 46],
      [46, 66],
      [111, 31],
    ]) {
      p.oval('#572541', x, y, 3, 4)
      p.oval('#f84648', x, y - 1, 3)
      p.rect('#ffc366', x - 1, y - 3, 2, 2)
      p.rect(leaf[0], x, y - 6, 1, 3)
      p.rect(leaf[5], x + 1, y - 6, 3, 2)
    }
    bush(42, 146, 58, 24, 1)
    bush(107, 146, 48, 18, 2)
  })

  paint('canopy', () => {
    for (const [x, y] of [
      [10, 95],
      [25, 73],
      [52, 81],
      [62, 56],
      [90, 47],
      [110, 59],
      [127, 32],
    ])
      vine(x, 0, y, 2)
    for (const [x, y, r] of [
      [12, 36, 31],
      [48, 26, 25],
      [77, 8, 24],
      [113, 3, 17],
      [136, -2, 13],
    ])
      cluster(x, y, r, 0)
    for (const [x, y, r] of [
      [19, 8, 35],
      [61, -3, 28],
      [95, -4, 18],
      [8, 41, 18],
      [42, 20, 16],
      [81, 8, 12],
    ])
      cluster(x, y, r, 1)
    for (const [x, y, r] of [
      [5, 12, 26],
      [36, -4, 24],
      [66, -6, 15],
      [105, -4, 10],
    ])
      cluster(x, y, r, 2)
  })
  paint('bush', () => bush(48, 55, 90, 41, 1))
  paint('thicket', () => bush(48, 56, 94, 34, 2))
  paint('shrub', () => bush(32, 32, 58, 23, 2))
  paint('vine', () => {
    vine(12, 0, 73)
    vine(23, 0, 46, 3)
  })
  paint('ivy', () => {
    for (let x = 7; x < 60; x += p.int(6, 13)) vine(x, 0, p.int(16, 66), p.int(1, 3))
    for (let x = 8; x < 60; x += 14) cluster(x, 0, 8, 1)
  })
  paint('fringe', () => {
    for (let x = 4; x < 96; x += 9) vine(x, 0, p.int(8, 27), 3)
    for (let x = 5; x < 96; x += 12) cluster(x, 0, p.int(6, 10), 2)
  })
  paint('tufts', () => {
    for (let i = 0; i < 23; i++) tuft(p.int(1, 127), 15, p.int(3, 9), p.int(2, 4))
  })
  paint('hedge', () => {
    for (let x = 0; x < 280; x += 23) cluster(x, p.int(32, 52), p.int(21, 29), 0)
    p.rect(leaf[0], 0, 54, 256, 42)
    for (let x = 0; x < 280; x += 19) cluster(x, p.int(49, 65), p.int(16, 24), 1)
    for (let x = 0; x < 280; x += 21) cluster(x, p.int(72, 92), p.int(14, 24), 0)
  })
  paint('sapling', () => {
    branch([
      [47, 47, 4],
      [51, 31, 3],
      [49, 21, 2],
    ])
    cluster(46, 20, 16, 1)
    cluster(58, 23, 13, 2)
    cluster(50, 14, 11, 3)
  })
  paint('willow', () => {
    for (const x of [11, 20, 42, 53]) vine(x, 26, p.int(20, 50))
    branch([
      [32, 96, 9],
      [29, 64, 4],
      [39, 43, 3],
      [32, 19, 1],
    ])
    cluster(30, 36, 24, 0)
    cluster(20, 26, 15, 2)
    cluster(43, 29, 16, 2)
    cluster(33, 16, 13, 3)
  })
  paint('fern', () => {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const len = 32 - i * 3
        for (let j = 0; j < len; j++) {
          const x = 32 + side * j * (0.35 + i * 0.29)
          const y = 48 - j * 2 + j * j * (0.024 + i * 0.014)
          const w = Math.floor(4 * Math.sin((j * Math.PI) / len))
          p.rect(leaf[1], x - w, y - w, 2 * w + 2, 2 * w + 3)
          p.rect(leaf[3], x - w, y - w, 2 * w + 1, 2 * w + 1)
          p.rect(leaf[5], x, y - w, w + 1)
        }
      }
    }
  })

  const petals = ['...www...', '.wwwwwww.', '.wwyywww.', '..yyyyw..', '.wwyywww.', '.wwwwwww.', '...www...']
  for (const name of ['daisy', 'tulip', 'sprout'] as const)
    paint(name, () => {
      tuft(10, 31, 9, 3)
      tuft(21, 31, 7, 2)
      if (name === 'sprout') return
      for (const [x, h] of [
        [11, 15],
        [22, 10],
      ]) {
        p.rect(leaf[1], x, 32 - h, 2, h)
        p.rect(leaf[5], x + 1, 32 - h, 1, h - 4)
        p.stamp({ w: name === 'daisy' ? '#fffcec' : '#ff5d70', y: '#ffb72e' }, x - 4, 29 - h, petals)
        p.rect('#fff6ac', x - 1, 31 - h, 2)
      }
    })
  paint('mushroom', () => {
    for (const [x, y, r] of [
      [11, 18, 9],
      [23, 23, 6],
    ]) {
      p.rect('#65324a', x - 3, y, 7, 32 - y)
      p.rect('#fff1c1', x - 2, y, 5, 32 - y)
      p.oval('#422345', x, y, r, Math.round(r * 0.8))
      p.oval('#ef4143', x, y - 1, r - 1, Math.round(r * 0.68))
      p.rect('#b42b43', x - r + 2, y + 2, r * 2 - 3, 2)
      p.rect('#fffbce', x - 3, y - 4, 4, 3)
      p.rect('#fffbce', x + 3, y - 1, 2, 2)
      p.rect('#ff9285', x - 6, y - 1, 2, 3)
    }
    tuft(5, 31, 5, 3)
    tuft(26, 31, 4, 3)
  })
  p.save('grove-' + id)
  return p
}
