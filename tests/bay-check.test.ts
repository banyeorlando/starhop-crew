import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tour, tourTicks } from '../src/game/bay/tour.ts'
import { trials } from '../src/game/bay/index.ts'

const file = fileURLToPath(new URL('../tools/check-bay.ts', import.meta.url))
test('验收报告重放所有队伍和试炼，提供房间级定位与金牌时间余量', () => {
  const result = spawnSync(process.execPath, [file, '--json'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const log = JSON.parse(result.stdout)
  assert.equal(log.ok, true)
  assert.equal(log.voyages.length, 6)
  const first = log.voyages[0]
  assert.equal(first.stats.rooms, 20)
  assert.equal(first.stats.chests, 8)
  assert.equal(first.stats.crew, 4)
  assert.equal(first.stats.fruit, 178)
  assert.equal(first.ticks, tourTicks)
  assert.equal(first.legs.length, tour.length)
  assert.equal(log.trials.length, trials.length)
  for (const trial of log.trials) {
    assert.equal(trial.medal, 3)
    assert.ok(trial.margin > 0)
    assert.equal(trial.activations.length, trials.find((t) => t.id === trial.id)!.goals.length)
  }
})

test('命令行拒绝无法识别的选项', () => {
  const result = spawnSync(process.execPath, [file, '--unexpected'], { encoding: 'utf8' })
  assert.equal(result.status, 2)
  assert.match(result.stderr, /未知选项/)
})
