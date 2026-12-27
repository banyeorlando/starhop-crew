import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { bayStats, readBay, rooms, trials, type BaySave } from '../src/game/bay/index.ts'
import { readSave, record, SAVE_KEY, OLD_SAVE_KEY, remember, earned } from '../src/game/profile.ts'
import { BAY_SAVE, TEAM_SAVE } from '../src/game/voyage.ts'
import { DUO_SAVE, TrialBook } from '../src/game/duo.ts'
import { Recorder, clipKey, MAX_FRAMES, playRoute, TapeLibrary, type Clip } from '../src/game/replay.ts'
import { levels, stageIds, routes, timeLimit } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import * as archive from '../src/game/archive.ts'
import { FLEET_KEY, Fleet, readFleet } from '../src/game/fleet.ts'
import { newTrip } from '../src/game/infinite/route.ts'
import { equip, draft } from '../src/game/infinite/relics.ts'

function memory() {
  const items = new Map<string, string>()
  const reads: string[] = [],
    writes: string[] = []
  return {
    items,
    reads,
    writes,
    getItem(key: string) {
      reads.push(key)
      return items.get(key) ?? null
    },
    setItem(key: string, value: string) {
      writes.push(key)
      items.set(key, value)
    },
    removeItem(key: string) {
      writes.push(key)
      items.delete(key)
    },
    save(key: string, value: unknown) {
      items.set(key, JSON.stringify(value))
    },
    load(key: string) {
      return JSON.parse(items.get(key) ?? 'null')
    },
  }
}
function clip(i = 0, trial = false, delay = 0): Clip {
  const rec = new Recorder()
  const run = new Run(levels[i], trial ? timeLimit(i) : 0)
  for (let t = 0; t < delay; t++) {
    const input = { axis: 0, held: false, pressed: false }
    rec.push(input)
    run.tick(input)
  }
  for (let t = 0; t < routes[i].length * 8 && run.status === 'playing'; t++) {
    const input = playRoute(routes[i], t)
    rec.push(input)
    run.tick(input)
  }
  assert.equal(run.status, 'finished')
  return { stage: stageIds[i], actor: 'virtual', trial, tape: rec.encode() }
}
function bay(partial: Partial<BaySave>): BaySave {
  return readBay(JSON.stringify({ ...readBay(null), ...partial }))
}
function source() {
  const db = memory()
  const profile = readSave(null)
  profile.hero = 'pink'
  profile.muted = true
  profile.trial = true
  record(profile, 0, 3, 12)
  record(profile, 1, 3, 14, true)
  record(profile, 14, 2, 42)
  profile.dust = 'trail'
  remember(profile, 15)
  db.save(SAVE_KEY, profile)
  db.save(
    BAY_SAVE,
    bay({
      room: 'wharf',
      visited: ['port', 'wharf', 'garden', 'gate', 'grotto'],
      crew: ['wharf'],
      chests: ['port', 'garden'],
      solved: ['garden', 'gate'],
      broken: ['grotto'],
      flags: { ...readBay(null).flags, drained: true },
      fruits: { port: [2, 4], wharf: [1] },
    }),
  )
  db.save(TEAM_SAVE, ['mask', 'virtual'])
  const book = new TrialBook(db)
  book.record(trials[0], 3, 10)
  book.record(trials[1], 1, 8)
  db.save(clipKey(0, false), clip(0, false))
  db.save(clipKey(1, true), clip(1, true))
  return db
}
const snapshot = (db: ReturnType<typeof memory>) => Object.fromEntries(db.items)
const valid = () => archive.exportArchive(source())

test('导出只读取明确的进度和录像键，过滤隐私字段、工坊数据及未完成录像', () => {
  assert.equal(typeof archive.exportArchive, 'function')
  const db = source()
  const keys = new Set([
    SAVE_KEY,
    OLD_SAVE_KEY,
    BAY_SAVE,
    TEAM_SAVE,
    DUO_SAVE,
    FLEET_KEY,
    ...stageIds.flatMap((_, i) => [clipKey(i, false), clipKey(i, true)]),
  ])
  db.items.set('starhop.workshop.1', '不应输出')
  db.items.set('starhop-crew.ghost', 'off')
  db.items.set('secret', '不应输出')
  db.save(SAVE_KEY, { ...db.load(SAVE_KEY), unknown: '不应输出' })
  db.save(clipKey(0, false), { ...db.load(clipKey(0, false)), extra: '不应输出' })
  db.save(clipKey(2, false), { ...clip(2), tape: 'BA' })
  db.save(clipKey(3, false), { ...clip(3), tape: 'XX'.repeat(MAX_FRAMES + 1) })
  const before = snapshot(db)
  db.reads.length = 0
  db.writes.length = 0
  const text = archive.exportArchive(db)
  assert.ok(db.reads.every((k) => keys.has(k)))
  assert.doesNotMatch(text, /不应输出|starhop\.workshop|muted|equipped|"hero"|"dust"/)
  assert.equal(JSON.parse(text).clips.length, 2)
  assert.equal(db.writes.length, 0)
  assert.deepEqual(snapshot(db), before)
})

test('首次迁入保留房间、独立星冠、书签、队伍、机关、搭档勋章及可播放录像，预览不写入', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const db = memory()
  db.items.set('starhop.workshop.1', '我的草稿')
  db.items.set('starhop-crew.ghost', 'off')
  const before = snapshot(db)
  const text = valid()
  const plan = archive.planArchive(text, db)
  assert.deepEqual(snapshot(db), before)
  assert.equal(db.writes.length, 0)
  assert.ok(plan.changed > 0)
  assert.ok(plan.summary.split('\n').length <= 3)
  assert.match(plan.summary, /经典/)
  assert.match(plan.summary, /录像/)
  assert.doesNotMatch(plan.summary, /wharf|mask|virtual|canopy|青风谷|[<>]/)
  plan.commit()
  assert.equal(plan.changed, db.writes.length)
  const profile = readSave(db.getItem(SAVE_KEY))
  assert.equal(profile.records[0].time, 12)
  assert.deepEqual(profile.records[1], { id: stageIds[1], time: 0, crown: 14, stars: 3 })
  assert.ok(earned(profile, 'trail'))
  assert.equal(profile.bookmarks.keys, stageIds[15])
  assert.equal(profile.active, 'keys')
  assert.equal(profile.muted, false)
  assert.equal(profile.dust, undefined)
  assert.equal(profile.hero, 'frog')
  assert.equal(profile.trial, false)
  assert.deepEqual(db.load(TEAM_SAVE), ['mask', 'virtual'])
  assert.deepEqual(db.load(BAY_SAVE), source().load(BAY_SAVE))
  const book = new TrialBook(db)
  assert.deepEqual(book.read(trials[0].id), { medal: 3, time: 10 })
  assert.equal(book.equipped, undefined)
  const library = new TapeLibrary(db)
  assert.ok(library.read(0, false))
  assert.ok(library.read(1, true))
  assert.equal(db.getItem('starhop.workshop.1'), '我的草稿')
  assert.equal(db.getItem('starhop-crew.ghost'), 'off')
  assert.equal(archive.planArchive(text, db).changed, 0)
  plan.commit()
  assert.equal(db.writes.length, plan.changed)
})

test('两端进度合并取最高星、更快普通或星冠和更佳勋章，保留本机设置、位置、配置及独有探索', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const db = memory()
  const profile = readSave(null)
  profile.hero = 'mask'
  profile.muted = true
  profile.trial = true
  record(profile, 0, 2, 8)
  record(profile, 1, 3, 13, true)
  record(profile, 1, 1, 16)
  record(profile, 2, 3, 20)
  remember(profile, 26)
  profile.dust = 'trail'
  db.save(SAVE_KEY, profile)
  db.save(TEAM_SAVE, ['frog', 'pink'])
  const own = bay({
    room: 'climb',
    visited: ['port', 'garden', 'climb', 'wind', 'choir', 'lamp'],
    crew: ['wind'],
    chests: ['climb'],
    broken: ['climb'],
    solved: ['choir'],
    fruits: { port: [1, 2], climb: [0] },
    flags: { ...readBay(null).flags, lamp: true },
  })
  db.save(BAY_SAVE, own)
  const book = new TrialBook(db)
  book.record(trials[1], 2, 12)
  book.record(trials[0], 1, 5)
  archive.planArchive(valid(), db).commit()
  const merged = readSave(db.getItem(SAVE_KEY))
  assert.deepEqual(merged.records[0], { id: stageIds[0], stars: 3, time: 8, crown: 0 })
  assert.deepEqual(merged.records[1], { id: stageIds[1], stars: 3, time: 16, crown: 13 })
  assert.equal(merged.records[2].time, 20)
  assert.equal(merged.hero, 'mask')
  assert.equal(merged.muted, true)
  assert.equal(merged.trial, true)
  assert.equal(merged.active, 'arena')
  assert.equal(merged.dust, 'trail')
  assert.equal(merged.bookmarks.arena, stageIds[26])
  assert.equal(merged.bookmarks.trail, profile.bookmarks.trail)
  assert.equal(merged.bookmarks.keys, stageIds[15])
  assert.deepEqual(db.load(TEAM_SAVE), ['frog', 'pink'])
  const after = readBay(db.getItem(BAY_SAVE))
  assert.equal(after.room, 'climb')
  assert.deepEqual(new Set(after.broken), new Set(['climb', 'grotto']))
  assert.deepEqual(new Set(after.solved), new Set(['choir', 'garden', 'gate']))
  assert.ok(after.flags.lamp && after.flags.drained)
  assert.deepEqual(new Set(after.fruits.port), new Set([1, 2, 4]))
  assert.equal(bayStats(after).fruit, 5)
  assert.equal(bayStats(after).crew, 2)
  assert.equal(bayStats(after).chests, 3)
  const medals = new TrialBook(db)
  assert.deepEqual(medals.read(trials[0].id), { time: 5, medal: 3 })
  assert.deepEqual(medals.read(trials[1].id), { time: 8, medal: 2 })
  assert.equal(medals.equipped?.id, trials[1].id)
  assert.equal(archive.planArchive(valid(), db).changed, 0)
})

test('20 房间的全收集和风暴勋章往返后完整保留，较低勋章不会覆盖', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const ids = rooms.map((r) => r.id)
  const full = bay({
    room: 'whale',
    visited: ids,
    crew: ids,
    chests: ids,
    broken: ids,
    solved: ids,
    stormMedal: 2,
    flags: { lamp: true, drained: true, engine: true, lift: true, bridge: true, won: true },
    fruits: Object.fromEntries(rooms.map((r) => [r.id, r.level.fruitSpots.map((_, i) => i)])),
  })
  const from = memory(),
    to = memory()
  from.save(BAY_SAVE, full)
  archive.planArchive(archive.exportArchive(from), to).commit()
  assert.deepEqual(to.load(BAY_SAVE), full)
  assert.equal(bayStats(full).rooms, 20)
  assert.equal(bayStats(full).fruit, bayStats(full).maxFruit)
  from.save(BAY_SAVE, { ...full, stormMedal: 1 })
  assert.equal(archive.planArchive(archive.exportArchive(from), to).changed, 0)
  assert.equal(to.load(BAY_SAVE).stormMedal, 2)
})

test('兼容五关旧存档，不写回旧键，不因导入覆盖更快个人录像', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const incoming = memory(),
    local = memory()
  const old = {
    records: [
      { stars: 2, time: 21 },
      { stars: 1, time: 48 },
    ],
    hero: 'frog',
  }
  incoming.save(OLD_SAVE_KEY, { ...old, records: [...old.records, null, null, null] })
  assert.ok(archive.exportArchive(incoming).includes('base/3'))
  incoming.save(clipKey(0, false), clip(0, false, 8))
  local.save(clipKey(0, false), clip())
  local.save(OLD_SAVE_KEY, { records: [{ stars: 2, time: 16 }], hero: 'pink' })
  const oldRaw = local.getItem(OLD_SAVE_KEY)
  const before = local.getItem(clipKey(0, false))
  archive.planArchive(archive.exportArchive(incoming), local).commit()
  const profile = readSave(local.getItem(SAVE_KEY))
  assert.equal(profile.hero, 'pink')
  assert.equal(profile.records[0].time, 16)
  assert.equal(local.getItem(OLD_SAVE_KEY), oldRaw)
  assert.equal(local.getItem(clipKey(0, false)), before)
  const faster = memory()
  faster.save(clipKey(0, false), clip(0, false, 24))
  archive.planArchive(archive.exportArchive(incoming), faster).commit()
  assert.equal(faster.load(clipKey(0, false)).tape, clip(0, false, 8).tape)
})

test('格式错误、超长数据、非法字段、伪造录像及无效房间明细都拒绝整包导入', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const text = valid()
  const db = memory()
  const invalid = (value: string) => {
    assert.throws(() => archive.planArchive(value, db), /[\u4e00-\u9fa5]/)
    assert.equal(db.writes.length, 0)
  }
  invalid('[]')
  invalid('{broken file')
  invalid(' '.repeat(archive.MAX_ARCHIVE_BYTES + 1))
  invalid('星'.repeat(Math.floor(archive.MAX_ARCHIVE_BYTES / 3) + 1))
  invalid(text.replace('{', '{"__proto__":{"a":1},'))
  invalid(text.replace('{"format"', '{"arbitrary":"<script>","format"'))
  invalid(text.replace('{"format"', '{"constructor":{},"format"'))
  const data = JSON.parse(text)
  for (const bad of [
    { ...data, version: 99 },
    { ...data, format: '<img/>' },
    { ...data, team: ['mask', 'mask'] },
    { ...data, team: ['frog', 'xss'] },
    { ...data, classic: { ...data.classic, muted: true } },
    { ...data, classic: { ...data.classic, bookmarks: { trail: stageIds[24] } } },
    { ...data, classic: { ...data.classic, records: [data.classic.records[0], data.classic.records[0]] } },
    { ...data, classic: { ...data.classic, records: [{ id: stageIds[0], stars: 2, time: 0, crown: 0 }] } },
    { ...data, classic: { ...data.classic, records: [{ id: '<img/>', stars: 3, time: 1, crown: 0 }] } },
    { ...data, classic: { ...data.classic, records: [{ id: stageIds[1], stars: 3, time: 0, crown: -1 }] } },
    { ...data, bay: { ...data.bay, visited: ['port', 'robot'] } },
    { ...data, bay: { ...data.bay, room: '__proto__' } },
    { ...data, bay: { ...data.bay, fruits: { port: [9999] } } },
    { ...data, bay: { ...data.bay, flags: { ...data.bay.flags, won: true } } },
    { ...data, duo: { records: { unknown: { time: 1, medal: 3 } } } },
    { ...data, duo: { records: { canopy: { time: 1, medal: 4 } } } },
    { ...data, clips: [data.clips[0], data.clips[0]] },
    ...[
      { tape: 'AA' },
      { tape: 'AA'.repeat(MAX_FRAMES + 1) },
      { trial: 1 },
      { stage: '__proto__' },
      { actor: 'bad' },
      { unexpected: '<img/>' },
      { tape: data.clips[0].tape + 'AA' },
    ].map((change) => ({ ...data, clips: [{ ...data.clips[0], ...change }] })),
  ])
    invalid(JSON.stringify(bad))
})

test('空档不写空进度，预览之后本地成绩改变时拒绝覆盖', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const local = memory()
  const empty = archive.planArchive(archive.exportArchive(memory()), local)
  assert.equal(empty.changed, 0)
  empty.commit()
  assert.equal(local.writes.length, 0)
  const p = archive.planArchive(valid(), local)
  local.save(BAY_SAVE, readBay(null))
  assert.throws(() => p.commit(), /变化/)
  assert.equal(local.writes.length, 0)
})

test('分批写入失败时逆序撤回已有值并移除新增项，存储器错误不会泄漏内部内容', () => {
  assert.equal(typeof archive.planArchive, 'function')
  const local = memory()
  local.save(SAVE_KEY, readSave(null))
  local.items.set('starhop.workshop.1', '不应该读取')
  const original = snapshot(local)
  const faulty = {
    ...local,
    setItem(key: string, value: string) {
      local.setItem(key, value)
      if (local.writes.length === 4) throw new Error('private exception')
    },
  }
  const plan = archive.planArchive(valid(), faulty)
  assert.throws(() => plan.commit(), /撤回|恢复/)
  assert.deepEqual(snapshot(local), original)
  assert.ok(!local.reads.includes('starhop.workshop.1'))
  const blocked = {
    ...local,
    getItem() {
      throw new Error('private exception')
    },
  }
  assert.throws(() => archive.planArchive(valid(), blocked), /读取|访问/)
  assert.throws(() => archive.exportArchive(blocked), /读取|访问/)
})
test('252 关的普通、星冠录像全量迁移后均能由 TapeLibrary 逐帧复跑', () => {
  const from = memory(),
    to = memory()
  for (const [i] of levels.entries())
    for (const trial of [false, true]) {
      from.save(clipKey(i, trial), clip(i, trial))
    }
  const raw = archive.exportArchive(from)
  const plan = archive.planArchive(raw, to)
  assert.equal(plan.changed, levels.length * 2)
  assert.equal(to.items.size, 0)
  plan.commit()
  const library = new TapeLibrary(to)
  for (const [i] of levels.entries())
    for (const trial of [false, true]) {
      assert.deepEqual(library.read(i, trial)?.clip, from.load(clipKey(i, trial)))
    }
})

test('临时存储器静默拒写时也会还原前面的新增项', () => {
  const db = memory()
  const plan = archive.planArchive(valid(), {
    ...db,
    setItem(key, value) {
      if (key !== DUO_SAVE) db.setItem(key, value)
    },
  })
  assert.throws(() => plan.commit(), /撤回/)
  assert.equal(db.items.size, 0)
})

test('写入途中读取权限失效时，依然逐项尝试还原，并报告无法核实的恢复结果', () => {
  const db = memory()
  let blocked = false
  const fragile = {
    ...db,
    setItem(key: string, value: string) {
      db.setItem(key, value)
      if (key === DUO_SAVE) {
        blocked = true
        throw Error('quota')
      }
    },
    getItem(key: string) {
      if (blocked) throw Error('read')
      return db.getItem(key)
    },
  }
  const plan = archive.planArchive(valid(), fragile)
  assert.throws(() => plan.commit(), /恢复/)
  assert.equal(db.items.size, 0)
})

test('晨星港、冒险背包和进度可导出，兼容旧文件，保留本机在途队伍，拒绝篡改的道具', () => {
  const a = memory(),
    b = memory()
  const source = new Fleet(readSave(null), readBay(null), a)
  source.build('bell')
  source.track('post')
  source.visit('port', source.marker!.x, source.marker!.y, true)
  const t = newTrip('rogue', 0, 3148, 0)
  equip(t, draft(t)[1])
  source.store(t)
  const raw = archive.exportArchive(a)
  const blob = JSON.parse(raw)
  assert.deepEqual(blob.fleet, source.save)
  const migrated = archive.planArchive(raw, b)
  assert.equal(migrated.changed, 1)
  assert.match(migrated.summary, /晨星港/)
  migrated.commit()
  assert.deepEqual(readFleet(b.getItem(FLEET_KEY)), source.save)
  assert.equal(archive.planArchive(raw, b).changed, 0)
  const t2 = newTrip('rogue', 0, 9587, 0)
  const local = new Fleet(readSave(null), readBay(null), b)
  local.store(t2)
  source.track('stars')
  source.store(newTrip('weekly', 0, 7040, 0))
  archive.planArchive(archive.exportArchive(a), b).commit()
  assert.equal(b.load(FLEET_KEY).trips.rogue.seed, 9587)
  assert.equal(b.load(FLEET_KEY).tracked, 'post')
  assert.ok(b.load(FLEET_KEY).trips.weekly)
  blob.fleet.trips.rogue.bag.magnet = 55
  assert.throws(() => archive.planArchive(JSON.stringify(blob), b), /无效/)
  delete blob.fleet
  assert.equal(archive.planArchive(JSON.stringify(blob), b).changed, 0)
})

test('两个存档用同一份起始木料建造不同设施，合并保留两座建筑，后续新增木料完整入库', () => {
  const a = memory(),
    b = memory()
  new Fleet(readSave(null), readBay(null), a).build('chart')
  new Fleet(readSave(null), readBay(null), b).build('dock')
  const raw = archive.exportArchive(a)
  const plan = archive.planArchive(raw, b)
  plan.commit()
  const save = readBay(null)
  const f = new Fleet(readSave(null), save, b)
  assert.equal(f.rank, 2)
  assert.equal(f.wood, 0)
  save.visited.push('wharf')
  assert.equal(f.wood, 1)
  assert.match(plan.summary, /共建/)
  assert.equal(archive.planArchive(raw, b).changed, 0)
})
