import type { Run } from './run.ts'
import type { EnemyKind, Spawn } from './enemies.ts'

export const modeNames = {
  trail: '横越',
  keys: '密室',
  arena: '清场',
  tower: '攀塔',
  runes: '解谜',
  survive: '生存',
  boss: '首领',
} as const
export type Mode = keyof typeof modeNames
export const regions = ['青风谷', '蜜橙林', '暮樱群岛', '星火遗迹', '云顶花园', '潮汐海湾', '极光雪原', '雷暴星环']

export interface Point {
  x: number
  y: number
}
export interface Platform extends Point {
  kind: 'ground' | 'island' | 'lift' | 'crumble'
  width: number
  travel?: number
}
export type Hazard =
  | (Point & { kind: 'spikes'; width: number })
  | (Point & { kind: 'saw'; travel: number })
  | (Point & { kind: 'fire'; phase: number })

// Challenge rules can override only their own level. All state lives on Run.
export interface Rules {
  prepare?: (run: Run) => void
  beforeMove?: (run: Run) => void
  contact?: (run: Run, previousFeet: number) => boolean
  canReach?: (run: Run, point: Point) => boolean
  allowToken?: (run: Run, index: number) => boolean
  onToken?: (run: Run, index: number) => void
  exitOpen?: (run: Run) => boolean
  mission?: (run: Run) => [string, number]
}
export interface CourseEntry {
  level: Level
  route: string
  legacy?: number
}
export interface Level {
  rules?: Rules
  noMeteor?: boolean
  mode: Mode
  name: string
  tip: string
  enemies: Spawn[]
  tokens: Point[]
  duration: number
  theme: number
  fruit: 'apple' | 'orange' | 'cherries' | 'pineapple' | 'strawberry' | 'kiwi' | 'bananas' | 'melon'
  width: number
  start: Point
  flag?: Point
  goal: Point
  platforms: Platform[]
  fruitSpots: Point[]
  hazards: Hazard[]
  springs: Point[]
}

// Design coordinates are in 16px tiles. A platform starts at its top left.
export const at = (x: number, y: number): Point => ({ x: x * 16, y: y * 16 })
export const spots = (...pairs: [number, number][]) => pairs.map(([x, y]) => at(x, y))
export const ground = (x: number, y: number, w: number): Platform => ({
  kind: 'ground',
  ...at(x, y),
  width: w * 16,
})
export const island = (x: number, y: number, w: number): Platform => ({
  kind: 'island',
  ...at(x, y),
  width: w * 16,
})
export const lift = (x: number, y: number, distance: number): Platform => ({
  kind: 'lift',
  ...at(x - 1, y),
  width: 64,
  travel: distance * 16,
})
export const crumble = (x: number, y: number): Platform => ({ kind: 'crumble', ...at(x, y), width: 32 })
export const spikes = (x: number, y: number, w: number): Hazard => ({ kind: 'spikes', ...at(x, y), width: w * 16 })
export const saw = (x: number, y: number, travel = 0): Hazard => ({
  kind: 'saw',
  ...at(x, y),
  travel: travel * 16,
})
export const fire = (x: number, y: number, phase: number): Hazard => ({ kind: 'fire', ...at(x, y), phase })

export const foe = (kind: EnemyKind, x: number, y: number, range = 0, phase = 0): Spawn => ({
  kind,
  ...at(x, y),
  range: range * 16,
  phase,
})
