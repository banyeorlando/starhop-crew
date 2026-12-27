import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { fileFor } from '../src/art/resources.ts'
import { levels } from '../src/game/levels.ts'

function size(file: string) {
  const path = new URL('../public/' + fileFor(file + '.png'), import.meta.url)
  assert.ok(existsSync(path), '找不到 ' + file)
  const png = readFileSync(path)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}
test('每关的远景、山脉、森林和植被图集帧数完整', () => {
  for (const l of levels) {
    assert.deepEqual(size('scenery/valley-' + l.theme), [768, 270 * 3])
    assert.deepEqual(size('scenery/grove-' + l.theme), [512, 256])
    assert.deepEqual(size('art/fruit/' + l.fruit), [32 * 17, 32])
  }
})
test('标题和角色帧可以按像素对齐', () => {
  assert.deepEqual(size('scenery/title'), [236, 112])
  assert.deepEqual(size('art/hero/frog/idle'), [32 * 11, 32])
  assert.deepEqual(size('art/hero/frog/run'), [32 * 12, 32])
  assert.deepEqual(size('art/terrain'), [352, 176])
})

test('四个角色具备相同的六套动作帧', () => {
  for (const hero of ['frog', 'pink', 'virtual', 'mask']) {
    for (const [pose, frames] of Object.entries({
      idle: 11,
      run: 12,
      jump: 1,
      fall: 1,
      'double-jump': 6,
      hit: 7,
    })) {
      assert.deepEqual(size('art/hero/' + hero + '/' + pose), [32 * frames, 32])
    }
  }
})

test('素材总目录按来源分成三组，完整保留 Pixel Adventure 1 和 2 的 PNG', async () => {
  const { readdirSync } = await import('node:fs')
  const path = new URL('../public/assets/', import.meta.url)
  assert.ok(existsSync(path))
  assert.deepEqual(
    readdirSync(path, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort(),
    ['original', 'pixel-adventure-1', 'pixel-adventure-2'],
  )
  for (const [name, n] of [
    ['pixel-adventure-1', 175],
    ['pixel-adventure-2', 97],
  ] as const) {
    const images = readdirSync(new URL(name + '/', path), { recursive: true, encoding: 'utf8' }).filter((f) =>
      f.endsWith('.png'),
    )
    assert.equal(images.length, n)
  }
  assert.ok(existsSync(new URL('original/audio/canopy.mp3', path)))
})

test('二十种敌人的动作帧尺寸吻合，受击动作齐全', async () => {
  const { bodies } = await import('../src/game/enemies.ts')
  const assets = await import('../src/art/assets.ts')
  assert.ok('enemySheets' in assets)
  for (const kind of Object.keys(bodies)) {
    const poses = Object.keys(assets.enemySheets).filter((k) => k.startsWith('enemy/' + kind + '/'))
    assert.ok(poses.includes('enemy/' + kind + '/hit'))
    assert.ok(poses.length >= 2)
    for (const k of poses) {
      const { path, width, height } = assets.enemySheets[k]
      const [w, h] = size(path.slice(0, -4))
      assert.equal(w % width, 0, path)
      assert.equal(h, height, path)
    }
  }
})

test('房间出口、钥匙、机关和装饰图均来自自制素材目录', () => {
  for (const [file, w, h] of [
    ['gate', 120, 56],
    ['tokens', 160, 20],
    ['ruins', 256, 144],
  ] as const) {
    assert.ok(fileFor('objects/' + file + '.png').startsWith('assets/original/'))
    assert.deepEqual(size('objects/' + file), [w, h])
  }
})

test('新主题有完整的视差和树丛图集，九号符文、风扇和模式画面已载入', async () => {
  const art = await import('../src/art/assets.ts')
  assert.ok(art.sheets.fan)
  for (let i = 5; i < 8; i++) {
    assert.deepEqual(size('scenery/valley-' + i), [768, 810])
    assert.deepEqual(size('scenery/grove-' + i), [512, 256])
  }
  assert.deepEqual(size('objects/runes'), [180, 20])
  assert.deepEqual(size('scenery/modes'), [112, 56 * 8])
})
