import { classicEntry } from '../classic.ts'
import {
  type CourseEntry,
  type Level,
  type Rules,
  at,
  spots,
  ground,
  island,
  lift,
  spikes,
  saw,
  fire,
  foe,
} from '../schema.ts'
import type { Spawn } from '../enemies.ts'
import type { Run } from '../run.ts'
import { marathon } from './arenaMarathon.ts'
import { arenaRoutes } from './arenaRoutes.ts'

interface Round {
  group: Spawn[]
  /** A marked squad must be attacked in order. Twin enemies must fall within the specified interval. */
  marked?: boolean
  pair?: number
  /** A moving marker passes to the next survivor either on a stomp or at the deadline. */
  turn?: number
}

export interface Ring extends Pick<Level, 'name' | 'theme' | 'tip' | 'fruit' | 'fruitSpots' | 'platforms'> {
  rounds: Round[]
  springs?: Level['springs']
  hazards?: Level['hazards']
  pulse?: number
  goal?: Level['goal']
}

export function pulseAt(time: number, period: number) {
  const turn = Math.floor(time / period)
  const phase = time - turn * period
  const y = [210, 147, 184, 119][turn % 4]
  const left = [0, 80, 0, 0][turn % 4]
  const right = [304, 384, 384, 384][turn % 4]
  return {
    y,
    left,
    right,
    warning: phase >= period - 1.12 && phase < period - 0.35,
    active: phase >= period - 0.35,
  }
}

function nextSurvivor(r: Run, current: number) {
  const { first, last } = r.custom
  let next = current
  for (let i = 1; i < last - first; i++) {
    next = next + 1 < last ? next + 1 : first
    if (r.enemies[next].hp) return next
  }
  return current
}

function movingTarget(r: Run, first: number, seconds: number) {
  const s = r.custom
  if (first >= s.last) {
    s.turnAt = 0
    s.turnNext = -1
    return -1
  }
  let target = s.marked
  if (!s.turnAt) {
    target = first
    s.turnAt = s.enterAt + seconds
    s.turnPeriod = seconds
  } else if (!r.enemies[s.marked].hp || r.elapsed >= s.turnAt) {
    target = nextSurvivor(r, s.marked)
    s.turnAt = r.elapsed + seconds
  }
  const next = nextSurvivor(r, target)
  s.turnNext = next === target ? -1 : next
  if (s.turnNext < 0) s.turnAt = 0
  return target
}

function roundsFor(ring: Ring): Rules {
  const rounds = ring.rounds
  const offsets = rounds.map((_, wave) => rounds.slice(0, wave).reduce((n, g) => n + g.group.length, 0))
  return {
    prepare(r) {
      r.custom.first = 0
      r.custom.wave = 0
      r.custom.enterAt = 0
      r.custom.last = rounds[0].group.length
      r.custom.marked = rounds[0].marked || rounds[0].turn ? 0 : -1
      if (rounds[0].turn) movingTarget(r, 0, rounds[0].turn)
      r.enemies.forEach((enemy, i) => {
        if (i >= r.custom.last) enemy.intangible = true
        if (r.custom.marked === 0 && i > 0 && i < r.custom.last) enemy.guarded = true
      })
    },
    beforeMove(r) {
      const state = r.custom
      state.wave ??= 0
      state.enterAt ??= 0
      let wave = state.wave
      const start = offsets[wave]
      let current = rounds[wave]
      const end = start + current.group.length
      let first = start
      while (first < end && !r.enemies[first].hp) first++
      if (first === end && wave + 1 < rounds.length) {
        state.wave = ++wave
        state.enterAt = r.elapsed + 1.15
        state.reviveAt = 0
        if (state.turnAt) {
          state.turnAt = 0
          state.turnNext = -1
        }
        current = rounds[wave]
        first = offsets[wave]
      }
      if (current.pair && first < end && (r.enemies[start].hp === 0 || r.enemies[start + 1].hp === 0)) {
        if (!state.reviveAt) state.reviveAt = r.elapsed + current.pair
        if (state.reviveAt <= r.elapsed) {
          const revived = r.enemies[start].hp === 0 ? r.enemies[start] : r.enemies[start + 1]
          revived.hp = 1
          revived.stunnedUntil = -1
          revived.update(r.elapsed)
          state.reviveAt = 0
          state.enterAt = r.elapsed + 0.65
        }
      } else state.reviveAt = 0
      state.first = offsets[wave]
      state.last = state.first + current.group.length
      state.marked = current.turn ? movingTarget(r, first, current.turn) : current.marked ? first : -1
      state.pulse = ring.pulse ?? 0
      for (const [i, enemy] of r.enemies.entries()) {
        if (i >= state.last || state.enterAt > r.elapsed) enemy.intangible = true
        if (state.marked >= 0 && i >= first && i < state.last && i !== state.marked) enemy.guarded = true
      }
    },
    contact(r) {
      if (!ring.pulse || r.exitOpen) return false
      const beam = pulseAt(r.elapsed, ring.pulse)
      return beam.active && Math.abs(r.y - 10 - beam.y) < 11 && r.x > beam.left - 4 && r.x < beam.right + 4
    },
    mission(r: Run) {
      const progress = r.enemies.filter((e) => !e.hp).length / r.enemies.length
      if (r.custom.enterAt > r.elapsed) return ['增援即将入场', progress]
      if (r.custom.reviveAt > r.elapsed)
        return ['连击 ' + (r.custom.reviveAt - r.elapsed).toFixed(1) + ' 秒', progress]
      if (r.custom.turnAt > r.elapsed)
        return ['轮换 ' + (r.custom.turnAt - r.elapsed).toFixed(1) + ' 秒', progress]
      const round = rounds[r.custom.wave ?? 0]
      const task = round.marked || round.turn ? '追击金标' : round.pair ? '双星连击' : '清场'
      return [task + ' ' + ((r.custom.wave ?? 0) + 1) + '/' + rounds.length, progress]
    },
  }
}

const floor = () => ground(0, 14, 24)
const sides = () => [island(1, 10, 6), island(17, 10, 6)]
const spurs = () => [island(4, 6, 5), island(15, 6, 5)]

const rings: Ring[] = [
  {
    name: '飞奔牧场',
    theme: 1,
    tip: '猪群来回冲刺，跳起踩住它们',
    fruit: 'orange',
    platforms: [floor(), island(2, 11, 7), island(14, 10, 8), island(7, 6, 9)],
    rounds: [
      {
        group: [
          foe('pig', 5, 14, 3),
          foe('chicken', 5, 11, 2),
          foe('bunny', 18, 10, 2),
          foe('duck', 18, 14, 2.8),
          foe('pig', 11, 6, 3),
        ],
      },
    ],
    fruitSpots: spots([2, 12.5], [4, 9], [8, 8], [10, 4], [14, 4], [18, 7], [21, 8], [22, 12]),
  },
  {
    name: '空中蜂巢',
    theme: 5,
    tip: '从弹簧跃起，避开蜂针再落到敌人头顶',
    fruit: 'cherries',
    platforms: [floor(), ...sides(), island(10, 7, 4)],
    springs: spots([2, 14], [22, 14]),
    rounds: [
      {
        group: [
          foe('radish', 5, 10, 1.5),
          foe('bird', 8, 6, 3),
          foe('bee', 17, 5.7),
          foe('bat', 19, 10.5, 3),
          foe('snail', 7, 14, 2.5),
        ],
      },
    ],
    fruitSpots: spots([4, 12.5], [2, 7], [7, 4], [10, 5.5], [14, 5.5], [18, 4], [22, 7], [19, 12], [16, 10]),
  },
  {
    name: '潮汐增援',
    theme: 5,
    tip: '两波增援，闪光处会出现下一批敌人',
    fruit: 'kiwi',
    platforms: [floor(), island(2, 11, 5), island(17, 11, 5), lift(8, 8, 6), island(1, 5, 5), island(18, 5, 5)],
    rounds: [
      { group: [foe('mushroom', 4, 11, 1.1), foe('bird', 14, 6, 4), foe('bunny', 20, 11, 1.3)] },
      { group: [foe('bat', 17, 8, 4), foe('pig', 5, 14, 3), foe('chicken', 4, 5, 1.1)] },
    ],
    fruitSpots: spots([3, 12], [5, 9], [3, 3.75], [8, 5], [12, 6.5], [16, 5], [21, 3.75], [19, 9], [21, 12]),
  },
  {
    name: '金标追猎',
    theme: 2,
    tip: '只踩金标下的敌人，紫色护盾碰不得',
    fruit: 'melon',
    platforms: [floor(), ...sides(), ...spurs(), island(10, 8, 4)],
    rounds: [
      {
        marked: true,
        group: [
          foe('chicken', 19.5, 10, 1.8),
          foe('snail', 6, 6, 1.1),
          foe('pig', 7, 14, 2.25),
          foe('radish', 17.5, 6, 1),
          foe('bat', 10, 8, 3.2),
        ],
      },
    ],
    fruitSpots: spots([2, 12], [4, 7.5], [7, 4.5], [11, 6.25], [13, 6.25], [17, 4.5], [20, 7.5], [22, 12]),
  },
  {
    name: '切线哨塔',
    theme: 6,
    tip: '红线亮起后跳开，短暂躲到光束尽头',
    fruit: 'strawberry',
    platforms: [floor(), island(3, 10, 6), island(15, 10, 6), island(8, 6, 8)],
    rounds: [
      { group: [foe('duck', 6, 10, 1.5), foe('pig', 18, 14, 2.5), foe('trunk', 14, 6)] },
      { group: [foe('rock', 10, 6, 1), foe('bunny', 4, 14, 1.8), foe('bee', 20, 6), foe('mushroom', 17, 10, 1)] },
    ],
    pulse: 4.2,
    hazards: [spikes(7, 14, 2)],
    fruitSpots: spots([2, 12], [4, 8.5], [8, 6], [10, 4], [14, 4], [18, 6], [20, 8.5], [22, 12], [13, 11]),
  },
  {
    name: '双星共振',
    theme: 2,
    tip: '每对怪物要在 4 秒内相继踩掉，否则复活',
    fruit: 'bananas',
    platforms: [floor(), ...sides(), island(6, 7, 4), island(14, 7, 4)],
    rounds: [
      { pair: 4, group: [foe('mushroom', 4, 10, 1.3), foe('mushroom', 20, 10, 1.3)] },
      { pair: 4, group: [foe('chicken', 6, 14, 2), foe('bird', 16, 6, 3)] },
      { pair: 4, group: [foe('bunny', 8, 7, 1), foe('pig', 18, 14, 3)] },
    ],
    hazards: [fire(15, 14, 0.7)],
    fruitSpots: spots([2, 12], [5, 8], [7, 5.5], [11, 6], [13, 6], [17, 5.5], [20, 8], [22, 12], [18, 12]),
  },
  {
    name: '冰河合围',
    theme: 6,
    tip: '踏上横移板，跨过锯片追击金标',
    fruit: 'apple',
    platforms: [floor(), island(1, 10, 4), lift(8, 10, 5), island(19, 10, 4), island(5, 6, 6), island(13, 6, 6)],
    rounds: [
      { marked: true, group: [foe('rock', 3, 10, 0.6), foe('slime', 16, 6, 1.5), foe('duck', 18, 14, 1.8)] },
      {
        marked: true,
        group: [foe('bird', 10, 6, 3), foe('trunk', 21, 10), foe('rino', 6, 14, 2.9), foe('plant', 7, 6)],
      },
    ],
    hazards: [saw(12, 8.25, 2.6)],
    springs: spots([1.5, 14], [22.5, 14]),
    fruitSpots: spots(
      [4, 12],
      [2.5, 8.5],
      [5.5, 5],
      [9, 4.5],
      [15, 4.5],
      [19, 5],
      [21, 8.5],
      [20, 12],
      [12, 10.5],
    ),
  },
  {
    name: '熔心轮转',
    theme: 3,
    tip: '躲过火焰和扫射，最后按金标次序清场',
    fruit: 'pineapple',
    platforms: [floor(), ...sides(), island(4, 6, 5), island(15, 6, 5), island(10, 9, 4)],
    rounds: [
      { group: [foe('turtle', 4, 10), foe('pig', 18, 14, 2), foe('bat', 12, 6, 6)] },
      { group: [foe('chameleon', 18, 6), foe('rock', 19, 10, 1.75), foe('fatBird', 5, 14)] },
      { marked: true, group: [foe('chicken', 19, 10, 1.7), foe('duck', 7, 6, 0.8), foe('trunk', 20, 14)] },
    ],
    pulse: 3.85,
    hazards: [fire(8, 14, 1.7), fire(16, 14, 0.4)],
    fruitSpots: spots([2, 12.5], [3, 8], [7, 4.25], [10, 6], [14, 6], [17, 4.25], [21, 8], [22, 12.5], [12, 11.5]),
  },
  {
    name: '回声悬庭',
    theme: 7,
    tip: '三秒双杀，利用弹跳换边，注意红线',
    fruit: 'cherries',
    platforms: [floor(), ...sides(), island(5, 6, 4), island(15, 6, 4), lift(9, 10, 3)],
    springs: spots([2, 14], [22, 14]),
    hazards: [spikes(8, 14, 2), spikes(14, 14, 2)],
    pulse: 3.55,
    rounds: [
      { pair: 3, group: [foe('pig', 5, 14, 1.5), foe('bird', 16, 5, 3)] },
      { pair: 3, group: [foe('radish', 4, 10, 1.5), foe('chicken', 20, 10, 1.75)] },
      { pair: 3, group: [foe('slime', 17, 6, 0.7), foe('bat', 6, 7, 4)] },
      { pair: 3, group: [foe('bunny', 6, 6, 0.5), foe('rino', 19, 14, 1.8)] },
    ],
    fruitSpots: spots(
      [4, 12.5],
      [2, 8.5],
      [5, 4.5],
      [9, 4.5],
      [12, 7],
      [15, 4.5],
      [19, 4.5],
      [22, 8.5],
      [20, 12.5],
      [12, 11.5],
    ),
  },
  {
    name: '群星决斗场',
    theme: 7,
    tip: '四波连战，认准金标和双生倒计时',
    fruit: 'strawberry',
    platforms: [floor(), island(1, 11, 5), island(18, 11, 5), island(4, 7, 5), island(15, 7, 5), island(10, 9, 4)],
    springs: spots([1.6, 14], [22.4, 14]),
    hazards: [fire(7, 14, 0.35), fire(17, 14, 1.65), saw(12, 4.5, 2.5)],
    pulse: 3.05,
    rounds: [
      { group: [foe('bat', 6, 7, 3), foe('rino', 18, 14, 2.5), foe('plant', 18, 7)] },
      { marked: true, group: [foe('mushroom', 4, 11, 1), foe('bee', 19, 5.8), foe('chicken', 5, 14, 1.5)] },
      { pair: 2.8, group: [foe('rock', 7, 7, 0.65), foe('duck', 20, 11, 1)] },
      {
        marked: true,
        group: [foe('bird', 16, 6, 2.5), foe('pig', 5, 14, 1), foe('radish', 6, 7, 1.2), foe('trunk', 20, 11)],
      },
    ],
    fruitSpots: spots(
      [5, 12.5],
      [2, 8.25],
      [5, 5],
      [8, 5.5],
      [12, 7.5],
      [16, 5.5],
      [19, 5],
      [22, 8.25],
      [19, 12.5],
      [12, 11.5],
    ),
  },
]

function entry(ring: Ring): CourseEntry {
  const level: Level = {
    mode: 'arena',
    name: ring.name,
    tip: ring.tip,
    duration: 0,
    tokens: [],
    theme: ring.theme,
    fruit: ring.fruit,
    width: 384,
    start: at(12, 14),
    goal: ring.goal ?? at(12, 14),
    platforms: ring.platforms,
    fruitSpots: ring.fruitSpots,
    springs: ring.springs ?? [],
    hazards: ring.hazards ?? [],
    enemies: ring.rounds.flatMap((r) => r.group),
    rules: roundsFor(ring),
  }
  return { level, route: arenaRoutes[ring.name] ?? '' }
}
export const arenas: CourseEntry[] = [
  classicEntry(2),
  ...rings.slice(0, 4).map(entry),
  classicEntry(11),
  ...rings.slice(4).map(entry),
  ...marathon.map(entry),
]
