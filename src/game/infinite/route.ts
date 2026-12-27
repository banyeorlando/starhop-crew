import { byMode, modes, type Mode } from '../levels.ts'
import type { Pact } from './encounter.ts'
import type { Inventory } from './relics.ts'

export const styles = {
  rogue: { name: '随机远航', floors: 12, desc: '岔路自由选，每四站迎战首领', tint: '#ffda68' },
  daily: { name: '每日挑战', floors: 5, desc: '同一天，同一条五站航线', tint: '#86eee2' },
  weekly: { name: '每周挑战', floors: 10, desc: '十站长途，中途和终点迎战首领', tint: '#f0b1ff' },
  tower: { name: '无尽高塔', floors: Infinity, desc: '手工关与随机楼层交替攀升', tint: '#9fdaff' },
  rush: { name: '首领连战', floors: 6, desc: '六场对决，共用生命与装备', tint: '#ff9895' },
}
export type Kind = keyof typeof styles
export const kinds = Object.keys(styles) as Kind[]
export const kindLabel = (k: Kind) => (k === 'tower' ? '层' : k === 'rush' ? '场' : '站')
export const styleOf = (kind: Kind) => styles[kind]
export const totalFloors = (kind: Kind) => styles[kind].floors
export const fixed = (kind: Kind) => kind === 'daily' || kind === 'weekly'
export type Phase = 'draft' | 'encounter' | 'route' | 'battle' | 'prize' | 'won' | 'lost'
export interface Trip {
  kind: Kind
  seed: number
  period: string
  phase: Phase
  cleared: number
  hearts: number
  sand: number
  score: number
  fruit: number
  nectar: number
  hits: number
  bosses: number
  ticks: number
  bag: Inventory
  pact?: Pact
  roll: number
  fork: number
  // The just-completed room is shown on the reward page, including after reload.
  last?: Result
}
export type RoomId = number | 'skyline'
export interface Result {
  bonus?: Pact
  index: RoomId
  sand: number
  score: number
  fruit: number
  hits: number
  ticks: number
}
export type Bounty = 'supply' | 'elite' | 'orchard' | 'speed' | 'guard'
export interface Passage {
  index: RoomId
  bounty: Bounty
}

const day = 86400000
export function period(kind: Kind, now: number) {
  if (!fixed(kind)) return ''
  const local = new Date(now + day / 3)
  if (kind === 'weekly') local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7))
  return local.toISOString().slice(0, 10)
}
export function periodSeed(kind: Kind, date: string) {
  return Number(date.replaceAll('-', '')) * 2 + Number(kind === 'weekly')
}
export function newTrip(kind: Kind, now: number, seed: number, dock: number): Trip {
  const date = period(kind, now)
  return {
    kind,
    period: date,
    seed: date ? periodSeed(kind, date) : seed >>> 0,
    phase: 'draft',
    cleared: 0,
    hearts: 3,
    sand: fixed(kind) ? 0 : dock * 8,
    score: 0,
    fruit: 0,
    nectar: 0,
    hits: 0,
    bosses: 0,
    ticks: 0,
    bag: {},
    roll: 0,
    fork: 0,
  }
}

// Each decision has its own stream. Rerolling gear or viewing the chart never changes future rooms.
export function stream(seed: number, row: number, column: number) {
  let s = (Math.imul(seed, 0x9e3779b1) + Math.imul(row + 1, 0x85ebca77) + Math.imul(column + 1, 0x7feb352d)) >>> 0
  return (bound: number) => {
    s = (s + 0x6d2b79f5) >>> 0
    let n = Math.imul(s ^ (s >>> 15), s | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * bound)
  }
}
export function shuffled<T>(items: readonly T[], draw: (bound: number) => number) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const n = draw(i + 1)
    ;[out[i], out[n]] = [out[n], out[i]]
  }
  return out
}

const roads = modes.filter((m) => m !== 'boss')
function choices(kind: Kind, floor: number, draw: (bound: number) => number): Mode[] {
  if (
    kind === 'rush' ||
    floor === totalFloors(kind) ||
    (kind === 'weekly' && floor === 5) ||
    (kind === 'rogue' && floor % 4 === 0)
  )
    return ['boss']
  const available = floor === 1 ? (['trail', 'keys', 'arena'] as Mode[]) : roads
  return shuffled(available, draw).slice(0, kind === 'rogue' ? 2 : 1)
}

// Above the introductory climb use shuffled blocks of advanced towers. Neighboring
// blocks draw from disjoint pools so even an arbitrarily long climb never repeats a floor.
function tower(seed: number, n: number) {
  const list = byMode.tower
  const start = n < 12 ? (n < 6 ? 0 : 6) : 12 + (Math.floor((n - 12) / 12) % 2) * 12
  const count = n < 12 ? 6 : 12
  const block = Math.floor(n / count)
  const deck = shuffled(list.slice(start, start + count), stream(seed, block, 5))
  return deck[n % count]
}

const bounties: Bounty[] = ['supply', 'orchard', 'speed', 'guard']
export function passages(trip: Trip, at = trip.cleared): Passage[] {
  const { kind, seed } = trip
  if (kind === 'tower')
    return [
      {
        index: at % 2 ? 'skyline' : tower(seed, at / 2),
        bounty: at % 5 === 4 ? 'elite' : bounties[stream(seed, at, 2)(bounties.length)],
      },
    ]
  const length = totalFloors(kind)
  if (at >= length) return []
  const used = new Set<number>()
  let out: Passage[] = []
  for (let n = 0; n <= at; n++) {
    const draw = stream(seed, n, 1)
    const pool = choices(kind, n + 1, draw)
    out = pool.map((mode, branch) => {
      const list = byMode[mode]
      const t = n / (length - 1)
      const risky = branch === 1 && n % 3 === 1
      const base = Math.floor((list.length - 6) * t)
      const lo = risky ? Math.min(list.length - 6, base + 10) : base
      const count = n === 0 ? 5 : Math.min(10, list.length - lo)
      const cards = list.slice(lo, lo + count).filter((i) => !used.has(i))
      const index = cards[draw(cards.length)]
      used.add(index)
      const bounty: Bounty = mode === 'boss' || risky ? 'elite' : bounties[draw(bounties.length)]
      return { index, bounty }
    })
  }
  return out
}

export function itinerary(trip: Trip) {
  return Array.from({ length: Math.min(6, totalFloors(trip.kind) - trip.cleared) }, (_, i) =>
    passages(trip, trip.cleared + i),
  )
}
