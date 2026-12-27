import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { levels, byMode, stageIds } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { readSave, record, resume } from '../src/game/profile.ts'

test('八个场景、七种目标和全部二十种敌人都能遇到', () => {
  assert.equal(new Set(levels.map((l) => l.mode)).size, 7)
  assert.equal(new Set(levels.flatMap((l) => l.enemies.map((e) => e.kind))).size, 20)
  assert.equal(new Set(levels.map((l) => l.theme)).size, 8)
})

test('五关旧存档的星星和用时迁移到对应的横向关卡', () => {
  const save = readSave(
    JSON.stringify({
      hero: 'pink',
      muted: true,
      records: [1, 2, 3, 2, 1].map((stars, i) => ({ stars, time: 31 + i })),
    }),
  )
  assert.equal(save.records.length, 252)
  assert.deepEqual(
    save.records
      .filter((_, i) => levels[i].mode === 'trail' && stageIds[i].startsWith('base/'))
      .map((r) => r.time),
    [31, 32, 33, 34, 35],
  )
  assert.equal(resume(save), 2)
  assert.equal(save.hero, 'pink')
  record(save, 14, 3, 44)
  assert.equal(resume(readSave(JSON.stringify(save)), 'trail'), 2)
})

test('找钥匙要探索两侧，收集钥匙不会直接替玩家走进出口', () => {
  const room = levels.find((l) => l.mode === 'keys')
  assert.ok(room)
  const r = new Run(room)
  const idle = () => r.tick({ axis: 0, pressed: false, held: false })
  r.x = room.goal.x
  r.y = room.goal.y
  idle()
  assert.equal(r.exitOpen, false)
  assert.equal(r.status, 'playing')
  for (const key of room.tokens) {
    r.x = key.x
    r.y = key.y + 11
    idle()
  }
  assert.equal(r.exitOpen, true)
  assert.equal(r.status, 'playing')
  r.x = room.goal.x
  r.y = room.goal.y
  idle()
  assert.equal(r.status, 'finished')
})

test('机关房需要按数字次序点亮四个符文', () => {
  const room = levels.find((l) => l.mode === 'runes')
  assert.ok(room)
  const r = new Run(room)
  function visit(i: number) {
    r.x = room!.tokens[i].x
    r.y = room!.tokens[i].y + 11
    r.tick({ axis: 0, pressed: false, held: false })
  }
  visit(1)
  assert.equal(r.activated.size, 0)
  for (let i = 0; i < 4; i++) visit(i)
  assert.ok(r.exitOpen)
})

test('任意选关后仍然顺序推进当前模式，通关后回到该模式起点', () => {
  const save = readSave(null)
  record(save, 2, 2, 24)
  assert.equal(resume(save), 3)
  for (const i of byMode.trail) record(save, i, 3, 15)
  assert.equal(resume(save), 0)
})
