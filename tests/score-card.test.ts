import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fileFor } from '../src/art/resources.ts'
import { type Hero } from '../src/game/heroes.ts'
import { levels, byMode, modes, timeLimit } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { cardAssets, cardStats, drawCard, prepareShare, scoreDialog, type CardArt } from '../src/ui/score-card.ts'

test('分享卡来自本次通关，展示实际用时、星数、角色和收集进度，不附带其它存档字段', () => {
  const i = byMode.trail[2]
  const run = new Run(levels[i])
  run.status = 'finished'
  run.elapsed = 17.387
  run.hearts--
  run.collected.add(1)
  const data = cardStats(run, i, 'pink')
  assert.equal(data.stage, '翡翠风港')
  assert.equal(data.series, '疾风横越 03')
  assert.equal(data.stars, 1)
  assert.equal(data.time, '00:17.39')
  assert.equal(data.fruit, '1/' + run.level.fruitSpots.length)
  assert.equal(data.health, '受伤 1 次')
  assert.equal(data.hero, 'pink')
  assert.equal(data.crown, false)
  const html = scoreDialog(data)
  assert.match(html, /aria-label="成绩分享卡"/)
  assert.match(html, /data-action="close-card"/)
  assert.equal(html.match(/aria-label="关闭"/g)?.length, 1)
  assert.match(html, /粉红侠/)
  assert.match(html, /00:17.39/)
  assert.match(html, /保存图片/)
  assert.match(html, /分享图片/)
  assert.doesNotMatch(html, /https?:|NaN|undefined/)
  const crown = new Run(levels[i], timeLimit(i))
  crown.status = 'finished'
  crown.level.fruitSpots.forEach((_, i) => crown.collected.add(i))
  crown.elapsed = 59.999
  const clear = cardStats(crown, i, 'mask')
  assert.equal(clear.time, '01:00.00')
  assert.equal(clear.stars, 3)
  assert.equal(clear.crown, true)
  assert.equal(clear.health, '全程无伤')
  assert.match(scoreDialog(clear), /星冠/)
})

test('每个模式用已有的场景、角色和图标绘制完全不透明的 1080 × 1350 PNG', async () => {
  for (const [index, mode] of modes.entries()) {
    const i = byMode[mode][35],
      r = new Run(levels[i])
    r.status = 'finished'
    const hero = (['frog', 'pink', 'virtual', 'mask'] as Hero[])[index % 4]
    const data = cardStats(r, i, hero)
    const files = cardAssets(data)
    const art = Object.fromEntries(
      await Promise.all(
        Object.entries(files).map(async ([k, name]) => [k, await loadImage('public/' + fileFor(name))]),
      ),
    ) as unknown as CardArt
    const canvas = createCanvas(1080, 1350)
    const ctx = canvas.getContext('2d')
    drawCard(ctx as unknown as CanvasRenderingContext2D, data, art)
    const png = canvas.toBuffer('image/png')
    assert.equal(png.readUint32BE(16), 1080)
    assert.equal(png.readUint32BE(20), 1350)
    assert.ok(png.length > 20000)
    const pixels = ctx.getImageData(0, 0, 1080, 1350).data
    for (let a = 3; a < pixels.length; a += 4 * 1777) assert.equal(pixels[a], 255)
  }
})

test('只在手动点击时调用系统分享，不支持图片或用户取消仍可保存', async () => {
  const png = new Blob(['fake'], { type: 'image/png' })
  let opened = 0
  const app = {
    share: async (data?: ShareData) => {
      opened++
      assert.equal(data?.files?.length, 1)
      assert.equal(data.files[0].type, 'image/png')
      assert.equal(data.files[0].name, 'STARHOP.png')
      assert.equal(data.url, undefined)
      assert.equal(data.text, undefined)
    },
  }
  assert.equal(prepareShare(png, 'STARHOP.png', {}), undefined)
  assert.equal(prepareShare(png, 'STARHOP.png', { ...app, canShare: () => false }), undefined)
  assert.equal(
    prepareShare(png, 'STARHOP.png', {
      ...app,
      canShare: () => {
        throw Error()
      },
    }),
    undefined,
  )
  const send = prepareShare(png, 'STARHOP.png', { ...app, canShare: () => true })!
  assert.equal(opened, 0)
  assert.equal(await send(), '')
  assert.equal(opened, 1)
  const cancel = prepareShare(png, 'STARHOP.png', {
    share: async () => {
      throw new DOMException('', 'AbortError')
    },
  })!
  assert.equal(await cancel(), '')
  const fail = prepareShare(png, 'STARHOP.png', {
    share: async () => {
      throw Error('closed')
    },
  })!
  assert.match(await fail(), /保存/)
})

test('自定义名称只进入分享图片的说明文字，不能改变按钮与属性', () => {
  const data = cardStats(new Run(levels[0]), 0, 'frog')
  const html = scoreDialog({ ...data, stage: '<img alt="奇趣港湾"> & 纵跃' })
  assert.equal(html.match(/<img /g)?.length, 1)
  assert.match(html, /&lt;img alt=&quot;奇趣港湾&quot;&gt; &amp; 纵跃/)
})
