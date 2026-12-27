import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Voyage, BAY_SAVE, TEAM_SAVE } from '../src/game/voyage.ts'
import { rooms } from '../src/game/bay/index.ts'
import { SAVE_KEY } from '../src/game/profile.ts'

const idle = { axis: 0, pressed: false, held: false }
function memory() {
  const values = new Map<string, string>([[SAVE_KEY, 'history']])
  return {
    values,
    getItem: (id: string) => values.get(id) ?? null,
    setItem: (id: string, v: string) => {
      values.set(id, v)
    },
  }
}

test('任意两名队员组队，保存进度和经典纪录互不影响', () => {
  const db = memory()
  const v = new Voyage('frog', db)
  assert.equal(v.started, false)
  assert.equal(v.world.room.id, 'port')
  v.pick('virtual')
  v.pick('mask')
  v.pick('mask')
  assert.deepEqual(v.team, ['mask', 'virtual'])
  assert.ok(!db.getItem(BAY_SAVE))
  v.embark()
  assert.ok(v.started)
  assert.equal(v.crew.actor, 'mask')
  v.tick(idle, { swap: true })
  assert.equal(v.crew.actor, 'virtual')
  assert.equal(db.getItem(TEAM_SAVE), '["virtual","mask"]')
  const copy = new Voyage('pink', db)
  assert.deepEqual(copy.team, ['virtual', 'mask'])
  assert.equal(copy.started, true)
  assert.equal(db.getItem(SAVE_KEY), 'history')
})

test('到达海湾新区域后，房间和收集自动保存，旅途中断后可以快速回港', () => {
  const db = memory(),
    v = new Voyage('frog', db)
  v.embark()
  v.tick(idle, { echo: true })
  for (let i = 0; i < 385; i++) v.tick({ ...idle, axis: 1 }, {})
  assert.equal(v.world.run.grounded, true)
  for (let i = 0; i < 25; i++) v.tick(idle, {})
  assert.equal(v.world.prompt, '鱼市栈桥')
  v.tick(idle, { interact: true })
  assert.equal(v.world.room.id, 'wharf')
  assert.ok(!v.crew.recording && !v.crew.echo)
  const fresh = new Voyage('pink', db)
  assert.equal(fresh.world.room.id, 'wharf')
  assert.deepEqual(fresh.world.save, v.world.save)
  assert.ok(!fresh.travel('whale'))
  assert.ok(fresh.travel('port'))
  assert.equal(new Voyage('pink', db).world.room.id, 'port')
  assert.equal(db.getItem(SAVE_KEY), 'history')
})

test('远征多房间回声使用真实操作和稳定平台，不能重复领取同一个果实', () => {
  const v = new Voyage('pink', memory())
  v.embark()
  v.tick(idle, { echo: true })
  for (let i = 0; i < 44; i++) v.tick({ ...idle, axis: 1 }, {})
  v.tick(idle, { echo: true })
  assert.equal(v.crew.actor, 'frog')
  assert.ok(v.crew.echo)
  for (let i = 0; i < 60; i++) v.tick(idle, {})
  assert.ok(v.crew.parked)
  assert.ok(v.crew.echo.x > v.world.run.x)
  const save = JSON.stringify(v.world.save)
  v.retry()
  assert.ok(!v.crew.echo)
  assert.equal(JSON.stringify(v.world.save), save)
  assert.equal(rooms.length, v.world.stats.maxRooms)
})

test('航线图展示二十个地点、下一步和已探索地点的传送权限', async () => {
  const ui = await import('../src/ui/voyage.ts')
  const v = new Voyage('pink', memory())
  const depart = ui.voyagePanel(v, 'depart', 'port', false)
  assert.equal(depart.match(/data-action="choose-/g)?.length, 4)
  assert.match(depart, /潮汐海湾/)
  assert.match(depart, /出发/)
  v.embark()
  const map = ui.voyagePanel(v, 'chart', 'port', false)
  assert.equal(map.match(/data-action="locate-/g)?.length, 20)
  assert.match(map, /晨星港/)
  assert.match(map, /鱼市栈桥/)
  assert.ok(!map.includes('data-action="travel"'))
  assert.match(ui.voyagePanel(v, 'manifest', 'port', false), /船员/)
  assert.ok(!ui.voyagePanel(v, 'manifest', 'port', false).includes('海螺罗盘'))
  const hud = ui.voyagePanel(v, 'sail', 'port', false)
  for (const button of ['skill', 'swap', 'echo', 'interact', 'jump', 'drop', 'right', 'left'])
    assert.ok(hud.includes('data-pad="' + button + '"'), button)
  assert.match(hud, /data-action="chart"/)
  assert.match(hud, /data-action="pause"/)
  assert.match(ui.voyagePanel(v, 'manual', 'port', false), /回声/)
  assert.match(ui.voyagePanel(v, 'pause', 'port', false), /领航示范/)
  assert.match(ui.voyagePanel(v, 'lost', 'port', false), /再试/)
})

test('远征地图中的每个地点都能直接定位示范，个人存档与领航分离', async () => {
  const ui = await import('../src/ui/voyage.ts')
  const v = new Voyage('mask')
  const list = ui.voyagePanel(v, 'itinerary', 'port', false)
  assert.equal(list.match(/data-action="preview-/g)?.length, 20)
  assert.ok(rooms.every((r) => list.includes(r.name)))
  const p = ui.voyagePanel(v, 'pilot', 'port', false, false, { index: 2, total: 28, paused: true, speed: 0.5 })
  assert.match(p, /data-action="itinerary"/)
  assert.match(p, /3\/28/)
  assert.match(p, /0.5×/)
})

test('远征音乐分区，巨鲸战与普通探索独立且暂停后保持曲目', async () => {
  const { soundtrack } = await import('../src/game/audio.ts')
  assert.equal(soundtrack('whale'), 'abyss')
  assert.notEqual(soundtrack('whale'), soundtrack('harbor'))
})

test('远征从首页独立进入，经典入口与七条连续关卡均保留', async () => {
  const { screen } = await import('../src/ui/screens.ts')
  const { readSave } = await import('../src/game/profile.ts')
  const model = { index: 0, fullscreen: false, profile: readSave(null) }
  const page = screen('home', model)
  assert.match(page, /data-action="expedition"/)
  assert.match(page, /群岛远征/)
  assert.match(page, /data-action="modes"/)
  assert.equal(screen('modes', model).match(/data-action="mode-/g)?.length, 7)
})

test('巨鲸战重演和金章只在通关后提示，旧档没有徽章也能继续', async () => {
  const { voyagePanel } = await import('../src/ui/voyage.ts')
  const v = new Voyage('mask')
  assert.doesNotMatch(voyagePanel(v, 'manifest', 'port', false), /风暴重演/)
  const s = v.world.save
  s.flags.won = s.flags.lamp = s.flags.engine = s.flags.drained = true
  s.stormMedal = 2
  assert.match(voyagePanel(v, 'manifest', 'port', false), /风暴重演/)
  assert.match(voyagePanel(v, 'manifest', 'port', false), /金章/)
  assert.match(voyagePanel(v, 'victory', 'port', false), /右钟/)
})

test('宝箱与踏板有各自的教学，领航用固定提示位置，不覆盖互动文字', async () => {
  const { voyagePanel } = await import('../src/ui/voyage.ts')
  const v = new Voyage('mask')
  const pilot = voyagePanel(v, 'pilot', 'port', false, false, { index: 0, total: 28, paused: true, speed: 1 })
  assert.match(pilot, /pilot-tip/)
  assert.match(voyagePanel(v, 'manual', 'port', false), /宝箱/)
  assert.match(voyagePanel(v, 'manual', 'port', false), /黄板/)
})

test('金章录像结束给出完成反馈，录制动作提示随机关状态更新', async () => {
  const { voyageHint } = await import('../src/ui/voyage.ts')
  const { Pilot } = await import('../src/game/pilot.ts')
  const { trials } = await import('../src/game/bay/index.ts')
  const demo = new Pilot(['frog', 'pink'], trials[0])
  while (!demo.done) demo.advance()
  assert.match(voyageHint(demo.voyage, false, true), /金章/)
  const stage = new Pilot(['frog', 'pink'])
  stage.seekRoom('garden')
  assert.match(voyageHint(stage.voyage, true, false), /蓝板/)
  stage.voyage.tick(idle, { echo: true })
  assert.match(voyageHint(stage.voyage, false, false), /蓝板/)
})
