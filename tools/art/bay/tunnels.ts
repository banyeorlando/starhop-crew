import { Brush, figure, ivory } from './paint.ts'
import { boat } from './coast.ts'
import { cogs } from '../../../src/art/bay/places.ts'

function crystal(p: Brush, x: number, y: number, s: number, a: number, pink: boolean) {
  const { fill, line } = figure(p, x, y, s, a)
  fill(pink ? '#7335a9' : '#195b9c', [
    [-9, 0],
    [-11, -32],
    [0, -48],
    [11, -30],
    [9, 0],
  ])
  fill(pink ? '#ce7cdf' : '#36b0d5', [
    [-9, 0],
    [-11, -32],
    [0, -48],
    [0, -8],
  ])
  fill(pink ? '#df509c' : '#149ac6', [
    [0, -48],
    [11, -30],
    [3, -20],
  ])
  fill(pink ? '#f5a9d9' : '#7ef5fa', [
    [0, -48],
    [-11, -32],
    [-1, -23],
  ])
  line(pink ? '#f774bf' : '#44c5ea', [
    [0, -48],
    [1, -24],
    [0, -4],
  ])
  line('#ebfffc', [
    [-9, -31],
    [0, -48],
  ])
}

function pipe(p: Brush, x: number, y: number, h: number) {
  p.rect('#341937', x, y, 19, h)
  p.rect('#ab5558', x + 2, y, 15, h)
  p.rect('#d57552', x + 3, y, 8, h)
  p.rect('#fdba65', x + 4, y, 2, h)
  for (let i = 0; i < h; i += 53) {
    p.rect('#4b2545', x - 5, y + i, 29, 12)
    p.rect('#865164', x - 3, y + i + 1, 25, 8)
    p.rect('#ffbf73', x - 2, y + i + 1, 24, 2)
    p.rect('#fa8d46', x + 1, y + i + 5, 3, 2)
    p.rect('#fa8d46', x + 12, y + i + 5, 3, 2)
  }
}

function engineRoom(p: Brush) {
  p.band('#21142e', '#853e51', 0, 162)
  p.band('#853e51', '#ed7535', 162, 270)
  for (let x = -135; x < 610; x += 53) {
    pipe(p, x, -15, 300)
    const y = p.int(61, 111)
    p.rect('#2d1d3d', x + 20, y, 34, 88)
    p.rect('#ec673e', x + 23, y + 3, 28, 82)
    p.rect('#ffc666', x + 23, y + 52, 28, 34)
    for (let j = 0; j < 9; j++) p.rect('#5e364b', x + 20, y + 8 + 9 * j, 34, 4)
    p.glow(x + 34, y + 64, 56, '#ff7b37')
  }
  for (const y of [36, 174]) {
    p.rect('#492743', -160, y, 768, 23)
    p.rect('#ad5663', -160, y, 768, 15)
    p.rect('#ea9e65', -160, y, 768, 3)
    for (let x = -156; x < 606; x += 23) {
      p.rect('#381739', x, y + 5, 6, 7)
      p.rect('#f79761', x, y + 5, 4, 4)
    }
  }
  for (const [x, y, s] of cogs.engine) p.oval('#321e3c', x, y, Math.round(s * 40))
  for (const x of [-25, 0, 25, 412, 437, 462]) pipe(p, x, -4, 300)
  p.rect('#321b4388', -160, 0, 768, 270)
}

function cavern(p: Brush, id: string) {
  const prism = id === 'prism'
  const ship = id === 'wreck'
  const tone = prism ? '#994fc1' : ship ? '#1779a4' : '#4079b6'
  const beam = prism ? '#db7eff' : '#54efe9'
  p.band('#172759', tone, 0, 111)
  p.band(tone, '#153872', 111, 220)
  p.band('#153872', '#091d46', 220, 270)
  for (let i = -18; i < 67; i++) {
    const x = i * 11,
      y = p.int(22, 93),
      bottom = p.int(125, 222)
    p.polygon('#292b624d', [
      [x, -2],
      [x + 15, -2],
      [x + 8, y],
    ])
    p.polygon('#2729654d', [
      [x, 275],
      [x + 11, 275],
      [x + 6, bottom],
    ])
  }
  for (let i = 0; i < 8; i++) {
    const x = p.int(-76, 560),
      w = p.int(6, 57)
    p.polygon(beam + '20', [
      [x, 0],
      [x + w, 0],
      [x + w - 63, 270],
      [x - 123, 270],
    ])
    p.polygon(beam + '20', [
      [x + 2, 0],
      [x + 8, 0],
      [x - 103, 270],
      [x - 123, 270],
    ])
  }
  for (let i = 0; i < 165; i++) {
    const x = p.int(-160, 608),
      y = p.int(27, 204)
    p.rect(beam + '8e', x, y, p.int(1, 4))
    if (i % 8 === 0) p.glint(x, y, ivory + '90', 1)
  }
  if (ship) {
    boat(p, 249, 206, 3.74, -0.24, true)
    for (let i = 0; i < 32; i++) p.oval('#122146', i * 17, p.int(198, 255), p.int(15, 35), p.int(7, 28))
    p.rect('#2839757e', -160, 0, 768, 270)
  } else {
    for (const [x, y] of [
      [100, 196],
      [261, 215],
      [376, 187],
    ]) {
      p.glow(x, y - 30, 72, beam)
      p.oval('#252960', x, y + 35, 46, 49)
      p.oval('#20345f', x - 15, y + 16, 33, 27)
      p.oval('#202858', x + 16, y + 18, 20, 25)
      for (let j = 0; j < 5; j++) crystal(p, x, y, p.int(6, 20) * 0.1, (j - 2) * 0.34, prism)
    }
    if (prism) {
      const { line } = figure(p, 233, 104)
      for (let j = 0; j < 3; j++) {
        const n = 40 + j * 15
        line(
          '#ffd2ff6a',
          [
            [0, -n],
            [n, 0],
            [0, n],
            [-n, 0],
            [0, -n],
          ],
          2,
        )
      }
    }
  }
  for (const [y, d] of [
    [0, 1],
    [270, -1],
  ]) {
    for (let x = -160; x < 608; x += 8) {
      const h = p.int(5, 28) + Math.pow(Math.min(1, Math.abs(x - 224) / 254), 5) * 96
      const b = Math.round(y + d * h)
      p.polygon('#151f50', [
        [x, y],
        [x + 21, y],
        [x + 16, b - d * p.int(4, 12)],
        [x + 8, b + d * p.int(3, 15)],
        [x, b],
      ])
      p.rect('#292464', x + 2, b - d * 8, 9, d * 11)
      p.rect(tone, x + 2, b - d * 3, 5, d * 5)
      if (p.random() < 0.28) {
        p.rect('#1c4681', x, b, 1, d * 25)
        p.oval(beam, x, b + d * 25, 2)
        p.glow(x, b + d * 25, 11, beam)
      }
    }
  }
  for (const x of [-56, 12, 461, 523]) {
    for (let i = 0; i < 16; i++) {
      p.oval('#132452', x + p.int(-27, 23), p.int(1, 269), 42, 26)
      p.oval('#252960', x + p.int(-24, 9), p.int(1, 269), 27, 28)
    }
    for (let i = 0; i < 4; i++) crystal(p, x, 170, 1.2, (i - 1.5) * 0.4, prism)
  }
  p.rect('#18205655', -160, 0, 768, 270)
}

export function tunnels() {
  for (const [n, id] of ['grotto', 'prism', 'wreck', 'engine'].entries()) {
    const p = new Brush(768, 270, 525 + n)
    p.ctx.translate(160, 0)
    if (id === 'engine') engineRoom(p)
    else cavern(p, id)
    p.write('coast-' + id)
  }
}
