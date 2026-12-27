import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { kinds } from '../src/game/infinite/route.ts'
import { sites } from '../src/game/harbor.ts'
import { itemIds } from '../src/game/infinite/relics.ts'

async function png(id: string, w: number, h: number) {
  const file = new URL('../public/assets/original/fleet/' + id + '.png', import.meta.url)
  assert.ok(existsSync(file), id)
  const img = await loadImage(readFileSync(file))
  assert.equal(img.width, w)
  assert.equal(img.height, h)
  const ctx = createCanvas(w, h).getContext('2d')
  ctx.drawImage(img, 0, 0)
  return ctx
}
test('五张航线主画面和港口全景有独立像素画', async () => {
  const panels = new Set<string>()
  for (const k of kinds) {
    const p = await png(k, 320, 172)
    panels.add(p.canvas.toDataURL())
  }
  assert.equal(panels.size, 5)
  await png('haven', 576, 184)
  await png('boat', 100, 68)
  await png('parcel', 24, 24)
})
test('每种建筑从工地到升级有独立图，每个宝物有自己的透明图标', async () => {
  for (const [file, size, count, h] of [
    ['sites', 120, sites.length * 3, 112],
    ['items', 32, itemIds.length, 32],
  ] as const) {
    const ctx = await png(file, size * count, h)
    const frames = new Set<string>()
    for (let i = 0; i < count; i++) {
      const data = ctx.getImageData(i * size, 0, size, h).data
      const filled = data.filter((a, j) => j % 4 === 3 && a > 0)
      assert.ok(filled.length > size * h * 0.07 && filled.length < size * h * 0.9, i + '')
      frames.add(Buffer.from(data).toString('base64'))
    }
    assert.equal(frames.size, count)
  }
})
