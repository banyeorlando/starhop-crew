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
