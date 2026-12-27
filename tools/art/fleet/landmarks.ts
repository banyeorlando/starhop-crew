import { Brush, figure, ivory, ink, type Path, type Pair } from '../bay/paint.ts'

const dark = '#24204e',
  bronze = '#a54447',
  light = '#ffda69'
export function strut(p: Brush, x: number, y: number, x1: number, y1: number, size = 4) {
  p.line(dark, x - size / 2, y - size / 2, x1 - size / 2, y1 - size / 2, size)
  p.line(bronze, x - size / 2 + 1, y - size / 2 + 1, x1 - size / 2 + 1, y1 - size / 2 + 1, size - 2)
  p.line('#ffb352', x - size / 2 + 1, y - size / 2 + 1, x1 - size / 2 + 1, y1 - size / 2 + 1)
}
export function flag(p: Brush, x: number, y: number, s = 1, color = '#ff5352') {
  const { fill, line, dot } = figure(p, x, y, s)
  line(
    dark,
    [
      [0, 0],
      [0, -20],
    ],
    2,
  )
  fill(dark, [
    [0, -21],
    [11, -18],
    [24, -19],
    [17, -14],
    [24, -10],
    [13, -9],
    [0, -12],
  ])
  fill(color, [
    [1, -20],
    [11, -17],
    [21, -18],
    [15, -14],
    [20, -11],
    [13, -10],
    [1, -13],
  ])
  fill(light, [
    [2, -19],
    [8, -16],
    [2, -14],
  ])
  dot(light, 0, -21, 2)
}
export function clockface(p: Brush, x: number, y: number, s: number) {
  const { line, dot } = figure(p, x, y, s)
  for (const [c, r] of [
    [dark, 17],
    [bronze, 15],
    [light, 14],
    [dark, 12],
    ['#247fa0', 11],
    ['#5fe7d7', 9],
  ] as const)
    dot(c, 0, 0, r)
  for (let i = 0; i < 12; i++)
    dot(dark, Math.sin((i * Math.PI) / 6) * 9, -Math.cos((i * Math.PI) / 6) * 9, i % 3 ? 0.8 : 1.4)
  line(
    dark,
    [
      [-5, -4],
      [0, 0],
      [3, -7],
    ],
    2,
  )
  dot(light, 0, 0, 2)
}
export function turret(p: Brush, x: number, y: number, s: number, blue = true) {
  const { fill, line, dot } = figure(p, x, y, s)
  const shade = blue ? '#1d5782' : '#b13552'
  const paint = blue ? '#21b5bf' : '#f36843'
  fill(dark, [
    [-23, 0],
    [-21, -79],
    [21, -79],
    [24, 0],
  ])
  fill('#a55367', [
    [-21, -2],
    [-19, -80],
    [18, -80],
    [22, -2],
  ])
  fill('#f79663', [
    [-15, -2],
    [-15, -80],
    [18, -80],
    [20, -2],
  ])
  fill('#ffe3a4', [
    [-5, -2],
    [-5, -80],
    [17, -80],
    [19, -2],
  ])
  for (let i = 0; i < 38; i++) {
    const a = p.int(-18, 12),
      b = p.int(-64, -3)
    line(a < 0 ? '#793f6455' : '#cd644644', [
      [a, b],
      [a + p.int(2, 5), b],
    ])
  }
  for (const a of [-11, 1, 12]) {
    fill(dark, [
      [a - 3, -4],
      [a - 3, -21],
      [a, -24],
      [a + 3, -21],
      [a + 3, -4],
    ])
    fill('#5983b0', [
      [a - 2, -6],
      [a - 2, -20],
      [a, -22],
      [a + 2, -20],
      [a + 2, -6],
    ])
    line(light, [
      [a + 1, -20],
      [a + 1, -10],
    ])
  }
  for (const h of [-74, -31, -4]) {
    fill(dark, [
      [-26, h],
      [-24, h - 6],
      [24, h - 6],
      [26, h],
    ])
    line(
      '#db6047',
      [
        [-24, h - 2],
        [23, h - 2],
      ],
      2,
    )
    line('#ffcf66', [
      [-23, h - 5],
      [23, h - 5],
    ])
  }
  fill(dark, [
    [-31, -78],
    [-13, -100],
    [0, -127],
    [13, -100],
    [31, -78],
  ])
  fill(shade, [
    [-27, -80],
    [-11, -100],
    [0, -122],
    [11, -100],
    [27, -80],
  ])
  fill(paint, [
    [-9, -80],
    [0, -121],
    [10, -100],
    [25, -80],
  ])
  for (let i = 0; i < 5; i++) {
    const w = 21 - i * 4
    line(dark, [
      [-w, -85 - i * 7],
      [w - 1, -85 - i * 7],
    ])
    line(light, [
      [w - 7, -86 - i * 7],
      [w - 2, -86 - i * 7],
    ])
  }
  line(light, [
    [1, -121],
    [9, -100],
    [25, -81],
  ])
  line(ivory, [
    [-2, -101],
    [-7, -81],
  ])
  dot(light, 0, -124, 3)
  clockface(p, x, y - 55 * s, s)
  flag(p, x, y - 125 * s, s)
}

export function zeppelin(p: Brush, x: number, y: number, s: number) {
  const { line, fill, dot } = figure(p, x, y, s, -0.1)
  for (const side of [-1, 1]) {
    const f: Pair[] = [
      [-40, 7 * side],
      [-81, 32 * side],
      [-95, 32 * side],
      [-86, 4 * side],
      [-61, 0],
    ]
    fill(dark, f)
    fill('#cf3553', [
      [-53, 7 * side],
      [-81, 30 * side],
      [-92, 30 * side],
      [-84, 6 * side],
    ])
    line(
      '#ffad51',
      [
        [-85, 8 * side],
        [-90, 29 * side],
        [-79, 28 * side],
      ],
      2,
    )
  }
  for (const a of [-51, -22, 23, 51]) {
    line(
      ink,
      [
        [a, 15],
        [a * 0.55, 64],
      ],
      2,
    )
    line(light, [
      [a, 15],
      [a * 0.55, 64],
    ])
  }
  dot(dark, -1, 0, 77, 40)
  dot('#952954', 0, 0, 75, 38)
  dot('#ec4c4c', 0, -5, 74, 32)
  dot('#ff9b48', 4, -12, 66, 24)
  dot('#ffcf69', 9, -21, 51, 14)
  for (const a of [-60, -29, 15, 51]) {
    const b = 36 * Math.sqrt(1 - (a / 74) ** 2)
    const u = a * 0.3
    const strip = (k: number) =>
      [
        [a + k, -b],
        [a + u + k, -b * 0.6, a + u + k, b * 0.58, a + k, b],
      ] as Path
    line('#833155', strip(-2), 9)
    line('#fff4b9', strip(-1), 6)
    line('#f5a252', strip(3), 2)
  }
  for (const a of [-1, 1]) {
    line(
      dark,
      [
        [-74, 2],
        [-31, 2 + a * 10, 28, 2 + a * 10, 73, 2],
      ],
      3,
    )
    line(light, [
      [-74, 1],
      [-31, 1 + a * 10, 28, 1 + a * 10, 73, 1],
    ])
  }
  dot(dark, 0, 3, 21)
  dot('#ffdb58', 0, 3, 19)
  dot('#9a3a43', 0, 3, 17)
  dot('#244583', 0, 3, 15)
  fill('#62fff1', [
    [0, -11],
    [4, -1],
    [14, 3],
    [4, 7],
    [0, 17],
    [-4, 7],
    [-14, 3],
    [-4, -1],
  ])
  dot(ivory, 0, 3, 4)
  for (const dx of [-68, 68]) {
    dot(dark, dx, 2, 7)
    dot(light, dx, 2, 5)
    dot('#fff4ad', dx, 2, 3)
  }
  line(
    ivory,
    [
      [-48, -22],
      [-24, -34, 12, -36, 36, -28],
    ],
    2,
  )
  fill(dark, [
    [-42, 51],
    [-18, 52],
    [-13, 42],
    [9, 42],
    [16, 52],
    [47, 47],
    [35, 66],
    [18, 71],
    [-29, 69],
  ])
  fill('#523061', [
    [-38, 53],
    [43, 49],
    [33, 63],
    [20, 68],
    [-28, 66],
  ])
  fill('#c55642', [
    [-32, 56],
    [40, 51],
    [28, 61],
    [-27, 62],
  ])
  fill('#318894', [
    [-18, 52],
    [-12, 44],
    [8, 44],
    [13, 52],
  ])
  line(
    light,
    [
      [-40, 53],
      [17, 54],
      [45, 48],
    ],
    3,
  )
  line(
    '#ed8c38',
    [
      [-29, 65],
      [18, 66],
      [34, 61],
    ],
    2,
  )
  for (const a of [-23, -11, 1, 13, 25]) {
    dot(dark, a, 59, 4)
    dot('#ffd84d', a, 59, 3)
    dot(ivory, a, 58, 1)
  }
  line(
    dark,
    [
      [-44, 61],
      [-29, 61],
    ],
    3,
  )
  dot('#6cfaf6', -44, 61, 2, 10)
  line(
    light,
    [
      [38, 57],
      [48, 49],
      [48, 44],
    ],
    2,
  )
}
export function halo(p: Brush, x: number, y: number, r: number, color: string, phase: number) {
  for (let i = 0; i < r * 8; i++) {
    const a = (i * Math.PI) / (r * 4)
    const u = Math.cos(a),
      v = Math.sin(a)
    p.rect(color, x + u * r, y + v * r)
    if (i % 8 === 0) p.line(color, x + u * (r - 3), y + v * (r - 3), x + u * r, y + v * r)
  }
  for (let j = 0; j < 8; j++) {
    const a = phase + (j * Math.PI) / 4,
      u = Math.round(x + r * Math.cos(a)),
      v = Math.round(y + r * Math.sin(a))
    p.oval(ink, u, v, 5)
    p.oval(light, u, v, 4)
    p.oval(color, u, v, 3)
    p.glint(u, v, ivory, 1)
  }
}
export function corsair(p: Brush, x: number, y: number, s: number) {
  const { fill, line, dot } = figure(p, x, y, s)
  for (const a of [-1, 1]) {
    const sword = figure(p, x, y, s, 0.92 * a)
    sword.fill(ink, [
      [-6, 52],
      [-8, -87],
      [0, -117],
      [10, -90],
      [5, 52],
    ])
    sword.fill('#8799de', [
      [-4, 50],
      [-6, -87],
      [0, -109],
      [7, -90],
      [3, 50],
    ])
    sword.fill(ivory, [
      [-4, 0],
      [-5, -87],
      [0, -109],
      [0, 0],
    ])
    sword.line(
      light,
      [
        [-15, 52],
        [14, 52],
      ],
      4,
    )
    sword.line(
      dark,
      [
        [0, 52],
        [0, 82],
      ],
      8,
    )
    sword.line(
      '#c54e55',
      [
        [0, 52],
        [0, 80],
      ],
      4,
    )
    sword.dot(light, 0, 81, 6)
  }
  for (const [c, h, r] of [
    [dark, -6, 54],
    ['#823552', -6, 51],
    ['#d3615c', -10, 46],
    ['#ffd594', -17, 40],
  ] as const)
    dot(c, 0, h, r)
  fill(dark, [
    [-50, -7],
    [-42, -18],
    [-25, -20],
    [0, -14],
    [25, -20],
    [42, -18],
    [50, -7],
    [48, 15],
    [32, 23],
    [26, 55],
    [-26, 55],
    [-32, 23],
    [-48, 15],
  ])
  fill('#a96a95', [
    [-38, -4],
    [38, -4],
    [26, 16],
    [22, 48],
    [-22, 48],
    [-26, 16],
  ])
  fill('#ffdda5', [
    [-35, -4],
    [32, -4],
    [16, 19],
    [12, 45],
    [-22, 45],
    [-28, 13],
  ])
  for (const a of [-1, 1]) {
    const eye = figure(p, x + 24 * a * s, y + 2 * s, s, -0.37 * a)
    eye.dot(dark, 0, 0, 20, 15)
    eye.dot('#842058', 0, 1, 16, 12)
    eye.dot('#ff344e', 0, 2, 9, 7)
    eye.dot('#ffd14a', 0, 1, 6, 5)
    eye.dot(ivory, 1, 0, 3)
    line(
      dark,
      [
        [4 * a, 0],
        [48 * a, -18],
      ],
      5,
    )
    line(
      light,
      [
        [7 * a, -6],
        [42 * a, -20],
      ],
      4,
    )
  }
  fill(dark, [
    [0, 13],
    [7, 26],
    [-7, 26],
  ])
  for (let j = -2; j <= 2; j++)
    line(
      dark,
      [
        [j * 9, 32],
        [j * 10, 54],
      ],
      3,
    )
  fill(dark, [
    [-43, -63],
    [-18, -48],
    [0, -77],
    [18, -48],
    [43, -63],
    [32, -24],
    [-32, -24],
  ])
  fill('#f68035', [
    [-38, -57],
    [-16, -43],
    [0, -70],
    [16, -43],
    [38, -57],
    [30, -28],
    [-30, -28],
  ])
  line(
    '#fff497',
    [
      [-37, -56],
      [-15, -41],
      [0, -68],
      [16, -41],
      [36, -56],
    ],
    3,
  )
  line(
    '#ffeb81',
    [
      [-30, -30],
      [30, -30],
    ],
    3,
  )
  dot(ink, 0, -43, 10)
  dot('#74e6fd', 0, -43, 7)
  dot(ivory, -2, -45, 3)
}
