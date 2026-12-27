import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { levels } from '../src/game/levels.ts'

test('横向关卡覆盖多种主题和收集物，起点、检查点和奖杯都落在安全地面', () => {
  const trails = levels.filter((l) => l.mode === 'trail')
  assert.equal(trails.length, 12)
  assert.equal(new Set(levels.map((level) => level.theme)).size, 8)
  assert.ok(new Set(trails.map((level) => level.fruit)).size >= 5)
  for (const l of trails) {
    assert.ok(l.flag)
    assert.ok(l.start.x < l.flag.x && l.flag.x < l.goal.x)
    for (const point of [l.start, l.flag, l.goal]) {
      assert.ok(
        l.platforms.some(
          (p) => p.kind === 'ground' && p.y === point.y && p.x + 24 <= point.x && p.x + p.width - 24 >= point.x,
        ),
        l.name,
      )
    }
    assert.ok(l.fruitSpots.length >= 12)
    assert.equal(new Set(l.fruitSpots.map((p) => p.x + ',' + p.y)).size, l.fruitSpots.length)
    for (const fruit of l.fruitSpots) {
      assert.ok(fruit.x < l.goal.x - 25 && fruit.x > l.start.x && fruit.y >= 36)
      assert.ok(
        !l.platforms.some(
          (p) => p.kind === 'ground' && p.x <= fruit.x && p.x + p.width > fruit.x && p.y <= fruit.y,
        ),
        l.name,
      )
    }
    assert.equal(Math.max(...l.platforms.map((p) => p.x + p.width)), l.width)
  }
})

test('横移平台在整条轨道上提供四格着陆空间，不会撞入两侧地块', () => {
  for (const l of levels) {
    for (const p of l.platforms.filter((p) => p.kind === 'lift')) {
      assert.equal(p.width, 64)
      const end = p.x + p.width + (p.travel ?? 0)
      assert.ok(
        l.platforms.every((other) => {
          if (other === p || other.x >= end || other.x + other.width <= p.x) return true
          return other.kind === 'ground' ? p.y + 8 <= other.y : Math.abs(p.y - other.y) >= 16
        }),
        l.name,
      )
    }
  }
})
