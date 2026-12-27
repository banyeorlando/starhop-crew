import type { BaySave } from './bay/types.ts'
import { byId } from './bay/rooms.ts'
import { type Profile, totals } from './profile.ts'
import {
  buildings,
  climates,
  cost,
  requestById,
  requests,
  sites,
  upgradeQuest,
  type Site,
  type Climate,
  type Request,
} from './harbor.ts'
import { offerAt } from './infinite/encounter.ts'
import { bonuses, isRelic, itemIds, relics, type Relic } from './infinite/relics.ts'
import {
  fixed,
  kinds,
  newTrip,
  passages,
  period,
  periodSeed,
  totalFloors,
  type Kind,
  type Trip,
} from './infinite/route.ts'

export const FLEET_KEY = 'starhop-crew.fleet.1'
type Store = Pick<Storage, 'getItem' | 'setItem'>
type RecordCard = Pick<Trip, 'cleared' | 'score' | 'ticks' | 'period' | 'seed'>
type Entries<T> = Partial<Record<Kind, T>>
export interface FleetSave {
  sites: Record<Site, number>
  grant?: number
  rescue?: string
  weather: Climate
  tracked: string
  pin: string
  steps: Record<string, number>
  claimed: string[]
  trips: Entries<Trip>
  records: Entries<RecordCard>
  calendar: Entries<RecordCard>
  found: Relic[]
}
const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const nonnegative = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
function card(kind: Kind, v: unknown): RecordCard | undefined {
  if (
    !object(v) ||
    !nonnegative(v.cleared) ||
    v.cleared > totalFloors(kind) ||
    !nonnegative(v.score) ||
    !nonnegative(v.ticks) ||
    !nonnegative(v.seed) ||
    v.seed > 0xffffffff ||
    typeof v.period !== 'string'
  )
    return
  if (fixed(kind)) {
    const ms = Date.parse(v.period)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(v.period) ||
      !Number.isFinite(ms) ||
      period(kind, ms) !== v.period ||
      periodSeed(kind, v.period) !== v.seed
    )
      return
  } else if (v.period !== '') return
  const { cleared, score, ticks, period: date, seed } = v
  return { cleared, score, ticks, period: date, seed }
}
function readTrip(kind: Kind, v: unknown) {
  const c = card(kind, v)
  if (!c || !object(v) || v.kind !== kind || !object(v.bag) || c.cleared >= totalFloors(kind)) return
  const t = newTrip(kind, 0, c.seed, 0)
  Object.assign(t, c)
  const phase = v.phase
  if (phase !== 'draft' && phase !== 'encounter' && phase !== 'route' && phase !== 'battle' && phase !== 'prize')
    return
  t.phase = phase
  for (const key of ['hearts', 'sand', 'fruit', 'nectar', 'hits', 'bosses', 'roll', 'fork'] as const) {
    const raw = v[key]
    if (!nonnegative(raw)) return
    t[key] = raw
  }
  for (const [id, n] of Object.entries(v.bag)) {
    if (!isRelic(id) || !nonnegative(n) || n === 0 || n > relics[id].max) return
    t.bag[id] = n
  }
  const guest = offerAt(t)
  if (phase === 'encounter' && !guest) return
  if (v.pact !== undefined) {
    if (!guest || v.pact !== guest.id || (phase !== 'route' && phase !== 'battle')) return
    t.pact = guest.id
  }
  if (t.hearts < 1 || t.hearts > bonuses(t).capacity || t.fork > 1 || t.bosses > t.cleared) return
  if (phase === 'draft' ? t.cleared || Object.keys(t.bag).length : !Object.keys(t.bag).length) return
  if (phase === 'battle' && !passages(t)[t.fork]) return
  if (phase === 'prize' && !v.last) return
  if (v.last !== undefined) {
    const last = v.last
    if (
      !object(last) ||
      !t.cleared ||
      (last.index !== 'skyline' && !nonnegative(last.index)) ||
      !nonnegative(last.sand) ||
      !nonnegative(last.fruit) ||
      !nonnegative(last.score) ||
      !nonnegative(last.hits) ||
      !nonnegative(last.ticks) ||
      !passages(t, t.cleared - 1).some((p) => p.index === last.index)
    )
      return
    const { index, sand, score, hits, ticks, fruit } = last
    t.last = { index, sand, score, hits, ticks, fruit }
    if (last.bonus !== undefined) {
      const prev = offerAt({ ...t, cleared: t.cleared - 1 })
      if (!prev || prev.id !== last.bonus) return
      t.last.bonus = prev.id
    }
  }
  return t
}

export function readFleet(raw: string | null): FleetSave {
  const out: FleetSave = {
    sites: { chart: 0, dock: 0, weather: 0, bell: 0 },
    weather: 'local',
    tracked: '',
    pin: '',
    steps: {},
    claimed: [],
    trips: {},
    records: {},
    calendar: {},
    found: [],
  }
  let v: unknown
  try {
    v = JSON.parse(raw ?? 'null')
  } catch {
    return out
  }
  if (!object(v)) return out
  if (nonnegative(v.grant) && v.grant > 0 && v.grant <= 33) out.grant = v.grant
  if (typeof v.rescue === 'string' && requests.some((q) => q.owner === v.rescue)) out.rescue = v.rescue
  if (Array.isArray(v.claimed))
    out.claimed = [...new Set(v.claimed.filter((id): id is string => typeof id === 'string' && !!requestById(id)))]
  if (Array.isArray(v.found))
    out.found = [...new Set(v.found.filter((id): id is Relic => typeof id === 'string' && isRelic(id)))]
  if (object(v.sites))
    for (const id of sites) {
      const n = v.sites[id]
      if (n === 1 || (n === 2 && out.claimed.includes(upgradeQuest(id).id))) out.sites[id] = n
    }
  if (
    out.sites.weather &&
    typeof v.weather === 'string' &&
    Object.hasOwn(climates, v.weather) &&
    (v.weather !== 'wind' || out.sites.weather === 2)
  )
    out.weather = v.weather as Climate
  if (out.sites.chart && typeof v.pin === 'string' && byId.has(v.pin)) out.pin = v.pin
  if (typeof v.tracked === 'string' && requestById(v.tracked) && !out.claimed.includes(v.tracked))
    out.tracked = v.tracked
  if (object(v.steps))
    for (const q of requests) {
      const step = v.steps[q.id]
      if (q.stops && nonnegative(step) && step > 0 && step <= q.stops.length) out.steps[q.id] = step
    }
  for (const k of kinds) {
    const trip = readTrip(k, object(v.trips) && v.trips[k])
    if (trip) out.trips[k] = trip
    const record = card(k, object(v.records) && v.records[k])
    if (record) out.records[k] = record
    const calendar = fixed(k) && card(k, object(v.calendar) && v.calendar[k])
    if (calendar) out.calendar[k] = calendar
  }
  return out
}

function better(a: RecordCard | undefined, b: RecordCard) {
  return (
    !a ||
    a.cleared < b.cleared ||
    (a.cleared === b.cleared && (a.score < b.score || (a.score === b.score && a.ticks > b.ticks)))
  )
}

export function mergeFleet(local: FleetSave, other: FleetSave) {
  const next = structuredClone(local)
  const grant = Math.max(local.grant ?? 0, other.grant ?? 0)
  if (grant) next.grant = grant
  for (const id of sites) next.sites[id] = Math.max(next.sites[id], other.sites[id])
  for (const id of Object.keys(other.steps)) next.steps[id] = Math.max(next.steps[id] ?? 0, other.steps[id])
  next.found = [...new Set([...next.found, ...other.found])]
  next.claimed = [...new Set([...next.claimed, ...other.claimed])]
  if (next.claimed.includes(next.tracked)) next.tracked = ''
  for (const kind of kinds) {
    const best = other.records[kind],
      round = other.calendar[kind],
      pending = other.trips[kind]
    if (best && better(next.records[kind], best)) next.records[kind] = { ...best }
    const old = next.calendar[kind]
    if (round && (!old || old.period < round.period || (old.period === round.period && better(old, round))))
      next.calendar[kind] = { ...round }
    const own = next.trips[kind]
    if (pending && (!own || own.period < pending.period)) next.trips[kind] = structuredClone(pending)
  }
  return next
}

export function resources(save: FleetSave, profile: Profile, b: BaySave) {
  return {
    classic: Math.floor(totals(profile).stars / 3),
    voyage: b.visited.length - 1 + b.crew.length * 2 + b.chests.length,
    infinite: kinds.reduce((n, k) => n + Math.min(12, save.records[k]?.cleared ?? 0), 0),
    requests: save.claimed.reduce((n, id) => n + requestById(id)!.wood, 0),
    grant: save.grant ?? 0,
    spent: sites.reduce((n, id) => n + cost.slice(0, save.sites[id]).reduce((a, b) => a + b, 0), 0),
  }
}
export function balance(x: ReturnType<typeof resources>) {
  return 3 + x.classic + x.voyage + x.infinite + x.requests + x.grant - x.spent
}

export class Fleet {
  readonly save: FleetSave
  readonly bay: BaySave
  private readonly profile: Profile
  private readonly storage?: Store
  temporary = false
  constructor(profile: Profile, bay: BaySave, storage?: Store) {
    this.profile = profile
    this.bay = bay
    this.storage = storage
    this.temporary = !storage
    let raw = null
    try {
      raw = storage?.getItem(FLEET_KEY) ?? null
    } catch {
      this.temporary = true
    }
    this.save = readFleet(raw)
    this.arrived()
  }
  private persist() {
    try {
      this.storage?.setItem(FLEET_KEY, JSON.stringify(this.save))
    } catch {
      this.temporary = true
    }
  }
  get rank() {
    return sites.reduce((n, id) => n + this.save.sites[id], 0)
  }
  // Materials are derived from permanent milestones, not repeated counters.
  // They are retroactive for existing players and idempotent on import.
  get sources() {
    return resources(this.save, this.profile, this.bay)
  }
  get wood() {
    return Math.max(0, balance(this.sources))
  }
  get objective() {
    return this.save.pin || this.save.rescue || this.marker?.room
  }
  guideRescue(room: string) {
    if (!requests.some((q) => q.owner === room) || this.bay.crew.includes(room)) return false
    this.save.rescue = room
    this.save.pin = ''
    this.persist()
    return true
  }
  arrived() {
    if (this.save.rescue && this.bay.crew.includes(this.save.rescue)) {
      delete this.save.rescue
      this.persist()
    }
  }
  get tracked() {
    return requestById(this.save.tracked)
  }
  jobFor(owner: string) {
    const open = requests.filter((q) => q.owner === owner && !this.save.claimed.includes(q.id) && this.ready(q))
    return open.find((q) => this.progress(q).done) ?? open.find((q) => q === this.tracked) ?? open[0]
  }
  get marker() {
    const q = this.tracked
    return q?.stops?.[this.save.steps[q.id] ?? 0]
  }
  build(site: Site) {
    const n = this.save.sites[site]
    if (n >= 2 || this.wood < cost[n]) return false
    if (
      n === 1 &&
      (!this.bay.crew.includes(buildings[site].owner) || !this.save.claimed.includes(upgradeQuest(site).id))
    )
      return false
    this.save.sites[site]++
    this.persist()
    return true
  }
  weather(weather: Climate) {
    const rank = this.save.sites.weather
    if (!rank || !Object.hasOwn(climates, weather) || (weather === 'wind' && rank < 2)) return false
    this.save.weather = weather
    this.persist()
    return true
  }
  pin(id: string) {
    if (!this.save.sites.chart || (id && !byId.has(id))) return false
    this.save.pin = id
    delete this.save.rescue
    this.persist()
    return true
  }
  ready(q: Request) {
    return !q.owner || this.bay.crew.includes(q.owner)
  }
  progress(q: Request) {
    const need = q.stops?.length ?? q.count!
    let current = this.save.steps[q.id] ?? 0
    switch (q.target) {
      case 'classic':
        current = totals(this.profile).stars
        break
      case 'crew':
        current = this.bay.crew.length
        break
      case 'chests':
        current = this.bay.chests.length
        break
      case 'any':
        current = Math.max(...kinds.map((k) => this.save.records[k]?.cleared ?? 0))
        break
      default:
        if (q.target) current = this.save.records[q.target]?.cleared ?? 0
    }
    const paid = this.save.claimed.includes(q.id)
    return {
      need,
      current: paid ? need : Math.min(need, current),
      paid,
      ready: this.ready(q),
      done: current >= need || paid,
    }
  }
  track(id: string) {
    const q = requestById(id)
    if (id && (!q || !this.ready(q) || this.save.claimed.includes(id))) return false
    this.save.tracked = id
    delete this.save.rescue
    if (id) this.save.pin = ''
    this.persist()
    return true
  }
  at(room: string, x: number, y: number, grounded: boolean) {
    const m = this.marker
    return !!(m && m.room === room && grounded && Math.abs(x - m.x) <= 15 && m.y === y)
  }
  visit(room: string, x: number, y: number, grounded: boolean) {
    const q = this.tracked
    if (!q || !this.ready(q) || !this.at(room, x, y, grounded)) return false
    this.save.steps[q.id] = (this.save.steps[q.id] ?? 0) + 1
    this.persist()
    return true
  }
  claim(id: string) {
    const q = requestById(id)
    if (!q || !this.ready(q) || this.save.claimed.includes(id) || !this.progress(q).done) return false
    this.save.claimed.push(id)
    if (this.save.tracked === id) this.save.tracked = ''
    this.persist()
    return true
  }
  pending(kind: Kind, now: number) {
    const t = this.save.trips[kind]
    return t && t.period === period(kind, now) ? t : undefined
  }
  best(kind: Kind, now: number) {
    if (!fixed(kind)) return this.save.records[kind]
    const c = this.save.calendar[kind]
    return c?.period === period(kind, now) ? c : undefined
  }
  store(t: Trip) {
    for (const k of itemIds) if (t.bag[k] && !this.save.found.includes(k)) this.save.found.push(k)
    const { kind } = t
    if (t.phase === 'won' || t.phase === 'lost') delete this.save.trips[kind]
    else this.save.trips[kind] = t
    if (t.cleared) {
      const record = card(kind, t)!
      if (better(this.save.records[kind], record)) this.save.records[kind] = record
      const old = this.save.calendar[kind]
      if (fixed(kind) && (!old || old.period < t.period || (old.period === t.period && better(old, record))))
        this.save.calendar[kind] = record
    }
    this.persist()
  }
  abandon(kind: Kind) {
    delete this.save.trips[kind]
    this.persist()
  }
}
