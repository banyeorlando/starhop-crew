import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as guides from '../src/game/guide.ts'
import { Run } from '../src/game/run.ts'
import { levels } from '../src/game/levels.ts'
import { readSave } from '../src/game/profile.ts'
import { screen } from '../src/ui/screens.ts'

test('卡关时可随时查看示范，示范中能一键返回', () => {
  const model = { index: 1, profile: readSave(null), run: new Run(levels[1]), fullscreen: false }
  for (const page of ['pause', 'lost'] as const) {
    assert.match(screen(page, model), /data-action="demo"/)
  }
  const sample = screen('demo', model)
  assert.match(sample, /data-action="back"/)
  assert.doesNotMatch(sample, /data-pad=/)
})

test('通关示范用自己的角色和时钟，不改原来那局', () => {
  assert.equal(typeof guides.Guide, 'function')
  const run = new Run(levels[1])
  for (let i = 0; i < 76; i++) run.tick({ axis: 1, pressed: false, held: false })
  const before = JSON.stringify(run)
  const demo = new guides.Guide(1, run, 'pause')
  while (!demo.done) demo.advance()
  assert.equal(demo.run.stars, 3)
  assert.equal(demo.previous, run)
  assert.equal(demo.previousScreen, 'pause')
  assert.equal(JSON.stringify(run), before)
})

test('三星示范可暂停和换速，慢放不改变真实通关轨迹', () => {
  const guide = new guides.Guide(0, new Run(levels[0]), 'pause')
  assert.equal(guide.speed, 1)
  guide.changeSpeed()
  assert.equal(guide.speed, 0.5)
  guide.togglePause()
  for (let i = 0; i < 300; i++) guide.advance()
  assert.equal(guide.run.elapsed, 0)
  guide.togglePause()
  while (!guide.done) guide.advance()
  assert.equal(guide.run.stars, 3)
  const ui = screen('demo', { index: 0, profile: readSave(null), run: guide.run, fullscreen: false })
  for (const action of ['hold', 'speed', 'back']) assert.ok(ui.includes('data-action="' + action + '"'))
})

test('密室和符文共用解谜曲，动作关卡使用主题曲', async () => {
  const audio = await import('../src/game/audio.ts')
  assert.equal(typeof audio.soundtrack, 'function')
  assert.equal(audio.soundtrack('trail'), audio.soundtrack('tower'))
  assert.equal(audio.soundtrack('keys'), audio.soundtrack('runes'))
  assert.equal(audio.soundtrack('arena'), audio.soundtrack('boss'))
  assert.equal(new Set(levels.map((l) => audio.soundtrack(l.mode))).size, 2)
  assert.equal(audio.soundtrack('runes'), 'prism')
  assert.equal(audio.soundtrack('boss'), 'theme')
})
