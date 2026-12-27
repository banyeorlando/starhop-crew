import { TravelMap } from '../courses/travelSections.ts'
import { at, ground, island, type CourseEntry } from '../schema.ts'
import { shuffled, stream } from './route.ts'
import { foothills, crossings, peaks, type Flight } from './skylineParts.ts'

// The highest band sets a cap for unbounded floor numbers.
const bands = [
  { from: 32, easy: 0, mid: 2, hard: 5 },
  { from: 22, easy: 0, mid: 3, hard: 3 },
  { from: 16, easy: 1, mid: 2, hard: 2 },
  { from: 12, easy: 1, mid: 2, hard: 1 },
  { from: 8, easy: 2, mid: 2, hard: 0 },
  { from: 4, easy: 2, mid: 1, hard: 0 },
  { from: 1, easy: 3, mid: 0, hard: 0 },
]
const districts = ['晨露', '蜜橙', '暮樱', '炎砂', '云海', '蓝湾', '霜月', '星夜']
const fruits = ['apple', 'orange', 'cherries', 'pineapple', 'strawberry', 'kiwi', 'bananas', 'melon'] as const

// Each leg has its own clock, so its replay sees the same safe interval
// whether the leg is first or follows a long detour for keys.
function timed(flight: Flight, symbols: number) {
  const offset = (phase: number, cycle: number) => (phase + cycle - ((symbols / 15) % cycle)) % cycle
  return {
    ...flight,
    gates: flight.gates?.map((g) => ({ ...g, phase: offset(g.phase, 2.8) })),
    hazards: flight.hazards?.map((h) => (h.kind === 'fire' ? { ...h, phase: offset(h.phase, 2.5) } : h)),
  }
}

function mirror(route: string) {
  return route.replace(/[rRlL<>]/g, (key) => 'lLrR><'['rRlL<>'.indexOf(key)])
}

export function skyline(seed: number, floor: number): CourseEntry {
  const draw = stream(seed, floor, 31)
  const theme = draw(districts.length)
  const fruit = fruits[draw(fruits.length)]
  const { easy, mid, hard } = bands.find((b) => floor >= b.from) ?? bands[bands.length - 1]
  const flights = [
    ...shuffled(foothills, draw).slice(0, easy),
    ...shuffled(crossings, draw).slice(0, mid),
    ...shuffled(peaks, draw).slice(0, hard),
  ]
  const last = flights[flights.length - 1]
  const map = new TravelMap()
  let y = 14
  let right = !!draw(2)
  const side = (distance: number) => at(right ? 24 - distance : distance, y)
  const start = side(1.5)
  map.add({ platforms: [ground(0, 14, 24)], fruitSpots: [] }, 0, 0)
  // Touch the wall, then release the controls to remove residual velocity.
  // Each segment is recorded from this same pose, including mirrored runs.
  let route = right ? 'rrii' : 'llii'
  let flag
  for (const [index, flight] of flights.entries()) {
    map.add(timed(flight, route.length), 0, y, right)
    route += right ? mirror(flight.route) : flight.route
    y -= flight.rise
    if (!flight.back) right = !right
    map.add({ platforms: [island(0, 0, 5)], fruitSpots: [] }, 0, y, right)
    if (index + 1 === Math.ceil(flights.length / 2)) flag = side(1.25)
    if (index < flights.length - 1) route += right ? 'rrrrrii' : 'lllllii'
  }
  const terrain = map.finish(0)
  // Both the trophy and the narrower key door first touch the player 40px from the wall.
  const goal = side(terrain.tokens.length ? 1.625 : 1.25)
  return {
    route,
    level: {
      ...terrain,
      mode: 'tower',
      name: districts[theme] + last.title,
      theme,
      fruit,
      width: 384,
      start,
      goal,
      flag,
      tip: (terrain.tokens.length ? '收齐 ' + terrain.tokens.length + ' 枚钥匙 · ' : '') + last.hint,
    },
  }
}
