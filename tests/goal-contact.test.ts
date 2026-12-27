import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run } from '../src/game/run.ts'
import { classic } from '../src/game/classic.ts'

const neutral = { axis: 0, pressed: false, held: false }
function approach(index: number, dx: number, dy: number, vy: number) {
  const level = classic[index]
  const run = new Run({
    ...level,
    start: { x: level.goal.x + dx, y: level.goal.y + dy },
    enemies: [],
    tokens: [],
    hazards: [],
    springs: [],
  })
  run.vy = vy
  return run
}
test('弹簧钟楼从底下顶到终点台，头贴到台底也不能隔墙领杯', () => {
  const r = approach(4, 0, 40, -80)
  for (let i = 0; i < 30; i++) r.tick(neutral)
  assert.equal(r.status, 'playing')
  assert.ok(!r.events.some((e) => e.type === 'finish'))
})
test('穿过奖杯所在的单向台时要先站稳，落下才能领取', () => {
  const r = approach(4, 0, 13, -220)
  while (r.vy < 0) {
    r.tick(neutral)
    assert.equal(r.status, 'playing')
  }
  for (let i = 0; i < 120 && r.status === 'playing'; i++) r.tick(neutral)
  assert.equal(r.y, r.level.goal.y)
  assert.ok(r.grounded)
  assert.equal(r.events.filter((e) => e.type === 'finish').length, 1)
})
test('从台上靠近时以底座为准，不会靠近把手外侧就过关', () => {
  const r = approach(0, -24, 0, 0)
  r.tick(neutral)
  assert.equal(r.status, 'playing')
  for (let i = 0; i < 20; i++) r.tick({ ...neutral, axis: 1 })
  assert.equal(r.status, 'finished')
})
test('已开启的星门不会隔着楼板吸走玩家', () => {
  const r = approach(9, 0, 37, -90)
  for (let i = 0; i < 15; i++) r.tick(neutral)
  assert.ok(r.exitOpen)
  assert.equal(r.status, 'playing')
})
test('旗帜下方经过不存档，落在旗帜旁再激活', () => {
  const level = classic[4]
  const flag = level.flag!
  const r = new Run({ ...level, start: { x: flag.x, y: flag.y + 39 }, enemies: [], hazards: [] })
  r.vy = -60
  r.tick(neutral)
  assert.equal(r.checkpoint, false)
  r.y = flag.y - 1
  r.vy = 160
  r.tick(neutral)
  assert.equal(r.checkpoint, true)
})
