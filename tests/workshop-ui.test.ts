import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { modes, levels } from '../src/game/levels.ts'
import { blank, template } from '../src/workshop/board.ts'
import { starter } from '../src/workshop/edit.ts'
import { proof } from '../src/workshop/project.ts'
import { diagnose } from '../src/workshop/check.ts'
import * as ui from '../src/workshop/ui.ts'

test('工坊导航、工具、模板和帮助可用，模式筛选后完整呈现 252 个模板', () => {
  assert.equal(typeof ui.shell, 'function')
  const controls = ui.shell()
  assert.match(controls, /<canvas id="scene"[^>]*tabindex="0"/)
  for (const key of [
    'blank',
    'catalog',
    'import',
    'export',
    'play',
    'help',
    'undo',
    'redo',
    'grid',
    'fit',
    'move',
    'erase',
    'hand',
    'sensors',
  ])
    assert.ok(controls.includes('data-act="' + key + '"'), key)
  const list = modes
    .flatMap((m) =>
      [0, 1, 2].map((page) => {
        const pane = ui.catalog(m, page)
        assert.equal((pane.match(/data-act="load-/g) ?? []).length, 12)
        assert.equal((pane.match(/data-act="filter-/g) ?? []).length, 7)
        assert.equal((pane.match(/data-act="section-/g) ?? []).length, 3)
        assert.ok(pane.includes('aria-pressed="true" data-act="section-' + page + '"'))
        return pane
      }),
    )
    .join('')
  for (const [i, level] of levels.entries()) {
    assert.ok(list.includes('data-act="load-' + i + '"'), level.name)
    assert.ok(list.includes(level.name))
  }
  assert.ok(ui.help().includes('撤销'))
})

test('网页与离线版工坊的返回入口分别指向同目录游戏首页和单文件', () => {
  assert.equal((ui.shell(false).match(/href="\.\/"/g) ?? []).length, 2)
  assert.equal((ui.shell(true).match(/href="\.\/STARHOP-CREW\.html"/g) ?? []).length, 2)
})

test('按模式展示可用组件，编队脚本需要先解锁，导入标题与提示只渲染为文字', () => {
  assert.equal(typeof ui.inspector, 'function')
  const b = blank()
  assert.match(ui.palette(b, 'mushroom'), /data-brush="wind"/)
  assert.doesNotMatch(ui.palette(b, 'mushroom'), /data-brush="portal"/)
  b.mode = 'runes'
  assert.match(ui.palette(b, 'mushroom'), /data-brush="portal"/)
  assert.match(ui.palette(b, 'mushroom'), /符文/)
  b.name = '"><img src=x onerror=x>'
  b.tip = '</textarea><script>x'
  const markup = ui.inspector(b, -1)
  assert.doesNotMatch(markup, /<script>|<img src=x/)
  assert.match(markup, /&lt;script&gt;/)
  const boss = template(83)
  const html = ui.inspector(
    boss,
    boss.pieces.findIndex((p) => p.type === 'enemy'),
  )
  assert.match(html, /解除编队/)
  assert.doesNotMatch(html, /data-prop="range"/)
})

test('所有已存在物件能展示检查面板，验证结果明确区分真实录像、静态检查和错误', () => {
  assert.equal(typeof ui.inspector, 'function')
  for (const [i] of levels.entries()) {
    const b = template(i)
    for (let k = 0; k < b.pieces.length; k++) assert.ok(ui.inspector(b, k).includes('data-prop="x"'))
  }
  const sample = starter()
  assert.match(ui.verification([], proof(sample)), /已验证/)
  assert.match(ui.verification([], undefined), /未验证/)
  const b = blank()
  b.pieces[2].y -= 16
  assert.match(ui.verification(diagnose(b), undefined), /修复/)
  assert.match(ui.diagnostics(diagnose(b)), /data-act="goto-2"/)
  const incidents = [{ x: 90, y: 222, time: 1.5 }]
  assert.match(ui.diagnostics([], incidents), /data-act="incident-0"/)
  assert.match(ui.verification([], undefined, incidents), /受伤/)
  assert.match(ui.help(), /判定/)
})

test('工坊试玩与主游戏使用相同的触控布局，录像回放隐藏按键', () => {
  const controls = ui.previewControls(false, false)
  for (const key of ['left', 'right', 'drop', 'jump']) assert.ok(controls.includes('data-pad="' + key + '"'))
  assert.ok(controls.includes('class="arrows"'))
  assert.equal(ui.previewControls(true, false), '')
  assert.equal(ui.previewControls(false, true), '')
})
