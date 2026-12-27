import { type CourseEntry, type Level, type Point, at, ground } from '../schema.ts'
import { type Circuit, type Plate, SKY, SUN, ROSE, puzzleRules } from './puzzleRules.ts'
import { puzzleRoutes } from './puzzleRoutes.ts'

type MapSpec = Omit<Level, 'mode' | 'rules' | 'duration' | 'width' | 'enemies' | 'hazards' | 'springs'> &
  Partial<Pick<Level, 'enemies' | 'springs' | 'hazards'>> & { circuit: Circuit }

function room(mode: 'keys' | 'runes', spec: MapSpec): CourseEntry {
  const { circuit, ...map } = spec
  const level: Level = {
    mode,
    width: 24 * 16,
    duration: 0,
    enemies: [],
    hazards: [],
    springs: [],
    ...map,
    platforms: [ground(0, 14, 24), ...map.platforms],
    rules: puzzleRules(circuit),
  }
  return { level, route: puzzleRoutes[level.name] }
}
export const keyRoom = (spec: MapSpec) => room('keys', spec)
export const runeRoom = (spec: MapSpec) => room('runes', spec)
export const pad = (x: number, y: number, mask: number, seconds?: number): Plate => ({
  ...at(x, y),
  mask,
  seconds,
})
export const gate = (x: number, mask = 0) => ({ x: x * 16, mask })
export const tunnel = (x1: number, y1: number, x2: number, y2: number): [Point, Point] => [at(x1, y1), at(x2, y2)]
export const all = SKY | SUN | ROSE
