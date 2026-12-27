import { Pixels, blend } from './paint.ts'
import { star } from './title.ts'

// A winged star in the same palette as the title. Keep the silhouette inside
// the circular safe area for launchers that crop their icons to shape.
export function launcherIcons() {
  for (const [name, size, step] of [
    ['apple-touch', 180, 5],
    ['star-192', 192, 5],
    ['star-512', 512, 14],
    ['star-mask', 512, 11],
  ] as const) {
    const p = new Pixels(size, size)
    for (let y = 0; y < size; y += step) p.rect(blend('#181944', '#4d8cdb', y / size), 0, y, size, step)
    p.ctx.translate(Math.floor((size - 33 * step) / 2), Math.floor((size - 32 * step) / 2))
    p.ctx.scale(step, step)
    for (const [x, y] of [
      [3, 6],
      [12, 4],
      [26, 8],
      [19, 2],
      [2, 23],
      [21, 29],
      [28, 26],
      [32, 20],
      [17, 26],
      [8, 27],
    ])
      p.rect('#92dcff', x, y)
    for (const [x, y] of [
      [23, 5],
      [6, 9],
      [25, 23],
      [14, 28],
    ]) {
      p.rect('#ffedac', x - 1, y, 3, 1)
      p.rect('#fffde6', x, y - 1, 1, 3)
    }
    for (const dir of [1, -1]) {
      p.ctx.save()
      if (dir === -1) {
        p.ctx.translate(33, 0)
        p.ctx.scale(-1, 1)
      }
      p.stamp({ o: '#151a43', w: '#fffff1', b: '#80c9ff', a: '#457ccc' }, 0, 11, [
        'oooooo......',
        'owwwwwooo...',
        'owwwwwwwwoo.',
        '.obbbwwwwwwo',
        '.oaaaabbwwwo',
        '..owwwwwbbbo',
        '..obwwwwwwwo',
        '...oaabbbbbo',
        '....owwwwwwo',
        '.....obbbbbo',
        '......oooooo',
      ])
      p.ctx.restore()
    }
    star(p, 8, 8, 1)
    p.save(name, 'objects')
  }
}
