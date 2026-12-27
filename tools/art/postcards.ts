import { loadImage, type Image } from '@napi-rs/canvas'
import { Pixels } from './paint.ts'
import { star } from './title.ts'
import { fileFor } from '../../src/art/resources.ts'
import { enemySheets } from '../../src/art/enemySheets.ts'

// Original small level vignettes, assembled from the same sprite frames as play.
export async function postcards() {
  const p = new Pixels(112, 8 * 56, 319)
  const pictures = new Map<string, Image>()
  const read = async (file: string) => {
    let data = pictures.get(file)
    if (!data) {
      data = await loadImage('public/' + fileFor(file))
      pictures.set(file, data)
    }
    return data
  }
  const draw = async (name: string, x: number, y: number, w: number, h: number, n = 0, zoom = 1) => {
    const img = await read(name)
    p.ctx.drawImage(
      img,
      n * w,
      0,
      w,
      h,
      Math.round(x - (w * zoom) / 2),
      Math.round(y - (h * zoom) / 2),
      Math.round(w * zoom),
      Math.round(h * zoom),
    )
  }
  const enemy = async (key: string, x: number, y: number, scale = 1) => {
    const sheet = enemySheets['enemy/' + key]
    await draw(sheet.path, x, y, sheet.width, sheet.height, 0, scale)
  }
  for (const [n, id] of [0, 5, 1, 6, 2, 3, 7, 8].entries()) {
    p.ctx.save()
    p.ctx.translate(0, n * 56)
    p.ctx.beginPath()
    p.ctx.rect(0, 0, 112, 56)
    p.ctx.clip()
    const view = await read('scenery/valley-' + id + '.png')
    for (let frame = 0; frame < 3; frame++)
      p.ctx.drawImage(view, frame === 0 ? 372 : 296, frame * 270 + 5, 357, 245, 0, 0, 112, 56)
    p.rect('#16235a26', 0, 0, 112, 56)
    const platform = (x: number, y: number, w: number) => {
      const colors =
        id === 1
          ? ['#a74e3b', '#ff8335', '#ffe395']
          : id === 6
            ? ['#4466ac', '#88defe', '#fffeff']
            : ['#6e4343', '#72b638', '#d4fc54']
      p.rect('#182143', x, y, w, 22)
      p.rect(colors[0], x + 1, y + 6, w - 2, 16)
      p.rect(colors[1], x + 1, y + 1, w - 2, 5)
      p.rect(colors[2], x + 1, y + 1, w - 2, 1)
      for (let i = 1; i < w - 4; i += 5) p.rect(colors[1], x + i, y + 5, 4, p.int(1, 4))
    }
    if (n === 0) {
      platform(-4, 43, 33)
      platform(76, 37, 39)
      await draw('art/hero/frog/jump.png', 41, 23, 32, 32, 0, 1.2)
      await draw('art/fruit/apple.png', 70, 12, 32, 32)
      await draw('art/fruit/apple.png', 90, 19, 32, 32)
    } else if (n === 1) {
      platform(-3, 47, 118)
      await draw('objects/gate.png', 34, 26, 40, 56, 0, 0.84)
      await draw('objects/tokens.png', 76, 23, 20, 20, 0, 1.68)
    } else if (n === 2) {
      platform(-3, 44, 118)
      await enemy('pig/run', 37, 25, 1.23)
      await enemy('mushroom/run', 76, 26, 1.18)
    } else if (n === 3) {
      platform(-4, 37, 31)
      platform(41, 47, 28)
      platform(79, 22, 38)
      await draw('art/hero/pink/jump.png', 52, 21, 32, 32)
      for (let j = 0; j < 4; j++) {
        p.rect('#fffacb', 21 - 2 * j, 12 + 2 * j, 3, 3)
        p.rect('#fffacb', 21 + 2 * j, 12 + 2 * j, 3, 3)
      }
    } else if (n === 4) {
      for (let i = 0; i < 3; i++) {
        const x = 24 + 32 * i,
          y = [29, 19, 29][i]
        p.oval('#d6a0ffa1', x, y, 19)
        await draw('objects/runes.png', x, y, 20, 20, i, 1.3)
        p.rect(['#6beaf7', '#ffe761', '#ff799e'][i], x - 8, y + 14, 16, 3)
      }
    } else if (n === 5) {
      for (let i = 0; i < 5; i++) {
        const x = 15 + i * 21,
          y = 8 + (i % 2) * 15
        p.line('#ffa589', x + 7, y - 15, x, y, 2)
        p.oval('#ff6023', x, y, 4)
        p.oval('#ffe779', x + 1, y, 2)
      }
      await draw('art/hero/virtual/run.png', 55, 39, 32, 32, 2, 1.1)
    } else if (n === 6) {
      p.rect('#1a0a5022', 0, 0, 112, 56)
      await enemy('skull/shield', 56, 31, 0.85)
      await draw('objects/tokens.png', 56, 10, 20, 20, 7, 1.1)
    } else {
      p.rect('#080e3395', 0, 0, 112, 56)
      star(p, 39, 10, 2)
      star(p, 12, 18, 1)
      star(p, 82, 18, 1)
    }
    for (let i = 0; i < 6; i++) {
      const x = p.int(4, 108),
        y = p.int(4, 48)
      if (Math.abs(x - 56) > 24 && i % 2 === 0) {
        p.rect('#fffed0', x - 2, y, 5)
        p.rect('#fffed0', x, y - 2, 1, 5)
      }
    }
    p.ctx.restore()
  }
  p.save('modes')
  const emblem = new Pixels(20, 20)
  star(emblem, 1, 2, 1)
  emblem.save('emblem', 'objects')
}
