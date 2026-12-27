import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readBay, trials } from '../src/game/bay/index.ts'
import { TrialBook } from '../src/game/duo.ts'
import { Fleet } from '../src/game/fleet.ts'
import { readSave, SAVE_KEY } from '../src/game/profile.ts'
import { LAYOUT_KEY } from '../src/game/devices.ts'
import { Voyage } from '../src/game/voyage.ts'
import { newTrip } from '../src/game/infinite/route.ts'
import { SaveSession } from '../src/game/storage.ts'

function windows() {
  const data = new Map<string, string>()
  const db = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  }
  const warnings: string[] = []
  const first = new SaveSession(db, () => warnings.push('first'))
  const second = new SaveSession(db, () => warnings.push('second'))
  return { db, first, second, warnings }
}

test('旧窗口不能重复花掉已经用于建造的木料，旧航线也不能冲掉新的航程', () => {
  const { db, first, second, warnings } = windows()
  const open = (s: Pick<Storage, 'getItem' | 'setItem'>) => new Fleet(readSave(null), readBay(null), s)
  const a = open(first),
    b = open(second)
  a.build('dock')
  assert.equal(first.changed(), false)
  assert.equal(second.changed(), true)
  b.build('chart')
  const fresh = open(db)
  assert.equal(fresh.save.sites.dock, 1)
  assert.equal(fresh.save.sites.chart, 0)
  assert.equal(fresh.wood, 0)
  assert.deepEqual(warnings, ['second'])
  a.store(newTrip('tower', 0, 42, 1))
  b.store(newTrip('rogue', 0, 11, 0))
  assert.equal(open(db).pending('tower', 0)?.seed, 42)
  assert.equal(open(db).pending('rogue', 0), undefined)
})

test('旧窗口不能覆盖已经获得的试炼金章、经典成绩和远征队伍', () => {
  const { db, first, second } = windows()
  const a = new TrialBook(first),
    b = new TrialBook(second)
  a.record(trials[0], 3, 10)
  b.record(trials[0], 1, 25)
  assert.equal(new TrialBook(db).read(trials[0].id)?.medal, 3)
  const v = new Voyage('frog', first),
    w = new Voyage('frog', second)
  v.pick('pink')
  v.embark()
  w.pick('mask')
  w.embark()
  assert.equal(new Voyage('frog', db).crew.actor, 'pink')
  first.getItem(SAVE_KEY)
  second.getItem(SAVE_KEY)
  first.setItem(SAVE_KEY, 'new')
  assert.throws(() => second.setItem(SAVE_KEY, 'stale'))
  assert.equal(db.getItem(SAVE_KEY), 'new')
})

test('正常写入、导入回滚、同值写入和设备偏好互不干扰', () => {
  const { db, first, second, warnings } = windows()
  first.getItem(SAVE_KEY)
  first.getItem(LAYOUT_KEY)
  second.getItem(SAVE_KEY)
  first.setItem(SAVE_KEY, 'same')
  second.setItem(SAVE_KEY, 'same')
  first.setItem(LAYOUT_KEY, 'new')
  second.setItem(LAYOUT_KEY, 'other')
  assert.equal(first.changed(), false)
  second.removeItem(SAVE_KEY)
  assert.equal(db.getItem(SAVE_KEY), null)
  assert.equal(second.changed(), false)
  assert.equal(first.changed(), true)
  assert.deepEqual(warnings, [])
})
