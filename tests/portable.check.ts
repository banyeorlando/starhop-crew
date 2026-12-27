import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileFor } from '../src/art/resources.ts'
import { enemySheets, sheets } from '../src/art/assets.ts'
import { levels } from '../src/game/levels.ts'

test('离线版内嵌整套关卡资源、字体和音频，无需外部脚本', () => {
  const file = new URL('../dist/STARHOP-CREW.html', import.meta.url)
  assert.ok(existsSync(file), '离线 HTML 尚未生成')
  const html = readFileSync(file, 'utf8')
  const manifest = html.match(/<script id="resources" type="application\/json">(.+?)<\/script>/)?.[1]
  assert.ok(manifest, '缺少资源清单')
  const assets = JSON.parse(manifest)
  for (const key of Object.keys(sheets)) assert.ok(assets[fileFor('art/' + key + '.png')], key)
  for (const strip of Object.values(enemySheets)) assert.ok(assets[fileFor(strip.path)], strip.path)
  for (const file of ['gate', 'tokens', 'ruins', 'runes', 'emblem'])
    assert.ok(assets[fileFor('objects/' + file + '.png')])
  assert.equal(Object.keys(assets).filter((path) => path.startsWith('assets/pixel-adventure-2/')).length, 97)
  for (const level of levels) {
    for (const layer of ['grove', 'valley'])
      assert.ok(assets[fileFor('scenery/' + layer + '-' + level.theme + '.png')])
  }
  for (const path of ['audio/canopy.mp3', 'audio/prism.mp3', 'audio/cues.mp3', 'scenery/title.png']) {
    assert.equal(
      assets[fileFor(path)],
      readFileSync(new URL('../public/' + fileFor(path), import.meta.url)).toString('base64'),
    )
  }
  const credits = Buffer.from(assets['credits.txt'], 'base64').toString('utf8')
  assert.ok(
    credits.includes('Pixel Frog') &&
      credits.includes('SIL OPEN FONT LICENSE') &&
      credits.includes('Phaser Studio'),
  )
  assert.ok(html.includes('data:font/woff2;base64,'))
  assert.equal(html.includes('<script type="module"'), false)
  assert.equal(/(?:href|src)="\.\//.test(html), false)
})

test('潮汐海湾和搭档试炼完整内嵌远景、巨鲸和新音乐', async () => {
  const { bayResources } = await import('../src/art/bay/index.ts')
  const page = readFileSync(new URL('../dist/STARHOP-CREW.html', import.meta.url), 'utf8')
  const files = JSON.parse(page.match(/<script id="resources" type="application\/json">(.+?)<\/script>/)![1])
  for (const name of bayResources) {
    const path = fileFor('bay/' + name + '.png')
    assert.equal(files[path], readFileSync(new URL('../public/' + path, import.meta.url)).toString('base64'), path)
  }
  assert.ok(files[fileFor('audio/abyss.mp3')])
  assert.ok(files[fileFor('audio/duet.mp3')])
  assert.ok(page.includes('STARHOP-WORKSHOP.html'))
})

test('离线关卡工坊的资源与试玩均在同一个文件内', () => {
  const page = readFileSync(new URL('../dist/STARHOP-WORKSHOP.html', import.meta.url), 'utf8')
  assert.ok(page.includes('id="editor"'))
  assert.ok(page.includes('STARHOP-CREW.html'))
  assert.ok(page.includes('data:font/woff2;base64,'))
  assert.equal(/<script[^>]+src=|<script type="module"|import\(["']\.\//.test(page), false)
  const files = JSON.parse(page.match(/<script id="resources" type="application\/json">(.+?)<\/script>/)![1])
  for (const key of Object.keys(sheets)) assert.ok(files[fileFor('art/' + key + '.png')])
  for (const strip of Object.values(enemySheets)) assert.ok(files[fileFor(strip.path)])
  assert.equal(
    Object.keys(files).some((k) => k.includes('/bay/')),
    false,
  )
  assert.ok(files[fileFor('audio/prism.mp3')])
  assert.ok(files['credits.txt'])
})

test('无限冒险和港口素材内嵌完整，独立工坊不加载无关场景', () => {
  const archives = ['CREW', 'WORKSHOP'].map((name) => {
    const html = readFileSync(new URL('../dist/STARHOP-' + name + '.html', import.meta.url), 'utf8')
    return JSON.parse(html.match(/<script id="resources" type="application\/json">(.+?)<\/script>/)![1])
  })
  for (const name of [
    'rogue',
    'daily',
    'weekly',
    'tower',
    'rush',
    'boat',
    'haven',
    'quay',
    'sites',
    'parcel',
    'items',
  ]) {
    const key = fileFor('fleet/' + name + '.png')
    assert.equal(archives[0][key], readFileSync(new URL('../public/' + key, import.meta.url)).toString('base64'))
    assert.equal(archives[1][key], undefined)
  }
})
