import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { screen } from '../src/ui/screens.ts'
import { byMode, levels } from '../src/game/levels.ts'
import { readSave, record } from '../src/game/profile.ts'
import { Run } from '../src/game/run.ts'

test('选关按本模式筛选，区分未通关、未三星、未拿星冠，保留普通记录和章节', () => {
  const profile = readSave(null),
    [one, two, three] = byMode.tower
  record(profile, one, 3, 18, true)
  record(profile, two, 2, 35)
  record(profile, three, 3, 26)
  const model = { profile, index: one, fullscreen: false }
  for (const [filter, count] of [
    ['all', 12],
    ['new', 9],
    ['stars', 10],
    ['crown', 11],
  ] as const) {
    const html = screen('levels', { ...model, filter })
    assert.ok(html.includes(`data-action="filter-${filter}" aria-pressed="true"`))
    assert.equal(html.match(/data-action="level-/g)?.length, count)
    assert.match(html, /chapter-2/)
  }
  assert.equal(profile.trial, false)
  for (const i of byMode.tower.slice(0, 12)) record(profile, i, 3, 18)
  const none = screen('levels', { ...model, filter: 'new' })
  assert.match(none, /本章没有符合条件的关卡/)
  assert.doesNotMatch(none, /data-action="level-/)
})
test('关卡预览提供区域、目标、地形、历史成绩和独立出发按钮', () => {
  const profile = readSave(null)
  for (const index of [byMode.tower[0], byMode.trail.at(-1)!, byMode.boss[4]]) {
    record(profile, index, 2, 17)
    const model = { profile, index, fullscreen: false }
    const preview = screen('preview', model)
    for (const s of [
      levels[index].name,
      levels[index].tip,
      '最佳',
      '00:17',
      '地形',
      'data-action="levels"',
      'data-action="level-' + index + '"',
    ])
      assert.ok(preview?.includes(s), s)
    assert.doesNotMatch(preview, /NaN|Infinity/)
  }
})
test('通关页显示真实时间差，可分享、取消连闯，末关停在结算页', () => {
  const profile = readSave(null)
  const run = new Run(levels[0])
  run.elapsed = 17.38
  run.status = 'finished'
  const model = { profile, index: 0, fullscreen: false, run, previousBest: 18.58, autoNext: true }
  const win = screen('finished', model)
  assert.match(win, /快 1.20 秒/)
  assert.match(win, /data-action="stay"/)
  assert.match(win, /data-action="share"/)
  assert.doesNotMatch(screen('lost', model), /data-action="stay"|data-action="share"/)
  assert.doesNotMatch(screen('finished', { ...model, index: byMode.trail.at(-1)! }), /data-action="stay"/)
})
test('水平划动切章，竖向滚动和边缘轻触不翻页，快速双点不穿透另一层', async () => {
  const { pageDelta, TapGuard } = await import('../src/ui/handheld.ts')
  assert.equal(pageDelta(-80, 12), 1)
  assert.equal(pageDelta(80, -5), -1)
  assert.equal(pageDelta(2, 27), 0)
  assert.equal(pageDelta(65, 75), 0)
  const gate = new TapGuard()
  assert.ok(gate.allow(900, 40, 50, 'modes'))
  assert.equal(gate.allow(970, 42, 47, 'mode-trail'), false)
  assert.equal(gate.allow(980, 180, 40, 'mode-trail'), true)
  assert.equal(gate.allow(1010, 177, 39, 'mode-trail'), true)
  assert.equal(gate.allow(1400, 177, 39, 'trial'), true)
})

test('首次触屏教学跟随操作，左右手、滑动和摇杆文案与实际操作一致', async () => {
  const { firstSteps, moveHelp } = await import('../src/ui/options.ts')
  const { readSettings } = await import('../src/game/devices.ts')
  const p = readSettings(null)
  p.movement = 'stick'
  p.southpaw = true
  assert.ok(firstSteps('move', p).includes(moveHelp.stick))
  assert.match(firstSteps('jump', p), /按住/)
  assert.match(firstSteps('again', p), /二段跳/)
  assert.match(
    screen('help', { profile: readSave(null), index: 0, movement: 'stick', fullscreen: false }),
    /回到中心/,
  )
  const { suggestButtons } = await import('../src/game/devices.ts')
  assert.equal(suggestButtons(568, 320), true)
  assert.equal(suggestButtons(844, 390), false)
})

test('防误触只拦截跨层点击，不影响同一窗口里相邻的连续设置', async () => {
  const { TapGuard } = await import('../src/ui/handheld.ts')
  const g = new TapGuard()
  assert.equal(g.allow(20, 120, 20, 'chapter-1', '横越'), true)
  assert.equal(g.allow(60, 130, 23, 'filter-new', '横越'), true)
  assert.equal(g.allow(90, 124, 27, 'home', '暂停'), false)
})
