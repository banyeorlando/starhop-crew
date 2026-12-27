import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { actions, readSettings } from '../src/game/devices.ts'
import { PadDraft } from '../src/game/pad-profiles.ts'
import { editorView } from '../src/ui/pad-editor.ts'
import { geometry } from '../src/ui/pad-layout.ts'

test('按键编辑入口保留统一关闭、切换方案、调节、试跳和保存', () => {
  const draft = new PadDraft(readSettings(null), 'voyage')
  const view = geometry(844, 390, 47, 21, 0, false)
  const ui = editorView(draft, view)
  assert.equal((ui.match(/aria-label="关闭"/g) ?? []).length, 1)
  assert.match(ui, /data-action="pad-cancel"/)
  assert.match(ui, /data-action="pad-save"/)
  assert.match(ui, /试跳/)
  assert.match(ui, /远征 A/)
  assert.match(ui, /经典.*无限/)
  assert.match(ui, /小手/)
  assert.match(ui, /大手/)
  assert.match(ui, /方向键/)
  assert.match(ui, /大小/)
  assert.match(ui, /透明度/)
  assert.match(ui, /间距/)
  for (const k of actions) assert.equal(ui.split('data-pad="' + k + '"').length, 2)
  draft.group = 'classic'
  draft.select('B')
  const classic = editorView(draft, view)
  assert.match(classic, /经典 B/)
  assert.match(classic, /星盾/)
  assert.doesNotMatch(classic, /data-pad="interact"/)
})

test('试跳场使用正式移动、下穿与二段跳物理，与关卡、成绩和设备设置隔离', async () => {
  const { PadTrial } = await import('../src/ui/pad-trial.ts')
  const t = new PadTrial()
  const { x, y } = t.run
  assert.ok(t.run.grounded)
  t.contact('drop', true)
  t.contact('drop', false)
  t.advance(1 / 60)
  assert.ok(t.run.y > y && !t.run.grounded)
  for (let i = 0; i < 90; i++) t.advance(1 / 60)
  assert.ok(t.run.grounded)
  t.contact('right', true)
  t.contact('jump', true)
  for (let i = 0; i < 18; i++) t.advance(1 / 60)
  assert.ok(t.run.y < y)
  assert.ok(t.run.x > x)
  t.contact('jump', false)
  t.contact('jump', true)
  t.contact('right', false)
  t.advance(1 / 60)
  assert.ok(t.run.flipTime > 0)
  t.contact('jump', false)
  for (let i = 0; i < 6000; i++) t.advance(1 / 60)
  assert.equal(t.run.status, 'playing')
  assert.equal(t.run.vx, 0)
  assert.equal(t.run.events.length, 0)
  assert.equal(t.run.stars, 0)
})

test('工具面板打开时说明让位，试跳只渲染本组的可操作触控层', () => {
  const p = new PadDraft(readSettings(null), 'fight')
  const v = geometry(640, 280, 44, 21, 0, false, {}, 'fight')
  const profiles = editorView(p, v, 'jump', 'profiles')
  assert.match(profiles, /role="status" hidden/)
  assert.match(profiles, /data-tool="classic" aria-pressed="true"/)
  const tune = editorView(p, v, 'jump', 'adjust')
  assert.match(tune, /data-actual>50<\/span>px/)
  const trial = editorView(p, v, 'jump', undefined, false, true)
  assert.doesNotMatch(trial, /edit-pad/)
  assert.match(trial, /class="pad-preview"/)
  assert.match(trial, /data-tool="trial" aria-pressed="true"/)
})
