import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byId, lockReason, plotCourse, readBay, type BaySave } from '../src/game/bay/index.ts'

test('穷举登塔、开闸、解谜、清场和修复的不同顺序，导航始终能找到可执行目标', () => {
  // Until the final encounter only these fields affect the passage graph.
  const states: BaySave[] = []
  const seen = new Set<string>()
  function add(s: BaySave) {
    const key = [s.room, ...Object.values(s.flags).map(Number), ...s.solved.slice().sort()].join('/')
    if (seen.has(key)) return
    seen.add(key)
    states.push(s)
  }
  add(readBay(null))
  let arrivals = 0
  for (const state of states) {
    if (state.room === 'whale') {
      assert.ok(state.flags.lamp && state.flags.drained && state.flags.engine)
      arrivals++
      continue
    }
    // Visiting the next room recalculates the course. A shortest route to
    // one of two equally near objectives must not send us back and forth.
    const navigation = { ...state }
    const chain = new Set<string>()
    while (true) {
      const route = plotCourse(navigation)
      const id = navigation.room
      assert.equal(route[0], id)
      assert.ok(!chain.has(id), [...chain, id].join(' → '))
      chain.add(id)
      if (route.length === 1) {
        const task =
          (id === 'gate' && !state.flags.drained) ||
          (id === 'lamp' && !state.flags.lamp) ||
          (id === 'engine' && !state.flags.engine) ||
          (['prism', 'choir', 'reef'].includes(id) && !state.solved.includes(id)) ||
          id === 'whale'
        assert.ok(task, id)
        break
      }
      const next = byId.get(id)!.doors.find((d) => d.to === route[1])!
      assert.equal(lockReason(navigation, next), '')
      navigation.room = next.to
    }
    const room = byId.get(state.room)!
    for (const d of room.doors) if (!lockReason(state, d)) add({ ...state, room: d.to })
    for (const f of [...room.doors, ...room.items]) {
      if ((f.lock === 'clear' || f.lock === 'echo' || f.lock === 'sequence') && !state.solved.includes(room.id))
        add({ ...state, solved: [...state.solved, room.id] })
      if (!('kind' in f) || lockReason(state, f)) continue
      if (
        f.kind === 'lamp' ||
        f.kind === 'drained' ||
        f.kind === 'engine' ||
        f.kind === 'lift' ||
        f.kind === 'bridge'
      )
        add({ ...state, flags: { ...state.flags, [f.kind]: true } })
    }
  }
  assert.ok(arrivals > 0)
  assert.ok(states.length > 3000)
})
