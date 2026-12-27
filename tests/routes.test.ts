import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels } from '../src/game/levels.ts'
import { Guide } from '../src/game/guide.ts'
import { Run } from '../src/game/run.ts'

for (const [index, level] of levels.entries()) {
  test(level.name + '能用正常操作完成目标并拿到三星', () => {
    const demo = new Guide(index, new Run(level), 'pause')
    const run = demo.run
    while (!demo.done) demo.advance()
    assert.equal(run.status, 'finished')
    if (level.flag) assert.ok(run.checkpoint)
    assert.ok(run.exitOpen)
    assert.equal(run.activated.size, level.tokens.length)
    assert.equal(run.collected.size, level.fruitSpots.length)
    assert.equal(run.hearts, 3)
    assert.equal(run.stars, 3)
  })
}
