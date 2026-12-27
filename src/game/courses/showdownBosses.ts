import type { Enemy, EnemyKind, Spawn } from '../enemies.ts'
import { at, crumble, foe, ground, island, lift, spots, type Level } from '../schema.ts'
import { encounter, pulse } from './showdownPatterns.ts'

type Motion = (enemy: Enemy, t: number) => void
const wave = (t: number) => Math.sin(Math.PI * t)

// The red guard is tied to a move, not a random invulnerability interval.
// The final half second of each opening warns the player of the next attack.
function cycle(e: Enemy, t: number, period: number, attack: number) {
  const phase = t % period
  e.guarded = phase < attack
  e.warning = phase > period - 0.5
  return phase
}
const hopper: Motion = (e, t) => {
  const phase = cycle(e, t, 3.9, 1.8)
  const bounce = Math.min(1, phase / 1.8)
  e.x = e.spawn.x + e.spawn.range * wave(t / 3.9)
  e.y = e.spawn.y - 84 * wave(bounce)
  e.pose = 'run'
}

const stampede: Motion = (e, t) => {
  const phase = cycle(e, t, 3.65, 1.55)
  const dir = Math.floor(t / 3.65) % 2 === 0 ? 1 : -1
  const charge = Math.max(0, Math.min(1, (phase - 0.38) / 1.17))
  e.x = 192 + dir * 120 * (charge * 2 - 1)
  e.facing = dir
  e.pose = e.guarded ? 'run' : 'idle'
}

const swarm: Motion = (e, t) => {
  const phase = cycle(e, t, 3.6, 1.75)
  e.x = 192 - 110 * wave(t / 3.6)
  e.y = 161 + (e.guarded ? -68 * wave(phase / 1.75) : 11 * wave((phase - 1.75) / 1.85))
  e.pose = phase > 1.09 && phase < 1.54 ? 'attack' : 'idle'
  if (phase > 1.38 && phase < 2.12) {
    const x = 192 - 110 * wave((t - phase + 1.38) / 3.6)
    e.shot = { sheet: 'bee', size: 5, x, y: 118 + (phase - 1.38) * 150 }
  }
}

const slam: Motion = (e, t) => {
  const phase = cycle(e, t, 4.5, 2.1)
  e.warning = (phase > 1.04 && phase < 1.68) || phase > 4.05
  e.pose = phase < 1.68 || phase > 3.7 ? 'idle' : phase < 2.1 ? 'fall' : 'ground'
  const h = phase < 1.68 ? 1 : phase < 2.1 ? (2.1 - phase) / 0.42 : Math.max(0, (phase - 3.7) / 0.8)
  e.y = 224 - 117 * h
  e.x = 192 + wave(Math.min(1, phase / 1.68)) * 93
}

const shell: Motion = (e, t) => {
  cycle(e, t, 4, 2.35)
  e.x = 192 + 102 * wave(t / 2)
  e.pose = e.guarded ? 'spikes' : 'idle'
}

const sentry: Motion = (e, t) => {
  const phase = cycle(e, t, 4.4, 2.28)
  const dir = Math.floor(t / 4.4) % 2 === 0 ? 1 : -1
  e.x = 192 + 104 * dir * (Math.min(1, phase / 1.54) * 2 - 1)
  e.y = 160 - 61 * wave(Math.min(1, phase / 1.54))
  e.facing = -dir
  e.pose = phase < 1.54 ? 'run' : phase < 2.09 ? 'attack' : 'idle'
  if (phase > 1.87 && phase < 3.76) {
    e.shot = { sheet: 'trunk', size: 6, x: e.x - dir * (25 + (phase - 1.87) * 158), y: 138 }
  }
}

const specter: Motion = (e, t) => {
  const phase = cycle(e, t, 4.15, 2)
  e.intangible = phase < 0.94
  e.x = 192 + 111 * Math.cos((t * Math.PI) / 4.15)
  e.y = 140 - 51 * wave(phase / 2.075)
}

const wings: Motion = (e, t) => {
  const phase = cycle(e, t, 4.8, 2.2)
  e.x = e.spawn.x + e.spawn.range * wave(t / 2.4)
  e.y = 139 + (phase < 2.2 ? -50 * wave(phase / 2.2) : 58 * wave((phase - 2.2) / 2.6))
}

const colossus: Motion = (e, t) => {
  const phase = cycle(e, t, 4.25, 2.58)
  const dir = Math.floor(t / 4.25) % 2 === 0 ? 1 : -1
  const roll = Math.min(1, phase / 2.58)
  e.x = 192 + 95 * dir * (roll * 2 - 1)
  e.y = 224 - 82 * Math.abs(wave(roll * 2))
  e.pose = e.guarded ? 'run' : 'idle'
  e.facing = dir
}

const eclipse: Motion = (e, t) => {
  const phase = cycle(e, t, 4.5, 2.6)
  e.pose = e.guarded ? 'shield' : 'idle'
  e.x = 192 + 118 * wave(t / 4.5)
  e.y = 151 + (e.guarded ? -56 * wave(phase / 2.6) : 43 * wave((phase - 2.6) / 1.9))
}

const recovery: Partial<Record<EnemyKind, number>> = { bat: 2.6, rock: 1.68, skull: 1.91 }
function king(kind: EnemyKind, hp: number, scale: number, motion: Motion, x = 12, range = 0, phase = 0): Spawn {
  return {
    ...foe(kind, x, 14, range, phase),
    champion: {
      hp,
      scale,
      guardOnHit: recovery[kind],
      motion: (enemy, t) => {
        enemy.shot = undefined
        enemy.intangible = false
        enemy.pose = 'idle'
        motion(enemy, t)
      },
    },
  }
}
const room: Omit<Level, 'name' | 'tip' | 'theme' | 'platforms' | 'enemies' | 'fruitSpots' | 'fruit'> = {
  mode: 'boss',
  width: 384,
  start: at(3, 14),
  goal: at(12, 14),
  duration: 0,
  hazards: [],
  tokens: [],
  springs: [],
}
const floor = () => ground(0, 14, 24)

export const leaders: Level[] = [
  {
    ...room,
    name: '蘑菇巨伞',
    theme: 0,
    fruit: 'apple',
    tip: '等红盾消失再踩，残血时避开脚下冲击',
    platforms: [floor(), island(1, 10, 6), island(9, 7, 6), island(17, 10, 6)],
    fruitSpots: spots([4, 8.5], [8, 7], [11, 5.5], [13, 5.5], [16, 7], [20, 8.5], [18, 12.5], [6, 12.5]),
    enemies: [king('mushroom', 3, 1.92, hopper, 12, 4)],
    rules: encounter(pulse('quake', 3.9, 0.91, 18, true)),
  },
  {
    ...room,
    name: '铜角冲锋',
    theme: 1,
    fruit: 'orange',
    tip: '躲过冲撞，趁犀牛停下时踩它',
    start: at(12, 14),
    goal: at(12, 7),
    platforms: [floor(), island(2, 10, 5), island(17, 10, 5), island(9, 7, 6), crumble(11, 11)],
    fruitSpots: spots([5, 8.5], [8, 6.5], [10, 5.5], [14, 5.5], [16, 6.5], [19, 8.5], [16, 12.5], [8, 12.5]),
    enemies: [king('rino', 3, 1.55, stampede)],
    rules: encounter(pulse('strike', 3.65, 1.28, 23), pulse('barrage', 3.8, 0.3, 15, true)),
  },
  {
    ...room,
    name: '蜜潮女王',
    theme: 2,
    fruit: 'kiwi',
    tip: '避开蜂刺和追踪光柱，从侧台起跳',
    goal: at(12, 10),
    springs: spots([1.5, 14], [22.5, 14]),
    platforms: [floor(), island(3, 8, 5), island(9, 10, 6), island(16, 8, 5)],
    fruitSpots: spots([5, 6.5], [9, 5], [12, 8.5], [15, 5], [19, 6.5], [21, 12.5], [13, 12.5], [8, 12.5]),
    enemies: [king('bee', 4, 1.55, swarm)],
    rules: encounter(pulse('strike', 3.6, 0.45, 30), pulse('rake', 3.3, 0.2, 18, true)),
  },
  {
    ...room,
    name: '震地巨禽',
    theme: 5,
    fruit: 'melon',
    tip: '俯冲前离开正中，跳过冲击再踩头',
    goal: at(12, 14),
    platforms: [floor(), island(1, 11, 5), island(18, 11, 5), island(5, 7, 4), island(15, 7, 4)],
    fruitSpots: spots([4, 9.5], [7, 5.5], [10, 7.5], [14, 7.5], [17, 5.5], [20, 9.5], [16, 12.5], [9, 12.5]),
    enemies: [king('fatBird', 4, 1.55, slam)],
    rules: encounter(
      pulse('quake', 4.5, 1.32, 25),
      pulse('strike', 4.5, 0.1, 24),
      pulse('tide', 5.25, 1.9, 35, true),
    ),
  },
  {
    ...room,
    name: '镜湖双生',
    theme: 5,
    fruit: 'cherries',
    tip: '两只史莱姆轮流起跳，踩没有盾的那只',
    start: at(12, 14),
    goal: at(12, 10),
    platforms: [floor(), island(1, 10, 4), island(9, 10, 6), island(19, 10, 4), island(5, 6, 5), island(14, 6, 5)],
    fruitSpots: spots([10, 8.5], [8, 4.5], [4, 8.5], [2, 12.5], [14, 8.5], [16, 4.5], [20, 8.5], [22, 12.5]),
    enemies: [king('slime', 3, 1.3, hopper, 6.5, 3.3), king('slime', 3, 1.3, hopper, 17.5, 3.3, 1.95)],
    rules: encounter(pulse('rake', 4, 1.4, 18), pulse('strike', 3.7, 0.7, 25, true)),
  },
  {
    ...room,
    name: '晶盾甲王',
    theme: 6,
    fruit: 'pineapple',
    tip: '利用冰柱缝隙换边，收刺后跳下攻击',
    start: at(4, 14),
    goal: at(20, 14),
    platforms: [floor(), island(2, 10, 6), island(16, 10, 6), lift(9, 6, 4)],
    fruitSpots: spots([4, 8.5], [7, 8.5], [11, 4.5], [14, 4.5], [17, 8.5], [20, 8.5], [15, 12.5], [8, 12.5]),
    enemies: [king('turtle', 4, 1.55, shell)],
    rules: encounter(
      pulse('ice', 4.0, 0.15, 39),
      pulse('barrage', 4.15, 1.8, 17),
      pulse('strike', 3.6, 0.5, 29, true),
    ),
  },
  {
    ...room,
    name: '荆棘哨主',
    theme: 0,
    fruit: 'bananas',
    tip: '树精越过中央时抢高台，躲过种子再踩',
    start: at(12, 14),
    goal: at(12, 6),
    springs: spots([2, 14], [22, 14]),
    platforms: [floor(), island(3, 10, 5), island(16, 10, 5), island(9, 6, 6), crumble(11, 11)],
    fruitSpots: spots([10, 12.5], [4, 8.5], [8, 6], [11, 4.5], [13, 4.5], [16, 6], [20, 8.5], [14, 12.5]),
    enemies: [king('trunk', 5, 1.42, sentry)],
    rules: encounter(pulse('cross', 4.4, 0.7, 18), pulse('quake', 4.4, 2.1, 21), pulse('nova', 5.6, 0.7, 7, true)),
  },
  {
    ...room,
    name: '月隐巫灵',
    theme: 2,
    fruit: 'cherries',
    tip: '幽影现身后等红盾褪去，躲开环形弹幕',
    start: at(3, 14),
    goal: at(12, 11),
    platforms: [floor(), island(1, 10, 5), island(9, 11, 6), island(18, 10, 5), island(5, 6, 5), island(14, 6, 5)],
    fruitSpots: spots(
      [3, 8.5],
      [6, 4.5],
      [9, 4.5],
      [12, 9.5],
      [15, 4.5],
      [18, 4.5],
      [21, 8.5],
      [18, 12.5],
      [11, 12.5],
      [6, 12.5],
    ),
    enemies: [king('ghost', 5, 1.52, specter)],
    rules: encounter(
      pulse('nova', 4.15, 0.25, 9),
      pulse('strike', 3.27, 1.5, 24),
      pulse('tide', 6.15, 0.55, 58, true),
    ),
  },
  {
    ...room,
    name: '双翼夜巡',
    theme: 7,
    fruit: 'strawberry',
    tip: '交替踩下潜的蝙蝠，每轮每只限踩一次',
    start: at(12, 14),
    goal: at(12, 9),
    platforms: [floor(), island(1, 10, 5), island(8, 9, 8), island(18, 10, 5), crumble(5, 6), crumble(17, 6)],
    enemies: [king('bat', 3, 1.55, wings, 6, 3), king('bat', 3, 1.55, wings, 18, 3, 2.4)],
    fruitSpots: spots(
      [9, 7.5],
      [6, 4.5],
      [3, 8.5],
      [5, 12.5],
      [10, 12.5],
      [14, 12.5],
      [19, 12.5],
      [21, 8.5],
      [18, 4.5],
      [15, 7.5],
    ),
    rules: encounter(
      pulse('gate', 4.9, 0.35, 101),
      pulse('strike', 3.5, 1.8, 25),
      pulse('rake', 4.09, 1.1, 19, true),
    ),
  },
  {
    ...room,
    name: '熔心巨像',
    theme: 3,
    fruit: 'apple',
    tip: '跳过双重震波，停顿时踩一次就撤',
    start: at(3, 14),
    goal: at(12, 6),
    platforms: [floor(), island(1, 10, 6), island(17, 10, 6), island(10, 6, 4), crumble(8, 9), crumble(14, 9)],
    fruitSpots: spots(
      [3, 8.5],
      [6, 8.5],
      [9, 7.5],
      [11, 4.5],
      [13, 4.5],
      [15, 7.5],
      [18, 8.5],
      [21, 8.5],
      [16, 12.5],
      [8, 12.5],
    ),
    enemies: [king('rock', 6, 1.68, colossus)],
    rules: encounter(
      pulse('quake', 4.25, 0.51, 21),
      pulse('quake', 4.25, 1.8, 27),
      pulse('cross', 4.25, 2.65, 17),
      pulse('nova', 4.1, 0.5, 9, true),
    ),
  },
  {
    ...room,
    name: '天穹终焉',
    theme: 7,
    fruit: 'strawberry',
    tip: '避开星爆，每轮破盾只踩一次再换边',
    start: at(3, 14),
    goal: at(12, 14),
    springs: spots([1.5, 14], [22.5, 14]),
    platforms: [floor(), island(1, 10, 5), island(18, 10, 5), crumble(7, 7), crumble(15, 7), island(10, 5, 4)],
    enemies: [king('skull', 7, 1.35, eclipse)],
    fruitSpots: spots(
      [4, 8.5],
      [8, 5.5],
      [11, 3.5],
      [13, 3.5],
      [16, 5.5],
      [20, 8.5],
      [21, 12.5],
      [15, 12.5],
      [9, 12.5],
      [3, 12.5],
    ),
    rules: encounter(
      pulse('nova', 4.5, 0.3, 12),
      pulse('cross', 4.5, 2.1, 21),
      pulse('quake', 4, 0.8, 25),
      pulse('ice', 4.5, 0.45, 36, true),
      pulse('strike', 3, 2.2, 25, true),
    ),
  },
]
