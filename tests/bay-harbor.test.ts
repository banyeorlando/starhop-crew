import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BayWorld, readBay, rooms, shipmates } from '../src/game/bay/index.ts'
import { Pilot } from '../src/game/pilot.ts'

const idle = { axis: 0, pressed: false, held: false }
test('营救顺序决定港口位置，只有沿同一地面走到船员旁才能交谈', () => {
  const save = readBay(null)
  const ids = ['wreck', 'wind', 'basin', 'wharf']
  save.crew = [...ids]
  save.visited.push(...ids)
  const w = new BayWorld(save)
  const aboard = shipmates(w.save)
  assert.deepEqual(
    aboard.map((m) => m.id),
    ids,
  )
  assert.deepEqual(
    aboard.map((m) => m.x),
    [188, 295, 327, 360],
  )
  const messages = new Set<string>()
  for (const mate of aboard) {
    assert.ok(w.run.recall(mate))
    assert.ok(w.prompt.includes(mate.name))
    w.tick(idle, { interact: true })
    assert.ok(w.message)
    messages.add(w.message)
    w.tick({ ...idle, pressed: true, held: true })
    assert.ok(!w.prompt)
  }
  assert.equal(messages.size, 4)
  const last = aboard.at(-1)!
  assert.ok(w.run.recall(last))
  const old = w.message
  w.save.flags.drained = true
  w.tick(idle, { interact: true })
  assert.notEqual(w.message, old)
  assert.deepEqual(shipmates(readBay(null)), [])
})

test('全收集后港口告示牌庆祝一次，连续互动不重复发奖或改变通关状态', () => {
  const p = new Pilot(['mask', 'virtual'])
  while (!p.done) p.advance()
  const w = p.voyage.world
  assert.ok(w.travel('port'))
  const sign = w.room.items.find((i) => i.kind === 'note')!
  const before = JSON.stringify(w.save)
  assert.ok(w.run.recall(sign))
  assert.match(w.prompt, /船员/)
  for (let n = 0; n < 5; n++) w.tick(idle, { interact: true })
  assert.equal(w.run.events.filter((e) => e.type === 'finish').length, 1)
  assert.equal(w.run.status, 'playing')
  assert.equal(JSON.stringify(w.save), before)
  assert.ok(w.won)
  assert.equal(w.save.visited.length, rooms.length)
})
