import type { Level, Point } from '../schema.ts'
import type { Controls, Run } from '../run.ts'
import type { Crew, Team } from '../crew.ts'

export type Biome = 'port' | 'cliff' | 'cave' | 'wreck' | 'storm'
export type Weather = 'clear' | 'rain' | 'wind' | 'mist'
export type BayFlag = 'lamp' | 'drained' | 'engine' | 'lift' | 'bridge' | 'won'
export type BayLock = BayFlag | 'echo' | 'clear' | 'ready' | 'sequence'

export interface BayDoor extends Point {
  to: string
  lock?: BayLock
}

export type BayItemKind =
  | 'crew'
  | 'chest'
  | 'lamp'
  | 'drained'
  | 'engine'
  | 'lift'
  | 'bridge'
  | 'bell'
  | 'pad'
  | 'echo'
  | 'switch'
  | 'anchor'
  | 'electric'
  | 'rock'
  | 'note'

// Coordinates use feet at the centre of the base, except for the hanging anchor (centre).
// Electric and rock are solid barriers centred over x, 16 and 32 px wide respectively.
export interface BayItem extends Point {
  kind: BayItemKind
  label: string
  lock?: BayLock
  height?: number
  order?: number
}

export interface BayRoom {
  id: string
  name: string
  col: number
  row: number
  biome: Biome
  weather: Weather
  level: Level
  doors: BayDoor[]
  items: BayItem[]
  tip: string
}

export interface BaySave {
  room: string
  visited: string[]
  crew: string[]
  chests: string[]
  fruits: Record<string, number[]>
  solved: string[]
  broken: string[]
  stormMedal: 0 | 1 | 2
  flags: Record<BayFlag, boolean>
}

export interface BayFrame {
  crew?: Crew
  interact?: boolean
  echo?: Point & { grounded: boolean }
  dash?: boolean
  slam?: boolean
  move?: (run: Run, input: Controls) => void
}

export interface TrialGoal extends Point {
  kind: 'hook' | 'launch' | 'glide' | 'dash' | 'smash' | 'echo'
  direction?: -1 | 1
  label: string
  hint: string
}

export interface BayTrial {
  id: string
  name: string
  room: BayRoom
  team: Team
  reward: string
  color: string
  gold: number
  goals: TrialGoal[]
  route: string
}

// Damage rectangles use top left x,y. Warnings are always harmless.
export interface BayThreat extends Point {
  kind: 'jet' | 'bolt' | 'wave'
  direction?: number
  width: number
  height: number
  warning: boolean
}

export interface Whale extends Point {
  bell: number
  open: boolean
  phase: number
  hp: number
  facing: -1 | 1
  hit: boolean
  attack: boolean
}
