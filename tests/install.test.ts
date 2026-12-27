import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadImage } from '@napi-rs/canvas'
import { optionsView } from '../src/ui/options.ts'
import { readSettings } from '../src/game/devices.ts'

test('手机页可以扫码、查看安装方法和离线状态，切换设备时给出存档迁移提示', () => {
  const page = optionsView(readSettings(null), 'phone')
  for (const text of ['扫码', '添加到主屏幕', '安装', '离线', '存档与录像', '横屏', 'scan.png'])
    assert.ok(page.includes(text), text)
})

test('桌面图标完整且安装入口、应用标识和导航范围都兼容 Pages 子目录', async () => {
  const text = readFileSync('index.html', 'utf8')
  assert.match(text, /rel="manifest" href="\.\/manifest.webmanifest"/)
  const apple = text.match(/rel="apple-touch-icon" href="\.\/(.*?)"/)?.[1]
  assert.ok(apple)
  const image = await loadImage('public/' + apple)
  assert.equal(image.width, 180)
  assert.equal(image.height, 180)
  const app = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  assert.equal(app.display, 'standalone')
  assert.equal(app.orientation, 'landscape')
  for (const key of ['id', 'start_url', 'scope']) assert.equal(app[key], './')
  assert.ok(app.short_name.includes('星跃'))
  for (const [n, purpose] of [
    [192, 'any'],
    [512, 'any'],
    [512, 'maskable'],
  ] as const) {
    const icon = app.icons.find(
      (i: { sizes: string; purpose: string }) => i.sizes === n + 'x' + n && i.purpose === purpose,
    )
    assert.ok(icon?.src.startsWith('./'))
    const img = await loadImage('public/' + icon.src)
    assert.equal(img.width, n)
    assert.equal(img.height, n)
  }
})

test('首次加载中断时给出重试入口，图片加载失败和不支持声音分开处理', async () => {
  const { missingPicture } = await import('../src/art/assets.ts')
  assert.equal(missingPicture('audio'), false)
  assert.equal(missingPicture('image'), true)
  assert.equal(missingPicture('spritesheet'), true)
  assert.match(readFileSync('index.html', 'utf8'), /class="load-retry" href=""/)
})

test('媒体暂时不可用时只重试一次，精灵图重试保留原分帧配置', async () => {
  const { watchPictures } = await import('../src/art/assets.ts')
  const events: Record<string, (file: unknown) => void> = {}
  const retried: unknown[] = []
  const fail = watchPictures({
    on(n: string, fn: (f: unknown) => void) {
      events[n] = fn
    },
    image() {
      assert.fail('不应把精灵图当成单帧图')
    },
    spritesheet(...args: unknown[]) {
      retried.push(args)
    },
  } as never)
  const file = {
    type: 'spritesheet',
    key: 'bay/horizons',
    url: './horizons.png',
    config: { frameWidth: 42, frameHeight: 16 },
    retries: 0,
  }
  events.loaderror(file)
  assert.deepEqual(retried, [[file.key, file.url, file.config]])
  assert.equal(fail.size, 0)
  events.loaderror(file)
  events.loaderror({ ...file, key: 'duet', type: 'audio' })
  assert.equal(retried.length, 1)
  assert.deepEqual([...fail], [file.key])
})
