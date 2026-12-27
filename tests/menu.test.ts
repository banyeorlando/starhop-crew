import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels, byMode, modes } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { readSave, record } from '../src/game/profile.ts'
import * as ui from '../src/ui/screens.ts'

test('首页左上主入口是经典模式，群岛远征在左下，两列图标与入口对应', () => {
  const home = ui.screen('home', { profile: readSave(null), index: 0, fullscreen: false })
  const grid = home.split('<div class="launchpad">')[1].split('</div>')[0]
  assert.deepEqual(grid.match(/<button\b[^>]*>.*?<\/button>/gs), [
    ui.button('modes', '经典模式', 'levels', 'primary'),
    ui.button('infinite', '无限冒险', 'infinity', 'ocean'),
    ui.button('expedition', '群岛远征', 'anchor', 'secondary'),
    ui.button('harbor', '晨星港', 'harbor', 'secondary'),
  ])
})

test('首页使用小队新标题，提供七个独立模式，选关只显示对应模式', () => {
  const profile = readSave(null)
  const model = { profile, index: 0, fullscreen: false }
  const home = ui.screen('home', model)
  assert.match(home, /STARHOP CREW/)
  assert.doesNotMatch(home, /FROGBOUND/)
  assert.match(home, /data-action="modes"/)
  const hub = ui.screen('modes', model)
  assert.equal(hub.match(/data-action="mode-/g)?.length, 7)
  record(profile, 0, 3, 35)
  for (const mode of modes) {
    const list = ui.screen('levels', { ...model, index: byMode[mode][0] })
    assert.equal(list.match(/data-action="level-/g)?.length, 12)
    assert.match(list, /data-action="trial"/)
    assert.equal(list.match(/data-action="chapter-/g)?.length, 3)
    for (const i of byMode[mode].slice(0, 12)) assert.ok(list.includes(levels[i].name))
    assert.doesNotMatch(list, / disabled/)
    assert.match(list, /大师/)
  }
  assert.match(ui.screen('levels', model), /00:35/)
  assert.match(ui.screen('home', model), /继续/)
})
test('每个模式的第三十六关单独结算，其他结算页继续同模式', () => {
  const profile = readSave(null)
  for (const mode of modes) {
    const group = byMode[mode]
    for (const [ordinal, index] of group.entries()) {
      const html = ui.screen('finished', { profile, index, run: new Run(levels[index]), fullscreen: false })
      assert.equal(html.includes('data-action="next"'), ordinal !== group.length - 1)
      if (ordinal === group.length - 1) assert.ok(html.includes('data-action="levels"'))
    }
  }
})
test('星冠挑战有失败原因与本关时限', () => {
  const profile = readSave(null)
  profile.trial = true
  const run = new Run(levels[0], 20)
  assert.match(ui.screen('play', { index: 0, profile, run, fullscreen: false }), /星冠/)
  run.timedOut = true
  assert.match(ui.screen('lost', { index: 0, profile, run, fullscreen: false }), /超时|时间到/)
})
test('游戏、暂停和通关画面提供操作，最后一关不会跳到空关卡', () => {
  assert.equal(typeof ui.screen, 'function')
  const model = {
    profile: readSave(null),
    index: byMode.trail.at(-1)!,
    run: new Run(levels[byMode.trail.at(-1)!]),
    fullscreen: false,
  }
  assert.match(ui.screen('play', model), /data-action="pause"/)
  assert.match(ui.screen('pause', model), /data-action="resume"/)
  assert.match(ui.screen('lost', model), /data-action="retry"/)
  assert.doesNotMatch(ui.screen('finished', model), /data-action="next"/)
  assert.match(ui.screen('finished', { ...model, index: 0, run: new Run(levels[0]) }), /data-action="next"/)
})

test('暂停页的房子图标和首页容器使用独立样式', () => {
  const pause = ui.screen('pause', {
    index: 0,
    profile: readSave(null),
    run: new Run(levels[0]),
    fullscreen: false,
  })
  assert.doesNotMatch(pause, /class="icon home"/)
  assert.match(pause, /aria-label="返回首页"/)
})

test('触屏设备操作说明包含双手操作和二段跳', () => {
  const help = ui.screen('help', { index: 0, profile: readSave(null), fullscreen: false })
  assert.match(help, /左侧/)
  assert.match(help, /右侧/)
})

test('操作说明保留模式选择，底部不再显示素材链接', () => {
  const help = ui.screen('help', { index: 0, profile: readSave(null), fullscreen: false })
  assert.match(help, /data-action="modes"/)
  assert.doesNotMatch(help, /class="credit"|credits\.txt|美术素材 · Pixel Frog/)
})

test('主菜单可以切换素材包中的四个角色，重新打开后保留所选角色', () => {
  const profile = readSave('{"hero":"mask"}')
  assert.equal(profile.hero, 'mask')
  assert.equal(readSave('{"hero":"unknown"}').hero, 'frog')
  const model = { index: 0, profile, fullscreen: false }
  assert.match(ui.screen('home', model), /aria-label="选择角色"/)
  const panel = ui.screen('heroes', model)
  assert.equal(panel.match(/data-action="hero-/g)?.length, 4)
  assert.match(panel, /data-action="hero-mask" aria-pressed="true"/)
})

test('失败结算使用当前角色的完整帧，避免停在受伤闪白的瞬间', () => {
  const lost = ui.screen('lost', {
    index: 0,
    profile: readSave('{"hero":"pink"}'),
    run: new Run(levels[0]),
    fullscreen: false,
  })
  assert.match(lost, /Pink Man\/Idle/)
})

test('不同玩法显示各自的目标，密室提供下穿按钮', () => {
  const profile = readSave(null)
  for (const [i, hint] of [
    [byMode.keys[0], '钥匙'],
    [byMode.arena[0], '清场'],
    [byMode.tower[0], '塔顶'],
    [byMode.runes[0], '符文'],
    [byMode.survive[0], '22'],
    [byMode.boss[0], '护盾'],
  ] as const) {
    const run = new Run(levels[i])
    const hud = ui.screen('play', { index: i, profile, run, fullscreen: false })
    assert.ok(hud.includes(hint), hint)
    assert.ok(hud.includes('data-pad="drop"'))
  }
})

test('普通和星冠是独立选择项，点已选项不会反向切换', () => {
  const model = { profile: readSave(null), index: 0, fullscreen: false }
  let html = ui.screen('levels', model)
  assert.match(html, /data-action="normal" aria-pressed="true"/)
  assert.match(html, /data-action="trial" aria-pressed="false"/)
  model.profile.trial = true
  html = ui.screen('levels', model)
  assert.match(html, /data-action="normal" aria-pressed="false"/)
  assert.match(html, /data-action="trial" aria-pressed="true"/)
})

test('首页可在游戏内查看按键设置、备份入口和工坊', () => {
  const html = ui.screen('home', { profile: readSave(null), fullscreen: false, index: 0 })
  assert.match(html, /data-action="options"/)
  assert.match(html, /href="workshop.html"/)
})

test('每页显示本章的十二关，点击页签只浏览，跨章衔接且保留同模式的续玩点', () => {
  for (const mode of modes) {
    const line = byMode[mode]
    const profile = readSave(null)
    const model = { profile, fullscreen: false }
    for (const [page, label] of ['01–12', '13–24', '25–36'].entries()) {
      const index = line[page * 12]
      const before = JSON.stringify(profile)
      const html = ui.screen('levels', { ...model, index })
      assert.equal((html.match(/class="choice /g) ?? []).length, 12)
      assert.ok(html.includes('data-action="chapter-' + page + '" aria-pressed="true"'))
      assert.ok(html.includes(label))
      assert.ok(html.includes(page * 3 + ' / 108'))
      assert.match(html, /0 \/ 36/)
      for (const [n, i] of line.entries())
        assert.equal(html.includes('data-action="level-' + i + '"'), Math.floor(n / 12) === page)
      assert.equal(JSON.stringify(profile), before)
      if (page < 2) {
        record(profile, line[page * 12 + 11], 3, 27)
        assert.match(
          ui.screen('finished', {
            ...model,
            index: line[page * 12 + 11],
            run: new Run(levels[line[page * 12 + 11]]),
          }),
          /data-action="next"/,
        )
      }
    }
    assert.match(ui.screen('honors', { ...model, index: line[0] }), /\/252/)
    assert.match(ui.screen('modes', { ...model, index: line[0] }), /\/108/)
  }
})

test('经典首页提示关数和玩法，分页保留原三段编号', () => {
  const model = { index: 0, profile: readSave(null), fullscreen: false }
  const list = ui.screen('modes', model)
  assert.ok(list.includes('36 关'))
  assert.ok(list.includes('跨越悬崖'))
})
