import { type Level, at, spots, ground, island, lift, crumble, spikes, saw, fire, foe } from '../schema.ts'
import { fence, wind } from './travelRules.ts'
import { TravelMap, type Section } from './travelSections.ts'

// Flights are measured upwards from a six-tile landing. The player climbs
// across to the opposite wall unless a return flight loops back to this one.
type Flight = Section & { rise: number; returns?: boolean }

// Wall-to-wall runs, including side galleries with keys.
const branch: Flight = {
  rise: 17,
  platforms: [island(9, -4, 5), island(17, -8, 6), island(8, -12, 5)],
  enemies: [foe('mushroom', 20, -8, 1.5)],
  hazards: [saw(14, -9, 1.5)],
  fruitSpots: spots([8, -3], [12, -5.5], [20, -11], [10, -13.5], [16, -16]),
}
const lanterns: Flight = {
  rise: 18,
  returns: true,
  platforms: [island(8, -4, 7), island(17, -8, 6), crumble(12, -11), island(3, -14, 5)],
  enemies: [foe('bird', 15, -6, 1.5)],
  hazards: [spikes(9, -4, 1), fire(4, -14, 1.2)],
  tokens: spots([21, -9.5]),
  fruitSpots: spots([12, -5.5], [18, -9.5], [13, -12.5], [7, -15.5]),
}
const twins: Flight = {
  rise: 19,
  platforms: [island(9, -4, 6), island(1, -8, 5), island(18, -8, 5), crumble(11, -8), island(9, -13, 6)],
  enemies: [foe('ghost', 12, -10, 2.5)],
  hazards: [spikes(13, -4, 1), saw(18, -14, 2)],
  tokens: spots([3, -9.5], [21, -9.5]),
  fruitSpots: spots([11, -5.5], [5, -9.5], [19, -9.5], [12, -14.5], [18, -17.5]),
}
const hangar: Flight = {
  rise: 16,
  returns: true,
  platforms: [island(9, -4, 4), island(18, -4, 5), lift(7, -8, 8), island(15, -12, 6), crumble(8, -13)],
  tokens: spots([21, -5.5]),
  hazards: [saw(15, -3, 1), fire(16, -12, 0.25)],
  fruitSpots: spots([10, -5.5], [18, -5.5], [12, -9.5], [19, -13.5], [9, -14.5]),
}
const needles: Flight = {
  rise: 21,
  returns: true,
  platforms: [island(8, -4, 8), island(16, -8, 6), island(8, -12, 6), island(1, -16, 6)],
  hazards: [spikes(9, -4, 2), spikes(18, -8, 2), spikes(12, -12, 1), spikes(5, -16, 1)],
  enemies: [foe('bird', 15, -10, 2)],
  fruitSpots: spots([9, -6.5], [14, -7], [21, -9.5], [11, -13.5], [3, -17.5]),
}
const orchard: Flight = {
  rise: 20,
  platforms: [island(10, -4, 5), island(2, -8, 5), island(10, -12, 5), island(17, -16, 5)],
  enemies: [foe('slime', 12, -4, 1), foe('pig', 4, -8, 1), foe('duck', 20, -16, 1)],
  hazards: [saw(8, -10, 1)],
  fruitSpots: spots([12, -7], [4, -11], [11, -13.5], [18, -18.5]),
}
const thicket: Flight = {
  rise: 19,
  platforms: [island(9, -3, 5), island(17, -6, 6), island(9, -9, 5), island(1, -12, 6), island(9, -16, 5)],
  enemies: [foe('bunny', 20, -6, 1), foe('chicken', 4, -12, 1)],
  hazards: [spikes(11, -9, 2), saw(15, -14, 1)],
  fruitSpots: spots([11, -4.5], [19, -9], [12, -12], [4, -15.5], [12, -17.5]),
}
const balcony: Flight = {
  rise: 20,
  returns: true,
  platforms: [island(1, -4, 5), crumble(11, -6), island(17, -8, 6), island(8, -12, 6), crumble(4, -16)],
  enemies: [foe('bat', 15, -10, 2)],
  tokens: spots([2, -5.5], [21, -9.5]),
  hazards: [saw(7, -6, 1.5), saw(8, -14, 1)],
  fruitSpots: spots([4, -5], [12, -7.5], [18, -9.5], [11, -13.5], [5, -17.5]),
}
const vault: Flight = {
  rise: 21,
  platforms: [island(8, -4, 4), island(18, -7, 5), island(2, -8, 5), island(9, -11, 6), crumble(12, -15)],
  tokens: spots([21, -8.5], [3, -9.5]),
  enemies: [foe('ghost', 12, -6, 2.5)],
  hazards: [saw(17, -12, 2), saw(8, -16, 2)],
  fruitSpots: spots([10, -5.5], [18, -8.5], [6, -9.5], [12, -12.5], [13, -16.5]),
}
const nest: Flight = {
  rise: 19,
  returns: true,
  platforms: [island(9, -4, 4), island(16, -8, 7), crumble(11, -11), island(2, -15, 5)],
  enemies: [foe('bird', 14, -6, 2), foe('chicken', 19, -8, 1.5), foe('bird', 7, -12, 2)],
  hazards: [saw(16, -14, 2)],
  fruitSpots: spots([11, -5.5], [20, -11], [12, -12.5], [5, -16.5]),
}

// Wind shafts and successive springboards.
const sail: Flight = {
  rise: 20,
  returns: true,
  platforms: [island(12, -9, 5), crumble(20, -12), island(9, -16, 5)],
  gusts: [wind(6, 0, 9)],
  hazards: [saw(11, -6, 2.5)],
  fruitSpots: spots([6, -5], [14, -10.5], [21, -13.5], [11, -17.5]),
}
const hollow: Flight = {
  rise: 22,
  platforms: [island(9, -8, 6), island(1, -12, 5), island(10, -17, 5)],
  gusts: [wind(6, 0, 8)],
  enemies: [foe('slime', 12, -8, 1)],
  hazards: [spikes(2, -12, 1), saw(8, -14, 1.5)],
  fruitSpots: spots([6, -4.5], [12, -11], [5, -13.5], [12, -18.5]),
}
const vane: Flight = {
  rise: 19,
  platforms: [island(8, -4, 6), island(17, -12, 5), crumble(11, -16)],
  gusts: [wind(12, -4, 8)],
  hazards: [saw(8, -9, 1), fire(20, -12, 0.4)],
  enemies: [foe('bird', 16, -14, 1.5)],
  fruitSpots: spots([10, -5.5], [12, -9], [19, -15], [12, -17.5]),
}
const cannon: Flight = {
  rise: 20,
  platforms: [island(10, -7, 5), crumble(4, -10), island(9, -14, 6)],
  springs: spots([6, 0]),
  hazards: [saw(16, -5, 2), fire(10, -14, 0.8)],
  enemies: [foe('bee', 8, -12)],
  fruitSpots: spots([7, -5], [13, -8.5], [5, -11.5], [13, -15.5], [16, -18.5]),
}
const piston: Flight = {
  rise: 21,
  returns: true,
  platforms: [island(10, -7, 6), island(17, -11, 6), island(9, -18, 5)],
  springs: spots([6, 0], [18, -11]),
  hazards: [saw(10, -4, 2), fire(14, -7, 1), saw(15, -15, 1.5)],
  fruitSpots: spots([7, -5], [11, -8.5], [21, -12.5], [18, -16], [11, -19.5]),
}
const torrent: Flight = {
  rise: 23,
  platforms: [island(9, -4, 6), island(17, -11, 6), island(8, -19, 6)],
  gusts: [wind(19, -11, 8)],
  springs: spots([13, -4]),
  hazards: [saw(10, -11, 2), spikes(8, -19, 2)],
  fruitSpots: spots([11, -5.5], [15, -9], [20, -12.5], [19, -16], [12, -20.5]),
}
const pier: Flight = {
  rise: 21,
  returns: true,
  platforms: [crumble(10, -4), island(16, -7, 7), island(9, -15, 5), crumble(4, -18)],
  gusts: [wind(18, -7, 8)],
  hazards: [saw(14, -5, 1), saw(8, -12, 2)],
  enemies: [foe('bat', 13, -16, 2)],
  fruitSpots: spots([11, -5.5], [21, -8.5], [18, -12], [12, -18], [5, -19.5]),
}
const loft: Flight = {
  rise: 21,
  platforms: [island(10, -4, 5), island(1, -8, 6), island(10, -16, 6)],
  gusts: [wind(5, -8, 8)],
  hazards: [fire(11, -4, 1.2), saw(10, -12, 1.5)],
  tokens: spots([2, -9.5]),
  enemies: [foe('duck', 13, -16, 1)],
  fruitSpots: spots([13, -5.5], [5, -11], [5, -14], [13, -19.5]),
}
const geysers: Flight = {
  rise: 23,
  returns: true,
  platforms: [island(10, -8, 6), island(18, -12, 5), island(8, -20, 5)],
  gusts: [wind(6, 0, 8), wind(20, -12, 8)],
  hazards: [saw(12, -4, 2.5), saw(15, -16, 2.5)],
  fruitSpots: spots([6, -5], [13, -9.5], [20, -13.5], [20, -17], [10, -21.5]),
}
const keel: Flight = {
  rise: 22,
  returns: true,
  platforms: [island(9, -8, 6), island(17, -12, 6), crumble(12, -16)],
  springs: spots([6, 0], [13, -8]),
  hazards: [saw(16, -6, 2), fire(19, -12, 0.4)],
  enemies: [foe('bird', 8, -16, 2)],
  fruitSpots: spots([7, -5], [11, -9.5], [19, -15.5], [13, -17.5]),
}

// Moving lifts, clockwork hazards and gaps between short-lived perches.
const escalator: Flight = {
  rise: 17,
  platforms: [lift(6, -4, 9), island(17, -8, 6), lift(7, -12, 7)],
  hazards: [saw(12, -7, 2.5), spikes(21, -8, 1)],
  fruitSpots: spots([10, -5.5], [18, -9.5], [12, -13.5], [16, -15.5]),
}
const axle: Flight = {
  rise: 19,
  returns: true,
  platforms: [island(9, -4, 6), lift(9, -8, 10), island(17, -12, 6), lift(6, -15, 7)],
  hazards: [saw(9, -7, 2), saw(16, -14, 1.5)],
  enemies: [foe('bat', 13, -10, 1)],
  fruitSpots: spots([12, -5.5], [17, -9.5], [20, -13.5], [11, -16.5]),
}
const crane: Flight = {
  rise: 21,
  platforms: [island(10, -4, 6), lift(4, -8, 8), island(1, -12, 6), lift(9, -16, 8)],
  tokens: spots([3, -13.5]),
  gates: [fence(14, -4, 2.5, 0.8)],
  hazards: [saw(6, -5, 2), saw(11, -13, 2)],
  fruitSpots: spots([11, -5.5], [8, -9.5], [6, -13.5], [14, -17.5], [16, -19.5]),
}
const chimes: Flight = {
  rise: 20,
  returns: true,
  platforms: [crumble(11, -4), crumble(18, -7), island(10, -11, 5), crumble(4, -15)],
  hazards: [saw(15, -4, 1), saw(8, -10, 1), saw(11, -15, 3)],
  fruitSpots: spots([12, -5.5], [19, -8.5], [12, -12.5], [5, -16.5]),
}
const snow: Flight = {
  rise: 22,
  platforms: [crumble(9, -4), crumble(16, -8), crumble(10, -11), crumble(4, -14), crumble(11, -18)],
  hazards: [saw(12, -7, 1), saw(7, -16, 1)],
  enemies: [foe('bee', 19, -13)],
  fruitSpots: spots([10, -5.5], [17, -9.5], [11, -12.5], [5, -15.5], [12, -19.5]),
}
const icefall: Flight = {
  rise: 18,
  returns: true,
  platforms: [crumble(9, -4), crumble(16, -7), crumble(21, -10), island(10, -13, 5)],
  hazards: [saw(14, -5, 1), saw(18, -11, 1.5)],
  fruitSpots: spots([10, -5.5], [17, -8.5], [22, -11.5], [12, -14.5]),
}
const scale: Flight = {
  rise: 17,
  returns: true,
  platforms: [crumble(9, -3), island(16, -6, 6), crumble(12, -10), lift(7, -13, 5)],
  tokens: spots([20.5, -7.5]),
  hazards: [fire(17, -6, 1.2), saw(9, -9, 1)],
  fruitSpots: spots([10, -4.5], [17, -9], [13, -11.5], [8, -14.5]),
}
const gears: Flight = {
  rise: 20,
  platforms: [island(9, -4, 6), island(2, -8, 5), crumble(11, -12), crumble(17, -16)],
  hazards: [saw(14, -3, 1), saw(7, -6, 1), saw(10, -10, 1.5), saw(16, -13, 1.5)],
  fruitSpots: spots([11, -5.5], [4, -9.5], [12, -13.5], [18, -17.5]),
}
const furnace: Flight = {
  rise: 19,
  platforms: [island(10, -4, 6), island(1, -8, 6), island(9, -12, 6), crumble(19, -15)],
  hazards: [fire(14, -4, 0), fire(3, -8, 1), fire(10, -12, 0.4), saw(15, -16, 1.5)],
  enemies: [foe('duck', 5, -8, 0.5)],
  fruitSpots: spots([11, -5.5], [6, -11], [13, -13.5], [20, -16.5]),
}
const switchback: Flight = {
  rise: 22,
  returns: true,
  platforms: [lift(7, -4, 7), crumble(18, -8), island(8, -11, 6), island(16, -15, 6), crumble(10, -18)],
  hazards: [saw(14, -8, 2), spikes(10, -11, 2), saw(15, -18, 2)],
  enemies: [foe('bee', 7, -14)],
  fruitSpots: spots([11, -5.5], [19, -9.5], [11, -14.5], [20, -16.5], [11, -19.5]),
}
const fulcrum: Flight = {
  rise: 19,
  platforms: [lift(6, -4, 10), island(18, -7, 5), island(1, -8, 5), lift(7, -11, 7), crumble(12, -15)],
  tokens: spots([21, -8.5], [3, -9.5]),
  hazards: [saw(14, -6, 1), saw(8, -12, 1.5)],
  fruitSpots: spots([10, -5.5], [18, -8.5], [6, -9.5], [11, -12.5], [13, -16.5]),
}

// Fences are anchored to the sides of the landings. In the harder flights
// a short crossing above a low fence can save a full power cycle.
const dial: Flight = {
  rise: 17,
  platforms: [island(9, -4, 7), island(17, -8, 6), island(8, -12, 6)],
  gates: [fence(13, -4, 5, 1.25), fence(18, -8, 5, 0.4), fence(12, -12, 4, 2.25)],
  hazards: [saw(7, -9, 2)],
  fruitSpots: spots([10, -5.5], [21, -9.5], [9, -13.5], [16, -16]),
}
const diode: Flight = {
  rise: 20,
  returns: true,
  platforms: [island(8, -4, 7), crumble(20, -7), island(11, -11, 5), island(1, -15, 7)],
  gates: [fence(10, -4, 5, 1.6), fence(15, -11, 6, 1), fence(6, -15, 4, 0.1)],
  hazards: [saw(16, -6, 1.25), saw(10, -14, 1.25)],
  fruitSpots: spots([13, -5.5], [21, -8.5], [12, -12.5], [3, -16.5]),
}
const lock: Flight = {
  rise: 19,
  platforms: [island(8, -4, 7), island(1, -8, 6), island(8, -12, 9), crumble(19, -15)],
  gates: [fence(10, -4, 4, 0.7), fence(6, -8, 6, 1.9), fence(14, -12, 5, 0.25)],
  tokens: spots([2.5, -9.5], [20, -16.5]),
  enemies: [foe('bat', 16, -7, 2.5)],
  fruitSpots: spots([13, -5.5], [4.5, -9.5], [11, -13.5], [17, -17]),
}
const ladder: Flight = {
  rise: 20,
  platforms: [island(9, -7, 7), crumble(4, -11), island(10, -15, 6)],
  gates: [fence(10, -7, 5, 0.6), fence(15, -15, 5, 1.75)],
  springs: spots([6, 0]),
  hazards: [saw(11, -10, 1.5), saw(16, -18, 1.5)],
  fruitSpots: spots([7, -5], [13, -8.5], [5, -12.5], [12, -16.5]),
}
const arc: Flight = {
  rise: 22,
  returns: true,
  platforms: [island(10, -4, 6), island(17, -8, 6), island(8, -16, 6), crumble(4, -19)],
  gates: [fence(14, -4, 4, 0.6), fence(11, -16, 5, 1.65)],
  gusts: [wind(19, -8, 8)],
  hazards: [saw(11, -8, 2), saw(15, -12, 1)],
  fruitSpots: spots([11, -5.5], [21, -9.5], [19, -13], [13, -17.5], [5, -20.5]),
}
const circuit: Flight = {
  rise: 19,
  returns: true,
  platforms: [lift(8, -4, 9), island(17, -8, 6), crumble(12, -12), island(2, -15, 6)],
  gates: [fence(18, -8, 6, 1.5), fence(7, -15, 2.5, 0.3)],
  tokens: spots([21, -9.5]),
  hazards: [saw(13, -7, 2.5), fire(3, -15, 0.1)],
  fruitSpots: spots([12, -5.5], [19, -9.5], [13, -13.5], [5, -16.5]),
}
const helix: Flight = {
  rise: 23,
  platforms: [crumble(10, -4), island(16, -7, 7), island(8, -11, 6), island(1, -15, 6), crumble(11, -19)],
  gates: [fence(18, -7, 6, 1.4), fence(13, -11, 5, 2.2), fence(5, -15, 5, 0.3)],
  enemies: [foe('ghost', 10, -8, 2)],
  hazards: [saw(15, -17, 1.5)],
  fruitSpots: spots([11, -5.5], [21, -8.5], [10, -12.5], [3, -16.5], [12, -20.5]),
}

const crown: Flight = {
  rise: 15,
  platforms: [crumble(10, -4), island(17, -7, 6), crumble(12, -11)],
  gates: [fence(18, -7, 4, 1.75)],
  hazards: [saw(13, -6, 2), saw(8, -10, 2)],
  fruitSpots: spots([10.5, -5], [21, -8.5], [13, -12.5], [18, -13.5]),
}

function spire(
  name: string,
  theme: number,
  fruit: Level['fruit'],
  tip: string,
  lower: Flight[],
  upper: Flight[],
  fromRight = false,
  storm = 0,
): Level {
  const map = new TravelMap()
  let y = 14
  const anchor = () => at(fromRight ? 20 : 4, y)
  const start = anchor()
  map.add({ platforms: [ground(0, y, 24)], fruitSpots: [] }, 0, 0)
  function climb(parts: Flight[]) {
    for (const part of parts) {
      map.add(part, 0, y, fromRight)
      if (!part.returns) fromRight = !fromRight
      y -= part.rise
      map.add({ platforms: [island(1, 0, 6)], fruitSpots: [] }, 0, y, fromRight)
    }
  }
  climb(lower)
  const flag = anchor()
  climb(upper)
  return {
    name,
    theme,
    fruit,
    tip,
    mode: 'tower',
    width: 24 * 16,
    start,
    flag,
    goal: anchor(),
    ...map.finish(storm),
  }
}

export const spires = [
  spire('枝间风铃', 0, 'apple', '乘风上到树梢，绕到枝头取回挂着钥匙的风铃', [branch, sail], [lanterns, orchard]),
  spire('云港水梯', 5, 'kiwi', '搭上横移梯，利用弹簧登上两层长廊', [escalator, cannon], [axle, piston], true),
  spire('莲灯宝库', 2, 'cherries', '先取远侧钥匙，再回到中间找下一层台阶', [balcony, branch], [twins, sail]),
  spire(
    '铜叶齿轮',
    1,
    'orange',
    '刀轮后面有落脚点，连跳时别急着换边',
    [gears, chimes],
    [escalator, furnace],
    true,
  ),
  spire('银羽塔楼', 4, 'bananas', '利用头顶巡鸟弹起，小心枝杈间的尖刺', [nest, thicket], [sail, needles, branch]),
  spire(
    '岩浆涌口',
    3,
    'pineapple',
    '熔潮追上前要踩稳弹簧，风口会把你送得更高',
    [cannon, geysers],
    [furnace, pier, piston],
    true,
    28,
  ),
  spire('极光表盘', 6, 'melon', '电栅从台阶边缘升起，等熄灭再往上跳', [dial, arc], [diode, chimes, ladder]),
  spire(
    '沉船起重机',
    5,
    'kiwi',
    '先在栈桥尽头取钥匙，再借升降架返回',
    [hangar, crane],
    [scale, vane, escalator],
    true,
  ),
  spire('百花巢穴', 0, 'strawberry', '避开蜂刺，乘风到阁楼里拿钥匙', [orchard, hollow, nest], [loft, switchback]),
  spire(
    '风雪阶梯',
    6,
    'cherries',
    '雪线追上来前，在碎台之间来回换边',
    [snow, sail, chimes],
    [vane, keel],
    false,
    34,
  ),
  spire(
    '双星密钥',
    7,
    'apple',
    '同层有两枚钥匙，思考如何先抵达对面再折返',
    [twins, lock],
    [vault, scale, balcony],
    true,
  ),
  spire(
    '绝壁飞帆',
    4,
    'orange',
    '把风柱当作临时落脚点，连续冲过浮台与电栅',
    [vane, piston, pier],
    [ladder, arc, torrent],
    true,
    39,
  ),
  spire(
    '钟楼回廊',
    1,
    'pineapple',
    '升降架下方还藏着一层，带着钥匙绕回钟楼',
    [scale, fulcrum, hangar],
    [circuit, dial],
  ),
  spire(
    '幽火树洞',
    0,
    'kiwi',
    '借幽灵现身时弹起，取钥匙再绕过火炉',
    [loft, thicket, lanterns],
    [vault, keel, furnace],
    true,
  ),
  spire(
    '腾云九霄',
    4,
    'strawberry',
    '风井连着风井，在最高点换边补跳',
    [geysers, torrent, sail],
    [hollow, arc, vane],
    false,
    44,
  ),
  spire(
    '寒鸦信标',
    6,
    'melon',
    '沿墙寻找钥匙，避开路中飞鸟和电栅',
    [circuit, nest, diode],
    [lanterns, helix, crane],
    true,
  ),
  spire(
    '赤铁摇篮',
    3,
    'bananas',
    '连续踏上弹簧越过刀轮，小心喷口的间隙',
    [piston, furnace, ladder],
    [gears, keel, cannon],
    false,
    37,
  ),
  spire(
    '旋涡渡口',
    5,
    'cherries',
    '浮台是换边的机会，临近塔顶还有紧凑的碎台',
    [axle, escalator, switchback],
    [pier, gears, snow],
    true,
    39,
  ),
  spire(
    '机关星盘',
    7,
    'orange',
    '分清每道电栅的时钟，留心支路尽头的钥匙',
    [lock, dial, circuit],
    [arc, fulcrum, diode],
  ),
  spire(
    '晚钟飞阁',
    2,
    'strawberry',
    '每个岔口先找钥匙，最后到对面取双星',
    [vault, balcony, crane],
    [hangar, loft, twins],
    true,
  ),
  spire(
    '深炉熔芯',
    3,
    'pineapple',
    '在熔潮上方折返，依次穿越刀轮、炉口和弹簧',
    [furnace, gears, needles],
    [torrent, ladder, geysers],
    true,
    42,
  ),
  spire(
    '逆光风暴',
    4,
    'kiwi',
    '高台电栅交替通电，乘风穿过中央空隙',
    [arc, helix, keel],
    [diode, sail, ladder],
    false,
    43,
  ),
  spire(
    '千层冰塔',
    6,
    'melon',
    '碎台和横移梯左右交替，最后一段一鼓作气',
    [chimes, snow, axle, icefall],
    [escalator, switchback, hollow],
    false,
    40,
  ),
  spire(
    '群星天顶',
    7,
    'apple',
    '雷潮和电栅同时逼近，穿过螺旋台阶直上塔顶',
    [ladder, geysers, diode],
    [vane, helix, piston, crown],
    true,
    48,
  ),
]
