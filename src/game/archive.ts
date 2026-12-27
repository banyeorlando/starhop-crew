import { readBay, bayStats, trials, type BaySave, type BayFlag } from './bay/index.ts'
import { FLEET_KEY, mergeFleet, readFleet, balance, resources, type FleetSave } from './fleet.ts'
import { readTeam, type Team } from './crew.ts'
import { DUO_SAVE, TrialBook } from './duo.ts'
import { stageIds, modes } from './levels.ts'
import { readSave, SAVE_KEY, OLD_SAVE_KEY, totals, type Profile } from './profile.ts'
import { replayClip, clipKey, MAX_FRAMES, type Clip } from './replay.ts'
import { BAY_SAVE, TEAM_SAVE } from './voyage.ts'

export const MAX_ARCHIVE_BYTES = 4 * 1024 * 1024
const format = 'starhop-crew.progress'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Read = (key: string) => string | null
type DuoRecords = Record<string, { time: number; medal: number }>
type Classic = Pick<Profile, 'active' | 'bookmarks' | 'records'>
interface Archive {
  format: typeof format
  version: 1
  classic: Classic
  bay: BaySave | null
  team: Team | null
  duo: { records: DuoRecords }
  fleet?: FleetSave
  clips: Clip[]
}
export interface ArchivePlan {
  summary: string
  changed: number
  commit(): void
}

function get(store: Pick<Store, 'getItem'>, key: string) {
  try {
    return store.getItem(key)
  } catch {
    throw new Error('无法读取本机进度，请检查浏览器存储权限。')
  }
}
function parse(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}
function object(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === 'object' && !Array.isArray(data)
}

// Compare imported data against a projection made by the game's own readers.
// Object key order is irrelevant. Every unknown field or dropped entry rejects
// the file instead of silently applying a partial import.
function matches(data: unknown, expected: unknown): boolean {
  if (Array.isArray(expected))
    return (
      Array.isArray(data) &&
      expected.length === data.length &&
      expected.every((value, i) => matches(data[i], value))
    )
  if (!object(expected)) return data === expected
  const keys = Object.keys(expected)
  return (
    object(data) &&
    Object.keys(data).length === keys.length &&
    keys.every((k) => Object.hasOwn(data, k) && matches(data[k], expected[k]))
  )
}
function sizeCheck(text: string) {
  if (
    typeof text !== 'string' ||
    text.length > MAX_ARCHIVE_BYTES ||
    new TextEncoder().encode(text).length > MAX_ARCHIVE_BYTES
  )
    throw new Error('存档过大，单个文件上限为 4 MiB。')
}
const classic = (p: Profile): Classic => ({
  active: p.active,
  bookmarks: p.bookmarks,
  records: p.records.filter((record) => record.stars > 0),
})
function readDuo(raw: string | null) {
  const book = new TrialBook({ getItem: () => raw, setItem() {} })
  const records: DuoRecords = {}
  for (const { id } of trials) {
    const value = book.read(id)
    if (value) records[id] = { time: value.time, medal: value.medal }
  }
  return { records, equipped: book.equipped?.id }
}
function teamFrom(text: string | null): Team | null {
  const value = readTeam(text, 'frog')
  return matches(parse(text), value) ? value : null
}
function bayFrom(text: string | null): BaySave | null {
  const value = parse(text)
  if (!object(value) || !Array.isArray(value.visited)) return null
  return readBay(text)
}

interface Verified {
  clip: Clip
  frames: number
}
function movie(data: unknown, index: number, trial: boolean): Verified | undefined {
  const frames = replayClip(index, trial, data)
  if (!frames) return
  const { actor, stage, tape } = data as Clip
  return { clip: { actor, stage, trial, tape }, frames: frames.length }
}
function cached(text: string | null, index: number, trial: boolean) {
  if (!text || text.length > MAX_FRAMES * 2 + 1024) return
  return movie(parse(text), index, trial)
}

export function exportArchive(store: Pick<Store, 'getItem'>): string {
  const read: Read = (key) => get(store, key)
  const file: Archive = {
    format,
    version: 1,
    classic: classic(readSave(read(SAVE_KEY) ?? read(OLD_SAVE_KEY))),
    bay: bayFrom(read(BAY_SAVE)),
    team: teamFrom(read(TEAM_SAVE)),
    duo: { records: readDuo(read(DUO_SAVE)).records },
    clips: [],
  }
  const fleet = read(FLEET_KEY)
  if (fleet) file.fleet = readFleet(fleet)
  // This list is intentionally fixed. Never enumerate origin storage.
  for (const [index] of stageIds.entries())
    for (const trial of [false, true]) {
      const saved = cached(read(clipKey(index, trial)), index, trial)
      if (saved) file.clips.push(saved.clip)
    }
  const text = JSON.stringify(file)
  sizeCheck(text)
  return text
}

function verified(text: string) {
  sizeCheck(text)
  const raw = parse(text)
  if (
    !object(raw) ||
    raw.format !== format ||
    raw.version !== 1 ||
    !Array.isArray(raw.clips) ||
    raw.clips.length > stageIds.length * 2
  )
    throw new Error('请选择星跃小队导出的有效存档。')
  const frames = new Map<string, number>()
  let file: Archive
  try {
    file = {
      format,
      version: 1,
      classic: classic(readSave(JSON.stringify(raw.classic))),
      bay: bayFrom(JSON.stringify(raw.bay)),
      team: teamFrom(JSON.stringify(raw.team)),
      duo: { records: readDuo(JSON.stringify(raw.duo)).records },
      clips: [],
    }
    if (Object.hasOwn(raw, 'fleet')) file.fleet = readFleet(JSON.stringify(raw.fleet))
    for (const value of raw.clips) {
      if (!object(value) || typeof value.stage !== 'string' || typeof value.trial !== 'boolean') throw Error()
      const index = stageIds.indexOf(value.stage)
      if (index < 0) throw Error()
      const key = clipKey(index, value.trial)
      if (frames.has(key)) throw Error()
      const trace = movie(value, index, value.trial)
      if (!trace) throw Error()
      frames.set(key, trace.frames)
      file.clips.push(trace.clip)
    }
    if (!matches(raw, file)) throw Error()
  } catch {
    throw new Error('存档包含无效进度或无法复现的录像，未写入任何数据。')
  }
  return { file, frames }
}

const best = (a: number, b: number) => (a && b ? Math.min(a, b) : a || b)
const union = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])]

function mergeBay(own: BaySave, incoming: BaySave) {
  const merged = structuredClone(own)
  for (const field of ['visited', 'chests', 'crew', 'solved', 'broken'] as const)
    merged[field] = union(own[field], incoming[field])
  for (const flag of Object.keys(own.flags) as BayFlag[]) merged.flags[flag] ||= incoming.flags[flag]
  for (const [id, values] of Object.entries(incoming.fruits))
    merged.fruits[id] = union(own.fruits[id] ?? [], values)
  if (incoming.stormMedal > merged.stormMedal) merged.stormMedal = incoming.stormMedal
  return merged
}

function commitPlan(store: Store, before: Map<string, string | null>, changes: Map<string, string>) {
  let complete = false
  return () => {
    if (complete || !changes.size) return
    for (const [key, value] of before)
      if (get(store, key) !== value) throw new Error('本机存档已有变化，请重新预览后再合并。')
    const attempts: string[] = []
    try {
      for (const [key, value] of changes) {
        attempts.push(key)
        store.setItem(key, value)
        if (get(store, key) !== value) throw Error()
      }
      complete = true
    } catch {
      let restored = true
      for (const key of attempts.reverse()) {
        const previous = before.get(key)!
        try {
          if (store.getItem(key) === previous) continue
        } catch {
          /* Losing read access must not prevent an attempted rollback. */
        }
        try {
          if (previous === null) store.removeItem(key)
          else store.setItem(key, previous)
        } catch {
          /* A storage adapter can throw after the write. Check the result below. */
        }
        try {
          if (store.getItem(key) !== previous) restored = false
        } catch {
          restored = false
        }
      }
      throw new Error(
        restored
          ? '写入失败，本次更改已撤回。请检查本机空间。'
          : '写入失败，无法确认是否完整恢复，请检查原有进度。',
      )
    }
  }
}

export function planArchive(text: string, store: Store): ArchivePlan {
  const { file, frames } = verified(text)
  const before = new Map<string, string | null>()
  const read: Read = (key) => {
    if (!before.has(key)) before.set(key, get(store, key))
    return before.get(key)!
  }
  const changes = new Map<string, string>()
  const lines: string[] = []
  function summary(category: string, items: Record<string, number>) {
    const parts = Object.entries(items)
      .filter(([, n]) => n > 0)
      .map(([name, n]) => name + ' +' + n)
    if (parts.length) lines.push(category + '　' + parts.join(' · '))
  }

  const own = readSave(read(SAVE_KEY) ?? read(OLD_SAVE_KEY))
  const previous = totals(own)
  let times = 0,
    bookmarks = 0
  if (!previous.cleared && !Object.keys(own.bookmarks).length) own.active = file.classic.active
  for (const mode of modes) {
    const next = file.classic.bookmarks[mode]
    if (next && !own.bookmarks[mode]) {
      own.bookmarks[mode] = next
      bookmarks++
    }
  }
  for (const incoming of file.classic.records) {
    const score = own.records[stageIds.indexOf(incoming.id)]
    score.stars = Math.max(score.stars, incoming.stars)
    for (const key of ['time', 'crown'] as const) {
      const faster = best(score[key], incoming[key])
      if (faster !== score[key]) {
        times++
        score[key] = faster
      }
    }
  }
  const now = totals(own)
  if (now.stars > previous.stars || times || bookmarks) {
    changes.set(SAVE_KEY, JSON.stringify(own))
    summary('经典', {
      关卡: now.cleared - previous.cleared,
      星星: now.stars - previous.stars,
      星冠: now.crowns - previous.crowns,
      用时记录: times,
      续玩点: bookmarks,
    })
  }

  const exploration: Record<string, number> = {}
  if (file.bay) {
    const local = bayFrom(read(BAY_SAVE))
    const next = local ? mergeBay(local, file.bay) : file.bay
    if (!matches(local, next)) {
      changes.set(BAY_SAVE, JSON.stringify(next))
      const a = bayStats(next),
        b = local ? bayStats(local) : undefined
      const switches = (s: BaySave) =>
        s.solved.length + s.broken.length + Object.values(s.flags).filter(Boolean).length
      Object.assign(exploration, {
        房间: a.rooms - (b?.rooms ?? 0),
        船员: a.crew - (b?.crew ?? 0),
        宝箱: a.chests - (b?.chests ?? 0),
        水果: a.fruit - (b?.fruit ?? 0),
        机关: switches(next) - (local ? switches(local) : 0),
        风暴勋章: Number(next.stormMedal > (local?.stormMedal ?? 0)),
      })
    }
  }
  if (file.team && !teamFrom(read(TEAM_SAVE))) {
    changes.set(TEAM_SAVE, JSON.stringify(file.team))
    exploration.队伍 = 1
  }
  summary('海湾', exploration)

  const duo = readDuo(read(DUO_SAVE))
  let medals = 0,
    trialTimes = 0
  for (const [id, incoming] of Object.entries(file.duo.records)) {
    const prev = duo.records[id]
    if (!prev || incoming.medal > prev.medal) medals++
    if (!prev || incoming.time < prev.time) trialTimes++
    duo.records[id] = {
      medal: Math.max(incoming.medal, prev?.medal ?? 0),
      time: Math.min(incoming.time, prev?.time ?? Infinity),
    }
  }
  if (medals || trialTimes) {
    changes.set(DUO_SAVE, JSON.stringify(duo))
  }

  if (file.fleet) {
    const raw = read(FLEET_KEY)
    const local = readFleet(raw)
    const next = raw ? mergeFleet(local, file.fleet) : file.fleet
    // Two islands can use the same original timbers on different buildings.
    // Credit the exact shortfall once, after merging stars and map progress.
    const harbor = bayFrom(changes.get(BAY_SAVE) ?? read(BAY_SAVE)) ?? readBay(null)
    const credit = Math.max(0, -balance(resources(next, own, harbor)))
    if (credit) next.grant = (next.grant ?? 0) + credit
    if (!matches(local, next)) {
      changes.set(FLEET_KEY, JSON.stringify(next))
      const built = Object.values(next.sites).reduce((n, x) => n + x, 0)
      lines.push(
        '晨星港　建设 ' +
          built +
          '/8 · 委托 ' +
          next.claimed.length +
          '/12 · 在途航线 ' +
          Object.keys(next.trips).length +
          (credit ? ' · 共建补贴 +' + credit : ''),
      )
    }
  }

  let clips = 0
  for (const item of file.clips) {
    const index = stageIds.indexOf(item.stage)
    const key = clipKey(index, item.trial)
    const current = cached(read(key), index, item.trial)
    if (current && current.frames <= frames.get(key)!) continue
    changes.set(key, JSON.stringify(item))
    clips++
  }
  summary('挑战', { 试炼奖章: medals, 试炼纪录: trialTimes, 录像: clips })

  return {
    summary: lines.join('\n') || '本机已包含这份进度。',
    changed: changes.size,
    commit: commitPlan(store, before, changes),
  }
}
