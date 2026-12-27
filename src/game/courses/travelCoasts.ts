import { type Level, at, spots, ground, island, lift, crumble, spikes, saw, fire, foe } from '../schema.ts'
import { fence, wind } from './travelRules.ts'
import { TravelMap, type Section } from './travelSections.ts'

// Each bank starts on the thirteenth row. Its span includes the last jump to
// the next bank. The flag divides a course into two separately paced legs.
type Coast = Section & { bank: number; span: number }

// Air currents and long spring jumps.
const kite: Coast = {
  bank: 12,
  span: 37,
  platforms: [island(19, 5, 5), crumble(30, 9)],
  gusts: [wind(10, 13, 8)],
  hazards: [spikes(5, 13, 2), saw(26, 11, 2)],
  fruitSpots: spots([3, 11.5], [7, 9], [10, 6], [15, 3.5], [22, 3.5], [31, 7.5]),
}
const flume: Coast = {
  bank: 11,
  span: 41,
  platforms: [island(18, 6, 4), island(27, 9, 4), crumble(35, 10)],
  springs: spots([10, 13]),
  hazards: [saw(15, 11, 1.5), spikes(28, 9, 1)],
  enemies: [foe('slime', 20, 6, 0.8)],
  fruitSpots: spots([4, 11.5], [9, 9], [14, 5], [20, 3], [28, 5], [36, 8.5]),
}
const thermal: Coast = {
  bank: 14,
  span: 45,
  platforms: [island(23, 5, 7), island(36, 8, 4)],
  gusts: [wind(12, 13, 8)],
  enemies: [foe('bird', 18, 8, 2.5), foe('pig', 38, 8, 0.8)],
  hazards: [fire(6, 13, 0.6), fire(7, 13, 0.9), spikes(26, 5, 2)],
  fruitSpots: spots([3, 11.5], [7, 9], [12, 6], [20, 3], [24, 3.5], [28, 2.5], [38, 5]),
}
const catapult: Coast = {
  bank: 13,
  span: 44,
  platforms: [island(21, 6, 4), crumble(30, 8), island(37, 10, 3)],
  springs: spots([12, 13]),
  hazards: [spikes(5, 13, 4), saw(18, 10, 2), saw(33, 12, 1.5)],
  enemies: [foe('bat', 27, 5, 1.5)],
  fruitSpots: spots([3, 11.5], [7, 9], [15, 6], [21, 3.5], [27, 3], [31, 6.5], [38, 8.5]),
}
const thermalStep: Coast = {
  bank: 9,
  span: 38,
  platforms: [island(14, 10, 7), island(29, 5, 4)],
  gusts: [wind(19, 10, 6)],
  hazards: [saw(11, 12, 1.5), saw(26, 9, 2)],
  enemies: [foe('chicken', 5, 13, 1)],
  fruitSpots: spots([5, 9], [11, 8], [15, 8.5], [19, 6], [24, 3.5], [31, 3.5]),
}
const backdraft: Coast = {
  bank: 18,
  span: 44,
  platforms: [island(4, 9, 5), crumble(12, 7), island(25, 5, 4), island(36, 9, 3)],
  gusts: [wind(16, 13, 8)],
  hazards: [spikes(6, 13, 4), saw(21, 9, 2.5), fire(37, 9, 0.9)],
  enemies: [foe('ghost', 31, 6, 2)],
  fruitSpots: spots([6, 7.5], [13, 5.5], [17, 4], [23, 3], [28, 3.5], [37, 5.5]),
}
const fountain: Coast = {
  bank: 11,
  span: 42,
  platforms: [island(18, 8, 5), island(32, 5, 4)],
  springs: spots([10, 13], [22, 8]),
  hazards: [saw(15, 11, 2), saw(28, 9, 3)],
  enemies: [foe('bee', 17, 3), foe('bunny', 34, 5, 0.6)],
  fruitSpots: spots([4, 11.5], [12, 6], [19, 6.5], [25, 3.5], [31, 3], [35, 3.5]),
}
const whistle: Coast = {
  bank: 12,
  span: 41,
  platforms: [island(18, 7, 6), crumble(32, 6)],
  gusts: [wind(10, 13, 7)],
  springs: spots([23, 7]),
  hazards: [fire(5, 13, 1.6), saw(28, 11, 1.5)],
  gates: [fence(20, 7, 4, 0.25)],
  fruitSpots: spots([4, 10], [10, 7], [15, 4.5], [21.5, 5.5], [27, 2.5], [33, 4.5]),
}

// Two decks. The fruit line sometimes drops through the canopy or takes the
// sheltered bank instead of staying on the upper path.
const orchard: Coast = {
  bank: 29,
  span: 42,
  platforms: [island(5, 9, 5), crumble(15, 7), island(22, 5, 5), island(34, 9, 3)],
  hazards: [spikes(6, 13, 3), saw(15, 12, 2.5), spikes(23, 13, 3)],
  enemies: [foe('mushroom', 24, 5, 1), foe('pig', 20, 13, 1.5)],
  fruitSpots: spots([7, 7.5], [16, 5.5], [22, 3.5], [26, 3], [30, 6], [35, 7.5]),
}
const cellar: Coast = {
  bank: 34,
  span: 47,
  platforms: [island(5, 8, 5), island(14, 6, 6), island(26, 9, 5), crumble(40, 10)],
  hazards: [spikes(5, 13, 4), fire(15, 13, 1), spikes(27, 13, 3)],
  enemies: [foe('duck', 17, 6, 1.5), foe('bat', 33, 6, 2)],
  fruitSpots: spots([6, 6.5], [14, 4.5], [21, 8.5], [23, 11.5], [28, 7.5], [33, 9], [41, 8.5]),
}
const cavern: Coast = {
  bank: 28,
  span: 41,
  platforms: [island(6, 7, 4), island(14, 7, 4), island(22, 6, 5), island(33, 9, 3)],
  hazards: [spikes(8, 13, 2), spikes(17, 13, 3), saw(21, 5, 1)],
  gates: [fence(12, 13, 5, 1.2)],
  enemies: [foe('bee', 24, 4)],
  fruitSpots: spots([3, 11.5], [9, 10.5], [14, 11.5], [19, 9.5], [25, 11.5], [30, 8], [34, 7.5]),
}
const trellis: Coast = {
  bank: 21,
  span: 43,
  platforms: [island(4, 9, 4), island(12, 6, 4), crumble(20, 5), crumble(27, 7), island(35, 10, 3)],
  hazards: [spikes(5, 13, 3), saw(14, 12, 3), saw(25, 11, 2)],
  enemies: [foe('bird', 30, 4, 1.5)],
  fruitSpots: spots([5, 7.5], [14, 4.5], [21, 3.5], [28, 5.5], [33, 7], [36, 8.5]),
}
const rafters: Coast = {
  bank: 24,
  span: 43,
  platforms: [crumble(6, 9), island(13, 5, 5), island(30, 7, 4), crumble(38, 10)],
  springs: spots([23, 13]),
  hazards: [spikes(6, 13, 3), saw(14, 12, 3), fire(31, 7, 0.3)],
  fruitSpots: spots([7, 7.5], [14, 3.5], [17, 3.5], [22, 10.5], [26, 6], [31, 4], [39, 8.5]),
}
const aqueduct: Coast = {
  bank: 31,
  span: 40,
  platforms: [island(6, 9, 5), lift(15, 6, 7), crumble(33, 7)],
  gusts: [wind(29, 13, 7)],
  hazards: [saw(9, 12, 1.5), spikes(17, 13, 7), saw(25, 10, 2)],
  enemies: [foe('bat', 20, 4, 3)],
  fruitSpots: spots([8, 7.5], [14, 5], [20, 3.5], [26, 4], [33, 5.5], [38, 8]),
}

// Moving decks, chain bridges and broken piers.
const ferry: Coast = {
  bank: 10,
  span: 39,
  platforms: [lift(14, 11, 7), island(30, 7, 4)],
  hazards: [saw(19, 14, 4), fire(31, 7, 0.7)],
  enemies: [foe('bird', 24, 7, 2)],
  fruitSpots: spots([4, 11.5], [11, 8], [17, 8], [23, 5], [29, 4.5], [33, 5.5]),
}
const skiff: Coast = {
  bank: 11,
  span: 42,
  platforms: [island(15, 9, 4), lift(23, 7, 8), crumble(36, 10)],
  hazards: [spikes(5, 13, 3), saw(19, 12, 3), saw(30, 11, 3)],
  enemies: [foe('ghost', 30, 5, 3)],
  fruitSpots: spots([3, 11.5], [7, 9], [16, 7.5], [22, 6], [28, 4], [37, 8.5]),
}
const flywheel: Coast = {
  bank: 13,
  span: 48,
  platforms: [lift(18, 10, 6), lift(32, 7, 6), island(42, 10, 3)],
  hazards: [spikes(6, 13, 4), saw(22, 13, 2), saw(34, 11, 3)],
  enemies: [foe('bee', 26, 4)],
  fruitSpots: spots([3, 11.5], [8, 9], [17, 8], [23, 8], [28, 5], [35, 5], [43, 8.5]),
}
const pulley: Coast = {
  bank: 11,
  span: 43,
  platforms: [crumble(16, 10), lift(23, 8, 7), island(34, 6, 4)],
  hazards: [fire(5, 13, 2.1), saw(20, 11, 1.5), saw(32, 12, 2.5)],
  gates: [fence(36, 6, 4, 0.5)],
  fruitSpots: spots([4, 10], [11, 9], [17, 8.5], [24, 6.5], [30, 5.5], [34.5, 3.5]),
}
const islets: Coast = {
  bank: 9,
  span: 39,
  platforms: [crumble(14, 10), crumble(22, 7), crumble(30, 9)],
  hazards: [saw(18, 12, 2), saw(25, 11, 1.5)],
  enemies: [foe('bird', 27, 5, 2)],
  fruitSpots: spots([4, 11.5], [11, 8.5], [15, 8.5], [23, 5.5], [28, 6], [31, 7.5]),
}
const pipes: Coast = {
  bank: 12,
  span: 44,
  platforms: [ground(17, 10, 5), ground(28, 7, 4), ground(38, 10, 3)],
  hazards: [spikes(6, 13, 3), fire(18, 10, 0.3), saw(25, 11, 2), saw(35, 10, 1.5)],
  enemies: [foe('snail', 30, 7, 0.7)],
  fruitSpots: spots([3, 11.5], [7, 9], [14, 7], [20, 8.5], [29, 4], [39, 8.5]),
}
const sawtooth: Coast = {
  bank: 9,
  span: 42,
  platforms: [island(15, 10, 3), crumble(24, 7), island(33, 6, 3)],
  hazards: [saw(6, 12, 1), saw(20, 10, 2), saw(29, 8, 2), saw(39, 11, 2)],
  fruitSpots: spots([6, 9], [14, 8], [17, 8.5], [25, 5.5], [34, 4.5], [39, 7.5]),
}
const watch: Coast = {
  bank: 15,
  span: 49,
  platforms: [crumble(20, 9), island(28, 6, 5), lift(36, 10, 7)],
  hazards: [fire(5, 13, 0.5), fire(6, 13, 1), spikes(11, 13, 2), saw(40, 13, 3)],
  enemies: [foe('bat', 24, 5, 2), foe('slime', 30, 6, 1)],
  fruitSpots: spots([5.5, 9], [11, 9], [16, 8], [21, 7.5], [28, 4.5], [32, 3.5], [41, 7.5]),
}

// Clocked barriers. A low fence offers a jumping line while a tall one has
// a full interval of stable ground in front of it.
const beacon: Coast = {
  bank: 19,
  span: 42,
  platforms: [island(24, 9, 5), crumble(35, 7)],
  gates: [fence(6, 13, 9, 0.9), fence(16, 13, 9, 2.8), fence(27, 9, 4, 1.3)],
  hazards: [spikes(10, 13, 2), saw(32, 11, 2)],
  fruitSpots: spots([3, 11.5], [11, 9], [18, 11.5], [23, 7], [26, 5], [36, 5.5]),
}
const arches: Coast = {
  bank: 11,
  span: 45,
  platforms: [island(16, 10, 5), island(27, 7, 4), island(37, 9, 4)],
  gates: [fence(6, 13, 4, 0), fence(18, 10, 4, 1.5), fence(29, 7, 4, 0.5), fence(39, 9, 3, 2)],
  hazards: [saw(13, 13), saw(33, 12, 2)],
  fruitSpots: spots([4.5, 8.5], [12, 8], [17, 5.5], [24, 5], [28, 3], [38, 5]),
}
const gantry: Coast = {
  bank: 15,
  span: 43,
  platforms: [island(19, 9, 10), island(35, 6, 3)],
  gates: [fence(6, 13, 9, 1), fence(24, 9, 7, 2.3)],
  hazards: [spikes(10, 13, 3), saw(16, 11, 1), saw(32, 9, 2)],
  enemies: [foe('duck', 36.5, 6, 0.5)],
  fruitSpots: spots([3, 11.5], [11.5, 9], [18, 7.5], [21, 7.5], [27, 7.5], [36, 3], [41, 8]),
}
const station: Coast = {
  bank: 22,
  span: 45,
  platforms: [lift(26, 10, 6), crumble(39, 7)],
  gates: [fence(5, 13, 9, 1.1), fence(12, 13, 9, 0.4), fence(19, 13, 9, 2.45)],
  hazards: [saw(30, 13, 3)],
  enemies: [foe('bird', 34, 8, 2)],
  fruitSpots: spots([3, 11.5], [9, 11.5], [16, 11.5], [21, 11.5], [27, 8], [33, 5.5], [40, 5.5]),
}
const spark: Coast = {
  bank: 14,
  span: 41,
  platforms: [island(22, 5, 6), island(34, 10, 3)],
  gusts: [wind(12, 13, 8)],
  gates: [fence(6, 13, 8, 0.65), fence(26, 5, 3, 1.2)],
  hazards: [saw(18, 10, 2.5), fire(35, 10, 1.5)],
  fruitSpots: spots([3, 11.5], [9, 11.5], [12, 6.5], [20, 3], [24, 3], [30, 5], [35, 7]),
}
const smelter: Coast = {
  bank: 29,
  span: 46,
  platforms: [crumble(34, 9), island(40, 7, 3)],
  hazards: [
    fire(5, 13, 0),
    fire(6, 13, 0.2),
    fire(13, 13, 1.4),
    fire(14, 13, 1.6),
    spikes(20, 13, 4),
    saw(30, 12, 1),
  ],
  enemies: [foe('trunk', 26, 13)],
  fruitSpots: spots([5, 9.5], [10, 11.5], [14, 9], [22, 9], [28, 10], [35, 7.5], [41, 5.5]),
}
const barracks: Coast = {
  bank: 26,
  span: 48,
  platforms: [island(30, 9, 4), island(39, 6, 4)],
  enemies: [foe('rino', 8, 13, 3), foe('bunny', 17, 13, 1.5), foe('chameleon', 24, 13), foe('bird', 36, 7, 2.5)],
  hazards: [spikes(11, 13, 2), spikes(19, 13, 2), saw(45, 10, 2)],
  fruitSpots: spots([4, 11.5], [10, 9], [17, 8], [22, 9], [27, 8], [32, 7.5], [41, 4.5]),
}
const rookery: Coast = {
  bank: 10,
  span: 41,
  platforms: [island(15, 10, 5), crumble(26, 6), island(33, 9, 4)],
  enemies: [foe('bird', 10, 10, 2), foe('bird', 21, 8, 2), foe('bird', 31, 6, 2.5), foe('chicken', 35, 9, 0.8)],
  hazards: [saw(24, 12, 2)],
  fruitSpots: spots([4, 11.5], [11, 7], [17, 8.5], [23, 4.5], [27, 4.5], [35, 6]),
}
const lookout: Coast = {
  bank: 12,
  span: 49,
  platforms: [ground(18, 10, 6), island(28, 6, 5), ground(39, 9, 6)],
  hazards: [fire(7, 13, 1.6), spikes(19, 10, 2), saw(26, 12, 1), fire(42, 9, 0.5)],
  enemies: [foe('plant', 30, 6), foe('bee', 37, 4)],
  fruitSpots: spots([3, 11.5], [8, 9], [14, 8], [20, 6], [26, 5], [31, 3], [36, 6], [42, 5]),
}
const tailwind: Coast = {
  bank: 14,
  span: 43,
  platforms: [crumble(22, 5), crumble(29, 7), crumble(36, 10)],
  gusts: [wind(12, 13, 8)],
  hazards: [saw(6, 12, 1.5), saw(27, 11, 2), saw(33, 13, 2)],
  fruitSpots: spots([6, 9], [12, 6.5], [18, 3], [23, 3.5], [30, 5.5], [37, 8.5]),
}
const shallows: Coast = {
  bank: 11,
  span: 44,
  platforms: [ground(16, 13, 5), ground(26, 13, 4), ground(36, 13, 3)],
  hazards: [saw(13, 12, 1.5), saw(24, 11.5, 1.5), saw(33, 12, 2), saw(41, 11, 1)],
  enemies: [foe('snail', 18, 13, 0.7), foe('duck', 28, 13, 0.8)],
  fruitSpots: spots([4, 11.5], [12, 9], [19, 9], [26, 9], [32, 8], [37, 11.5], [41, 8]),
}

const mosaic: Coast = {
  bank: 13,
  span: 40,
  platforms: [crumble(20, 6), crumble(27, 5), crumble(34, 8)],
  gusts: [wind(11, 13, 7)],
  hazards: [spikes(5, 13, 2), saw(23, 10, 3), saw(32, 12, 2)],
  fruitSpots: spots([3, 11.5], [6, 9], [11, 6], [19, 4.5], [28, 3.5], [35, 6.5]),
}
const pendulum: Coast = {
  bank: 10,
  span: 44,
  platforms: [island(15, 10, 3), lift(21, 7, 9), island(35, 10, 4)],
  hazards: [saw(6, 12, 1.5), saw(20, 11, 2), saw(30, 10, 3), saw(41, 12, 2)],
  fruitSpots: spots([6, 9], [11, 8], [16, 8.5], [22, 5], [31, 5], [37, 8.5], [41, 9]),
}
const sparks: Coast = {
  bank: 13,
  span: 40,
  platforms: [island(20, 6, 5), island(31, 8, 4)],
  gusts: [wind(11, 13, 8)],
  gates: [fence(6, 13, 8, 2.15), fence(22, 6, 3, 1)],
  hazards: [saw(17, 12, 3), fire(32, 8, 1)],
  fruitSpots: spots([3, 11.5], [8, 11.5], [11, 6], [18, 3], [23, 3], [28, 5], [32, 4.5]),
}

// Each finale has its own approach and a safe run-out past the last hazard.
const finishes = {
  dais: { span: 18, height: 10, hazards: [spikes(6, 10, 3)], fruitSpots: spots([3, 8.5], [7, 6], [12, 8.5]) },
  forge: {
    span: 22,
    height: 12,
    hazards: [fire(5, 12, 1), fire(6, 12, 1.2), fire(13, 12, 2.1)],
    fruitSpots: spots([5, 8], [10, 10.5], [13, 8]),
  },
  clock: {
    span: 20,
    height: 11,
    gates: [fence(5, 11, 8, 0.75), fence(12, 11, 5, 1.4)],
    fruitSpots: spots([2, 9.5], [9, 9.5], [13, 5.5]),
  },
  mill: {
    span: 23,
    height: 13,
    hazards: [saw(6, 12, 2), saw(14, 12, 1.5)],
    fruitSpots: spots([5, 9], [10, 11.5], [14, 9]),
  },
  bridge: {
    span: 25,
    height: 13,
    platforms: [crumble(5, 9), crumble(12, 7)],
    hazards: [spikes(5, 13, 3), spikes(11, 13, 5)],
    fruitSpots: spots([6, 7.5], [13, 5.5], [18, 9]),
  },
  roost: {
    span: 21,
    height: 11,
    enemies: [foe('bird', 6, 9, 2), foe('slime', 12, 11, 1)],
    fruitSpots: spots([5, 6], [9, 7], [13, 8]),
  },
}

function coast(
  name: string,
  theme: number,
  fruit: Level['fruit'],
  tip: string,
  first: Coast[],
  second: Coast[],
  last: keyof typeof finishes,
  storm = 0,
): Level {
  const map = new TravelMap()
  let x = 0
  function leg(parts: Coast[]) {
    for (const [i, part] of parts.entries()) {
      const rest = i ? 0 : 8
      if (rest) map.add({ platforms: [], fruitSpots: spots([7.5, 11.5]) }, x, 0)
      x += rest
      map.add({ ...part, platforms: [ground(-rest, 13, part.bank + rest), ...part.platforms] }, x, 0)
      x += part.span
    }
  }
  leg(first)
  const flag = at(x + 4, 13)
  leg(second)
  const end = finishes[last]
  const extras = 'platforms' in end ? end.platforms : []
  map.add({ ...end, platforms: [ground(0, end.height, end.span), ...extras] }, x, 0)
  x += end.span
  return {
    name,
    theme,
    fruit,
    tip,
    mode: 'trail',
    width: x * 16,
    start: at(4.5, 13),
    flag,
    goal: at(x - 4, end.height),
    ...map.finish(storm),
  }
}

export const coasts = [
  coast(
    '风笛草坡',
    0,
    'kiwi',
    '风柱顶端向右跳，跨过两座架在半空的碎桥',
    [kite, trellis],
    [thermalStep, islets],
    'dais',
  ),
  coast(
    '琥珀飞瀑',
    1,
    'orange',
    '弹射后先看落点，把二段跳留给最后一段空隙',
    [flume, orchard],
    [catapult, pipes],
    'forge',
  ),
  coast(
    '船坞摆渡',
    5,
    'pineapple',
    '先等移动平台靠左，再从最右端跳向水闸',
    [ferry, gantry],
    [skiff, arches],
    'clock',
  ),
  coast(
    '树冠双廊',
    2,
    'cherries',
    '顺着果实从树梢落回地面，绕过两层守卫',
    [cellar, thermal, orchard],
    [trellis, cavern],
    'roost',
  ),
  coast(
    '赤砂哨所',
    3,
    'apple',
    '躲开巡逻队的冲锋，踩住炮手再跳向高台',
    [barracks, kite],
    [lookout, smelter, flume],
    'mill',
  ),
  coast(
    '破浪前锋',
    5,
    'melon',
    '潮墙追来，弹簧会把你送到空中第二个跳台',
    [islets, flume, fountain],
    [pipes, thermalStep, skiff],
    'bridge',
    84,
  ),
  coast(
    '弧光信标',
    6,
    'bananas',
    '低栅从上面跨，高栅等绿灯，三道闸门依次打开',
    [beacon, thermal, arches],
    [station, spark, sawtooth],
    'clock',
  ),
  coast(
    '苔痕石渠',
    0,
    'kiwi',
    '风柱旁有上下两条路，留意落在下层的水果',
    [aqueduct, cellar, rafters],
    [backdraft, orchard, skiff],
    'bridge',
  ),
  coast(
    '白鸥迁徙',
    4,
    'strawberry',
    '借飞鸟再起跳，越过成排的刀轮和风口',
    [rookery, tailwind, shallows],
    [ferry, lookout, catapult],
    'roost',
  ),
  coast(
    '琉璃碎滩',
    2,
    'cherries',
    '碎台只停一瞬，风口之后接连三跳',
    [trellis, mosaic, islets],
    [pulley, rafters, whistle],
    'dais',
    89,
  ),
  coast(
    '永冻缆索',
    6,
    'pineapple',
    '在缆车上看前方电栅，绿灯将亮时离开车厢',
    [flywheel, beacon, skiff],
    [pulley, spark, gantry],
    'clock',
  ),
  coast(
    '封港前夜',
    7,
    'melon',
    '雷潮紧随，交替利用高处的风和低处的弹簧',
    [whistle, pipes, backdraft],
    [catapult, sawtooth, tailwind, arches],
    'mill',
    98,
  ),
  coast(
    '繁星果园',
    0,
    'apple',
    '棚架末端向下穿，再借弹簧跃回树梢',
    [rafters, rookery, trellis],
    [aqueduct, cellar, barracks, thermalStep],
    'bridge',
  ),
  coast(
    '蜂巢船队',
    1,
    'kiwi',
    '留意蜜蜂俯冲的弹道，及时离开移动平台',
    [skiff, lookout, fountain],
    [cavern, flywheel, watch, flume],
    'forge',
  ),
  coast(
    '晚霞风眼',
    2,
    'orange',
    '离开风柱后横移，在最高点补跳过断崖',
    [backdraft, catapult, thermalStep, tailwind],
    [kite, whistle, thermal],
    'dais',
    102,
  ),
  coast(
    '落日钟摆',
    4,
    'bananas',
    '从刀轮上方取果，走浮台尽头的高路',
    [sawtooth, ferry, pipes],
    [watch, shallows, pulley, pendulum],
    'mill',
  ),
  coast(
    '绯焰炼塔',
    3,
    'pineapple',
    '喷口间有短暂空隙，贴着石柱边缘起跳',
    [pipes, smelter, whistle, lookout],
    [thermal, watch, barracks],
    'forge',
  ),
  coast(
    '岚海列车',
    5,
    'cherries',
    '浪头追上之前，跟着前车连续换乘',
    [pulley, skiff, thermal, flywheel],
    [fountain, gantry, ferry],
    'clock',
    91,
  ),
  coast(
    '寒潮浮冰',
    6,
    'melon',
    '低处锯轮交错，利用碎板登上两层冰桥',
    [shallows, islets, trellis, sawtooth],
    [arches, tailwind, watch],
    'bridge',
    99,
  ),
  coast(
    '夜航灯阵',
    7,
    'apple',
    '观察警示灯，赶在高低电栅交替前换线',
    [station, arches, spark, beacon],
    [gantry, pulley, whistle],
    'clock',
  ),
  coast(
    '云巢猎场',
    4,
    'kiwi',
    '接连踩鸟弹起，跨过九格宽的风口',
    [lookout, rookery, barracks, kite],
    [catapult, thermalStep, thermal, shallows],
    'roost',
  ),
  coast(
    '赤焰远征',
    3,
    'orange',
    '两段炉壁之间记得落地，重置二段跳再越过火海',
    [smelter, sawtooth, thermalStep, pipes],
    [watch, rafters, flume],
    'forge',
    105,
  ),
  coast(
    '星河断桥',
    6,
    'strawberry',
    '连续断桥后留住最后一跳，向浮台尽头冲刺',
    [mosaic, pulley, thermalStep, islets],
    [flywheel, trellis, spark, catapult],
    'bridge',
    107,
  ),
  coast(
    '长夜追星',
    7,
    'bananas',
    '抢在雷墙前借风过闸，最后一段碎桥别急着起跳',
    [sparks, watch, rookery, whistle],
    [beacon, fountain, tailwind, sawtooth],
    'mill',
    114,
  ),
]
