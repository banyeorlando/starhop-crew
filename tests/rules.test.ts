import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Run } from '../src/game/run.ts'
import { classicEntry } from '../src/game/classic.ts'

test('关卡规则可以单独处理目标、提示和接触，重试时状态相互独立', () => {
  const base = classicEntry(1).level
  const r = new Run({
    ...base,
    rules: {
      beforeMove(run) {
        run.custom.age = (run.custom.age ?? 0) + 1
      },
      contact(run) {
        return run.custom.age === 3
      },
      exitOpen(run) {
        return run.custom.age === 2
      },
    },
  })
  const idle = { pressed: false, held: false, axis: 0 }
  r.tick(idle)
  assert.equal(r.custom?.age, 1)
  r.tick(idle)
  assert.equal(r.exitOpen, true)
  r.tick(idle)
  assert.equal(r.hearts, 2)
  assert.ok(!new Run(base).custom.age)
})
