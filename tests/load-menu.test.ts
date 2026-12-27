import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import * as screens from '../src/ui/handheld.ts'

test('加载关卡时支持退出，失败页保留重试，不动已有菜单', () => {
  assert.equal(typeof screens.loadingView, 'function')
  for (const mode of ['classic', 'voyage', 'fight'] as const) {
    const busy = screens.loadingView(mode, false)
    assert.match(busy, /data-action="cancel-load"/)
    assert.match(busy, /<progress/)
    assert.doesNotMatch(busy, /retry-load/)
    assert.match(screens.loadingView(mode, true), /data-action="retry-load"/)
  }
})
test('省电时减少装饰更新频率，恢复高刷或重建场景后立即刷新', async () => {
  const { decorClock } = await import('../src/game/timing.ts')
  const decor = decorClock()
  assert.equal(decor(0, true), true)
  assert.equal(decor(1 / 120, true), false)
  assert.equal(decor(1 / 60, true), false)
  assert.equal(decor(1 / 12, true), true)
  assert.equal(decor(1 / 12 + 1 / 120, false), true)
  assert.equal(decor(0, true), true)
})

test('港口救援和海湾委托在图片准备成功之前不更换海图标记，其他委托不依赖远征素材', async () => {
  const { Hub } = await import('../src/hub.ts')
  const { Fleet } = await import('../src/game/fleet.ts')
  const { readBay } = await import('../src/game/bay/state.ts')
  const { readSave } = await import('../src/game/profile.ts')
  const { requests } = await import('../src/game/harbor.ts')
  const f = new Fleet(readSave(null), readBay(null))
  const hub = new Hub(f, 'port')
  f.save.pin = 'garden'
  assert.equal(typeof hub.needsBay, 'function')
  for (const [i, q] of requests.entries()) {
    hub.task = i
    assert.equal(hub.needsBay('go-job'), !!q.stops || q.target === 'crew' || q.target === 'chests')
  }
  hub.task = requests.findIndex((q) => q.owner)
  assert.equal(hub.needsBay('rescue'), true)
  assert.equal(hub.needsBay('go-bay'), true)
  assert.equal(hub.needsBay('build'), false)
  assert.equal(f.save.pin, 'garden')
  assert.equal(f.save.rescue, undefined)
})
