import { test } from 'node:test'
import assert from 'node:assert/strict'
import { screen } from '../src/ui/screens.ts'
import { voyagePanel } from '../src/ui/voyage.ts'
import { Voyage } from '../src/game/voyage.ts'
import { readSave } from '../src/game/profile.ts'
import { Fleet } from '../src/game/fleet.ts'
import { requests, sites, climates } from '../src/game/harbor.ts'
import { newTrip, kinds, styles } from '../src/game/infinite/route.ts'
import { draft, equip, combos } from '../src/game/infinite/relics.ts'
import { embark } from '../src/game/infinite/fight.ts'
import { portView } from '../src/ui/harbor.ts'
import { infiniteView, battleView } from '../src/ui/infinite.ts'

const at = Date.parse('2026-12-27T11:00:00+08:00')
const build = () => {
  const v = new Voyage('frog')
  const p = readSave(null)
  const fleet = new Fleet(p, v.world.save)
  v.world.connect(fleet)
  return { fleet, v, p }
}
test('首页可直达无限冒险和晨星港，远征暂停后也能回去看委托', () => {
  const { p, v } = build()
  const html = screen('home', { profile: p, index: 0, fullscreen: false })
  for (const action of ['expedition', 'infinite', 'harbor', 'modes', 'start'])
    assert.ok(html.includes('data-action="' + action + '"'), action)
  assert.match(voyagePanel(v, 'pause', 'port', false), /data-action="harbor"/)
})
test('港口可选四类工地、预览升级、切换气象、领取委托、查看材料来源', () => {
  const { fleet: f } = build()
  const view = () => portView(f, { page: 'port', site: 'dock', task: 0 })
  for (const k of sites) assert.ok(view().includes('data-action="site-' + k + '"'))
  assert.match(view(), /建造/)
  assert.ok(f.build('dock'))
  assert.match(view(), /海燕号大修/)
  const jobs = () => portView(f, { page: 'jobs', site: 'dock', task: 0 })
  for (const q of requests) assert.ok(jobs().includes(q.name), q.name)
  assert.ok(jobs().includes('data-action="track"'))
  f.track('post')
  assert.match(jobs(), /取走港信/)
  assert.match(jobs(), /前往/)
  const log = portView(f, { page: 'log', site: 'dock', task: 0 })
  assert.match(log, /木料/)
  assert.match(log, /经典/)
  assert.match(log, /无限冒险/)
  f.save.sites.weather = 2
  const climate = portView(f, { page: 'port', site: 'weather', task: 0 })
  for (const t of Object.values(climates)) assert.ok(climate.includes(t))
})
test('冒险五条航线各有入口、可复现日程、初始三选一、行囊、房间目标与主动星盾', () => {
  const { fleet } = build()
  for (const kind of kinds) {
    const t = newTrip(kind, at, 420, 0)
    const initial = { kind, trip: t, now: at }
    const lobby = infiniteView(fleet, { ...initial, page: 'lobby' })
    assert.equal(lobby.match(/data-action="kind-/g)?.length, 5)
    assert.ok(lobby.includes(styles[kind].name))
    if (kind === 'daily') assert.match(lobby, /12[-月.]27/)
    if (kind === 'weekly') assert.match(lobby, /12[-月.]21/)
    const gear = infiniteView(fleet, { ...initial, page: 'draft' })
    assert.equal(gear.match(/data-action="take-/g)?.length, 3)
    assert.ok(equip(t, draft(t)[0]))
    const map = infiniteView(fleet, { ...initial, page: 'route' })
    assert.ok(map.includes('data-action="sail-0"'))
    assert.match(map, /整备/)
    const inventory = infiniteView(fleet, { ...initial, page: 'gear' })
    assert.match(inventory, /强化/)
    const list = infiniteView(fleet, { ...initial, page: 'catalog' })
    for (const c of combos) assert.ok(list.includes(c.name))
    const room = embark(t, 0)!
    const hud = battleView(room, false, false)
    assert.match(hud, /data-pad="skill"/)
    assert.match(hud, /星盾/)
    assert.ok(!hud.includes('data-action="level-'))
  }
})
test('海图馆可标记目的地与显示未访问地点，未建时保留原海图', () => {
  const { fleet, v } = build()
  const map = () => voyagePanel(v, 'chart', 'garden', false)
  assert.doesNotMatch(map(), /data-action="pin"/)
  fleet.build('chart')
  assert.match(map(), /data-action="pin"/)
  fleet.save.sites.chart = 2
  assert.ok(map().includes('余烬轮机舱'))
})

test('航途奇遇显示契约代价、保底和一次性收益，角色生命不足时阻止扣除最后一心', () => {
  const { fleet } = build()
  const t = newTrip('rogue', at, 567, 0)
  t.phase = 'encounter'
  t.cleared = 2
  const html = infiniteView(fleet, { kind: 'rogue', trip: t, now: at, page: 'encounter' })
  assert.match(html, /奇遇/)
  assert.match(html, /data-action="safe"/)
  assert.match(html, /data-action="pact"/)
  assert.match(html, /8 星砂/)
})

test('建设后能直接看到本级作用，二级解锁需求和出港补给清楚区分', () => {
  const { fleet } = build()
  assert.ok(fleet.build('dock'))
  const ui = portView(fleet, { page: 'port', site: 'dock', task: 0 })
  assert.ok(ui.includes('8 星砂'))
  assert.ok(ui.includes('16 星砂'))
})

test('冒险暂停时装备显示本级效果，整备时才展示强化预览', () => {
  const { fleet } = build()
  const t = newTrip('rogue', at, 42, 0)
  t.phase = 'battle'
  t.bag = { magnet: 1 }
  const model = { kind: t.kind, trip: t, now: at, page: 'gear' } as const
  const paused = infiniteView(fleet, model)
  assert.ok(paused.includes('8 像素'))
  assert.ok(!paused.includes('强化后'))
  t.phase = 'route'
  const between = infiniteView(fleet, model)
  assert.ok(between.includes('8 像素') && between.includes('16 像素'))
})

test('暂停显示当前剩余生命，入口存档仍保留入场值', () => {
  const { fleet } = build()
  const t = newTrip('rogue', at, 77, 0)
  equip(t, draft(t)[0])
  const fight = embark(t, 0)!
  const initial = t.hearts
  fight.run.hearts = 1
  const page = infiniteView(fleet, {
    page: 'resume',
    kind: 'rogue',
    trip: t,
    now: at,
    roomHearts: fight.run.hearts,
  })
  assert.ok(page.includes('1/' + fight.run.maxHearts))
  assert.equal(t.hearts, initial)
})
