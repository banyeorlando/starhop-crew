import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { blank } from '../src/workshop/board.ts'
import { starter } from '../src/workshop/edit.ts'
import { proof } from '../src/workshop/project.ts'
import * as play from '../src/workshop/session.ts'

const right = { axis: 1, pressed: false, held: false }
const still = { ...right, axis: 0 }

test('试玩等待首次输入，暂停冻结，录制的成功路线可原速或调速复跑，原稿无副作用', () => {
  assert.equal(typeof play.Session, 'function')
  const original = { board: blank() }
  const a = new play.Session(original, false)
  for (let i = 0; i < 200; i++) a.tick(still)
  assert.equal(a.run.elapsed, 0)
  a.tick(right)
  assert.ok(a.run.elapsed > 0)
  a.paused = true
  const t = a.run.elapsed
  for (let i = 0; i < 100; i++) a.tick(right)
  assert.equal(a.run.elapsed, t)
  a.paused = false
  for (let i = 0; i < 500; i++) a.tick(right)
  assert.equal(a.run.status, 'finished')
  const draft = a.best()
  assert.ok(draft?.tape)
  assert.equal(proof(draft)?.stars, 3)
  assert.equal('tape' in original, false)
  const b = new play.Session(draft, true)
  assert.equal(b.speed, 1)
  b.changeSpeed()
  assert.equal(b.speed, 0.5)
  b.changeSpeed()
  assert.equal(b.speed, 2)
  for (let i = 0; i < 500; i++) b.tick(still)
  assert.equal(b.run.status, 'finished')
  assert.equal(a.run.elapsed, b.run.elapsed)
  assert.equal(b.best(), undefined)
})

test('失败局和星级更低或更慢的挑战不覆盖原版通关录像', () => {
  assert.equal(typeof play.Session, 'function')
  const project = starter()
  const a = new play.Session(project, false)
  for (let i = 0; i < 960; i++) a.tick(right)
  assert.equal(a.run.status, 'lost')
  assert.equal(a.best(), undefined)
  const b = new play.Session({ board: blank() }, false)
  for (let i = 0; i < 500; i++) b.tick(right)
  const c = new play.Session(b.best()!, false)
  c.tick(right)
  for (let i = 0; i < 80; i++) c.tick(still)
  for (let i = 0; i < 500; i++) c.tick(right)
  assert.equal(c.run.status, 'finished')
  assert.equal(c.best(), undefined)
  assert.throws(() => new play.Session({ board: blank(), tape: 'ABC' }, true), /录像/)
})
