import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { trials } from '../src/game/bay/index.ts'
import { TrialBook, DUO_SAVE } from '../src/game/duo.ts'
import { Voyage, BAY_SAVE, TEAM_SAVE } from '../src/game/voyage.ts'
import { Pilot } from '../src/game/pilot.ts'
import { voyagePanel } from '../src/ui/voyage.ts'

function memory() {
  const storage = new Map<string, string>()
  return {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value)
    },
  }
}

test('搭档试炼可解锁和切换远征尾迹，更快的低分成绩不覆盖金章', () => {
  const db = memory(),
    b = new TrialBook(db)
  const [a, t] = trials
  assert.equal(b.equipped?.id, undefined)
  assert.equal(b.choose(a.id), false)
  assert.equal(b.record(a, 1, 25.5), true)
  assert.equal(b.equipped?.id, a.id)
  assert.equal(b.record(a, 3, 11.82), true)
  assert.equal(b.record(a, 1, 9.5), false)
  assert.deepEqual(b.read(a.id), { medal: 3, time: 9.5 })
  assert.equal(b.record(t, 2, 14), true)
  assert.equal(b.choose(t.id), true)
  const same = new TrialBook(db)
  assert.equal(same.equipped?.color, t.color)
  assert.deepEqual(same.read(a.id), b.read(a.id))
  assert.equal(same.choose(t.id), true)
  assert.equal(same.equipped, undefined)
  assert.ok(!same.choose('unknown'))
  assert.equal(same.completed, 2)
})

test('试炼不能改变冒险队伍和地点，重试会还原固定的初始角色', () => {
  const db = memory()
  db.setItem(BAY_SAVE, 'existing')
  db.setItem(TEAM_SAVE, '["mask","virtual"]')
  for (const t of trials) {
    const v = new Voyage('frog', db, t)
    v.embark()
    v.tick({ axis: 0, pressed: false, held: false }, { swap: true })
    assert.equal(v.crew.actor, t.team[1])
    v.retry()
    assert.deepEqual(v.crew.team, t.team)
  }
  assert.equal(db.getItem(BAY_SAVE), 'existing')
  assert.equal(db.getItem(TEAM_SAVE), '["mask","virtual"]')
  assert.equal(db.getItem(DUO_SAVE), null)
})

test('损坏的试炼进度或错误的装备会被忽略', () => {
  const db = memory()
  for (const raw of [
    'garbage',
    'null',
    '[{"medal":3}]',
    JSON.stringify({
      equipped: 'canopy',
      records: { canopy: { medal: 4, time: 1 }, rifts: { medal: 3, time: -2 } },
    }),
  ]) {
    db.setItem(DUO_SAVE, raw)
    const b = new TrialBook(db)
    assert.equal(b.equipped, undefined)
    assert.equal(b.completed, 0)
  }
})

test('搭档试炼显示两人、技能顺序和目标，暂停与失败都可切换示范', () => {
  const v = new Voyage('mask')
  const b = new TrialBook()
  const launch = voyagePanel(v, 'depart', 'port', false)
  assert.match(launch, /data-action="duos"/)
  const list = voyagePanel(v, 'duos', 'port', false, false, undefined, b)
  assert.equal(list.match(/data-action="duo-/g)?.length, 6)
  for (const t of trials) {
    assert.ok(list.includes(t.name))
    const play = new Voyage(t.team[0], undefined, t)
    const hud = voyagePanel(play, 'sail', t.id, false, false, undefined, b)
    assert.doesNotMatch(hud, /data-action="chart"/)
    assert.match(hud, /id="duo-time"/)
    for (const screen of ['pause', 'lost'] as const) {
      const text = voyagePanel(play, screen, t.id, false, false, undefined, b)
      assert.match(text, /data-action="pilot"/)
      assert.match(text, /data-action="duos"/)
      assert.doesNotMatch(text, /data-action="arrange"/)
    }
    const sample = new Pilot(t.team, t)
    assert.equal(sample.total, 1)
    assert.equal(sample.voyage.world.trial, t)
    assert.ok(voyagePanel(v, 'duo-brief', t.id, false, false, undefined, b).includes(t.goals[0].hint))
  }
})
