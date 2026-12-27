import { objects, type BayObject } from '../../../src/art/bay/frames.ts'
import { Brush, figure, ink, ivory, foam } from './paint.ts'

const brass = ['#6f3448', '#ca572c', '#ff9f26', '#ffe05a', '#fff9b1']
const blue = ['#243e77', '#1765a5', '#088eda', '#57ddfd', '#c2fff9']
const jade = ['#183b58', '#126381', '#1693a1', '#3cdebd', '#aafde1']
const steel = ['#2b345c', '#444f81', '#687ca1', '#b1cae4', '#f6eece']
const timber = ['#552747', '#904450', '#bc6041', '#ed9756', '#ffdd84']

function block(p: Brush, c: string[], x: number, y: number, w: number, h: number) {
  p.rect(ink, x, y, w, h)
  p.rect(c[0], x + 1, y + 1, w - 2, h - 2)
  p.rect(c[1], x + 1, y + 1, w - 3, h - 3)
  p.rect(c[2], x + 1, y + 1, w - 3, Math.ceil((h - 3) * 0.55))
  p.rect(c[3], x + 1, y + 1, w - 3)
  p.rect(c[4], x + 2, y + 1, 2)
  p.rect(c[3], x + 1, y + 2, 1, Math.max(0, h - 5))
}

function bolt(p: Brush, x: number, y: number, c = brass) {
  p.oval(ink, x, y, 2)
  p.rect(c[2], x - 1, y - 1, 3, 3)
  p.rect(c[4], x - 1, y - 1, 2)
}
function lens(p: Brush, x: number, y: number, open: boolean) {
  p.oval(ink, x, y, 4)
  p.oval(open ? '#0abf99' : '#da3052', x, y, 3)
  p.oval(open ? '#51ffe0' : '#ff6f5c', x, y - 1, 2)
  p.rect(ivory, x - 1, y - 2, 2)
}
function archway(p: Brush, opened: boolean) {
  const paint = opened ? jade : steel
  p.oval(ink, 20, 21, 16)
  p.rect(ink, 4, 20, 33, 28)
  for (let i = 0; i < 3; i++) p.oval(paint[3 - i], 20, 21, 15 - i)
  p.oval(ink, 20, 21, 11)
  p.rect(ink, 9, 21, 23, 26)
  for (let i = 0; i < 4; i++) {
    const c = (opened ? [jade[0], jade[1], jade[2], '#23c1ae'] : ['#592248', '#893051', '#aa3951', '#ee5343'])[i]
    p.oval(c, 20, 22 + i, 10 - i * 2)
    p.rect(c, 10 + i * 2, 22 + i, 21 - i * 4, 22 - i)
  }
  if (opened) {
    for (let j = 0; j < 20; j++) p.rect(j % 3 ? jade[3] : jade[4], p.int(11, 29), p.int(21, 40), 1, p.int(1, 3))
    p.rect(foam, 10, 43, 21, 2)
    p.stamp({ m: foam }, 15, 24, [
      '....mmm....',
      '...mmmmm...',
      '..mmmmmmm..',
      '.mmmmmmmmm.',
      'mmm.mmm.mmm',
      '.m..mmm..m.',
      '....mmm....',
      '....mmm....',
      '....mmm....',
    ])
  } else {
    for (let j = 0; j < 5; j++) p.rect(ink, 11 + 4 * j, 18, 2, 27)
    for (const j of [18, 38]) block(p, steel, 8, j, 24, 6)
    lock(p, 20, 29)
  }
  for (let i = 0; i < 2; i++) {
    const x = 4 + i * 26
    block(p, paint, x, 20, 7, 26)
    block(p, brass, x - 1, 18, 9, 6)
    block(p, brass, x - 2, 41, 11, 7)
    p.rect(paint[3], x + 3, 24, 1, 15)
    bolt(p, x + 3, 32)
    block(p, paint, 7 + i * 18, 10, 9, 9)
    bolt(p, 11 + i * 18, 14)
  }
  p.oval(ink, 20, 8, 7, 8)
  p.oval(brass[1], 20, 8, 6, 7)
  p.oval(brass[3], 20, 7, 6)
  lens(p, 20, 7, opened)
  p.rect(opened ? jade[3] : steel[2], 10, 45, 21, 2)
}
function lock(p: Brush, x: number, y: number) {
  p.oval(ink, x, y - 3, 5, 6)
  p.oval(steel[4], x, y - 3, 4, 5)
  p.oval(ink, x, y - 3, 2, 3)
  block(p, brass, x - 7, y - 3, 15, 11)
  p.rect(ink, x - 1, y, 3, 3)
  p.rect(ink, x, y + 2, 1, 3)
}

function box(p: Brush, open: boolean) {
  const y = open ? 24 : 31
  block(p, timber, 7, y, 27, 10)
  for (const x of [9, 27]) block(p, brass, x, y, 5, 10)
  block(p, timber, 7, 36, 27, 12)
  block(p, brass, 7, 36, 27, 5)
  for (const x of [9, 27]) block(p, brass, x, 37, 5, 10)
  if (!open) {
    block(p, brass, 16, 34, 9, 10)
    p.rect(ink, 19, 37, 3, 4)
    p.glint(11, 32, ivory)
  } else {
    p.rect(ink, 8, 33, 25, 4)
    for (let i = 0; i < 4; i++) p.rect('#ffa441', 10 + i * 6, 36, 4)
  }
}

function mechanism(p: Brush, id: BayObject) {
  block(p, steel, 7, 41, 27, 7)
  block(p, brass, 12, 38, 17, 6)
  if (id === 'lamp') {
    block(p, brass, 13, 20, 15, 20)
    block(p, steel, 10, 22, 21, 16)
    p.rect('#ff852d', 12, 24, 17, 11)
    p.rect('#ffee6e', 14, 24, 13, 9)
    p.rect('#fff9d2', 18, 25, 5, 7)
    p.polygon(ink, [
      [8, 22],
      [20, 11],
      [33, 22],
    ])
    p.polygon('#df4248', [
      [11, 21],
      [20, 13],
      [30, 21],
    ])
    p.polygon('#ff9341', [
      [11, 21],
      [20, 13],
      [20, 21],
    ])
    bolt(p, 20, 13)
    p.glint(20, 29, ivory, 2)
  } else if (id === 'drained') {
    p.oval(ink, 20, 29, 11)
    p.oval('#f04942', 20, 29, 10)
    p.oval(ink, 20, 29, 7)
    p.oval(steel[1], 20, 29, 6)
    for (let i = 0; i < 6; i++) {
      const { line, dot } = figure(p, 20, 29, 1, (i * Math.PI) / 3)
      line(
        ink,
        [
          [0, -5],
          [0, -12],
        ],
        4,
      )
      line(
        '#ff8953',
        [
          [0, -5],
          [0, -12],
        ],
        2,
      )
      dot(brass[3], 0, -12, 1)
    }
    p.oval(ink, 20, 29, 6)
    p.oval(blue[3], 20, 30, 4)
    p.polygon(blue[3], [
      [16, 30],
      [20, 23],
      [24, 30],
    ])
    p.rect(foam, 18, 29, 2, 3)
  } else if (id === 'engine') {
    block(p, steel, 20, 15, 9, 13)
    block(p, brass, 18, 15, 13, 6)
    block(p, steel, 8, 23, 25, 19)
    p.oval(ink, 20, 30, 8)
    p.oval(brass[2], 20, 30, 7)
    p.oval(ink, 20, 30, 5)
    p.oval('#e83f36', 20, 31, 4)
    p.polygon('#ffc22a', [
      [17, 33],
      [19, 26],
      [23, 33],
    ])
    p.rect(ivory, 19, 31, 2, 3)
    bolt(p, 11, 38)
    bolt(p, 29, 38)
  } else {
    const d = id === 'lift' ? 1 : -1
    const { line, dot } = figure(p, 20, 39)
    line(
      ink,
      [
        [0, 0],
        [10 * d, -19],
      ],
      5,
    )
    line(
      steel[3],
      [
        [0, 0],
        [10 * d, -19],
      ],
      2,
    )
    dot(ink, 10 * d, -19, 5)
    dot(id === 'lift' ? '#ff4542' : jade[3], 10 * d, -19, 4)
    dot(ivory, 10 * d - 1, -20, 1.3)
    p.oval(ink, 20, 36, 8)
    p.oval(brass[2], 20, 36, 7)
    p.oval(brass[3], 20, 35, 6)
    if (id === 'lift')
      p.stamp({ a: ink }, 17, 32, ['...a...', '..aaa..', '.aaaaa.', 'aaaaaaa', '..aaa..', '..aaa..', '..aaa..'])
    else
      p.stamp({ a: ink }, 16, 32, [
        'aa.....aa',
        'aa.....aa',
        'aaaaaaaaa',
        'aa..a..aa',
        'aaaa.aaaa',
        'aa.....aa',
        'aa.....aa',
      ])
  }
}

function bell(p: Brush, ring: boolean) {
  const c = ring ? brass : steel
  p.oval(ink, 20, 15, 5, 6)
  p.oval(c[3], 20, 15, 4, 5)
  p.oval(ink, 20, 15, 2, 3)
  p.oval(ink, 20, 43, 4)
  p.oval(c[2], 20, 43, 3)
  for (let y = 23; y >= 0; y--) {
    const r = Math.round(y < 7 ? Math.sqrt(100 - (y - 9) ** 2) : 9 + Math.pow((y - 7) / 17, 3) * 4)
    p.rect(ink, 19 - r, 16 + y, 2 * r + 3)
    p.rect(c[0], 20 - r, 17 + y, 2 * r + 1)
    p.rect(c[2], 20 - r, 17 + y, 2 * r - 3)
    p.rect(c[3], 21 - r, 17 + y, 6)
    if (y > 3 && y < 19) p.rect(c[4], 23 - r, 17 + y, 2)
    if (y > 14) p.rect(c[1], 20 - r, 17 + y, 2 * r - 2)
  }
  block(p, c, 6, 38, 29, 6)
  p.oval(ink, 21, 28, 5)
  p.glint(21, 28, ring ? '#fffa7e' : '#a0c9ee', 3)
}

function plate(p: Brush, id: BayObject) {
  const cyan = id === 'echo' || id === 'blue'
  const key = id === 'switch' || id === 'pressed'
  const on = id === 'press' || id === 'blue' || id === 'pressed'
  const c = on ? jade : cyan ? blue : key ? steel : brass
  block(p, steel, 4, 42, 33, 6)
  block(p, c, 7, on ? 40 : 36, 27, on ? 6 : 10)
  p.rect(on ? foam : c[4], 10, on ? 41 : 37, 21, 2)
  if (key) return
  if (cyan) {
    p.stamp({ d: ink, a: blue[3], w: foam }, 13, 17, [
      '....ddddddd....',
      '...daaaaaaad...',
      '..dawwwwwaaad..',
      '.dawwaaaaaaaad.',
      '.dawaaaaaaaaad.',
      'dwadddaaadddaad',
      'dwaaddaaaddaaad',
      'dwaaddaaaddaaad',
      'dwaaaaaaaaaaaad',
      'daaaaaaaaaaaaad',
      'daaadwaaadwaaad',
      'daad.daad.daaad',
      'ddd...dd...ddd.',
    ])
  } else {
    p.stamp({ d: ink, a: brass[3], w: ivory }, 13, 16, [
      '.....ddddd.....',
      '....dwwaaad....',
      '...dwwaaaaad...',
      '...dwaaaaaad...',
      '...daaaaaaad...',
      '....daaaaad....',
      '.....ddddd.....',
      '...ddaaaaadd...',
      '..dwwaaaaaaad..',
      '.dwwaaaaaaaaad.',
      '.dwaaaaaaaaaad.',
      '.daaaaaaaaaaad.',
      '.ddddddddddddd.',
    ])
  }
}

// Crew portraits share proportions with the heroes but each has their own headgear.
function sailor(p: Brush, id: BayObject) {
  const c =
    id === 'mechanic'
      ? brass
      : id === 'bellMaker'
        ? jade
        : id === 'watcher'
          ? ['#702648', '#bc353e', '#f3485d', '#ff9f80', ivory]
          : blue
  const skin = id === 'mechanic' ? '#e89663' : '#ffc27c'
  for (const x of [12, 22]) block(p, timber, x, 42, 7, 6)
  block(p, c, 11, 31, 19, 14)
  for (const x of [8, 28]) block(p, c, x, 33, 6, 10)
  block(p, steel, 10, 30, 21, 6)
  p.rect('#dd5157', 18, 32, 5, 8)
  p.rect('#ffbd44', 18, 34, 5, 2)
  p.oval(ink, 20, 24, 12, 10)
  p.oval(skin, 20, 25, 10, 8)
  p.rect(ink, 15, 23, 2, 5)
  p.rect(ink, 23, 23, 2, 5)
  p.rect('#ee7753', 12, 28, 4, 2)
  p.rect('#ee7753', 24, 28, 4, 2)
  p.rect('#753245', 19, 29, 3)
  p.oval(ink, 20, 17, 12, 7)
  p.oval(c[2], 20, 17, 10, 6)
  p.rect(c[3], 13, 13, 12, 2)
  if (id === 'navigator') {
    p.oval(ink, 20, 14, 11, 5)
    p.oval(ivory, 20, 14, 10, 4)
    block(p, c, 8, 16, 25, 6)
    bolt(p, 20, 16)
  } else if (id === 'mechanic') {
    block(p, c, 7, 16, 27, 6)
    block(p, brass, 17, 10, 7, 10)
    bolt(p, 20, 15, steel)
  } else if (id === 'watcher') {
    block(p, c, 8, 16, 25, 6)
    for (const x of [12, 22]) block(p, blue, x, 12, 8, 8)
    p.oval(ivory, 20, 9, 3)
  } else {
    p.oval(ink, 20, 14, 5, 6)
    p.oval(brass[2], 20, 14, 4, 5)
    block(p, c, 8, 16, 25, 6)
    p.oval(ivory, 20, 14, 2)
  }
}

function setPiece(p: Brush, id: BayObject) {
  switch (id) {
    case 'anchor':
      p.oval(ink, 20, 37, 10)
      p.oval(brass[1], 20, 37, 8)
      p.oval(brass[3], 20, 36, 7)
      p.oval(ink, 20, 37, 5)
      p.oval(brass[0], 20, 37, 4)
      p.glint(20, 37, ivory, 2)
      p.rect(ivory, 17, 29, 6)
      return
    case 'note':
      block(p, timber, 17, 18, 7, 30)
      block(p, timber, 5, 20, 31, 20)
      p.rect('#ffdd90', 8, 22, 24, 14)
      p.line('#28a1ab', 8, 30, 29, 24, 2)
      p.line('#c03838', 24, 28, 28, 32, 2)
      p.line('#c03838', 28, 28, 24, 32, 2)
      bolt(p, 10, 24, steel)
      return
    case 'electric':
      block(p, steel, 12, 38, 16, 10)
      block(p, blue, 15, 36, 10, 7)
      p.rect(foam, 17, 37, 6, 2)
      return
    case 'rock':
    case 'slab':
      block(p, steel, 4, 32, 32, 16)
      p.rect('#604367', 8, 36, 25, 6)
      p.rect('#995464', 9, 37, 23, 5)
      p.line(ink, 15, 33, 21, 37, 2)
      p.line(ink, 20, 37, 15, 41, 2)
      p.line(ink, 15, 41, 19, 46, 2)
      if (id === 'slab')
        p.stamp({ o: ink, w: ivory }, 14, 33, [
          'oooo.....oooo',
          'owwooooooowwo',
          'oowwwowwwwwwo',
          '.oowwwwwwwwo.',
          '..oowwwwwoo..',
          '...oowwwoo...',
          '....oowoo....',
          '.....ooo.....',
        ])
      return
    case 'lock':
      lock(p, 20, 39)
      return
    case 'done':
      p.oval(ink, 20, 39, 8)
      p.oval('#00be8b', 20, 39, 7)
      p.line(ivory, 15, 38, 18, 41, 2)
      p.line(ivory, 18, 41, 23, 36, 2)
      return
    case 'keg':
      p.oval(ink, 20, 38, 9, 10)
      block(p, timber, 12, 29, 17, 19)
      for (let x = 15; x < 29; x += 4) p.rect(timber[1], x, 30, 1, 16)
      for (const y of [31, 40]) block(p, steel, 10, y, 21, 5)
      return
    case 'kelp':
    case 'coral': {
      const c = id === 'kelp' ? jade : ['#7a224c', '#b4456c', '#e76270', '#fe945c', ivory]
      for (let i = -2; i <= 2; i++) {
        const { line, dot } = figure(p, 20, 47, 1, i * 0.27)
        const h = p.int(10, 22)
        line(
          c[0],
          [
            [0, 0],
            [3, -7, -4, -13, 0, -h],
          ],
          5,
        )
        line(
          c[2],
          [
            [0, 0],
            [3, -7, -4, -13, 0, -h],
          ],
          3,
        )
        dot(c[3], 0, -h, 2)
        dot(c[4], -1, -h - 1, 0.7)
      }
      return
    }
    case 'buoy':
      p.oval(ink, 20, 38, 9)
      p.oval('#ff6351', 20, 38, 7)
      p.rect(ivory, 13, 36, 15, 4)
      p.oval(ink, 20, 38, 4)
      return
    case 'post':
      block(p, timber, 14, 5, 13, 43)
      for (const y of [7, 12, 23]) block(p, steel, 12, y, 17, 6)
      p.rect(ivory, 14, 10, 13, 1)
      p.rect(ivory, 14, 14, 13, 1)
      return
    case 'crab':
      p.stamp({ k: ink, r: '#fb5248', w: '#ffac62' }, 11, 36, [
        '.k.k..........k.k.',
        'kwkrk........krkwk',
        'krrrk.k....k.krrrk',
        '.krk.krkkkkrk.krk.',
        '..k.kwwwwwwwrk.k..',
        '..kkkrrwrrwrrkkk..',
        '...krrrkkkkrrrk...',
        '....krrrrrrrrk....',
        '...krkkkkkkkkrk...',
        '...k.k......k.k...',
      ])
      return
    case 'gull':
      p.stamp({ k: ink, w: ivory, a: steel[3], b: brass[3] }, 12, 34, [
        '.........kkkk...',
        '........kwwwak..',
        '........kwkwak..',
        '........kwwwkbbk',
        '..kk...kwwwwak..',
        '..kakkkaawwwak..',
        '...kaaaaawwwak..',
        '....kaawwwwakk..',
        '.....kkaaaak....',
        '.......kkkk.....',
        '.......b..b.....',
        '.......b..b.....',
        '.......bb.bb....',
      ])
      return
    case 'lantern':
      block(p, steel, 16, 25, 9, 22)
      block(p, timber, 13, 30, 15, 13)
      p.rect('#fd9129', 15, 31, 11, 10)
      p.rect('#ffec85', 17, 32, 7, 8)
      p.glint(20, 36, ivory, 2)
      return
    case 'rope':
      for (let y = 0; y < 48; y += 3) {
        p.rect(ink, 18, y, 4, 3)
        p.rect(timber[2], 19, y, 2, 2)
        p.rect(timber[4], 19, y)
      }
      return
    case 'float':
      p.oval(ink, 20, 40, 15, 6)
      p.oval(jade[3], 20, 40, 13, 4)
      p.oval('#16729f', 20, 42, 11, 2)
      p.glint(20, 39, foam, 1)
      return
    case 'alert':
      p.stamp({ k: ink, w: ivory, r: '#ff465e' }, 13, 34, [
        '.....kkkk.....',
        '.....krrk.....',
        '....krwwrk....',
        '....krwwrk....',
        '...krrwwrrk...',
        '...krrwwrrk...',
        '..krrrwwrrrk..',
        '..krrrrrrrrk..',
        '.krrrrwwrrrrk.',
        '.krrrrwwrrrrk.',
        'krrrrrrrrrrrrk',
        'kkkkkkkkkkkkkk',
      ])
      return
    case 'arrow':
      p.stamp({ k: ink, w: brass[3] }, 13, 36, [
        '.....kkkk.....',
        '.....kwwk.....',
        '.....kwwk.....',
        'kkkkkkwwkkkkkk',
        'kwwwwwwwwwwwwk',
        '.kwwwwwwwwwwk.',
        '..kwwwwwwwwk..',
        '...kwwwwwwk...',
        '....kwwwwk....',
        '.....kwwk.....',
        '......kk......',
      ])
      return
  }
}

export function fixtures() {
  const p = new Brush(320, 48 * Math.ceil(objects.length / 8))
  for (const [i, id] of objects.entries()) {
    p.ctx.save()
    p.ctx.translate((i % 8) * 40, Math.floor(i / 8) * 48)
    p.ctx.beginPath()
    p.ctx.rect(0, 0, 40, 48)
    p.ctx.clip()
    if (id === 'door' || id === 'shut') archway(p, id === 'door')
    else if (id === 'chest' || id === 'open') box(p, id === 'open')
    else if (['lamp', 'drained', 'engine', 'lift', 'bridge'].includes(id)) mechanism(p, id)
    else if (id === 'bell' || id === 'ring') bell(p, id === 'ring')
    else if (['navigator', 'mechanic', 'bellMaker', 'watcher'].includes(id)) sailor(p, id)
    else if (['echo', 'pad', 'switch', 'blue', 'press', 'pressed'].includes(id)) plate(p, id)
    else setPiece(p, id)
    p.ctx.restore()
  }
  p.write('objects')
}

// First five columns are left cap, three board variations and right cap.
// The last three continue the ground downwards as retaining walls.
export function tiles() {
  const p = new Brush(16 * 8, 16 * 4)
  const materials = [timber, jade, steel, brass]
  for (const [row, c] of materials.entries()) {
    for (let col = 0; col < 8; col++) {
      const cap = col === 0 || col === 4
      const x = 16 * col,
        y = 16 * row
      const top = col < 5
      const wood = row === 0
      const rock = row === 1
      p.rect(ink, x, y, 16, 16)
      if (top) {
        p.rect(c[0], x, y + 2, 16, 13)
        p.rect(c[2], x, y + 1, 16, 6)
        p.rect(c[3], x, y + 1, 16, 2)
        p.rect(c[4], x, y + 1, 16, 1)
        p.rect(c[1], x + 1, y + 7, 14, 3)
        if (rock) {
          for (let i = 0; i < 9; i++) {
            const u = x + p.int(0, 14),
              v = y + p.int(4, 11)
            p.rect(c[i % 3], u, v, 2, p.int(1, 3))
          }
          for (let i = 0; i < 4; i++) p.rect('#71e686', x + i * 4, y + 2, 4, p.int(2, 4))
        } else {
          p.rect(c[1], x, y + 5, 15)
          p.rect(c[0], x + 15, y + 2, 1, 5)
          p.rect(c[3], x + p.int(1, 5), y + 4, p.int(3, 7))
          p.rect(c[1], x + 2, y + 12, p.int(5, 10))
          if (col % 2 === 0) bolt(p, x + 8, y + 10, wood ? brass : steel)
        }
        if (cap) {
          p.rect(ink, col ? x + 15 : x, y, 1, 16)
          p.rect(c[3], col ? x + 14 : x + 1, y + 2, 1, 9)
        }
      } else {
        p.rect(c[0], x, y, 16, 16)
        p.rect(c[1], x + 1, y + 1, 14, 13)
        p.rect(c[0], x + 2, y + 10, 12, 5)
        p.rect(c[2], x + 2, y + 1, 11, 1)
        if (wood) {
          p.rect(ink, x + 14, y, 2, 16)
          p.rect('#472541', x + 2, y, 3, 16)
          p.rect(c[0], x + 3, y, 10, 16)
          p.rect(c[1], x + 4, y, 2, 16)
        } else if (rock) {
          p.rect('#232555', x, y + 9, 16, 7)
          for (let j = 0; j < 11; j++) p.rect(j % 2 ? '#232555' : c[0], x + p.int(0, 13), y + p.int(0, 10), 3, 5)
        } else bolt(p, x + 8, y + 8, row === 2 ? steel : brass)
      }
    }
  }
  p.write('terrain')
}
