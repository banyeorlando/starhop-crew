import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings, saveSettings, withKeys } from '../src/game/devices.ts'
import { ControlsPad } from '../src/game/controls.ts'
import { viewport } from '../src/ui/layout.ts'
import { trials } from '../src/game/bay/index.ts'
import { Voyage } from '../src/game/voyage.ts'
import { screen } from '../src/ui/screens.ts'
import { voyagePanel } from '../src/ui/voyage.ts'
import { optionsView } from '../src/ui/options.ts'
import { readSave } from '../src/game/profile.ts'

test('老存档根据设备显示触控，可调按键大小、方向区位置，也可切回自动', () => {
  const p = readSettings('{"touch":"bad","large":"no","southpaw":1,"effects":25}')
  assert.equal(p.touch, 'auto')
  assert.equal(p.large, false)
  assert.equal(p.southpaw, false)
  p.touch = 'on'
  p.large = p.southpaw = true
  let saved = ''
  saveSettings(p, { setItem: (_, data) => (saved = data) })
  assert.deepEqual(readSettings(saved), p)
  assert.equal(p.effects, 25)
  const html = optionsView(p, 'phone')
  for (const button of ['touch-auto', 'touch-on', 'touch-off', 'large', 'southpaw'])
    assert.ok(html.includes('data-action="' + button + '"'), button)
  assert.match(screen('home', { profile: readSave(null), index: 0, fullscreen: false }), /data-action="phone"/)
})

test('搭档试炼的重试只在暂停后出现，跳跃按钮旁不会误触重开', () => {
  for (const trial of trials) {
    const v = new Voyage(trial.team[0], undefined, trial)
    const hud = voyagePanel(v, 'sail', trial.id, false)
    assert.doesNotMatch(hud, /data-action="retry"/)
    assert.ok(voyagePanel(v, 'pause', trial.id, false).includes('data-action="retry"'))
    for (const btn of ['left', 'right', 'drop', 'jump', 'echo', 'swap', 'skill'])
      assert.equal(hud.split('data-pad="' + btn + '"').length, 2)
  }
})

test('触屏互动提示跟随游戏内按钮，键盘提示保留自定义映射', () => {
  const p = readSettings(null)
  p.keys.interact = 'KeyH'
  assert.equal(withKeys('<kbd>E</kbd> 鱼市', p), '<kbd>H</kbd> 鱼市')
  assert.equal(withKeys('<kbd>E</kbd> 鱼市', p, true), '<kbd>互动</kbd> 鱼市')
  assert.equal(withKeys('<kbd>C</kbd> 录制', p, true), '<kbd>回声</kbd> 录制')
  assert.equal(withKeys('<kbd>X</kbd> 护盾', p, true), '<kbd>技能</kbd> 护盾')
})

test('横屏给按钮、刘海和手势条留出空间，竖屏保持完整房间，出生平台不被遮住', async () => {
  const { padLayout } = await import('../src/ui/touch.ts')
  for (const [w, h, side, bottom] of [
    [320, 568, 0, 0],
    [360, 640, 0, 0],
    [390, 844, 0, 34],
    [430, 932, 0, 34],
    [568, 320, 0, 0],
    [667, 375, 0, 0],
    [720, 320, 44, 21],
    [812, 375, 44, 21],
    [844, 390, 47, 21],
    [932, 430, 59, 21],
    [1024, 768, 0, 20],
    [1366, 1024, 0, 20],
  ])
    for (const large of [true, false]) {
      const p = padLayout(w, h, side, bottom, large)
      assert.ok(p.base >= bottom && p.inset >= side)
      assert.ok(p.unit >= 44 && p.main > p.unit)
      const pairs = p.stacked ? 1 : 2
      assert.ok((p.main * 2 + p.gap) * pairs * 2 + p.inset * 2 + p.gap * 3 <= w, '按键重叠 ' + w)
      const v = viewport(w, h, 456, p.space)
      assert.ok(v.width >= 456 && v.height >= 270)
      assert.ok(((v.offsetY + 228) * h) / v.height <= h - p.space + 1, '平台被遮挡 ' + w + '×' + h)
      assert.ok(v.offsetY >= 0)
      assert.ok(Math.abs(v.width / v.height - w / h) < 0.01)
    }
})

test('按住滑动换向不会重按跳跃，双指叠按和取消按压均不粘键', async () => {
  const { TouchPad } = await import('../src/game/touch.ts')
  const pad = new ControlsPad()
  const fingers = new TouchPad((key, down) => {
    if (key !== 'left' && key !== 'right' && key !== 'jump') return
    if (down) pad.press(key, key)
    else pad.release(key)
  })
  const rail = {
    left: { left: 10, right: 64, top: 220, bottom: 274 },
    right: { left: 72, right: 126, top: 220, bottom: 274 },
  }
  fingers.start(1, 'left', rail)
  fingers.start(2, 'jump')
  assert.deepEqual(pad.sample(), { axis: -1, pressed: true, held: true })
  fingers.move(1, 66, 251)
  assert.equal(pad.sample().axis, -1)
  fingers.move(1, 92, 263)
  fingers.move(2, 36, 253)
  fingers.start(3, 'jump')
  fingers.end(2)
  assert.deepEqual(pad.sample(), { axis: 1, pressed: false, held: true })
  fingers.move(1, 110, 110)
  assert.equal(pad.sample().axis, 0)
  fingers.move(1, 18, 257)
  assert.equal(pad.sample().axis, -1)
  fingers.clear()
  fingers.move(1, 18, 257)
  assert.deepEqual(pad.sample(), { axis: 0, pressed: false, held: false })
  fingers.start(3, 'jump')
  fingers.end(3)
  assert.deepEqual(pad.sample(), { axis: 0, pressed: true, held: false })
})

test('触屏航行手册和星盾玩法显示实际按钮名称，无需外接键盘', async () => {
  const { touchManual } = await import('../src/ui/touch.ts')
  const v = new Voyage('frog')
  const text = touchManual(voyagePanel(v, 'manual', 'port', false), readSettings(null))
  for (const word of ['换人', '技能', '回声', '互动', '海图', '暂停', '↑'])
    assert.ok(text.includes('<kbd>' + word + '</kbd>'), word)
  assert.doesNotMatch(text, /<kbd>([A-Z]|Tab|Esc|空格)<\/kbd>/)
  assert.match(touchManual('按 <kbd>X</kbd> 展开星盾', readSettings(null), true), /<kbd>星盾<\/kbd>/)
})

test('长提示不会被大按键挤成窄条，空间不足时自动切换双排', async () => {
  const { padLayout } = await import('../src/ui/touch.ts')
  for (const w of [540, 568, 640, 667, 740, 812, 844, 896, 932]) {
    for (const h of [280, 320, 375, 390, 430]) {
      for (const side of [0, 44]) {
        for (const large of [true, false]) {
          const p = padLayout(w, h, side, side ? 21 : 0, large)
          const sideWidth = p.inset + 2 * p.main + 2 * p.gap + (p.stacked ? 0 : 2 * p.unit + 2 * p.gap)
          assert.ok(w - 2 * sideWidth >= 120, w + '×' + h + ' 的中间提示空间不足')
          if (w >= 812 && !large) assert.equal(p.stacked, false)
        }
      }
    }
  }
})
