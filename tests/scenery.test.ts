import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings } from '../src/game/devices.ts'
import { optionsView } from '../src/ui/options.ts'
import { voyagePanel } from '../src/ui/voyage.ts'
import { Voyage } from '../src/game/voyage.ts'
import { rooms, trials } from '../src/game/bay/index.ts'
import { existsSync } from 'node:fs'

test('旧设备默认采用柔和远景，三档背景能独立保留且不改变按键、声音和震动', () => {
  const old = { music: 30, effects: 95, shake: false, keys: readSettings(null).keys }
  for (const invalid of [undefined, '', 42, 'sky', 'constructor', '__proto__']) {
    assert.deepEqual(readSettings(JSON.stringify({ ...old, scenery: invalid })), {
      ...readSettings(null),
      ...old,
      scenery: 'soft',
      touch: 'auto',
      large: false,
      southpaw: false,
      layout: {},
      zoom: 100,
      largeType: false,
      fps: 0,
      showFps: false,
    })
  }
  for (const scenery of ['soft', 'simple', 'full'] as const) {
    const current = readSettings(JSON.stringify({ ...old, scenery }))
    assert.equal(current.scenery, scenery)
    const html = optionsView(current, 'camera')
    assert.ok(html.includes('关卡背景'))
    assert.equal((html.match(/data-action="scenery-/g) ?? []).length, 3)
    assert.ok(html.includes('data-action="scenery-' + scenery + '" aria-pressed="true"'))
  }
})
test('远征和搭档试炼暂停时都能切换背景，实际游玩画面不增加遮挡按钮', () => {
  for (const v of [new Voyage('frog'), new Voyage('frog', undefined, trials[0])]) {
    const menu = voyagePanel(v, 'pause', '', false)
    assert.ok(menu.includes('data-action="cycle-scenery"'))
    assert.ok(menu.includes('背景 · 柔和'))
    assert.doesNotMatch(voyagePanel(v, 'sail', '', false), /cycle-scenery/)
  }
})
test('极简和柔和背景覆盖每个海湾地点、搭档试炼和巨鲸重演', async () => {
  const file = new URL('../public/assets/original/bay/horizons.png', import.meta.url)
  assert.ok(existsSync(file), '需要独立的无建筑天空、海岸和洞窟远景')
  const { horizon, layers } = await import('../src/art/bay/scenery.ts')
  const { bayResources } = await import('../src/art/bay/index.ts')
  assert.ok(bayResources.includes('horizons'))
  for (const id of [...rooms, ...trials, { id: 'calm' }, { id: 'tempest' }].map((r) => r.id)) {
    assert.ok(horizon(id) >= 0, id)
    const normal = layers('soft', id),
      minimal = layers('simple', id),
      full = layers('full', id)
    assert.equal(full.detail, 1)
    assert.ok(normal.detail > 0 && normal.detail <= 0.54, id)
    assert.ok(normal.machinery <= 0.35, id)
    assert.equal(minimal.detail, 0, id)
    assert.equal(minimal.machinery, 0, id)
    assert.equal(minimal.decor, 0, id)
    assert.ok(normal.decor < full.decor)
  }
})
test('修建后的港区天际线避开码头人群、可站立平台和两扇门', async () => {
  const { harborLayout } = await import('../src/art/fleet.ts')
  assert.equal(typeof harborLayout, 'function')
  const soft = harborLayout('soft')
  assert.equal(soft.plots.length, 4)
  assert.ok(soft.scale <= 0.5 && soft.alpha <= 0.55)
  for (const [x, y] of soft.plots) {
    assert.ok(y <= 166 && x > 100 && x < 377)
    for (const d of rooms.find((r) => r.id === 'port')!.doors) assert.ok(Math.abs(d.x - x) > 45)
  }
  assert.equal(harborLayout('simple').alpha, 0)
  assert.ok(harborLayout('full').scale > soft.scale)
})

test('柔和档使用无轮廓的颜色渐变，极简档隐藏远征建筑，原景保留原图', async () => {
  const { loadImage, createCanvas } = await import('@napi-rs/canvas')
  const { horizons, horizon, horizonFrame, background } = await import('../src/art/bay/scenery.ts')
  for (const room of [...rooms, ...trials, { id: 'calm' }, { id: 'tempest' }]) {
    const id = room.id
    assert.equal(background('simple', id).key, 'bay/horizons')
    assert.equal(background('full', id).key, 'bay/coast-' + id)
    assert.equal(background('soft', id).key, id === 'port' ? 'bay/shore' : 'bay/coast-' + id)
    assert.equal(background('soft', id).haze, horizon(id))
  }
  const img = await loadImage(new URL('../public/assets/original/bay/haze.png', import.meta.url).pathname)
  assert.equal(img.width, horizons.length * 2)
  assert.equal(img.height, horizonFrame.height)
  const ctx = createCanvas(img.width, img.height).getContext('2d')
  ctx.drawImage(img, 0, 0)
  for (let i = 0; i < horizons.length; i++) {
    const color = ctx.getImageData(i * 2, 0, 1, img.height).data
    for (let j = 4; j < color.length; j++)
      assert.ok(Math.abs(color[j] - color[j - 4]) <= 17, '背景断层 ' + horizons[i] + ' / ' + j)
  }
})

test('门和船员在角色面前渐隐，离开立即恢复，原景和远处装饰强度不受影响', async () => {
  const { occlusion } = await import('../src/art/bay/scenery.ts')
  const hero = { x: 60, y: 140 }
  assert.ok(occlusion(hero, 60, 140, 'soft') < 0.55)
  assert.ok(occlusion(hero, 60, 140, 'simple') < 0.42)
  assert.equal(occlusion(hero, 60, 140, 'full'), 1)
  assert.equal(occlusion(hero, 97, 140, 'soft'), 1)
  assert.equal(occlusion(hero, 60, 200, 'soft'), 1)
  assert.equal(occlusion(hero, 60, 108, 'soft'), 1)
  for (let x = 61; x < 110; x++) {
    const step = occlusion(hero, x, 140, 'soft') - occlusion(hero, x - 1, 140, 'soft')
    assert.ok(step >= 0 && step <= 0.07)
  }
})

test('经典与无限冒险只压低装饰层，首页不改变背景', async () => {
  const { landscapeDetail } = await import('../src/art/landscape.ts')
  const soft = landscapeDetail('soft', 3)
  const simple = landscapeDetail('simple', 3)
  const full = landscapeDetail('full', 3)
  assert.ok(soft.castle < full.castle * 0.5)
  assert.equal(simple.castle, 0)
  assert.equal(simple.particles, 0)
  assert.deepEqual(landscapeDetail('simple', 8), full)
  assert.deepEqual(landscapeDetail('soft', 8), full)
})

test('家园页保留所有可建地块，简化背景只去掉远处的装饰建筑', async () => {
  const { Fleet } = await import('../src/game/fleet.ts')
  const { readSave } = await import('../src/game/profile.ts')
  const { portView } = await import('../src/ui/harbor.ts')
  const f = new Fleet(readSave(null), new Voyage('frog').world.save)
  for (const scenery of ['soft', 'simple', 'full'] as const) {
    const html = portView(f, { page: 'port', site: 'chart', task: 0, scenery })
    assert.equal((html.match(/data-action="site-/g) ?? []).length, 4)
    const file = scenery === 'full' ? 'haven' : 'quay'
    assert.ok(html.includes('fleet/' + file + '.png'))
    assert.ok(existsSync(new URL('../public/assets/original/fleet/' + file + '.png', import.meta.url)))
  }
})

test('暂停循环一次回到原状态，背景选择跨刷新保存，存储不可用时也能继续玩', async () => {
  const { LAYOUT_KEY, nextScenery, saveSettings } = await import('../src/game/devices.ts')
  const prefs = readSettings('{"music":55,"shake":false}')
  const saves = new Map<string, string>()
  const store = {
    setItem: (key: string, value: string) => {
      saves.set(key, value)
    },
  }
  for (const id of ['simple', 'full', 'soft']) {
    prefs.scenery = nextScenery(prefs.scenery)
    assert.equal(prefs.scenery, id)
    assert.equal(saveSettings(prefs, store), true)
    assert.deepEqual(readSettings(saves.get(LAYOUT_KEY)!), prefs)
  }
  assert.equal(saveSettings(prefs), false)
  assert.equal(
    saveSettings(prefs, {
      setItem: () => {
        throw Error()
      },
    }),
    false,
  )
})
