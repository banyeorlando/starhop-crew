import { Brush, figure, ink, ivory, foam, type Path } from './paint.ts'

const openSea = ['#253284', '#2956ba', '#208ddb', '#23d1e5', '#7effeb', '#83ade0', '#ffb93c']
const bloodMoon = ['#342367', '#522986', '#8551bb', '#ec4978', '#ffa45d', '#9383c0', '#ff6e62']

// The tail, far fin and near fin follow different parts of the swimming stroke.
export function leviathan(p: Brush, x: number, y: number, phase: number, scale = 1, angle = 0, tempest = false) {
  const { fill, line, dot, pos } = figure(p, x, y, scale, angle)
  const [deep, sea, sky, aqua, mint, shell, gold] = tempest ? bloodMoon : openSea
  const turn = Math.cos(phase)
  const pulse = Math.sin(phase)
  const base = 29 + 5 * pulse
  const tip = 25 + 8 * Math.sin(phase - 0.53)
  const fin = 52 + 5 * turn
  const back = 50 - 3 * turn
  const breath = Math.sin(phase + 0.7)

  // Far flipper, dorsal ridge and fan-shaped forked flukes.
  fill(ink, [
    [29, 34],
    [54, 40],
    [45, back - 4, 31, back + 5, 18, back],
    [26, back - 4, 32, 42, 29, 34],
  ])
  fill(deep, [
    [34, 37],
    [50, 40],
    [44, back - 3, 33, back + 2, 22, back],
    [30, back - 4],
  ])
  fill(sea, [
    [33, 37],
    [42, 41],
    [39, back - 5, 28, back, 22, back],
  ])
  const fluke: Path = [
    [103, base - 3],
    [111, tip - 1, 109, tip - 14, 128, tip - 16],
    [122, tip - 10, 123, tip - 5, 120, tip],
    [124, tip, 130, tip - 2, 134, tip + 1],
    [127, tip + 3, 124, tip + 14, 113, tip + 9],
    [105, base + 4],
  ]
  fill(ink, fluke)
  fill(deep, [
    [104, base - 2],
    [112, tip + 1, 111, tip - 12, 125, tip - 14],
    [120, tip - 11, 122, tip - 5, 117, tip + 2],
    [121, tip + 2, 126, tip, 130, tip + 1],
    [125, tip + 3, 122, tip + 12, 114, tip + 7],
    [104, base + 3],
  ])
  fill(sky, [
    [107, base - 1],
    [114, tip - 1, 111, tip - 10, 125, tip - 14],
    [119, tip - 9, 119, tip - 1, 113, tip + 2],
  ])
  line(mint, [
    [111, tip],
    [115, tip - 9, 119, tip - 12, 124, tip - 13],
  ])
  fill(aqua, [
    [117, tip + 3],
    [121, tip + 3, 126, tip + 1, 129, tip + 1],
    [125, tip + 3, 120, tip + 7, 117, tip + 3],
  ])
  line(sea, [
    [111, tip + 4],
    [116, tip + 9, 121, tip + 7, 123, tip + 6],
  ])
  fill(ink, [
    [56, 14],
    [64, 11, 69, 4, 82, 5],
    [78, 12, 81, 16, 89, 21],
  ])
  fill(sky, [
    [60, 14],
    [66, 12, 71, 6, 80, 6],
    [76, 12, 80, 16, 85, 20],
  ])
  line(mint, [
    [65, 12],
    [72, 9],
    [79, 6],
  ])
  fill(deep, [
    [69, 13],
    [77, 8],
    [77, 13],
    [80, 17],
  ])

  // Upper hull, cool rim light and the ridged pale ventral surface.
  fill(ink, [
    [3, 27],
    [4, 15, 18, 7 + breath, 39, 7 + breath],
    [63, 6, 79, 15, 96, base - 6],
    [100, base - 4, 105, base - 4, 110, base - 5],
    [112, base + 3],
    [93, base + 4, 78, 47, 47, 47],
    [23, 47, 2, 41, 3, 27],
  ])
  fill(deep, [
    [5, 27],
    [6, 17, 19, 9 + breath, 39, 9 + breath],
    [64, 8, 80, 17, 96, base - 5],
    [100, base - 3, 105, base - 3, 111, base - 4],
    [111, base + 1],
    [89, base + 3, 81, 44, 47, 45],
    [20, 45, 4, 40, 5, 27],
  ])
  fill(sea, [
    [5, 27],
    [6, 17, 19, 9 + breath, 39, 9 + breath],
    [64, 8, 80, 17, 96, base - 5],
    [100, base - 3, 105, base - 3, 111, base - 4],
    [106, base],
    [78, base, 70, 35, 52, 35],
    [42, 35],
    [27, 29],
    [6, 31],
  ])
  fill(sky, [
    [6, 25],
    [8, 15, 21, 9 + breath, 39, 9 + breath],
    [62, 8, 80, 17, 96, base - 5],
    [98, base - 4],
    [84, base - 6, 74, 19, 62, 21],
    [48, 24, 29, 18, 18, 24],
    [10, 25],
  ])
  fill(aqua, [
    [7, 23],
    [12, 13, 23, 9 + breath, 39, 9 + breath],
    [63, 8, 78, 17, 96, base - 5],
    [78, 17, 58, 12, 45, 14],
    [29, 15, 27, 16, 23, 17],
    [18, 17, 11, 21, 7, 23],
  ])
  line(
    mint,
    [
      [9, 21],
      [14, 13, 29, 8 + breath, 44, 9 + breath],
      [57, 10, 67, 13, 73, 16],
    ],
    1.1,
  )
  line(foam, [
    [16, 16],
    [19, 14, 23, 13, 27, 12],
  ])
  fill(shell, [
    [6, 31],
    [18, 35, 29, 34, 40, 32],
    [60, 34, 71, 42, 98, base + 4],
    [90, base + 5, 74, 45, 46, 45],
    [26, 45, 11, 41, 6, 31],
  ])
  fill('#d2e7ff', [
    [6, 31],
    [17, 35, 25, 33, 40, 32],
    [54, 32, 62, 38, 73, 38],
    [65, 42, 37, 46, 20, 40],
    [13, 39, 8, 34, 6, 31],
  ])
  fill(ivory, [
    [6, 31],
    [23, 36, 26, 33, 40, 33],
    [48, 34],
    [28, 39, 10, 36, 6, 31],
  ])
  for (let i = 0; i < 6; i++) {
    const sx = 11 + i * 3
    line(
      i < 3 ? '#77b5da' : '#4d86c9',
      [
        [sx, 35],
        [13 + i * 3, 37, 19 + i * 3, 40, 26 + i * 4, 41 + i * 0.6],
      ],
      0.7,
    )
  }
  line(
    ink,
    [
      [6, 31],
      [16, 35, 29, 34, 35, 32],
    ],
    1.15,
  )

  // Eye, glints and an arc of glowing constellation markings.
  dot(ink, 38, 29, 4.5, 4.5)
  dot('#1d2057', 38, 29, 3.2)
  dot('#ff892c', 38, 30, 2.7, 1.9)
  dot('#ffed79', 38, 31, 1.9, 0.9)
  dot(ink, 37.5, 28.5, 2)
  dot(foam, 36, 27, 1.25)
  dot(foam, 39.5, 29, 0.4)
  line(
    aqua,
    [
      [33, 25],
      [35, 23],
      [41, 24],
    ],
    0.7,
  )
  for (const [ax, ay, r] of [
    [14, 23, 1],
    [18, 22, 1.5],
    [21, 23, 1],
    [25, 20, 1.2],
    [28, 17, 1],
    [41, 17, 0.9],
    [44, 20, 1.2],
    [51, 22, 1.7],
    [57, 24, 0.9],
    [62, 25, 1.6],
    [69, 25, 1.2],
    [78, 27, 1],
    [95, base - 2, 0.8],
  ]) {
    dot(aqua, ax, ay, r + 0.3)
    dot(foam, ax, ay - 0.4, r * 0.53)
  }
  for (const [cx, cy] of [
    [23, 25],
    [54, 18],
    [71, 29],
  ]) {
    const [u, v] = pos(cx, cy)
    p.glint(u, v, mint, Math.round(scale * 1.5))
  }
  // Three rings for the sea bells.
  for (let i = 0; i < 3; i++) {
    const ax = 82 + i * 5
    const ay = 23 + 1.9 * i + (base - 29) * 0.75
    line(
      ink,
      [
        [ax, ay - 2],
        [ax + 2, ay + 2, ax + 2, ay + 7, ax - 3, ay + 11 - i * 1.2],
      ],
      2.4,
    )
    line(
      gold,
      [
        [ax, ay - 2],
        [ax + 2, ay + 2, ax + 2, ay + 7, ax - 3, ay + 11 - i * 1.2],
      ],
      1.3,
    )
    dot(ivory, ax + 1, ay + 1, 0.6)
  }
  // Near flipper changes the whole silhouette as the whale banks.
  fill(ink, [
    [45, 31],
    [54, 27, 61, 30, 65, 37],
    [71, fin - 6, 78 + turn * 3, fin - 2, 83 + turn * 4, fin],
    [69, fin + 3, 53, fin - 3, 45, 34],
  ])
  fill(deep, [
    [46, 32],
    [54, 29, 60, 31, 64, 38],
    [70, fin - 5, 77 + turn * 3, fin - 2, 80 + turn * 4, fin - 1],
    [68, fin + 1, 53, fin - 4, 46, 33],
  ])
  fill(sky, [
    [46, 32],
    [56, 29, 60, 32, 64, 38],
    [70, fin - 5, 77 + turn * 3, fin - 2, 80 + turn * 4, fin - 1],
    [63, fin - 3, 61, 37, 46, 32],
  ])
  line(
    aqua,
    [
      [46, 32],
      [56, 29, 60, 32, 64, 38],
      [70, fin - 5, 77 + turn * 3, fin - 2, 80 + turn * 4, fin - 1],
    ],
    0.9,
  )
  line(
    foam,
    [
      [50, 31],
      [55, 30],
      [59, 32],
    ],
    0.8,
  )
  for (let i = 0; i < 4; i++) dot(mint, 54 + i * 2, 35 + i, 0.7)
  if (tempest) {
    const crown = figure(p, x + 36, y + 12 + breath)
    crown.fill(ink, [
      [-15, -8],
      [-5, -3],
      [0, -11],
      [5, -3],
      [14, -7],
      [10, 5],
      [0, 9],
      [-10, 5],
    ])
    crown.fill('#ffa036', [
      [-12, -6],
      [-5, 0],
      [0, -9],
      [5, 0],
      [12, -5],
      [9, 4],
      [0, 7],
      [-9, 4],
    ])
    crown.line('#fff4a0', [
      [-12, -6],
      [-5, 0],
      [0, -9],
      [5, 0],
      [12, -5],
    ])
    crown.fill('#9e2650', [
      [-9, 0],
      [0, 5],
      [10, 0],
      [8, 4],
      [0, 7],
      [-8, 4],
    ])
    crown.dot(ink, 0, 2, 4)
    crown.dot('#ff4570', 0, 2, 3)
    crown.dot(ivory, 0, 1, 1.3)
    line(
      ink,
      [
        [29, 21],
        [34, 25],
        [42, 25],
        [48, 19],
      ],
      2,
    )
    line('#ffd245', [
      [32, 22],
      [36, 24],
      [41, 24],
      [49, 17],
    ])
    for (const points of [
      [
        [50, 15],
        [59, 18],
        [54, 22],
        [66, 25],
        [61, 28],
        [77, 29],
      ],
      [
        [50, 34],
        [58, 36],
        [57, 40],
        [67, fin - 5],
      ],
      [
        [91, base - 5],
        [99, base],
        [104, base - 3],
        [112, tip + 2],
      ],
    ] as Path[]) {
      line('#a51e53', points, 3)
      line('#ffeda0', points)
    }
  }
}

export function whaleSheet() {
  for (const hard of [false, true]) {
    const p = new Brush(136 * 12, 62)
    for (let i = 0; i < 12; i++) leviathan(p, 136 * i, 0, (Math.PI * i) / 6, 1, 0, hard)
    p.write(hard ? 'leviathan' : 'whale')
  }
}
