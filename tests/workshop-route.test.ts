import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { levels } from '../src/game/levels.ts'
import { Run } from '../src/game/run.ts'
import { playRoute } from '../src/game/replay.ts'
import { compile } from '../src/workshop/board.ts'
import { starter } from '../src/workshop/edit.ts'
import { classicProject, typeScript } from '../src/workshop/project.ts'
import * as routes from '../src/workshop/route.ts'

test('工坊可生成游戏原生 15 Hz 示范，252 关与示例导出后实际三星、终点落地并触发旗帜', () => {
  assert.equal(typeof routes.verifiedRoute, 'function')
  for (const p of [starter(), ...levels.map((_, i) => classicProject(i))]) {
    const route = routes.verifiedRoute(p)
    assert.ok(route, p.board.name)
    const run = new Run(compile(p.board))
    for (let i = 0; i < route.length * 8; i++) run.tick(playRoute(route, i))
    assert.equal(run.stars, 3, p.board.name)
    assert.equal(run.grounded, true)
    if (run.level.flag) assert.ok(run.checkpoint)
  }
  assert.match(typeScript(starter()), /export const route = /)
})

test('不完整录像或不符合三星规则的录制不能被作为官方示范导出', () => {
  assert.equal(typeof routes.verifiedRoute, 'function')
  const data = starter()
  assert.equal(routes.verifiedRoute({ board: data.board }), undefined)
  assert.equal(routes.verifiedRoute({ ...data, tape: data.tape!.slice(0, -2) }), undefined)
  data.board.pieces.push({ type: 'fruit', x: 16, y: 48 })
  assert.equal(routes.verifiedRoute(data), undefined)
  const output = typeScript(data)
  assert.match(output, /export const tape = /)
  assert.doesNotMatch(output, /export const route = /)
})
