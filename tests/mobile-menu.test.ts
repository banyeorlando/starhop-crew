import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readSettings } from '../src/game/devices.ts'
import { optionsView, tabs, type TabName } from '../src/ui/options.ts'
import { OptionsMenu } from '../src/options.ts'

test('新设备启用自动镜头，原有倍率和布局不被推荐值覆盖', () => {
  const fresh = readSettings(null)
  assert.equal(fresh.zoom, 'auto')
  assert.equal(fresh.movement, 'buttons')
  assert.equal(fresh.touchAssist, true)
  assert.equal(fresh.countdown, true)
  assert.equal(fresh.haptics, false)
  assert.equal(fresh.touchDebug, false)
  assert.equal(fresh.autoNext, false)
  assert.equal(readSettings(JSON.stringify({ keys: fresh.keys })).zoom, 100)
  assert.equal(readSettings('{"zoom":150,"large":true}').zoom, 150)
  assert.equal(readSettings('{"zoom":111,"movement":"constructor","touchAssist":1,"fps":48}').movement, 'buttons')
})
test('触控、缩放、连闯、锁屏和显示各项可设置与重读，暂停页不显示存档导入', () => {
  const settings = readSettings(null)
  let data = ''
  const ctx = {
    ui: { innerHTML: '', querySelector: () => null } as unknown as HTMLElement,
    settings,
    apply() {},
    restored() {},
    exit() {},
    store: {
      getItem() {
        return null
      },
      setItem(_k: string, value: string) {
        data = value
      },
      removeItem() {},
    },
  }
  const panel = new OptionsMenu(ctx, 'phone')
  for (const zoom of [100, 110, 125, 135, 150, 175, 'auto']) {
    panel.action('zoom-' + zoom)
    assert.equal(readSettings(data).zoom, zoom)
  }
  for (const movement of ['stick', 'slide', 'buttons']) {
    panel.action('movement-' + movement)
    assert.equal(readSettings(data).movement, movement)
  }
  for (const name of [
    'touchAssist',
    'countdown',
    'haptics',
    'touchDebug',
    'awake',
    'autoNext',
    'compactHud',
    'largeLife',
    'largeFruit',
    'largeMission',
  ] as const) {
    const before = settings[name]
    panel.action(name)
    assert.equal(readSettings(data)[name], !before, name)
  }
  panel.action('fps-auto')
  assert.equal(readSettings(data).fps, 'auto')
  const display = optionsView(settings, 'camera')
  assert.match(display, /fps-auto" aria-pressed="true"/)
  assert.match(display, /data-action="choose-zoom" aria-expanded="false"/)
  assert.match(display, /id="choices-zoom"[^>]+hidden/)
  const groups = {
    phone: ['movement-slide', 'movement-stick', 'arrange-pad'],
    camera: ['zoom-auto', 'zoom-175', 'largeLife', 'compactHud'],
    comfort: ['touchAssist', 'countdown', 'touchDebug', 'autoNext', 'haptics', 'awake'],
  }
  for (const [tab, actions] of Object.entries(groups)) {
    const page = optionsView(settings, tab as TabName)
    for (const id of actions) assert.ok(page.includes('data-action="' + id + '"'), id)
  }
})

test('设置只有一列分类，切换时只显示选中分类，暂停时禁用存档和离线', () => {
  const settings = readSettings(null)
  for (const tab of Object.keys(tabs) as TabName[]) {
    const page = optionsView(settings, tab)
    assert.equal(page.match(/data-action="option-/g)?.length, Object.keys(tabs).length)
    assert.ok(page.includes(`data-action="option-${tab}" aria-pressed="true"`))
    assert.ok(page.includes(`class="option-body" data-page="${tab}"`))
    assert.doesNotMatch(page, /data-action="panel-/)
    assert.equal(page.includes('id="installation"'), tab === 'offline')
    assert.equal(page.includes('data-action="choose-zoom"'), tab === 'camera')
    const paused = optionsView(settings, tab, undefined, '', false, true)
    assert.doesNotMatch(paused, /option-backup|option-offline|id="installation"|data-action="load-file"/)
  }
  assert.match(optionsView(settings, 'phone'), /建议横屏/)
})
