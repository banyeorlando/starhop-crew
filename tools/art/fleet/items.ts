import { Brush, figure, ink, ivory } from '../bay/paint.ts'
import { itemIds, type Relic } from '../../../src/game/infinite/relics.ts'
import { save } from './scenery.ts'

function charm(p: Brush, x: number, k: Relic) {
  const { fill, line, dot } = figure(p, x, 16)
  const light = '#ffdc65',
    red = '#ff5066',
    shine = '#a6fffd',
    blue = '#287dd7'
  const star = (x1 = 3, y = -4) => p.glint(x + x1, 16 + y, ivory, 2)
  switch (k) {
    case 'heart':
      for (const [r, c] of [
        [1.17, ink],
        [1, '#ac295f'],
        [0.88, red],
      ] as const) {
        figure(p, x, 16, r).fill(c, [
          [0, 12],
          [-10, 3, -16, -6, -8, -10],
          [-4, -12, -2, -10, 0, -8],
          [7, -15, 16, -7, 10, 2],
        ])
      }
      fill('#fe9480', [
        [-9, -4],
        [-5, -9],
        [-2, -8],
        [5, -7],
        [0, 1],
      ])
      dot(ivory, -5, -6, 2)
      line('#ffae52', [
        [2, 6],
        [8, -1],
      ])
      star(7, -7)
      break
    case 'shell':
      for (let i = -2; i <= 2; i++) {
        const u = i * 4
        const s = figure(p, x, 23, 1, i * 0.42)
        s.dot(ink, 0, -11, 5, 11)
        s.dot('#17a2c7', 0, -11, 4, 10)
        s.dot('#50e9cf', 0, -14, 3, 6)
        s.line(shine, [
          [-1, -18],
          [-1, -8],
        ])
        if (!u) s.dot(shine, 0, -16, 1)
      }
      dot(ink, 0, 6, 7, 5)
      dot(light, 0, 6, 6, 4)
      dot('#fff5cc', 0, 5, 4)
      star(-5, -6)
      break
    case 'rope':
      for (let i = 0; i < 5; i++) {
        const u = Math.cos(i * 1.256) * 6,
          v = Math.sin(i * 1.256) * 6 - 2
        dot(ink, u, v, 7)
        dot('#c06842', u, v, 6)
        dot('#ffb34b', u, v - 1, 5)
        dot(ink, u, v, 3)
        line(ivory, [
          [u - 3, v - 3],
          [u - 1, v - 4],
        ])
      }
      line(
        ink,
        [
          [4, 4],
          [10, 7],
          [7, 11],
        ],
        5,
      )
      line(
        light,
        [
          [5, 4],
          [11, 8],
          [8, 12],
        ],
        2,
      )
      dot(ink, 0, -1, 6)
      dot('#26ceb6', 0, -1, 5)
      star(0, -1)
      break
    case 'wing':
      fill(ink, [
        [-13, -12],
        [-6, -8],
        [8, -12],
        [8, 0],
        [14, 4],
        [14, 11],
        [-6, 11],
        [-7, 2],
        [-12, -3],
      ])
      fill('#3562a7', [
        [-6, -5],
        [6, -10],
        [6, 0],
        [12, 5],
        [12, 9],
        [-4, 9],
      ])
      fill('#63e7ed', [
        [-11, -10],
        [1, -5],
        [-5, 2],
        [-11, -3],
      ])
      for (let i = 0; i < 3; i++)
        line(
          ivory,
          [
            [-11 + i, -9 + i * 3],
            [-5 + i, -5 + i * 3],
          ],
          2,
        )
      line(
        light,
        [
          [-4, 7],
          [11, 7],
        ],
        2,
      )
      line(
        '#96faff',
        [
          [0, 3],
          [6, 1],
        ],
        2,
      )
      star(2, -6)
      break
    case 'spur':
      fill(ink, [
        [-13, 13],
        [-8, -4],
        [0, -11],
        [13, -14],
        [12, 0],
        [7, 8],
        [-6, 8],
      ])
      fill('#9744c6', [
        [-9, 7],
        [-5, -4],
        [3, -10],
        [11, -12],
        [10, 1],
        [4, 6],
      ])
      fill('#eca7ff', [
        [-10, 8],
        [-4, -5],
        [8, -11],
        [2, -6],
        [10, -10],
      ])
      fill(light, [
        [-11, 12],
        [-2, 0],
        [-5, 0],
        [10, -11],
        [2, -3],
        [6, -3],
      ])
      star(6, 2)
      break
    case 'magnet':
      dot(ink, 0, 0, 13)
      dot('#b83667', 0, 0, 11)
      dot(red, 0, -2, 10)
      dot(ink, 0, -1, 6)
      dot('#253464', 0, -1, 4)
      p.rect('#1e2551', x - 4, 1, 9, 15)
      p.ctx.clearRect(x - 4, 0, 9, 15)
      for (const u of [-12, 5]) {
        p.rect(ink, x + u - 1, 4, 9, 8)
        p.rect(shine, x + u, 6, 7, 5)
        p.rect(blue, x + u + 4, 6, 3, 5)
      }
      line(
        light,
        [
          [-1, -13],
          [-3, -8],
          [2, -8],
          [0, -4],
        ],
        2,
      )
      star(-7, 5)
      break
    case 'nectar':
      dot(ink, 0, 3, 11)
      dot(shine, 0, 3, 9)
      dot('#df537e', 0, 4, 8)
      p.rect(ink, x - 5, 3, 11, 10)
      p.rect(shine, x - 3, 5, 7, 7)
      p.rect('#713148', x - 4, 2, 9, 5)
      p.rect('#ffa552', x - 3, 3, 7, 2)
      p.rect('#ff9887', x - 7, 16, 14, 4)
      p.rect(ivory, x - 6, 16, 4)
      fill('#56df85', [
        [4, -7],
        [5, -13],
        [12, -14],
        [10, -8],
      ])
      star(-4, 4)
      break
    case 'prism':
      fill(ink, [
        [0, -15],
        [11, -5],
        [9, 5],
        [0, 14],
        [-11, 5],
        [-10, -5],
      ])
      fill('#7756da', [
        [0, -12],
        [9, -4],
        [7, 4],
        [0, 11],
        [-9, 4],
        [-8, -4],
      ])
      fill('#d49aff', [
        [0, -12],
        [0, 10],
        [-9, 4],
        [-8, -4],
      ])
      fill(shine, [
        [-8, -4],
        [0, -12],
        [8, -4],
        [0, -2],
      ])
      fill('#fff5f9', [
        [-8, -4],
        [-3, -9],
        [0, -2],
        [-5, 1],
      ])
      fill('#5b389e', [
        [0, 11],
        [1, -1],
        [8, -4],
        [7, 4],
      ])
      star(8, 5)
      break
    case 'coil':
      dot(ink, 0, 0, 11)
      for (const a of [-1, 1]) {
        const b = figure(p, x, 16, 0.9, a * 0.54)
        b.line(
          ink,
          [
            [-6, 10],
            [-8, -10],
          ],
          6,
        )
        b.line(
          '#ff735a',
          [
            [-5, 11],
            [-7, -9],
          ],
          3,
        )
        b.dot(ink, -7, -11, 4)
        b.dot(shine, -7, -11, 3)
        b.line(
          blue,
          [
            [4, 9],
            [7, -10],
          ],
          4,
        )
        b.dot('#6ef8ff', 7, -11, 3)
      }
      fill('#ffd84e', [
        [1, -12],
        [6, -12],
        [1, -2],
        [7, -2],
        [-4, 13],
        [-1, 3],
        [-6, 3],
      ])
      star(5, -8)
      break
    case 'pouch':
      dot(ink, 0, 4, 12, 10)
      dot('#934054', 0, 4, 10, 9)
      dot('#df6c43', -1, 2, 9, 6)
      fill(ink, [
        [-4, -3],
        [-10, -11],
        [-4, -14],
        [0, -11],
        [9, -14],
        [6, -3],
      ])
      fill('#f79848', [
        [-3, -5],
        [-7, -10],
        [-4, -12],
        [0, -9],
        [7, -12],
        [4, -5],
      ])
      line(
        light,
        [
          [-6, -5],
          [6, -5],
        ],
        2,
      )
      dot(ink, 0, 4, 6)
      dot(light, 0, 4, 5)
      star(0, 3)
      break
    case 'bell':
      dot(ink, 0, -10, 5)
      dot(light, 0, -10, 3)
      dot(ink, 0, 9, 5)
      dot('#ffa533', 0, 9, 3)
      fill(ink, [
        [-13, 9],
        [-13, 5],
        [-10, 1],
        [-9, -6],
        [-4, -10],
        [4, -10],
        [9, -6],
        [10, 1],
        [13, 5],
        [13, 9],
      ])
      fill('#ed7430', [
        [-11, 7],
        [-7, 1],
        [-7, -5],
        [-2, -8],
        [3, -8],
        [7, -5],
        [7, 1],
        [11, 7],
      ])
      fill(light, [
        [-8, 4],
        [-6, -4],
        [-3, -7],
        [1, -7],
        [2, 4],
      ])
      line(ivory, [
        [-11, 6],
        [10, 6],
      ])
      star(-3, -4)
      break
    case 'scale':
      for (let i = 0; i < 3; i++) {
        const f = figure(p, x + (i - 1) * 5, 19 - Math.abs(i - 1) * 4, 1, (i - 1) * 0.6)
        f.fill(ink, [
          [0, -13],
          [9, -5],
          [8, 3],
          [0, 11],
          [-9, 3],
          [-9, -5],
        ])
        f.fill('#e76a39', [
          [0, -11],
          [7, -4],
          [6, 3],
          [0, 8],
          [-7, 3],
          [-7, -4],
        ])
        f.fill(light, [
          [0, -11],
          [6, -4],
          [1, 4],
          [-6, -4],
        ])
        f.line(ivory, [
          [-5, -4],
          [0, -9],
          [4, -5],
        ])
      }
      star(-3, 7)
  }
}
export function items() {
  const icons = new Brush(itemIds.length * 32, 32)
  itemIds.forEach((id, n) => charm(icons, 16 + n * 32, id))
  save(icons, 'items')
  const parcel = new Brush(24, 24)
  parcel.rect(ink, 1, 6, 22, 17)
  parcel.rect('#df5b3b', 3, 8, 18, 13)
  parcel.rect('#ffa949', 3, 8, 18, 7)
  parcel.rect(ink, 0, 5, 24, 6)
  parcel.rect('#ffd264', 1, 6, 22, 3)
  parcel.rect('#fff6ac', 10, 6, 4, 15)
  parcel.oval(ink, 8, 4, 4, 3)
  parcel.oval(ink, 16, 4, 4, 3)
  parcel.oval('#6af3cf', 8, 4, 3, 2)
  parcel.oval('#6af3cf', 16, 4, 3, 2)
  parcel.glint(12, 6, ivory, 2)
  save(parcel, 'parcel')
}
