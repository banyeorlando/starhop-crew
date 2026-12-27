import { mills, cogs, beacons } from '../../../src/art/bay/places.ts'
import { boat, bunting, cape, cottage, lighthouse, rotor, seabird, seascape } from './coast.ts'
import { Brush, figure, ivory } from './paint.ts'
import { tunnels } from './tunnels.ts'

function wheels() {
  const sails = new Brush(100, 100)
  rotor(sails, 50, 50, 1, 0)
  sails.write('rotor')
  const p = new Brush(100, 100)
  for (let i = 0; i < 16; i++) {
    const { fill, line } = figure(p, 50, 50, 1, (Math.PI * i) / 8)
    fill('#291b42', [
      [-7, -34],
      [-6, -48],
      [6, -48],
      [7, -34],
    ])
    fill('#c5774d', [
      [-5, -34],
      [-4, -46],
      [4, -46],
      [5, -34],
    ])
    line('#f7ae62', [
      [-5, -38],
      [-4, -46],
      [3, -46],
    ])
  }
  for (const [color, r] of [
    ['#37203b', 41],
    ['#eb9856', 39],
    ['#a45c51', 37],
    ['#65354a', 33],
  ] as const)
    p.oval(color, 50, 50, r)
  p.ctx.globalCompositeOperation = 'destination-out'
  p.oval('#000000', 50, 50, 30)
  p.ctx.globalCompositeOperation = 'source-over'
  for (let i = 0; i < 8; i++) {
    const { line, dot } = figure(p, 50, 50, 1, (i * Math.PI) / 4)
    line(
      '#382047',
      [
        [0, 0],
        [0, -32],
      ],
      10,
    )
    line(
      '#b36246',
      [
        [0, 0],
        [0, -33],
      ],
      7,
    )
    line(
      '#f89a59',
      [
        [-3, 0],
        [-3, -33],
      ],
      2,
    )
    dot('#4c2843', 0, -35, 2)
    dot('#ffb955', 0, -36, 1)
  }
  p.oval('#582c41', 50, 50, 15)
  p.oval('#ffc761', 50, 50, 13)
  p.oval('#bd673e', 50, 51, 11)
  p.oval('#6f3657', 50, 51, 7)
  p.oval('#402146', 50, 49, 4)
  p.write('gear')
}

function pier(p: Brush, x: number, y: number, w: number) {
  const post = '#3f3367',
    wood = '#87466a'
  for (let j = 0; j < w; j += 21) {
    p.rect(post, x + j, y - 7, 5, 99)
    p.rect(wood, x + j, y - 7, 3, 99)
    p.rect('#ffb052', x + j - 1, y - 6, 7, 2)
    p.line(post, x + j + 3, y + 34, x + j + 21, y + 8, 3)
  }
  p.rect(post, x, y, w, 11)
  p.rect(wood, x, y, w, 6)
  p.rect('#ffbb7d', x, y, w, 2)
  for (let i = 0; i < w; i += 4) p.rect(post, x + i, y + 6, 1, p.int(10, 21))
}

function observatory(p: Brush, x: number, y: number) {
  const { pos, line, fill } = figure(p, x, y, 1, -0.59)
  for (const i of [-1, 1]) p.line('#38346e', x, y, x + i * 34, y + 59, 7)
  fill('#393169', [
    [-42, -34],
    [42, -34],
    [36, 4, -36, 4, -42, -34],
  ])
  fill('#727bb7', [
    [-40, -33],
    [40, -33],
    [36, -1, -36, -1, -40, -33],
  ])
  fill('#999acf', [
    [-36, -32],
    [34, -32],
    [6, -12, -19, -16, -36, -32],
  ])
  for (const i of [-1, 1])
    line('#332a6b', [
      [i * 32, -34],
      [0, -67],
    ])
  line(
    '#434184',
    [
      [0, -16],
      [0, -69],
    ],
    4,
  )
  const [u, v] = pos(0, -68)
  p.glow(u, v, 12, '#ff5570')
  p.oval('#ff6a98', u, v, 4)
  p.glint(u, v, ivory, 2)
}

function scenery(id: string, n: number) {
  const p = new Brush(768, 270, 155 + n)
  const fog = ['gate', 'mill', 'basin'].includes(id)
  const sunset = ['climb', 'choir', 'lamp', 'nest', 'wind', 'lift'].includes(id)
  const rain = ['eye', 'whale', 'pier', 'reef'].includes(id)
  const calm = id === 'calm'
  const tempest = id === 'tempest'
  const seaY = sunset || id === 'mill' ? 218 : 164
  if (tempest) seascape(p, 'tempest', seaY, 384, 78)
  else
    seascape(
      p,
      rain ? 'storm' : fog ? 'mist' : sunset ? 'cliff' : 'port',
      seaY,
      n % 2 ? 275 : 480,
      54 + (n % 5) * 7,
    )
  p.ctx.save()
  p.ctx.translate(160, 0)
  cape(p, -122, seaY - 80, 191, seaY + 10, true)
  cape(p, 585, seaY - 124, 193, seaY + 8, true)
  for (let j = 0; j < 3; j++) cape(p, p.int(63, 400), seaY - p.int(20, 48), p.int(35, 67), seaY + 6, true)
  if (sunset || id === 'mill') {
    cape(p, -15, 123, 136, 292)
    cape(p, 448, 144, 116, 289)
    for (const [x, y, s] of mills[id] ?? []) {
      const bottom = Math.round(y + 72 * s)
      cape(p, x, bottom, Math.round(110 * s), 290)
      lighthouse(p, x, bottom, s)
    }
    if (id === 'lift' || id === 'mill') {
      for (let x = 145; x < 355; x += 73) {
        p.rect('#3b2d62', x, 102 - x * 0.05, 8, 210)
        p.rect('#b0626a', x, 102 - x * 0.05, 4, 210)
        for (let i = 0; i < 4; i++) p.line('#634167', x, 115 + i * 51, x + 72, 154 + i * 51, 4)
        p.oval('#4e397a', x + 4, 104 - x * 0.05, 12)
        p.oval('#d3776d', x + 4, 104 - x * 0.05, 8)
      }
      p.line('#3b2655', -144, 102, 563, 65, 3)
      p.line('#3b2655', -144, 122, 563, 85)
      for (const x of [81, 436]) {
        const y = Math.round(123 - x * 0.05)
        p.rect('#38204d', x, y - 8, 3, 19)
        p.rect('#4b2b52', x - 16, y + 6, 35, 23)
        p.rect('#ea594c', x - 14, y + 8, 31, 19)
        for (let i = -12; i < 11; i += 9) p.rect('#ffdd85', x + i, y + 11, 7, 8)
      }
    }
    if (id === 'choir' || id === 'nest') {
      for (let i = -3; i <= 3; i++) {
        const x = 224 + i * 60,
          y = (id === 'choir' ? 83 : 156) + Math.abs(i) * 17
        const color = id === 'choir' ? '#ae6485' : '#b25d78'
        cape(p, x, y + 55, 49, 270, true)
        if (id === 'choir') {
          p.rect(color, x, y, 15, 57)
          p.rect('#f4b291', x + 2, y + 3, 5, 53)
          p.rect('#de9085', x - 2, y, 20, 6)
          p.rect('#ad6480', x - 2, y - 5, 20, 6)
          p.rect('#ffba75', x - 2, y - 5, 20, 3)
        }
      }
      if (id === 'nest') {
        for (let j = 0; j < 19; j++) {
          const x = p.int(128, 328),
            y = p.int(40, 130)
          seabird(p, x, y, p.int(6, 16) * 0.1, true)
        }
      }
    }
    if (id === 'climb') {
      for (const [x, y, s] of [
        [122, 72, 1],
        [256, 48, 0.56],
        [195, 122, 0.74],
      ]) {
        const { fill, line } = figure(p, x, y, s, -0.39)
        line(
          '#b9475f',
          [
            [0, 25],
            [-8, 70, 26, 84, 6, 160],
          ],
          1.8,
        )
        fill('#ff6759', [
          [0, -11],
          [-14, 0],
          [0, 27],
          [14, 0],
        ])
        fill(ivory, [
          [0, -11],
          [0, 27],
          [14, 0],
        ])
        fill('#f5b441', [
          [0, 0],
          [0, 27],
          [14, 0],
        ])
        line('#c34962', [
          [-14, 0],
          [14, 0],
        ])
      }
    }
    if (id === 'wind') bunting(p, [60, 117], [333, 125], 38, 42)
  } else if (rain || calm || tempest) {
    for (const x of [-102, 6, 469, 555]) {
      const y = p.int(58, 105)
      cape(p, x, y, 119, 206)
    }
    if (id === 'pier') {
      pier(p, 260, 190, 300)
      cottage(p, 396, 191, 1.1)
      boat(p, 164, 187, 1.75, 0.48, true)
    }
    if (id === 'reef') {
      for (const x of [86, 158, 340]) cape(p, x, p.int(142, 180), 45, 209)
      boat(p, 166, 170, 0.71)
    }
    if (id === 'eye') {
      cape(p, 334, 153, 92, 181)
      observatory(p, 334, 101)
    }
    if (id === 'whale' || calm || tempest) {
      // Two ruined, matching archways frame the leviathan.
      for (let i = 0; i < 2; i++) {
        const x = i ? 388 : 55
        for (let r = 0; r < 11; r++) {
          const y = 60 + r * 14
          p.rect('#242559', x, y, 18, 13)
          p.rect('#57538e', x + 3, y + 1, 3, 11)
          p.rect('#46357d', x + 7, y + 1, 7, 11)
        }
        p.rect('#201a50', x - 4, 56, 26, 8)
        p.rect('#ff8975', x - 5, 56, 28, 2)
        p.oval('#342764', x + 9, 43, 12)
        p.oval('#24153f', x + 9, 43, 10)
        p.glow(x + 9, 43, 32, '#8a63ff')
        p.glint(x + 9, 43, '#ffd06e', 5)
      }
    }
    if (id === 'pier') cape(p, 63, 162, 78, 198)
  } else {
    if (id === 'port') {
      cape(p, 35, 159, 153, 189)
      cottage(p, 14, 161, 1.13, true)
      cottage(p, 102, 162, 0.87)
      cape(p, 447, 143, 126, 197)
      pier(p, 360, 171, 274)
      cottage(p, 367, 171, 0.95)
      boat(p, 286, 178, 0.86)
      boat(p, 335, 169, 0.44)
      bunting(p, [366, 142], [476, 138], 16, 18)
      bunting(p, [-29, 123], [64, 110], 13, 15)
    }
    if (id === 'wharf') {
      for (const x of [-41, 66, 350, 438]) {
        pier(p, x - 46, 170, 96)
        cottage(p, x, 172, 1.59, x === 66 || x === 438)
      }
      boat(p, 181, 174, 1.16)
      pier(p, 42, 200, 405)
      for (const x of [48, 162, 276, 390]) {
        p.rect('#713864', x, 139, 5, 64)
        bunting(p, [x, 139], [x + 114, 139], 13, 17)
      }
    }
    if (id === 'garden') {
      for (const x of [32, 373, 439]) {
        const y = x === 32 ? 148 : 184
        cape(p, x, y, 152, 252)
        for (let j = 0; j < 12; j++) {
          const a = x + p.int(-71, 71),
            b = y - p.int(0, 23)
          p.line('#884283', a, b, a + 7, b + 30, 4)
          p.oval('#b23870', a, b, 10, 16)
          p.oval('#ff7677', a - 3, b - 3, 7, 12)
          p.oval('#ffd88e', a - 5, b - 7, 4, 6)
        }
      }
      boat(p, 161, 175, 0.63)
    }
    if (id === 'gate') {
      for (const x of [55, 167, 283, 395]) {
        p.rect('#2e4777', x - 16, 91, 32, 124)
        p.rect('#5877a5', x - 12, 93, 22, 116)
        p.rect('#91aabf', x - 10, 93, 6, 112)
        p.rect('#ab705d', x - 19, 86, 38, 11)
        p.rect('#e6aa70', x - 19, 86, 38, 3)
      }
      for (const [i, color] of ['#49bfff', '#ff8091', '#ffdb73'].entries()) {
        const x = 72 + i * 114
        p.rect('#204370', x, 110, 80, 98)
        for (let j = 0; j < 6; j++) {
          p.rect('#447196', x + 1, 112 + j * 14, 78, 12)
          p.rect('#a6c8d4', x + 1, 112 + j * 14, 78, 2)
        }
        p.oval('#223259', x + 40, 142, 12)
        p.glint(x + 40, 142, color, 8)
      }
      p.line('#3a5083', -100, 96, 580, 96, 8)
    }
    if (id === 'basin') {
      cape(p, -35, 56, 182, 226)
      cape(p, 401, 114, 194, 231)
      boat(p, 232, 192, 1.92, -0.18, true)
    }
  }

  if (beacons[id]) {
    const [x, y, s] = beacons[id]
    if (id === 'lamp') cape(p, x, Math.round(y + 86 * s), 145, 295)
    lighthouse(p, x, Math.round(y + 86 * s), s)
  }
  for (const [x, y] of cogs[id] ?? []) p.oval('#24234d', x, y, 9)
  // Atmospheric perspective keeps platforms and the doors readable against the same hues.
  if (tempest) p.rect('#3910385b', -160, 0, 768, 270)
  else if (rain) p.rect('#25165166', -160, 0, 768, 270)
  else p.rect(sunset ? '#d87ca169' : fog ? '#508fc67a' : '#6ec5dc65', -160, 0, 768, 270)
  p.rect('#30266716', -160, 0, 768, 270)
  p.ctx.restore()
  p.write('coast-' + id)
}

export function vistas() {
  wheels()
  const list = [
    'wind',
    'choir',
    'lamp',
    'nest',
    'garden',
    'climb',
    'mill',
    'lift',
    'eye',
    'whale',
    'port',
    'wharf',
    'gate',
    'basin',
    'reef',
    'pier',
  ]
  list.forEach(scenery)
  scenery('calm', list.indexOf('whale'))
  scenery('tempest', list.indexOf('whale'))
  tunnels()
}
