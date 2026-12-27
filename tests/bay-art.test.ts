import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fileFor } from '../src/art/resources.ts'

async function bitmap(name: string, width: number, height: number) {
  const url = new URL('../public/' + fileFor('bay/' + name + '.png'), import.meta.url)
  assert.ok(existsSync(url), '缺少海湾素材 ' + name)
  const source = await loadImage(fileURLToPath(url))
  assert.equal(source.width, width)
  assert.equal(source.height, height)
  const ctx = createCanvas(width, height).getContext('2d')
  ctx.drawImage(source, 0, 0)
  return ctx
}

test('海湾启航全景覆盖整张画面，天空、水面和船港可组成无缝横幅', async () => {
  const ctx = await bitmap('embark', 480, 210)
  const { data } = ctx.getImageData(0, 0, 480, 210)
  for (let i = 3; i < data.length; i += 4) assert.equal(data[i], 255)
  assert.notDeepEqual(ctx.getImageData(0, 0, 480, 50).data, ctx.getImageData(0, 160, 480, 50).data)
})

test('巨鲸游动动画的十二帧均有独立剪影和透明留白，翻转时不触边', async () => {
  const ctx = await bitmap('whale', 136 * 12, 62)
  const masks = new Set<string>()
  for (let frame = 0; frame < 12; frame++) {
    const { data } = ctx.getImageData(frame * 136, 0, 136, 62)
    const mask = data.filter((_, i) => i % 4 === 3)
    assert.ok(mask.filter(Boolean).length > 1650)
    for (let i = 0; i < mask.length; i++) {
      if (i < 136 || i >= 136 * 61 || i % 136 === 0 || i % 136 === 135)
        assert.equal(mask[i], 0, '轮廓触边，第 ' + (frame + 1) + ' 帧')
    }
    masks.add(Buffer.from(mask).toString('base64'))
  }
  assert.equal(masks.size, 12)
})

test('二十个房间各有独立的海湾远景，覆盖单屏区域并为宽屏保留两侧空间', async () => {
  const rooms = [
    'wind',
    'choir',
    'lamp',
    'nest',
    'garden',
    'climb',
    'mill',
    'lift',
    'eye',
    'whale',
    'port',
    'wharf',
    'gate',
    'basin',
    'reef',
    'pier',
    'grotto',
    'prism',
    'wreck',
    'engine',
  ]
  const samples = new Set<string>()
  for (const id of rooms) {
    const ctx = await bitmap('coast-' + id, 768, 270)
    const pixels = ctx.getImageData(160, 0, 448, 270).data
    assert.equal(
      pixels.findIndex((n, i) => i % 4 === 3 && n !== 255),
      -1,
      id + ' 的游戏区有透明像素',
    )
    samples.add(Buffer.from(pixels.filter((_, i) => i % 541 === 0)).toString('base64'))
  }
  assert.equal(samples.size, rooms.length)
})

test('风车与轮机有独立透明转子，中心固定，叶片轮齿可旋转', async () => {
  for (const name of ['rotor', 'gear']) {
    const ctx = await bitmap(name, 100, 100)
    assert.equal(ctx.getImageData(0, 0, 1, 1).data[3], 0)
    assert.equal(ctx.getImageData(50, 50, 1, 1).data[3], 255)
  }
})

test('海湾交互图集涵盖实际房间使用的每件道具，每个对象都按同一帧大小装载', async () => {
  const { rooms } = await import('../src/game/bay/rooms.ts')
  const { objects, itemFrame } = await import('../src/art/bay/frames.ts')
  const ctx = await bitmap('objects', 320, Math.ceil(objects.length / 8) * 48)
  assert.equal(new Set(objects).size, objects.length)
  const loaded = new Set<string>()
  for (const [i, id] of objects.entries()) {
    const pixels = ctx.getImageData((i % 8) * 40, Math.floor(i / 8) * 48, 40, 48).data
    assert.ok(
      pixels.some((n, j) => j % 4 === 3 && n !== 0),
      '空物件 ' + id,
    )
    loaded.add(id)
  }
  for (const [index, room] of rooms.entries()) {
    for (const item of room.items) {
      assert.ok(loaded.has(itemFrame(item.kind, false, index)))
      assert.ok(loaded.has(itemFrame(item.kind, true, index)))
    }
  }
})

test('栈道、岩石、船甲板、黄铜机房具有明亮且没有空隙的可踩边缘', async () => {
  const ctx = await bitmap('terrain', 16 * 8, 16 * 4)
  for (let material = 0; material < 4; material++) {
    const y = material * 16
    for (let i = 0; i < 5; i++) {
      const top = ctx.getImageData(i * 16, y, 16, 1).data
      assert.ok(top.every((n, j) => j % 4 !== 3 || n === 255))
      const light = ctx.getImageData(i * 16 + 3, y + 1, 8, 1).data
      const dark = ctx.getImageData(i * 16 + 3, y + 15, 8, 1).data
      assert.ok(light.reduce((sum, n) => sum + n, 0) > dark.reduce((sum, n) => sum + n, 0))
    }
  }
})

test('敲击窗口内，鸣潮钟的钟身大面积亮为黄金色', async () => {
  const { objects } = await import('../src/art/bay/frames.ts')
  const i = objects.indexOf('ring')
  const ctx = await bitmap('objects', 320, Math.ceil(objects.length / 8) * 48)
  const pixels = ctx.getImageData((i % 8) * 40 + 8, Math.floor(i / 8) * 48 + 18, 24, 20).data
  let gold = 0
  for (let j = 0; j < pixels.length; j += 4)
    if (pixels[j] >= 190 && pixels[j + 1] > 70 && pixels[j + 3] === 255) gold++
  assert.ok(gold > 180, '亮金色像素仅有 ' + gold)
})

test('竖屏天幕底边和水下顶边与衔接色精确一致，长屏滚接不留边', async () => {
  const { skyTones } = await import('../src/art/bay/places.ts')
  for (const [name, color] of Object.entries({ ...skyTones, deep: 0x10477e })) {
    const top = name === 'deep'
    const ctx = await bitmap('rim-' + name, 512, top ? 336 : 480)
    const data = ctx.getImageData(0, top ? 0 : 479, 512, 1).data
    for (let i = 0; i < data.length; i += 4) {
      assert.equal(data[i] * 65536 + data[i + 1] * 256 + data[i + 2], color, name)
      assert.equal(data[i + 3], 255, name)
    }
  }
})

test('航海日志与房间共用八件珍藏的帧顺序，物件有独立轮廓且缩小时不串帧', async () => {
  const { rooms } = await import('../src/game/bay/rooms.ts')
  const { treasures } = await import('../src/art/bay/frames.ts')
  const ctx = await bitmap('treasures', 256, 32)
  assert.deepEqual(
    treasures,
    rooms.filter((room) => room.items.some((it) => it.kind === 'chest')).map((room) => room.id),
  )
  const silhouettes = new Set<string>()
  for (const [i, key] of treasures.entries()) {
    const mask = ctx.getImageData(i * 32, 0, 32, 32).data.filter((_, j) => j % 4 === 3)
    assert.ok(mask.filter(Boolean).length > 165, key)
    for (let j = 0; j < mask.length; j++)
      if (j % 32 === 0 || j % 32 === 31 || j < 32 || j >= 32 * 31)
        assert.equal(mask[j], 0, '触边 ' + key + ' @ ' + (j % 32) + ',' + Math.floor(j / 32))
    silhouettes.add(Buffer.from(mask).toString('base64'))
  }
  assert.equal(silhouettes.size, 8)
})

test('终战晴空与风暴远景用同一幅宽，退场时可平滑交叠', async () => {
  const storm = await bitmap('coast-whale', 768, 270)
  const calm = await bitmap('coast-calm', 768, 270)
  const sum = (ctx: typeof storm) =>
    ctx.getImageData(160, 0, 448, 90).data.reduce((n, v, i) => n + (i % 4 === 3 ? 0 : v), 0)
  assert.ok(sum(calm) > sum(storm) * 1.65)
})

test('风暴挑战采用红月与雷冠巨鲸，十二帧和普通巨鲸共用相同锚点', async () => {
  const eclipse = await bitmap('coast-tempest', 768, 270)
  const moon = eclipse.getImageData(361, 25, 46, 85).data
  assert.ok(moon.some((r, i) => i % 4 === 0 && r > 135 && r > moon[i + 2] * 1.35))
  const normal = await bitmap('whale', 136 * 12, 62)
  const crowned = await bitmap('leviathan', 136 * 12, 62)
  for (let i = 0; i < 12; i++) {
    const pixels = crowned.getImageData(i * 136, 0, 136, 62).data
    const old = normal.getImageData(i * 136, 0, 136, 62).data
    const changed = pixels.filter((n, j) => j % 4 === 3 && n !== old[j]).length
    assert.ok(changed > 20, '雷冠剪影可见')
    assert.equal(pixels[4 * (29 * 136 + 38) + 3], 255)
    assert.ok(pixels.slice(0, 136 * 4).every((n) => n === 0))
  }
})

test('海浪、水柱和雷击各有八帧逐像素动画，红边完整覆盖实际伤害矩形', async () => {
  const { newWhale, tickStorm } = await import('../src/game/bay/storm.ts')
  const { rooms, readBay } = await import('../src/game/bay/index.ts')
  const { Run } = await import('../src/game/run.ts')
  const save = readBay(null)
  save.room = 'whale'
  const r = new Run(rooms.find((room) => room.id === 'whale')!.level)
  const whale = newWhale(false)
  const samples = new Map<string, [number, number]>()
  for (let i = 0; i < 600; i++) {
    r.elapsed = i / 120
    const active: import('../src/game/bay/types.ts').BayThreat[] = []
    tickStorm(r, save, active, whale, true)
    for (const threat of active) if (!threat.warning) samples.set(threat.kind, [threat.width, threat.height])
  }
  assert.equal(samples.size, 3)
  for (const [key, [w, h]] of samples) {
    const ctx = await bitmap('surge-' + key, 8 * w, h)
    const images = new Set<string>()
    for (let n = 0; n < 8; n++) {
      const pixels = ctx.getImageData(n * w, 0, w, h).data
      images.add(Buffer.from(pixels).toString('base64'))
      for (let j = 0; j < w * h; j++) {
        const index = 4 * j
        assert.ok(pixels[index + 3] > 0)
        if (j < w || j >= w * (h - 1) || j % w === 0 || j % w === w - 1) {
          assert.ok(pixels[index] > pixels[index + 1], key + ' 伤害边缘必须以红色标识')
        }
      }
    }
    assert.equal(images.size, 8, key)
  }
})

test('六种搭档试炼独立构景，发射台和滑翔圈与角色接触范围相符', async () => {
  for (const id of ['canopy', 'arc', 'quarry', 'sail', 'foundry', 'rifts']) {
    const ctx = await bitmap('coast-' + id, 768, 270)
    const data = ctx.getImageData(160, 0, 448, 270).data
    assert.equal(
      data.findIndex((n, j) => j % 4 === 3 && n !== 255),
      -1,
      id + '画面不完整',
    )
  }
  const ring = await bitmap('glide', 48, 48)
  const pixels = ring.getImageData(0, 0, 48, 48).data
  for (let i = 0; i < 48 * 48; i++) {
    const d = Math.hypot((i % 48) - 23.5, Math.floor(i / 48) - 23.5)
    if (d < 15 || d > 23.75) assert.equal(pixels[i * 4 + 3], 0, '滑翔圈中心或边缘被遮挡')
    if (d >= 19 && d < 21) assert.ok(pixels[i * 4 + 3] > 0, '滑翔圈出现缝隙')
  }
  const lift = await bitmap('launch', 36, 12)
  assert.equal(lift.getImageData(0, 11, 36, 1).data.filter((n, j) => j % 4 === 3 && n > 0).length, 36)
})
