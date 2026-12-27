import { Pixels } from './paint.ts'

const ink = '#192041'
const stone = [ink, '#36456e', '#576794', '#8295bc', '#b5c7dc', '#f4f3d9']
const gem = [ink, '#9e392e', '#ed7320', '#ffb624', '#ffde50', '#fff9ac']

function block(p: Pixels, colors: string[], x: number, y: number, w: number, h: number) {
  p.rect(colors[0], x, y, w, h)
  p.rect(colors[1], x + 1, y + 1, w - 2, h - 2)
  p.rect(colors[2], x + 1, y + 1, w - 3, h - 3)
  p.rect(colors[3], x + 1, y + 1, w - 3, Math.max(1, Math.floor((h - 2) * 0.48)))
  p.rect(colors[4], x + 1, y + 1, w - 2)
  p.rect(colors[4], x + 1, y + 2, 1, h - 5)
  p.rect(colors[5], x + 2, y + 1, 2)
}

function gate(p: Pixels, n: number) {
  const x = n * 40
  p.oval(ink, x + 20, 22, 17)
  p.rect(ink, x + 3, 20, 34, 36)
  p.oval(stone[2], x + 20, 22, 15)
  p.oval(ink, x + 20, 23, 12)
  p.rect(ink, x + 8, 23, 25, 30)
  const glass = n ? ['#054674', '#008eb5', '#16c8d0', '#63ffeb', '#dcffff'] : ['#302748', '#42244a', '#68344e']
  for (let j = 0; j < glass.length; j++) {
    p.oval(glass[j], x + 20, 23 + j, 11 - j * 2)
    p.rect(glass[j], x + 9 + j * 2, 23 + j, 23 - j * 4, 30 - j)
  }
  if (n > 0) {
    for (let j = 0; j < 15; j++) p.rect('#d8fff4', x + p.int(10, 30), p.int(24, 51), p.int(1, 2), p.int(1, 5))
    p.oval('#c9fffb', x + 20, 53, 16, 2)
  } else {
    for (let j = 0; j < 5; j++) p.rect('#322335', x + 10 + 5 * j, 23, 1, 29)
    for (const y of [28, 42]) block(p, stone, x + 7, y, 26, 5)
    block(p, gem, x + 15, 30, 11, 9)
    p.rect(ink, x + 19, 32, 3, 3)
    p.rect(ink, x + 20, 34, 1, 3)
  }
  for (let side = 0; side < 2; side++) {
    const col = x + side * 29
    for (let j = 0; j < 4; j++) block(p, stone, col + 2, 21 + j * 7, 7, 9)
    block(p, stone, col, 18, 11, 6)
    block(p, stone, col, 48, 11, 8)
    block(p, stone, x + 5 + side * 21, 11, 10, 8)
    block(p, stone, x + 10 + side * 12, 6, 9, 8)
  }
  p.oval(ink, x + 20, 7, 6, 7)
  p.oval('#e37323', x + 20, 7, 5, 6)
  p.oval('#ffe372', x + 20, 6, 5)
  p.oval(n ? '#28ffd1' : '#ff5b62', x + 20, 6, 3, 4)
  p.rect('#ffffd1', x + 19, 3, 2, 2)
}

function items() {
  const p = new Pixels(160, 20)
  const colors = { o: ink, g: '#ffa41a', y: '#ffec4e', w: '#ffffc3', s: '#ca5324', a: '#1ad1bf', b: '#5c427b' }
  p.stamp(colors, 2, 2, [
    '.........ooooo..',
    '........owwwyyo.',
    '.......owygggygo',
    '.......owgoooggo',
    '.......owgoooggo',
    '.......oygoooggo',
    '......oyygggggso',
    '.....owyogyggso.',
    '....owygsooooo..',
    '...owyggso......',
    '..owygssoo......',
    '.owygggso.......',
    'oyyggysso.......',
    'oygsgsso........',
    '.osooso.........',
    '..o.............',
  ])
  const nums = [
    ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  ]
  nums.push(
    ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
    ['00111', '01000', '10000', '11110', '10001', '10001', '01110'],
    ['11111', '00001', '00010', '00100', '00100', '01000', '01000'],
    ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    ['01110', '10001', '10001', '01111', '00001', '00010', '11100'],
  )
  const runes = new Pixels(180, 20)
  for (let i = 0; i < nums.length; i++) {
    const u = i * 20
    block(runes, stone, u, 0, 20, 20)
    runes.rect(ink, u + 3, 3, 14, 14)
    runes.stamp({ 1: '#ffef94' }, u + 5, 3, nums[i], 2)
  }
  runes.save('runes', 'objects')
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 20
    block(p, stone, x + 1, 1, 18, 18)
    p.rect(ink, x + 4, 4, 12, 12)
    p.stamp({ 1: '#fff9bb' }, x + 7, 6, nums[i])
  }
  p.stamp(colors, 101, 2, [
    '......oooooo......',
    '....ooywwwwyoo....',
    '...oyyyyyyyyyyo...',
    '..oygyyyyyyyygyo..',
    '.oyggggyyggggggyo.',
    'oygggooyyyooggsggo',
    'ogggooooyooooggggo',
    'oggggooyyyoogggsgo',
    '.osgggggggggggsso.',
    '..osgggggggggsso..',
    '...ossggggggsso...',
    '.....oooooooo.....',
  ])
  p.stamp({ o: ink, r: '#fa4256', w: '#fff4c9' }, 122, 1, [
    '......oooo......',
    '.....owwwwo.....',
    '....owrrrrwo....',
    '....owrrrrwo....',
    '....owrrrrwo....',
    '....owrrrrwo....',
    '....owrrrrwo....',
    '.....owrrwo.....',
    '.....owrrwo.....',
    '.....owwwwo.....',
    '......oooo......',
    '.....owwwwo.....',
    '.....owrrwo.....',
    '.....owrrwo.....',
    '.....owwwwo.....',
    '......oooo......',
  ])
  p.stamp(colors, 141, 2, [
    '........oo........',
    '.......owyo.......',
    '..oo..owgyyo..oo..',
    '.owyo.oyggyyo.oyyo.',
    '.oygyoygggggyoygyo',
    '.oygggggggggggggyo',
    '..oggggaaggaagggo.',
    '..oygggaaggaaggso.',
    '...osgggggggggso..',
    '...oywwyyyyyywyo..',
    '...oyggggggggsso..',
    '....oooooooooo....',
  ])
  p.save('tokens', 'objects')
}

function ruins() {
  const p = new Pixels(256, 144)
  for (let j = 0; j < 8; j++) {
    const y = 18 * j
    block(p, stone, 5, y, 26, 18)
    p.rect(stone[1], 10, y + 3, 3, 14)
    p.rect(stone[4], 13, y + 3, 2, 14)
    p.rect(stone[1], 21, y + 3, 3, 14)
    p.rect(stone[4], 24, y + 3, 2, 14)
    if (j % 2) p.line(stone[0], 7, y + 9, 13, y + 4)
  }
  for (const y of [0, 130]) {
    block(p, stone, 0, y, 36, 7)
    block(p, stone, 3, y + 6, 30, 8)
  }
  // Pennant and a brass mounting bar.
  for (let x = 0; x < 30; x++) {
    const h = 50 + Math.min(x, 29 - x)
    p.rect(ink, 41 + x, 7, 1, h + 3)
    p.rect('#ae3051', 41 + x, 7, 1, h)
    p.rect('#ffd268', 41 + x, 4 + h, 1, 2)
    if (x === 2 || x === 27) p.rect('#ff965b', 41 + x, 9, 1, h - 7)
  }
  block(p, gem, 36, 2, 40, 7)
  for (let j = -9; j <= 9; j++) {
    const w = Math.max(1, Math.round((9 - Math.abs(j)) * 0.82))
    p.rect('#ffda61', 56 - w, 35 + j, w * 2)
    if (w > 3) p.rect('#e04841', 59 - w, 35 + j, (w - 3) * 2)
  }
  block(p, gem, 82, 23, 12, 21)
  p.oval('#fc562a', 88, 18, 8, 11)
  p.oval('#ffb737', 89, 20, 6, 9)
  p.oval('#fff1a2', 88, 23, 4, 6)
  block(p, stone, 79, 28, 19, 6)
  for (const [cx, top, w] of [
    [148, 49, 23],
    [210, 43, 26],
    [178, 4, 37],
    [115, 72, 24],
    [239, 60, 27],
  ]) {
    const left = cx - Math.floor(w / 2)
    p.rect('#3a376c', left, top + 30, w, 114 - top)
    p.rect('#515183', left + 2, top + 30, Math.floor(w * 0.6), 110 - top)
    for (let y = 0; y < 32; y++) {
      const rw = 1 + Math.floor((w * y) / 58)
      p.rect('#463664', cx - rw, top + y, rw * 2)
      p.rect('#9b4270', cx - rw, top + y, rw)
    }
    p.rect('#384063', cx, top - 5, 1, 7)
    p.rect('#d35667', cx + 1, top - 5, 7, 3)
    p.rect('#aaa1c2', left - 1, top + 32, w + 2, 2)
    for (let y = top + 41; y < 133; y += 18) {
      for (let x = left + 5; x < left + w - 2; x += 8) {
        p.rect('#1c224b', x, y, 4, 10)
        if (p.random() < 0.62) p.rect('#ffde83', x + 1, y + 1, 2, 6)
      }
    }
  }
  p.save('ruins', 'objects')
}

export function objects() {
  const gates = new Pixels(120, 56)
  for (let i = 0; i < 3; i++) gate(gates, i)
  gates.save('gate', 'objects')
  items()
  ruins()
}
