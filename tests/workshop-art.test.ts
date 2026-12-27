import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fileFor } from '../src/art/resources.ts'
import { levels } from '../src/game/levels.ts'
import { template, pieceNames, type Kind } from '../src/workshop/board.ts'
import { starter } from '../src/workshop/edit.ts'
import * as art from '../src/workshop/draw.ts'

test('画布缩放锚定鼠标，坐标可逆，远距离终点与高塔负坐标可以定位', () => {
  assert.equal(typeof art.Lens, 'function')
  const lens = new art.Lens()
  const b = template(11)
  lens.reset(b, 800, 450)
  const p = { x: 320, y: 270 }
  const q = lens.world(p)
  const screen = lens.screen(q)
  assert.ok(Math.abs(screen.x - p.x) < 0.01 && Math.abs(screen.y - p.y) < 0.01)
  lens.zoomAt(1.5, p)
  const z = lens.world(p)
  assert.ok(Math.abs(z.x - q.x) < 0.01 && Math.abs(z.y - q.y) < 0.01)
  lens.focus({ x: b.width - 48, y: 224 })
  assert.ok(lens.screen({ x: b.width - 48, y: 224 }).x < 800)
  lens.reset(b, 800, 450, true)
  assert.ok(lens.screen({ x: b.width, y: 224 }).x <= 800)
  const tower = template(47)
  lens.reset(tower, 350, 300, true)
  assert.ok(lens.screen(tower.pieces.find((p) => p.type === 'goal')!).y >= 0)
  assert.ok(lens.screen(tower.pieces.find((p) => p.type === 'start')!).y <= 300)
})

test('所有模板的编辑画面都能用本地素材绘制，工坊每种画笔都有可见图标', async () => {
  assert.equal(typeof art.paint, 'function')
  const boards = [starter().board, ...levels.map((_, i) => template(i))]
  const c = createCanvas(480, 270)
  const context = c.getContext('2d') as unknown as CanvasRenderingContext2D
  const names = new Set<string>()
  const images = new Map<string, CanvasImageSource>()
  const get = (name: string) => {
    names.add(name)
    return images.get(name)
  }
  const lens = new art.Lens()
  const all = () => {
    for (const b of boards) {
      lens.reset(b, 480, 270, true)
      art.paint(context, lens, { board: b, selected: 1, hover: 2, step: 16, grid: true, issues: [] }, get)
    }
    for (const kind of Object.keys(pieceNames) as Kind[]) {
      context.clearRect(0, 0, 480, 270)
      art.swatch(context, boards[0], kind, 'mushroom', 48, get)
      if (images.size)
        assert.ok(
          context.getImageData(0, 0, 48, 48).data.some((v) => v),
          kind,
        )
    }
  }
  all()
  await Promise.all(
    [...names].map(async (key) => {
      images.set(key, (await loadImage('public/' + fileFor(key))) as unknown as CanvasImageSource)
    }),
  )
  assert.ok(names.size > 40)
  all()
  assert.equal(images.size, names.size)
})
