import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Race } from '../src/game/race.ts'
import { TapeLibrary, playRoute } from '../src/game/replay.ts'
import { levels, routes } from '../src/game/levels.ts'
import { readSave } from '../src/game/profile.ts'
import { Fleet } from '../src/game/fleet.ts'
import { readBay, trials } from '../src/game/bay/index.ts'
import { newTrip } from '../src/game/infinite/route.ts'
import * as menu from '../src/ui/screens.ts'

test('从最近一次站稳的位置接续，保留旗帜、水果、失误、用时与原录像前半段', () => {
  const index = levels.findIndex((l) => l.mode === 'trail' && l.flag)
  const library = new TapeLibrary()
  const live = new Race(index, false, 'frog', library)
  assert.equal(typeof live.suspend, 'function')
  assert.equal(live.suspend(), undefined)
  for (let t = 0; t < routes[index].length * 8; t++) {
    live.tick(playRoute(routes[index], t))
    live.run.events.length = 0
    if (live.run.checkpoint && live.run.stableFloor) break
  }
  const point = live.suspend()!
  assert.ok(point)
  const resumed = Race.recover(index, 'pink', library, JSON.parse(JSON.stringify(point)))!
  assert.ok(resumed)
  assert.equal(resumed.length, live.length)
  assert.deepEqual(resumed.run, live.run)
  assert.equal(resumed.run.events.length, 0)
  assert.equal(library.read(index, false), undefined)
  for (let n = resumed.length; n < routes[index].length * 8; n++) resumed.tick(playRoute(routes[index], n))
  assert.equal(resumed.run.stars, 3)
  assert.equal(library.read(index, false)?.inputs.length, resumed.length)
  assert.equal(resumed.suspend(), undefined)
})
test('限时、空中、错关和损坏的续玩点不进入成绩与录像', () => {
  const db = new TapeLibrary()
  const race = new Race(0, false, 'frog', db)
  const crown = new Race(0, true, 'frog', db)
  const idle = { held: false, pressed: false, axis: 0 }
  race.tick(idle)
  crown.tick(idle)
  const p = race.suspend()!
  assert.ok(p)
  assert.equal(crown.suspend(), undefined)
  assert.equal(Race.recover(1, 'frog', db, p), undefined)
  for (const bad of [
    null,
    {},
    true,
    { ...p, tape: 12 },
    { ...p, tape: '!' },
    { ...p, tape: 'aa'.repeat(72001) },
    { ...p, x: -100 },
  ])
    assert.equal(Race.recover(0, 'frog', db, bad), undefined)
  race.tick({ ...idle, pressed: true, held: true })
  assert.equal(race.suspend(), undefined)
  assert.equal(db.read(0, false), undefined)
})
test('首页指向真实的远征地点、试炼、晨星港或对应航线，过期航线不直接开局', async () => {
  const { homeTarget } = await import('../src/game/continue.ts')
  const p = readSave(null)
  const bay = readBay(null),
    f = new Fleet(p, bay)
  const now = Date.UTC(2026, 9, 5, 9)
  f.store(newTrip('daily', now, 1234, 0))
  for (const [code, label] of [
    ['port', '晨星港'],
    ['bay', '晨星港'],
    ['trial/' + trials[0].id, trials[0].name],
    ['sea/daily', '每日挑战'],
  ] as const) {
    const quick = homeTarget(code, f, now)
    assert.ok(quick && quick.label.includes(label), code)
    assert.ok(menu.screen('home', { index: 0, profile: p, quick, fullscreen: false }).includes(quick.label))
  }
  assert.equal(homeTarget('sea/daily', f, now + 86400000)?.resumeTrip, false)
  assert.equal(homeTarget('sea/daily', f, now)?.resumeTrip, true)
  for (const bad of ['<button>坏数据', 'trial/xx', 'sea/toString', 'classic', null])
    assert.equal(homeTarget(bad, f, now), undefined)
})
test('中断倒数只在确认继续后启动，再次中断取消，时钟回退或后台停留不跳过倒计时', async () => {
  const { Countdown } = await import('../src/game/continue.ts')
  const c = new Countdown()
  assert.equal(c.running, false)
  c.interrupt()
  c.resume(true)
  assert.equal(c.tick(0), 3)
  assert.equal(c.tick(3000), 3)
  for (let n = 0; n < 10; n++) c.tick(100)
  assert.equal(c.tick(0), 2)
  c.interrupt()
  assert.equal(c.running, false)
  c.resume(false)
  assert.equal(c.running, false)
  c.resume(true)
  assert.equal(c.running, false)
  c.interrupt()
  c.resume(true)
  for (let n = 0; n < 30; n++) c.tick(100)
  assert.equal(c.running, false)
})

test('进度总是在普通关安全落脚时保存，生命减少、完成和超长录像要清除旧快照', async () => {
  const { ContinueBook } = await import('../src/game/continue.ts')
  const store = new Map<string, string>()
  const db = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v)
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
  }
  const book = new ContinueBook(db)
  const race = new Race(0, false, 'frog', new TapeLibrary())
  for (let n = 0; n < 180; n++) race.tick({ axis: 0, held: false, pressed: false })
  book.capture(race, true)
  const data = new ContinueBook(db)
  assert.ok(data.lookup(0))
  race.run.hearts--
  book.capture(race)
  assert.equal(new ContinueBook(db).lookup(0), undefined)
  book.capture(race, true)
  assert.ok(new ContinueBook(db).lookup(0))
  for (let n = 0; n <= 72000; n++) race.tick({ axis: 0, held: false, pressed: false })
  book.capture(race)
  assert.equal(new ContinueBook(db).lookup(0), undefined)
})

test('首页随其他窗口新增与删除的续玩点一起更新，局内写入不会触发全局进度冲突', async () => {
  const { ContinueBook } = await import('../src/game/continue.ts')
  const { SaveSession } = await import('../src/game/storage.ts')
  const map = new Map<string, string>()
  const db = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
    removeItem: (k: string) => {
      map.delete(k)
    },
  }
  const read = new SaveSession(db, () => assert.fail('续玩记录不应覆盖正在游玩的窗口'))
  const first = new ContinueBook(db),
    other = new ContinueBook(read)
  first.remember('classic')
  const r = new Race(0, false, 'frog', new TapeLibrary())
  r.tick({ axis: 0, held: false, pressed: false })
  first.capture(r, true)
  assert.equal(read.changed(), false)
  assert.equal(other.refresh(), true)
  assert.equal(other.last, 'classic')
  assert.ok(other.lookup(0))
  first.clear()
  assert.equal(other.refresh(), true)
  assert.equal(other.lookup(0), undefined)
  first.remember('sea/daily')
  assert.equal(other.refresh(), true)
  assert.equal(other.last, 'sea/daily')
  assert.equal(other.refresh(), false)
})
test('恢复首帧之前就屏蔽跳跃和施法，保留方向预按，不影响手动暂停与其他关卡', async () => {
  const { Countdown } = await import('../src/game/continue.ts')
  const c = new Countdown()
  assert.equal(c.protects(true, true), false)
  c.interrupt()
  assert.equal(c.protects(true, false), false)
  assert.equal(c.protects(false, true), false)
  assert.equal(c.protects(true, true), true)
  c.resume(true)
  assert.equal(c.protects(true, false), true)
  c.cancel()
  assert.equal(c.protects(true, true), false)
})
