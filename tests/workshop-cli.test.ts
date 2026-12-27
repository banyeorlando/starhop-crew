import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { blank, template } from '../src/workshop/board.ts'
import { diagnose } from '../src/workshop/check.ts'
import { classicProject, writeProject } from '../src/workshop/project.ts'

function cli(input: string, ...args: string[]) {
  return spawnSync(process.execPath, ['tools/workshop/check.ts', ...args, '-'], { input, encoding: 'utf8' })
}

test('命令行检查区分静态通过与实际通关，严格模式拒绝缺少证明、损坏或伪造的录像', () => {
  const draft = writeProject({ board: blank() })
  assert.equal(cli(draft).status, 0)
  assert.match(cli(draft).stdout, /未验证/)
  assert.equal(cli(draft, '--require-proof').status, 1)
  assert.equal(cli(draft, '--require-route').status, 1)
  const valid = classicProject(0)
  const verified = cli(writeProject(valid), '--three-stars', '--json')
  assert.equal(verified.status, 0)
  const [report] = JSON.parse(verified.stdout)
  assert.equal(report.stars, 3)
  assert.equal(report.ok, true)
  assert.ok(report.seconds > 0)
  assert.match(cli(writeProject(valid), '--require-route').stdout, /示范复现/)
  valid.tape = valid.tape?.slice(0, -2)
  assert.equal(cli(writeProject(valid)).status, 1)
  assert.equal(cli('{').status, 1)
})

test('原版分波增援可以复用出场位置', () => {
  assert.ok(!diagnose(template(35)).some((x) => x.code === 'duplicate'))
})
