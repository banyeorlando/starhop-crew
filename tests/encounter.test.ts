import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newTrip, kinds, passages } from '../src/game/infinite/route.ts'
import { offerAt, resolve, priceOf, type Pact } from '../src/game/infinite/encounter.ts'
import { draft, equip } from '../src/game/infinite/relics.ts'
import { readFleet } from '../src/game/fleet.ts'
import { embark } from '../src/game/infinite/fight.ts'
import { playRoute } from '../src/game/replay.ts'

function landing() {
  const t = newTrip('rogue', 0, 941452, 0)
  t.cleared = 2
  t.phase = 'prize'
  equip(t, draft(t)[0])
  return t
}
test('随机远航每局遇到三位不同的访客，选择可读档，日期挑战和其他航线不会遇到', () => {
  for (const kind of kinds) {
    const t = newTrip(kind, 0, 78, 0)
    const guests = new Set()
    for (let i = 0; i < 12; i++) {
      t.cleared = i
      const guest = offerAt(t)
      if (guest) guests.add(guest.id)
    }
    assert.equal(guests.size, kind === 'rogue' ? 3 : 0)
  }
  const t = landing()
  assert.equal(t.phase, 'encounter')
  assert.deepEqual(readFleet(JSON.stringify({ trips: { rogue: t } })).trips.rogue, t)
  const original = passages(t)
  const before = t.sand
  assert.ok(resolve(t, 'safe'))
  assert.equal(t.phase, 'route')
  assert.equal(t.sand, before + 8)
  assert.deepEqual(passages(t), original)
  assert.equal(resolve(t, 'safe'), false)
})
test('契约仅改变下一站，付出代价后奖励一次，剩余一心不允许交出最后一心', () => {
  const seen = new Set<Pact>()
  for (let seed = 1; seed <= 100; seed++) {
    const t = landing()
    t.seed = seed
    const offered = offerAt(t)!
    if (seen.has(offered.id)) continue
    seen.add(offered.id)
    t.sand = 200
    t.hearts = 1
    if (priceOf(offered.id).heart) {
      assert.ok(!resolve(t, 'pact'))
      assert.equal(t.hearts, 1)
    }
    t.hearts = 2
    const price = priceOf(offered.id)
    assert.ok(resolve(t, 'pact'))
    assert.equal(t.pact, offered.id)
    assert.equal(t.hearts, 2 - price.heart)
    assert.equal(t.sand, 200 - price.sand)
    const saved = readFleet(JSON.stringify({ trips: { rogue: t } })).trips.rogue!
    assert.deepEqual(t, saved)
    const battle = embark(saved, 0)!
    const route = battle.route
    for (let n = 0; n < route.length * 8 && !battle.done; n++) battle.tick(playRoute(route, n))
    assert.equal(battle.run.status, 'finished')
    assert.equal(saved.pact, undefined)
    assert.ok(saved.last!.bonus)
  }
  assert.equal(seen.size, 6)
})
