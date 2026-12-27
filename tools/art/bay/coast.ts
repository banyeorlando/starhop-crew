import { Brush, figure, ivory, foam, type Pair } from './paint.ts'

const palettes = {
  port: [
    '#2560b8',
    '#2bc4e4',
    '#ffeeba',
    '#fff7d8',
    '#a7f5f3',
    '#86cae7',
    '#76b9cd',
    '#3984ab',
    '#5be3dd',
    '#0875ba',
    '#163879',
  ],
  cliff: [
    '#6553b2',
    '#ff8498',
    '#ffe77a',
    '#ffedb1',
    '#ffc796',
    '#ec87a4',
    '#c57dad',
    '#745896',
    '#ffba82',
    '#9a6cb5',
    '#393075',
  ],
  storm: [
    '#171437',
    '#584b9a',
    '#f290b7',
    '#b78ebb',
    '#695da4',
    '#484081',
    '#564b91',
    '#30377b',
    '#7b73c0',
    '#243c98',
    '#172054',
  ],
  tempest: [
    '#130f38',
    '#512671',
    '#fe6968',
    '#fa8a7a',
    '#bd4069',
    '#772e60',
    '#80355b',
    '#4e1949',
    '#ed455a',
    '#97305c',
    '#210934',
  ],
  mist: [
    '#10498a',
    '#4691cf',
    '#bbfff2',
    '#effdf5',
    '#93dcea',
    '#709cda',
    '#6daac1',
    '#3d72a2',
    '#8aced5',
    '#3260af',
    '#293272',
  ],
} as const
type Light = keyof typeof palettes

export function cloud(p: Brush, x: number, y: number, w: number, light: Light) {
  const [, , , white, lightShade, shade] = palettes[light]
  const count = 10
  const lobes = Array.from({ length: count }, (_, j) => {
    const u = j / (count - 1)
    const r = Math.round(w * (0.05 + 0.1 * Math.sin(Math.PI * u)) * p.int(6, 14) * 0.1)
    return { x: Math.round(x + w * (u - 0.5)), y: Math.round(y - r * 0.66), r }
  })
  for (const b of lobes) p.oval(white, b.x, b.y, b.r, b.r)
  for (const b of lobes) {
    p.oval(lightShade, b.x + 1, b.y + Math.floor(b.r * 0.32), b.r - 1, Math.floor(b.r * 0.9))
    p.oval(white, b.x - Math.floor(0.33 * b.r), b.y - 1, Math.floor(b.r * 0.66))
    p.oval(shade, b.x, b.y + Math.floor(0.72 * b.r), b.r, Math.floor(b.r * 0.5))
  }
  for (let j = 0; j < w * 0.7; j++) {
    const u = x + p.int(-w / 2, w / 2),
      v = y + p.int(-w / 12, w / 11)
    p.rect(j % 6 === 0 ? white : j % 2 ? lightShade : shade, u, v, p.int(2, 11))
  }
}

export function seabird(p: Brush, x: number, y: number, s: number, light = false) {
  const { line } = figure(p, x, y, s)
  line(light ? '#fffcdd' : '#354e84', [
    [-7, -3],
    [-2, -3],
    [0, 0],
    [3, -2],
    [7, -2],
  ])
  line(light ? '#fffcdd' : '#354e84', [
    [-2, -2],
    [0, 0],
    [0, 1],
  ])
}

export function seascape(p: Brush, light: Light, horizon: number, sunX: number, sunY: number) {
  const { width: w, height: h } = p.canvas
  const [top, blue, gold, white, , , , , surf, wave, deep] = palettes[light]
  const eclipse = light === 'tempest'
  const moon = light === 'storm' || eclipse
  const sun = eclipse ? '#ff8d57' : moon ? '#ffddcb' : '#fffdcb'
  const radius = eclipse ? 51 : moon ? 22 : 31
  p.band(top, blue, 0, Math.round(sunY * 0.8))
  p.band(blue, gold, Math.round(sunY * 0.8), horizon)
  if (moon || light === 'cliff') {
    for (let i = 0; i < w * 0.37; i++) {
      const x = p.int(0, w),
        y = p.int(1, sunY)
      if (i % 15 === 0) p.glint(x, y, ivory + '66', 1)
      else p.rect(white + '99', x, y, 1)
    }
  }
  p.glow(sunX, sunY, radius * 3, sun)
  p.glow(sunX, sunY, radius * 2, sun)
  p.oval(sun, sunX, sunY, radius)
  if (eclipse) {
    p.oval('#fe455d', sunX, sunY, 49)
    p.oval('#b02757', sunX + 2, sunY - 3, 43)
    p.oval('#4c1f59', sunX + 4, sunY - 5, 40)
    p.oval('#211438', sunX + 6, sunY - 7, 38)
    p.glint(sunX - 36, sunY + 34, '#ffdf9f', 5)
  } else if (moon) p.oval('#d57faa', sunX - 5, sunY - 4, radius - 4)
  for (let j = 0; j < w * 0.16; j++) {
    const x = p.int(0, w),
      y = p.int(1, horizon)
    p.rect(white + '47', x, y, p.int(4, 34))
    p.rect(white + '25', x - 9, y + 2, p.int(1, 12))
  }
  for (let i = 0; i < w + 90; i += 61) {
    cloud(p, i, p.int(horizon - 63, horizon - 24), p.int(70, 152), light)
    if (p.int(0, 3) > 0) cloud(p, i, p.int(30, horizon - 77), p.int(25, 63), light)
  }
  for (let i = 0; i < w + 60; i += 49) cloud(p, i, p.int(horizon - 18, horizon), p.int(59, 119), light)
  for (let i = 0; i < 65; i++)
    p.rect(
      gold +
        Math.round((185 * i) / 65)
          .toString(16)
          .padStart(2, '0'),
      0,
      horizon - 65 + i,
      w,
    )
  // Skia blends the far islands into the illuminated horizon.
  for (let layer = 0; layer < 2; layer++) {
    let drift = 0
    const ridge = palettes[light][6 + layer]
    for (let i = 0; i < w; i++) {
      drift = Math.max(-4, Math.min(4, drift + p.int(-1, 1)))
      const x = i + 135 * layer
      const r = Math.cos(x / 24) + Math.cos(x / 33) + Math.cos(x / 7) * 0.27
      const height = Math.round((layer ? 7 : 13) * Math.max(0, r + 0.81) + drift)
      if (height > 0) {
        p.rect(ridge, i, horizon - height, 1, height)
        if (i % 3 === 0) p.rect(ridge, i, horizon - height - p.int(1, 5), 1, 6)
      }
    }
    for (let j = 0; j < 19; j++) p.rect(gold + '07', 0, horizon - j - 1, w, j + 1)
  }
  p.band(surf, wave, horizon, horizon + 34)
  p.band(wave, deep, horizon + 34, h)
  p.rect(white, 0, horizon, w)
  for (let j = 0; j < w * 1.9; j++) {
    const x = p.int(0, w),
      y = p.int(horizon, h)
    const gleam = Math.abs(x - sunX) < p.int(3, 16 + (y - horizon) * 0.7)
    p.rect(gleam ? sun + (j % 3 ? 'ce' : 'aa') : j % 3 ? white + '59' : deep + '55', x, y, p.int(2, 17))
    if (j % 106 === 0) p.glint(x, y, white, p.int(1, 2))
  }
}

// Broken columns of rock and a planted headland. Silhouette and detail use the same palette.
export function cape(p: Brush, x: number, y: number, w: number, bottom: number, distant = false) {
  const { width } = p.canvas
  const stone = distant
    ? ['#447db3', '#5b9ebf', '#3695b0', '#3782a1']
    : ['#2d4578', '#37629b', '#433a6e', '#2a3670']
  const leaves = distant
    ? ['#3ea1b3', '#4ebcb0', '#6aceaa', '#95dda2']
    : ['#10527f', '#147e86', '#1da67a', '#6ede77']
  const left = Math.round(x - w / 2)
  for (let i = 0; i < w; i += 4) {
    const u = left + i,
      v = Math.floor(y + 33 * Math.pow(Math.abs(i / w - 0.5) * 2, 5) + p.int(-1, 2))
    const rock = stone[p.int(0, 3)]
    const span = p.int(5, 14)
    p.rect(rock, u, v, span, bottom - v)
    for (let j = 0; j < 4; j++) {
      const row = p.int(v, bottom)
      p.rect(stone[p.int(0, 3)], u + p.int(-2, 2), row, p.int(1, 5), Math.min(bottom - row, p.int(3, 17)))
    }
    p.rect(leaves[0], u, v, span, p.int(5, 12))
    p.oval(leaves[1], u, v, 4, 4)
    p.oval(leaves[2], u - 1, v - 1, 4, 3)
    p.rect(leaves[3], u - 2, v - 4, 5, 2)
    for (let j = 0; j < p.int(0, 4); j++) p.rect(leaves[p.int(1, 3)], u + j, v + 1, 1, p.int(4, 15))
  }
  for (let i = 0; i < w * 0.8; i++) {
    const u = left + p.int(-5, w + 5),
      v = bottom + p.int(-1, 4)
    if (u > width) continue
    p.rect(i % 3 ? foam + '9e' : '#1e3a7f79', u, v, p.int(3, 13))
  }
  for (let side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const u = x + side * p.int(Math.floor(w * 0.22), Math.floor(w * 0.4))
      const v = y + p.int(2, 12),
        h = p.int(10, 39)
      p.line(leaves[0], u, v, u, v - h)
      for (let j = 0; j < h; j += 2) {
        const r = Math.round(j * 0.15 + (j % 5) * 0.5)
        p.rect(leaves[0], u - r, v - h + j, 2 * r + 1, 2)
        p.rect(leaves[1], u - r, v - h + j, r + 1, 2)
        if (j % 4 === 0) p.rect(leaves[3], u - r, v - h + j, 2)
      }
    }
  }
}

export function lighthouse(p: Brush, x: number, y: number, s: number) {
  const { fill, line, dot } = figure(p, x, y, s)
  const coal = '#243260',
    wall = '#f8e8cf',
    red = '#ec4744'
  const section = (color: string, x1: number, x2: number, y1: number, y2: number) =>
    fill(color, [
      [-x1, y1],
      [x1, y1],
      [x2, y2],
      [-x2, y2],
    ])
  section(coal, 17, 10, 0, -79)
  section(wall, 15, 9, -1, -78)
  for (let i = 0; i < 3; i++) {
    section(red, 15 - i * 2, 14 - i * 2, -4 - i * 25, -16 - i * 25)
    section('#ff9552', 15 - i * 2, 14 - i * 2, -14 - i * 25, -16 - i * 25)
  }
  fill('#15215d85', [
    [4, -78],
    [10, -78],
    [15, -1],
    [5, -1],
  ])
  fill('#5c508350', [
    [0, -78],
    [7, -78],
    [10, -1],
    [1, -1],
  ])
  line(ivory, [
    [-11, -11],
    [-7, -74],
  ])
  for (let i = 0; i < 3; i++) {
    const j = -25 * i - 10
    line(
      '#ffd47a',
      [
        [-4, j],
        [-4, j - 6],
      ],
      6,
    )
    line(
      coal,
      [
        [-4, j],
        [-4, j - 6],
      ],
      4,
    )
    line(
      '#3285ad',
      [
        [-4, j - 1],
        [-4, j - 5],
      ],
      2,
    )
  }
  section(coal, 17, 17, -72, -77)
  section(coal, 12, 12, -77, -96)
  section('#b54154', 11, 11, -77, -94)
  section('#f4b03a', 9, 9, -80, -92)
  section('#fff8b1', 8, 8, -82, -91)
  section(coal, 14, 14, -94, -96)
  section(coal, 14, 2, -96, -108)
  section(red, 12, 2, -96, -106)
  fill('#b53150', [
    [1, -106],
    [9, -96],
    [1, -96],
  ])
  line('#ffe58b', [
    [-10, -96],
    [-2, -105],
  ])
  line(
    coal,
    [
      [0, -105],
      [0, -123],
    ],
    2,
  )
  fill(red, [
    [1, -122],
    [16, -119],
    [10, -117],
    [16, -114],
    [1, -115],
  ])
  line('#ffb33e', [
    [1, -122],
    [16, -119],
  ])
  dot('#ffc34e', 0, -108, 2)
  for (const j of [-15, -10, -5, 0, 5, 10, 15])
    line(coal, [
      [j, -76],
      [j, -81],
    ])
  line(coal, [
    [-16, -81],
    [16, -81],
  ])
  for (const j of [-10, -4, 4, 10])
    line(
      coal,
      [
        [j, -94],
        [j, -81],
      ],
      1.3,
    )
  line(wall, [
    [-16, -76],
    [16, -76],
  ])
}

export function rotor(p: Brush, x: number, y: number, s: number, a: number) {
  const { dot } = figure(p, x, y, s)
  for (let i = 0; i < 4; i++) {
    const { fill, line } = figure(p, x, y, s, a + (i * Math.PI) / 2)
    line(
      '#543c66',
      [
        [0, 0],
        [0, -47],
      ],
      2,
    )
    fill('#1b2358', [
      [-1, -9],
      [9, -9],
      [14, -47],
      [-1, -47],
    ])
    fill('#ffecb0', [
      [0, -10],
      [8, -10],
      [13, -46],
      [0, -46],
    ])
    fill('#ffc072', [
      [5, -10],
      [8, -10],
      [13, -46],
      [7, -46],
    ])
    for (let j = 0; j <= 4; j++)
      line('#a96356', [
        [0, -10 - j * 7],
        [8 + j, -10 - j * 7],
      ])
    fill('#d73e4b', [
      [0, -39],
      [12, -39],
      [13, -46],
      [0, -46],
    ])
  }
  dot('#46215a', 0, 0, 6)
  dot('#fa8a33', 0, 0, 4)
  dot(ivory, -1, -1, 2)
}

export function cottage(p: Brush, x: number, y: number, s: number, blue = false) {
  const { fill, line, dot } = figure(p, x, y, s)
  const dark = '#342c5d'
  const roof = blue ? '#166991' : '#dd4741',
    glow = blue ? '#3ab1c2' : '#ffa253'
  fill(dark, [
    [-19, -1],
    [-19, -24],
    [19, -24],
    [19, 0],
    [-19, 0],
  ])
  fill('#ffddae', [
    [-18, -1],
    [-18, -24],
    [18, -24],
    [18, -1],
  ])
  fill('#ba7c86', [
    [-18, -1],
    [-18, -24],
    [1, -24],
    [1, -1],
  ])
  line(
    dark,
    [
      [-11, -19],
      [-11, -36],
    ],
    5,
  )
  line(
    '#ffad61',
    [
      [-11, -25],
      [-11, -35],
    ],
    2,
  )
  fill(dark, [
    [-24, -21],
    [-8, -35],
    [12, -35],
    [24, -21],
    [23, -18],
    [-24, -18],
  ])
  fill(roof, [
    [-22, -21],
    [-8, -34],
    [12, -34],
    [23, -20],
    [-22, -20],
  ])
  fill(glow, [
    [-20, -20],
    [-8, -34],
    [10, -34],
    [0, -20],
  ])
  for (let j = 0; j < 4; j++)
    line(roof, [
      [-19 + 3 * j, -21 - 3 * j],
      [-3 + j * 3, -21 - j * 3],
    ])
  fill(dark, [
    [0, -19],
    [11, -34],
    [22, -19],
  ])
  fill('#ffdeab', [
    [3, -18],
    [11, -32],
    [19, -18],
  ])
  dot(dark, 11, -24, 3)
  dot('#ffd44a', 11, -24, 2)
  for (const j of [-13, -6, 4]) {
    line(
      dark,
      [
        [j, -7],
        [j, -13],
      ],
      5,
    )
    line(
      '#ffbf4a',
      [
        [j, -8],
        [j, -12],
      ],
      3,
    )
    dot(ivory, j, -12, 0.7)
  }
  line(
    dark,
    [
      [12, -1],
      [12, -13],
    ],
    7,
  )
  line(
    '#874458',
    [
      [12, -1],
      [12, -11],
    ],
    5,
  )
  line(
    dark,
    [
      [-20, 0],
      [20, 0],
    ],
    2,
  )
}

export function boat(p: Brush, x: number, y: number, s: number, angle = 0, broken = false) {
  const { fill, line } = figure(p, x, y, s, angle)
  const dark = '#1a2650',
    hull = '#944458',
    rim = '#ffb047'
  fill(dark, [
    [-32, -12],
    [31, -12],
    [23, 0],
    [-23, 0],
  ])
  fill(hull, [
    [-29, -11],
    [29, -11],
    [22, -2],
    [-23, -2],
  ])
  line(rim, [
    [-28, -9],
    [28, -9],
  ])
  line(dark, [
    [-26, -5],
    [26, -5],
  ])
  for (let j = -16; j < 25; j += 9)
    line(
      dark,
      [
        [j, -11],
        [j, -6],
      ],
      2,
    )
  line(
    dark,
    [
      [0, -11],
      [0, -55],
    ],
    2,
  )
  line(rim, [
    [1, -15],
    [1, -53],
  ])
  if (broken) {
    line(
      dark,
      [
        [-17, -9],
        [-17, -31],
      ],
      2,
    )
    line(dark, [
      [-26, -12],
      [0, -47],
      [21, -15],
    ])
    line(
      dark,
      [
        [-21, -40],
        [18, -34],
      ],
      2,
    )
    fill('#ab8297', [
      [1, -35],
      [16, -33],
      [14, -30],
      [15, -27],
      [9, -28],
      [6, -21],
      [2, -23],
    ])
    fill('#98729b', [
      [-17, -39],
      [-2, -36],
      [-5, -21],
      [-8, -28],
      [-12, -23],
      [-14, -31],
      [-16, -27],
    ])
    return
  }
  fill('#ffc894', [
    [-3, -48],
    [-3, -15],
    [-28, -15],
  ])
  fill(ivory, [
    [-3, -48],
    [-7, -19],
    [-28, -15],
  ])
  fill('#ff7350', [
    [3, -48],
    [23, -16],
    [4, -16],
  ])
  fill('#fff5cc', [
    [4, -43],
    [19, -19],
    [5, -19],
  ])
  fill('#ff6254', [
    [0, -56],
    [14, -53],
    [0, -50],
  ])
  line(foam, [
    [-31, 0],
    [-18, 1],
    [22, 1],
    [32, -1],
  ])
}

export function bunting(p: Brush, a: Pair, b: Pair, n: number, depth: number) {
  const colors = [ivory, '#ff505e', '#ffcd58', '#13c9c2']
  const point = (i: number): Pair => {
    const f = i / n
    return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]) + 4 * depth * f * (1 - f)]
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = point(i),
      [u, v] = point(i + 1)
    p.polygon(colors[i % 4], [
      [x + 1, y],
      [u - 1, v],
      [x + (u - x) * 0.7, v + Math.abs(u - x) * 1.3],
    ])
    p.line('#382c4e', x, y, u, v)
  }
}
