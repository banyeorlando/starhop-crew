import { byId, rooms } from './rooms.ts'
import type { BayDoor, BayFlag, BayItem, BayRoom, BaySave } from './types.ts'

export const port = byId.get('port')!
const owners = new Map<BayDoor | BayItem, BayRoom>()
for (const room of rooms) {
  for (const fixture of [...room.doors, ...room.items]) owners.set(fixture, room)
}

const objectives: Record<BayFlag, string> = {
  drained: '开启水闸',
  lamp: '点亮灯塔',
  engine: '启动轮机',
  lift: '修复升降台',
  bridge: '升起吊桥',
  won: '唤醒巨鲸',
}

function object(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

export function readBay(raw: string | null): BaySave {
  let data: Record<string, unknown> = {}
  try {
    data = object(JSON.parse(raw ?? '{}'))
  } catch {
    // An interrupted save must still produce a playable harbour.
  }
  const valid = (key: string, accepts: (room: BayRoom) => boolean) => {
    const ids = data[key]
    return Array.isArray(ids)
      ? [...new Set(ids.filter((id): id is string => byId.has(id) && accepts(byId.get(id)!)))]
      : []
  }
  const flags: BaySave['flags'] = {
    lamp: false,
    drained: false,
    engine: false,
    lift: false,
    bridge: false,
    won: false,
  }
  const rawFlags = object(data.flags)
  for (const id of Object.keys(flags) as BayFlag[]) flags[id] = rawFlags[id] === true
  const ready = flags.lamp && flags.engine && flags.drained
  if (!ready) flags.won = false
  const visited = [port.id, ...valid('visited', (r) => r !== port && (r.id !== 'whale' || ready))]
  const fixtures = (key: string, kind: BayItem['kind']) =>
    valid(key, (r) => visited.includes(r.id) && r.items.some((i) => i.kind === kind))
  const fruits: BaySave['fruits'] = {}
  for (const id of visited) {
    const values = object(data.fruits)[id]
    if (!Array.isArray(values)) continue
    const count = byId.get(id)!.level.fruitSpots.length
    const indices = [...new Set(values.filter((i) => Number.isInteger(i) && i >= 0 && i < count))]
    if (indices.length) fruits[id] = indices
  }
  return {
    room: typeof data.room === 'string' && visited.includes(data.room) ? data.room : port.id,
    visited,
    crew: fixtures('crew', 'crew'),
    chests: fixtures('chests', 'chest'),
    solved: valid('solved', (r) => visited.includes(r.id) && [...r.doors, ...r.items].some((f) => localTask(f))),
    broken: fixtures('broken', 'rock'),
    stormMedal: flags.won && (data.stormMedal === 1 || data.stormMedal === 2) ? data.stormMedal : 0,
    flags,
    fruits,
  }
}

const localTask = (fixture: BayDoor | BayItem) =>
  fixture.lock === 'echo' || fixture.lock === 'sequence' || fixture.lock === 'clear'

export function lockReason(save: BaySave, fixture: BayDoor | BayItem): string {
  const lock = fixture.lock
  if (!lock) return ''
  const { flags } = save
  if (lock === 'ready') {
    if (!flags.lamp) return '点亮灯塔'
    if (!flags.drained) return '开启水闸'
    return flags.engine ? '' : '启动轮机'
  }
  if (lock === 'echo' && 'to' in fixture && fixture.to === 'wreck' && !flags.drained) return '开启水闸'
  if (lock === 'echo' || lock === 'sequence' || lock === 'clear') {
    const owner = owners.get(fixture)
    if (owner && save.solved.includes(owner.id)) return ''
    if (lock === 'sequence') return '按顺序接通三个按钮'
    return lock === 'echo' ? '回声与实体同时踩板' : '清除所有守卫'
  }
  return flags[lock] ? '' : objectives[lock]
}

export const maximum = {
  maxRooms: rooms.length,
  maxCrew: rooms.filter((r) => r.items.some((i) => i.kind === 'crew')).length,
  maxChests: rooms.filter((r) => r.items.some((i) => i.kind === 'chest')).length,
  maxFruit: rooms.reduce((total, r) => total + r.level.fruitSpots.length, 0),
}

export function bayStats(save: BaySave) {
  return {
    ...maximum,
    rooms: save.visited.length,
    crew: save.crew.length,
    chests: save.chests.length,
    fruit: Object.values(save.fruits).reduce((total, list) => total + list.length, 0),
  }
}

export function remaining(save: BaySave, room: BayRoom) {
  if (!save.visited.includes(room.id)) return '探索'
  for (const item of room.items) {
    if (item.kind === 'crew' && !save.crew.includes(room.id)) return '救援'
    if (item.kind === 'chest' && !save.chests.includes(room.id)) return '寻宝'
    if (item.kind === 'lift' && !save.flags.lift) return '修复'
    if (item.kind === 'bridge' && !save.flags.bridge) return '修复'
  }
  return (save.fruits[room.id]?.length ?? 0) < room.level.fruitSpots.length ? '收齐水果' : ''
}

// Search open doors first. Guarded passages can be unlocked locally: when
// the reef is the shortest approach, lead to its sentries, never past them.
export function plotCourse(save: BaySave, target?: string) {
  const { flags } = save
  const reachable = (path: string[]) => {
    const firstLock = path.findIndex((id, n) =>
      byId.get(id)!.doors.some((d) => d.to === path[n + 1] && lockReason(save, d)),
    )
    return firstLock < 0 ? path : path.slice(0, firstLock + 1)
  }
  const targets: string[] = []
  if (!flags.drained) targets.push('gate')
  if (!flags.lamp) targets.push(save.solved.includes('choir') ? 'lamp' : 'choir')
  if (flags.drained && !flags.engine) targets.push(save.solved.includes('prism') ? 'engine' : 'prism')
  if (!targets.length && !flags.won) targets.push('whale')
  if (flags.won) {
    for (const room of rooms) if (!save.visited.includes(room.id)) targets.push(room.id)
  }
  if (target) targets.splice(0, targets.length, target)
  const paths = [[save.room]]
  const seen = new Set(paths[0])
  for (const path of paths) {
    const id = path.at(-1)!
    if (targets.includes(id)) return reachable(path)
    for (const door of byId.get(id)!.doors) {
      if (seen.has(door.to) || (door.lock !== 'clear' && lockReason(save, door))) continue
      seen.add(door.to)
      paths.push([...path, door.to])
    }
  }
  if (target) return plotCourse(save)
  if (flags.won) {
    const pending = paths.map((path) => ({ path, task: remaining(save, byId.get(path.at(-1)!)!) }))
    const goal = pending.find((x) => x.task && x.task !== '收齐水果') ?? pending.find((x) => x.task)
    return reachable(goal?.path ?? paths.find((p) => p.at(-1) === port.id) ?? [save.room])
  }
  return [save.room]
}
