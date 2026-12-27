import { Pixels } from './paint.ts'

// Nine-bit scan lines, with a wider lower word and a gentle upward arch.
const glyphs: Record<string, number[]> = {
  S: [255, 511, 448, 448, 510, 255, 7, 7, 511, 510],
  T: [511, 511, 511, 56, 56, 56, 56, 56, 56, 56],
  A: [124, 254, 511, 455, 455, 511, 511, 455, 455, 455],
  R: [510, 511, 455, 455, 455, 511, 510, 476, 462, 455],
  H: [455, 455, 455, 511, 511, 511, 455, 455, 455, 455],
  O: [254, 511, 511, 455, 455, 455, 455, 511, 511, 254],
  P: [510, 511, 455, 455, 455, 511, 510, 448, 448, 448],
  C: [255, 511, 511, 448, 448, 448, 448, 511, 511, 255],
  E: [511, 511, 448, 448, 510, 510, 448, 448, 511, 511],
  W: [387, 387, 387, 403, 443, 443, 511, 495, 495, 198],
}
const ink = '#19173b'
const pearl = ['#ffffff', '#fffde9', '#ffe9a8', '#ffd77f', '#e68049', '#ad4243']
const gold = ['#fffbb1', '#ffe96b', '#ffcb39', '#ff9729', '#e44c26', '#9f313f']

function word(p: Pixels, text: string, top: number, colors: string[], scale: number) {
  const cells = new Map<number, number>()
  const step = 9 * scale + 5
  const w = 9 * scale + step * (text.length - 1)
  const start = Math.floor((236 - w) / 2)
  p.rect(ink, start + 3, top + 12, w - 6, 30)
  for (const [i, letter] of [...text].entries()) {
    const c = i - (text.length - 1) / 2
    const offset = Math.round(c * c * 0.7)
    for (let v = 0; v < 39; v++) {
      const y = top + v + offset
      const lean = Math.round((c * (19 - v)) / 20)
      const line = glyphs[letter][Math.floor((v * 10) / 39)]
      for (let x = 0; x < 9 * scale; x++)
        if (line & (1 << (8 - Math.floor(x / scale)))) {
          cells.set(y * 256 + start + i * step + lean + x, v)
        }
    }
  }
  for (const key of cells.keys()) {
    if (cells.has(key + 1) && cells.has(key - 1) && cells.has(key + 256) && cells.has(key - 256)) continue
    const x = key % 256,
      y = key >> 8
    p.rect(ink, x - 3, y - 2, 7, 12)
    p.rect(ink, x - 2, y - 3, 5, 14)
  }
  for (const key of cells.keys()) {
    if (!cells.has(key + 256)) p.rect(colors[5], key % 256, (key >> 8) + 1, 1, 4)
  }
  for (const [key, v] of cells) {
    let shade = v < 18 ? 1 : v < 26 ? 2 : 3
    if (!cells.has(key + 512) || !cells.has(key + 2)) shade = 4
    if (!cells.has(key + 256) || !cells.has(key + 1)) shade = 5
    if (!cells.has(key - 512) || !cells.has(key - 1)) shade = 0
    const x = key % 256,
      y = key >> 8
    if (v === 4 && (x - start + step - 3) % step < 4) shade = 0
    p.rect(colors[shade], x, y)
  }
}

export function star(p: Pixels, x: number, y: number, scale: number) {
  p.stamp(
    { o: ink, b: '#ba452b', a: '#ff8d15', y: '#ffdf3a', w: '#ffffbd' },
    x,
    y,
    [
      '.......ooo.......',
      '......oywyo......',
      '......owyyo......',
      '.....oywyyyo.....',
      '.ooooywyyyyyoooo.',
      'oywwwwyyyyyyyyyao',
      'oyyyyyyyyyyyyyaao',
      '.obyyyyyyyyyaaao.',
      '..obayyyyyyaabo..',
      '...obayyyyaabo...',
      '...oyyyyyyyaao...',
      '...oyyyyaayaao...',
      '..oyyaabobaayao..',
      '..oaaao...obaao..',
      '..obbo.....obbo..',
      '...oo.......oo...',
    ],
    scale,
  )
}

function wing(p: Pixels, x: number, y: number, flip: number) {
  p.ctx.save()
  p.ctx.translate(x, y)
  p.ctx.scale(flip, 1)
  p.stamp(
    { o: ink, b: '#6782bf', t: '#97d8f4', w: '#fffcf3' },
    0,
    0,
    [
      'ooooooo...........',
      'owwwwwwoooo.......',
      'owwwwwwwwwwooo....',
      '.owwwwwwwwwwwwo...',
      '.ottttwwwwwwwwwo..',
      '..obbbbbttwwwwwwo.',
      '..ooooooobbttwwwo.',
      '...owwwwwwwwwwttwo',
      '....ottttwwwwwwwto',
      '.....obbbbbttwwtwo',
      '......oooooottttwo',
      '.......owwwwwwwtto',
      '........otttttttbo',
      '.........obbbbbboo',
      '..........oooooo..',
    ],
    2,
  )
  star(p, 17, 6, 1)
  p.ctx.restore()
}

export function title() {
  const p = new Pixels(236, 112)
  p.rect(ink, 36, 44, 164, 30)
  p.rect(ink, 26, 19, 182, 37)
  word(p, 'STARHOP', 6, pearl, 3)
  wing(p, 2, 60, 1)
  wing(p, 234, 60, -1)
  word(p, 'CREW', 53, gold, 4)
  p.save('title')
  return p
}
