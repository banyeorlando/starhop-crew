import { Brush, figure, foam, ink, ivory, type Pair } from './paint.ts'
import { boat, bunting, seascape, cloud } from './coast.ts'
import type { trialSky } from '../../../src/art/bay/places.ts'

const width = 768

function stars(p: Brush, high = 0, low = 255) {
  for (let i = 0; i < 318; i++) {
    const x = p.int(0, width),
      y = p.int(high, low)
    if (i % 19 === 0) p.glint(x, y, ivory + 'ac', p.int(1, 2))
    else p.rect(foam + '8a', x, y, p.int(1, 2))
  }
}

// Canopy: morning mist, apricot blossom and ribbons of sunshine.
function canopy(p: Brush) {
  p.band('#208697', '#ffe99f', 0, 107)
  p.band('#ffe99f', '#2388a0', 107, 270)
  p.glow(406, 90, 115, '#fff592')
  for (let i = 0; i < 68; i++) {
    const x = p.int(0, width),
      s = p.int(9, 27)
    const color = i % 2 ? '#197e8340' : '#2583a533'
    p.polygon(color, [
      [x - 2 * s, 270],
      [x - s, 172],
      [x + s, 0],
      [x + 2 * s, 0],
      [x, 172],
      [x + 3 * s, 270],
    ])
    for (let j = 0; j < 7; j++) p.oval(color, x + p.int(-40, 40), p.int(173, 268), p.int(9, 31))
  }
  for (let i = 0; i < 13; i++) {
    const x = p.int(23, 745),
      w = p.int(5, 51)
    p.polygon('#fffbc538', [
      [x, 0],
      [x + w, 0],
      [x - 57 + w, 245],
      [x - 135, 245],
    ])
  }
  for (const [x, s] of [
    [4, 1],
    [143, 1],
    [615, -1],
    [743, -1],
  ]) {
    const { fill, line } = figure(p, x, 0, s)
    fill('#163766', [
      [-41, 0],
      [28, 0],
      [61, s * 124, 2, s * 210, 86, s * 270],
      [-62, s * 270],
    ])
    line(
      '#663965',
      [
        [13, 0],
        [56, s * 164, -6, s * 223, 68, s * 270],
      ],
      16,
    )
    line(
      '#b66168',
      [
        [22, 0],
        [64, s * 162, 6, s * 213, 80, s * 270],
      ],
      4,
    )
    line(
      '#44395c',
      [
        [20, s * 131],
        [70, s * 108],
        [115, s * 74],
        [183, s * 51],
      ],
      15,
    )
    line(
      '#87466b',
      [
        [23, s * 128],
        [70, s * 104],
        [111, s * 70],
        [180, s * 50],
      ],
      5,
    )
    for (let i = 0; i < 16; i++) {
      const u = x + s * p.int(43, 179)
      const high = 120 - Math.round((u - x) * s * 0.38)
      const length = p.int(22, 91)
      p.rect('#136a71', u, high, 1, length)
      for (let v = high; v < high + length; v += 6)
        p.oval(v % 4 ? '#1f937e' : '#18697c', u + p.int(-2, 2), v, 2, 4)
    }
  }
  for (let x = 0; x < width; x += 7) {
    const y = Math.round(11 + 71 * Math.cos((x - 120) / 167) ** 2)
    const upper = p.int(0, y)
    p.rect('#164865', x, 0, 10, y)
    for (const cy of [y, upper]) {
      const r = p.int(8, 24)
      const pink = (x > 201 && x < 343) || (x > 492 && x < 597)
      const colors = pink
        ? ['#7a4b74', '#d46287', '#ff9a98', '#ffe899']
        : ['#11506d', '#157d81', '#39b98c', '#b8e472']
      p.oval(colors[0], x, cy, r, r - 3)
      p.oval(colors[1], x, cy - 5, r - 2, r - 5)
      p.oval(colors[2], x - 2, cy - 6, r - 4, r - 6)
      for (let v = 0; v < 7; v++) p.oval(colors[(v % 3) + 1], x + p.int(-r, r), cy + p.int(-r, 1), p.int(2, 4), 2)
    }
  }
  for (let x = 0; x < width; x += 5) {
    const y = Math.round(183 + 9 * Math.sin(x * 0.04) + p.int(-12, 8))
    p.rect('#217468', x, y, 7, 270 - y)
    p.oval('#4a9d73', x, y, p.int(4, 11), 7)
    p.oval('#80c068', x, y - 5, 5, 5)
    p.rect('#1b5865', x, y + 8, p.int(4, 16), p.int(3, 39))
    if (p.int(0, 3) === 0) p.glint(x, y - 10, '#ffd6c1', 1)
  }
  for (let j = 0; j < 105; j++) p.rect('#ffdba6d9', p.int(2, 765), p.int(21, 200), p.int(1, 3), 1)
  p.rect('#11547954', 0, 0, width, 270)
}

function arc(p: Brush) {
  p.band('#18184c', '#3578aa', 0, 98)
  p.band('#3578aa', '#86ffbe', 98, 185)
  p.band('#427eb7', '#101c4c', 185, 270)
  p.glow(428, 88, 121, '#71ffd0')
  p.oval('#a8ffde', 428, 88, 38)
  p.oval('#4e9daa', 439, 81, 32)
  stars(p, 0, 140)
  for (let i = 0; i < 125; i++) {
    const x = p.int(0, width),
      y = p.int(97, 167)
    p.rect(i % 2 ? '#2e5597' : '#435396', x, y, 14, 185 - y)
    p.rect('#60eae5', x + 2, y, 8)
    for (let j = y + 4; j < 182; j += 7) p.rect(i % 2 ? '#61b5cc' : '#6783b7', x + 2, j, p.int(2, 9), 2)
  }
  const { line } = figure(p, 0, 0)
  for (let i = 0; i < 3; i++) {
    const x = 4 + i * 252
    for (const d of [8, 0]) {
      const arch: Pair[] = []
      for (let j = 0; j <= 252; j += 4) {
        const y = Math.round(61 + d + 70 * Math.sin((j * Math.PI) / 252))
        arch.push([x + j, y])
        if (j % 20 === 0) p.rect('#286ca3', x + j, y, 2, 150 - y)
      }
      line('#192357', arch, 5)
      line(d ? '#3488c2' : '#78f7d1', arch, 2)
    }
  }
  for (const x of [4, 256, 508, 760]) {
    p.rect('#192553', x - 11, 54, 22, 134)
    p.rect('#20497d', x - 9, 55, 12, 134)
    p.rect('#4974bb', x - 4, 63, 3, 120)
    p.rect('#82ffdf', x - 4, 61, 2, 87)
    for (const j of [64, 124, 159]) {
      p.rect('#171d44', x - 16, j, 32, 9)
      p.rect('#4d9ac3', x - 16, j, 32, 2)
    }
    p.oval(ink, x, 48, 13)
    p.oval('#20aecd', x, 48, 11)
    p.oval('#234490', x, 48, 8)
    p.glint(x, 48, foam, 5)
    p.glow(x, 48, 39, foam)
  }
  p.rect(ink, 0, 152, width, 14)
  p.rect('#3ecdc6', 0, 153, width, 2)
  for (let x = 0; x < width; x += 14) p.rect('#248cc0', x, 159, 5, 2)
  for (let j = 0; j < 500; j++) p.rect('#72ffeb56', p.int(0, width), p.int(187, 256), p.int(2, 19))
  p.rect('#17173a53', 0, 0, width, 270)
}

function quarry(p: Brush) {
  p.band('#403157', '#ffca75', 0, 119)
  p.band('#ffca75', '#344a75', 119, 270)
  for (const layer of [0, 1, 2]) {
    for (let x = 0; x < width; x += 8) {
      const delta = Math.abs(x - 385) / 365
      const h = Math.round(layer * 28 + 60 + 20 * Math.cos(x * 0.058) + 130 * delta + p.int(-4, 11))
      p.rect(['#874e6c', '#633968', '#262751'][layer], x, h, 11, 270 - h)
    }
  }
  // Mine carts suspended above a canyon.
  for (const x of [116, 286, 462, 640]) {
    for (let y = 94; y < 270; y += 39) {
      p.rect('#522e46', x, y, 10, 39)
      p.rect('#c56842', x + 2, y, 3, 39)
      p.line('#592f50', x, y + 3, x + 171, y + 38, 4)
      p.line('#713d4a', x + 171, y + 3, x, y + 38, 4)
    }
  }
  p.rect('#49284a', 0, 87, width, 8)
  p.rect('#f7ad59', 0, 87, width, 2)
  for (let x = 0; x < width; x += 12) p.rect('#5d2745', x, 82, 4, 7)
  for (const x of [235, 423, 522]) {
    p.line('#522b51', x, 86, x, 122, 3)
    p.rect('#342450', x - 17, 117, 36, 24)
    p.rect('#af675b', x - 13, 120, 28, 18)
    p.rect('#ffb667', x - 17, 118, 36, 3)
    for (let i = 0; i < 5; i++) p.rect('#77425a', x - 13 + i * 6, 123, 2, 13)
    p.oval('#ff933b', x, 131, 4)
    p.glow(x, 131, 16, '#ff953d')
  }
  for (const x of [36, 141, 187, 364, 587, 683, 739]) {
    const y = x === 364 ? 265 : 211
    for (let j = -2; j <= 2; j++) {
      const { fill, line } = figure(p, x, y, p.int(6, 13) * 0.1, j * 0.34)
      fill('#093663', [
        [-21, 0],
        [-20, -54],
        [0, -86],
        [20, -49],
        [21, 0],
      ])
      fill('#137e8b', [
        [-19, 0],
        [-18, -53],
        [0, -82],
        [18, -49],
        [18, 0],
      ])
      fill('#17cfa8', [
        [-18, -53],
        [0, -82],
        [3, -40],
        [0, -6],
      ])
      fill('#6ffbd5', [
        [-18, -53],
        [0, -82],
        [3, -40],
      ])
      line(
        '#bafae9',
        [
          [0, -82],
          [3, -40],
          [15, -45],
        ],
        2,
      )
    }
    p.oval('#212046', x, y + 16, 95, 35)
    p.glow(x, y - 36, 50, '#41ffc6')
  }
  for (let x = 0; x < width; x += 9) {
    const y = Math.round(15 + Math.cos(x * 0.01) ** 2 * 40 + p.int(0, 32))
    p.polygon('#38224f', [
      [x - 25, 0],
      [x + 15, 0],
      [x + 5, y],
      [x, y + 9],
      [x - 3, y - 6],
    ])
    p.polygon('#894e65', [
      [x - 25, 0],
      [x - 12, 11],
      [x, y + 9],
      [x - 4, y - 2],
    ])
    p.rect('#c37e66', x + 4, y - 12, 2, p.int(3, 11))
  }
  p.rect('#2732646b', 0, 0, width, 270)
}

function sail(p: Brush) {
  seascape(p, 'port', 231, 346, 93)
  for (let x = 8; x < width; x += 68) cloud(p, x, p.int(158, 192), p.int(101, 165), 'port')
  for (let x = 12; x < width; x += 51) cloud(p, x, p.int(189, 226), p.int(76, 150), 'cliff')
  for (const [x, y, s] of [
    [183, 122, 1.01],
    [288, 96, 0.64],
    [509, 138, 1.34],
    [611, 78, 0.73],
  ]) {
    boat(p, x, y, s)
    const { line, fill, dot } = figure(p, x, y, s)
    // Swept white wings under the airships' hulls.
    for (const dir of [-1, 1]) {
      fill('#824361', [
        [dir * 12, -3],
        [dir * 52, -19],
        [dir * 42, -4],
        [dir * 18, 4],
      ])
      fill(ivory, [
        [dir * 12, -4],
        [dir * 49, -17],
        [dir * 41, -6],
        [dir * 18, 3],
      ])
      line('#f49275', [
        [dir * 20, 0],
        [dir * 42, -9],
      ])
    }
    dot('#303168', 0, 1, 6)
    dot('#86e9f1', 0, 1, 3)
    dot(foam, -1, 1)
  }
  bunting(p, [61, 0], [221, 23], 21, 57)
  bunting(p, [526, -8], [721, 0], 26, 44)
  p.rect('#945b9a50', 0, 0, width, 270)
}

function foundry(p: Brush) {
  p.band('#241638', '#983742', 0, 124)
  p.band('#983742', '#ff8936', 124, 223)
  p.band('#ff8936', '#a92838', 223, 270)
  for (let x = 0; x < width; x += 42) {
    const y = p.int(20, 51)
    p.rect('#ec532d', x, y, 4, 229 - y)
    p.rect('#ffca4c', x, y + 65, 2, 164 - y)
    p.glow(x, 192, 38, '#ff9c52')
  }
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = 384 + 148 * i
    p.oval('#38193e', x, 128, 92)
    p.oval('#bb5b53', x, 128, 82)
    p.oval('#562044', x, 128, 75)
    p.oval('#f26233', x, 128, 59)
    p.rect('#f26233', x - 59, 128, 119, 100)
    p.oval('#ffb133', x, 144, 41)
    p.rect('#ffb133', x - 41, 145, 83, 90)
    for (let k = -2; k <= 2; k++) p.rect('#752847', x + 18 * k - 3, 68, 6, 149)
    for (const j of [-1, 1]) {
      p.rect('#491936', x + j * 74 - 12, 113, 24, 165)
      p.rect('#7e3847', x + j * 74 - 7, 113, 12, 165)
      p.rect('#f3753f', x + j * 74 - 6, 113, 3, 165)
    }
  }
  p.rect('#ffbc4c', 0, 219, width, 11)
  for (let j = 0; j < 110; j++) p.rect('#ed4f4a', p.int(0, width), p.int(222, 234), p.int(3, 19))
  for (let x = 0; x < width; x += 6) {
    const y = p.int(8, 16) + Math.round(Math.abs(Math.cos(x * 0.025)) * 39)
    p.rect('#322344', x, 0, 7, y)
    p.rect('#ff733d', x, y, 7, p.int(2, 5))
    if (p.int(0, 4) === 0) p.rect('#ffaf42', x + 2, y, 2, p.int(4, 18))
  }
  // A suspended crucible of molten gold.
  for (const x of [336, 432]) {
    for (let y = -1; y < 135; y += 12) {
      p.oval(ink, x, y, 5, 9)
      p.oval('#ab585d', x, y, 3, 6)
      p.rect(ink, x - 1, y - 2, 3, 7)
    }
  }
  p.polygon('#3e1b3d', [
    [322, 115],
    [446, 115],
    [424, 184],
    [344, 184],
  ])
  p.polygon('#923545', [
    [332, 119],
    [437, 119],
    [418, 176],
    [349, 176],
  ])
  p.oval(ink, 384, 115, 64, 14)
  p.oval('#ffb438', 384, 115, 58, 10)
  p.oval('#fff9ac', 384, 117, 47, 8)
  for (const y of [135, 169]) p.rect('#722447', 342, y, 84, 6)
  for (let x = 349; x <= 422; x += 15) p.oval('#ffc14d', x, 137, 2)
  p.rect('#ff8537', 370, 124, 20, 97)
  p.rect('#ffd346', 374, 124, 8, 95)
  p.glow(384, 116, 96, '#ffd448')
  for (let i = 0; i < 125; i++) p.rect('#fda824', p.int(0, width), p.int(33, 235), 1, p.int(1, 3))
  p.rect('#43123679', 0, 0, width, 270)
}

function rifts(p: Brush) {
  p.band('#151039', '#6534b4', 0, 134)
  p.band('#6534b4', '#1d1345', 134, 270)
  stars(p)
  for (const r of [102, 80, 57, 43, 29, 13]) {
    p.oval('#ff84cc', 384, 133, r)
    p.oval('#302454', 384, 133, r - 2)
    p.oval('#3d2f78', 384, 133, r - 9)
    for (let i = 0; i < 12; i++) {
      const { dot, line } = figure(p, 384, 133, 1, (i * Math.PI) / 6)
      dot('#a487ff', 0, -r, 3)
      line('#944bbd', [
        [0, -r],
        [0, 7 - r],
      ])
    }
  }
  p.glow(384, 134, 100, '#b159e4')
  for (const edge of [1, -1]) {
    for (let j = 0; j < 26; j++) {
      const x = 384 + edge * p.int(50, 350),
        y = p.int(9, 261)
      const s = Math.pow(Math.abs(x - 384) / 250, 1.6) * 0.9 + 0.12
      const { fill, line } = figure(p, x, y, s, p.int(-90, 90) / 90)
      fill('#24183c', [
        [-20, -23],
        [5, -32],
        [29, -3],
        [8, 40],
        [-18, 22],
      ])
      fill('#5346c8', [
        [-20, -23],
        [5, -32],
        [5, -12],
        [-18, 22],
      ])
      fill('#b473ec', [
        [5, -32],
        [29, -3],
        [4, -7],
        [-20, -23],
      ])
      line(
        '#75cbff',
        [
          [-21, -23],
          [5, -32],
          [29, -3],
        ],
        2,
      )
    }
  }
  const line: Pair[] = [
    [449, -4],
    [365, 89],
    [397, 93],
    [342, 159],
    [396, 155],
    [322, 278],
  ]
  const { line: stroke } = figure(p, 0, 0)
  for (const [color, weight] of [
    ['#8516c98c', 23],
    ['#db50ed', 11],
    ['#61d9ff', 5],
    ['#eefaff', 2],
  ] as const)
    stroke(color, line, weight)
  p.rect('#2410466b', 0, 0, width, 270)
}

function targets() {
  const ring = new Brush(48, 48)
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const d = Math.hypot(x - 23.5, y - 23.5)
      if (d > 22.5 || d < 16.9) continue
      const c = d > 21.4 || d < 17.9 ? ink : d > 20 || d < 18.6 ? '#cc286c' : '#ff85b3'
      ring.rect(c, x, y)
    }
  }
  for (let i = 0; i < 8; i++) {
    const { dot } = figure(ring, 23.5, 23.5, 1, (i * Math.PI) / 4)
    dot(ink, 0, -20, 3)
    dot('#ff528d', 0, -20, 2)
    dot(ivory, 0, -20, 1.4)
  }
  ring.write('glide')
  const p = new Brush(36, 12)
  p.rect(ink, 0, 6, 36, 6)
  p.rect('#bf397a', 1, 7, 34, 3)
  p.rect(ink, 2, 2, 32, 6)
  p.rect('#ff5d9b', 3, 3, 30, 4)
  p.rect('#ffbdd6', 4, 3, 28, 2)
  for (const x of [6, 16, 26])
    p.stamp({ a: ink, w: ivory }, x - 1, 0, ['..aaa..', '.aawaa.', 'aawwwaa', 'awwawwa', 'aa...aa'])
  p.write('launch')
}

export function trialArt() {
  const scenes = { canopy, arc, quarry, sail, foundry, rifts } satisfies Record<
    keyof typeof trialSky,
    (p: Brush) => void
  >
  for (const [name, paint] of Object.entries(scenes)) {
    const p = new Brush(width, 270, 319 + name.length)
    paint(p)
    p.write('coast-' + name)
  }
  targets()
}
