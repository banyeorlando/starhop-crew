import { at, crumble, fire, foe, ground, island, lift, saw, spots, spikes } from '../schema.ts'
import type { Level } from '../schema.ts'
import type { BayDoor, BayItem, BayItemKind, BayLock, BayRoom } from './types.ts'

type Layout = Pick<Level, 'start' | 'platforms' | 'fruitSpots'> &
  Partial<Pick<Level, 'springs' | 'hazards' | 'enemies' | 'fruit'>> &
  Pick<BayRoom, 'doors' | 'items'>

function room(
  id: string,
  name: string,
  col: number,
  row: number,
  biome: BayRoom['biome'],
  weather: BayRoom['weather'],
  tip: string,
  layout: Layout,
): BayRoom {
  const { doors, items, ...field } = layout
  return {
    id,
    name,
    col,
    row,
    biome,
    weather,
    doors,
    items,
    tip,
    level: {
      name,
      tip,
      mode: 'keys',
      width: 448,
      duration: 0,
      theme: 5,
      tokens: [],
      goal: at(-10, -10),
      rules: { exitOpen: () => false },
      fruit: 'melon',
      springs: [],
      hazards: [],
      enemies: [],
      ...field,
    },
  }
}
function door(to: string, x: number, y: number, lock?: BayLock): BayDoor {
  return { to, ...at(x, y), lock }
}

function item(kind: BayItemKind, label: string, x: number, y: number, lock?: BayLock): BayItem {
  return { kind, label, ...at(x, y), lock }
}
const crew = (name: string, x: number, y: number) => item('crew', name, x, y)
const chest = (name: string, x: number, y: number, lock?: BayLock) => item('chest', name, x, y, lock)
const hook = (x: number, y: number) => item('anchor', '抓钩环', x, y)
const echo = (x: number, y: number) => item('echo', '回声踏板', x, y)
const pad = (x: number, y: number) => item('pad', '实体踏板', x, y)
const rock = (x: number, y: number, h: number): BayItem => ({
  ...item('rock', '裂纹岩', x, y),
  height: h * 16,
})
const electric = (x: number, y: number, h: number): BayItem => ({
  ...item('electric', '脉冲闸', x, y),
  height: h * 16,
})
const button = (order: number, x: number, y: number): BayItem => ({
  ...item('switch', '潮汐钮', x, y),
  order,
})
const bell = (order: number, x: number, y: number): BayItem => ({
  ...item('bell', '鸣潮钟', x, y),
  order,
})

// The town connects the cliff and tunnel routes. A safe first screen lets players try the controls.
export const rooms: BayRoom[] = [
  room('port', '晨星港', 0, 2, 'port', 'clear', '靠近门互动，右往鱼市，上方是苗圃', {
    start: at(4, 14),
    doors: [door('garden', 5, 7), door('wharf', 26, 14)],
    items: [item('note', '港口航海图', 9, 14), chest('海螺罗盘', 21, 7), hook(17, 4.5)],
    platforms: [ground(0, 14, 28), island(2, 7, 6), island(9, 11, 5), island(18, 7, 6)],
    springs: spots([15.5, 14]),
    fruit: 'orange',
    fruitSpots: spots(
      [6, 12.5],
      [7.5, 11.5],
      [10.5, 9.5],
      [7, 6],
      [3, 5.5],
      [14.5, 10.5],
      [17, 8],
      [19, 5.5],
      [24, 11],
      [24.5, 12.5],
    ),
  }),
  room('garden', '珊瑚苗圃', 0, 1, 'port', 'clear', '让回声站上蓝板，自己登上另一块板', {
    start: at(2, 14),
    doors: [door('port', 2, 14), door('climb', 26, 8)],
    items: [echo(7, 14), pad(21, 8), chest('珊瑚盆景', 3, 6, 'echo'), hook(10, 5)],
    platforms: [ground(0, 14, 28), island(1, 6, 5), island(8, 10, 6), island(18, 8, 10)],
    fruit: 'kiwi',
    fruitSpots: spots([4, 13], [9, 12], [12, 9], [7, 7], [5, 5], [16, 7], [19, 6], [24, 7]),
  }),
  room('wharf', '鱼市栈桥', 1, 2, 'port', 'clear', '向上点灯，向右开闸，下方通向暗室', {
    start: at(2, 14),
    doors: [door('port', 2, 14), door('climb', 10, 6), door('gate', 26, 11), door('grotto', 16, 14)],
    items: [crew('领航员小满', 20, 7), hook(15, 4)],
    platforms: [
      ground(0, 14, 28),
      island(3, 10, 5),
      island(8, 6, 5),
      island(13, 10, 4),
      island(18, 7, 5),
      island(23, 11, 5),
    ],
    enemies: [foe('slime', 9.5, 14, 2)],
    fruit: 'apple',
    fruitSpots: spots([4.5, 9], [7, 9], [11.5, 5], [14, 8.7], [17, 6], [21.5, 6], [24, 10], [19, 13], [11, 12.5]),
  }),
  room('gate', '三色水闸', 2, 2, 'port', 'rain', '按编号互动三个按钮，最后扳动高处水闸', {
    start: at(2, 14),
    doors: [door('wharf', 2, 14), door('basin', 26, 14, 'drained'), door('prism', 14, 14, 'drained')],
    items: [button(1, 6, 10), button(2, 21, 10), button(3, 10, 7), item('drained', '开闸退潮', 17, 5, 'sequence')],
    platforms: [ground(0, 14, 28), island(4, 10, 5), island(8, 7, 4), island(15, 5, 5), island(19, 10, 5)],
    hazards: [spikes(9, 14, 2), spikes(18, 14, 2)],
    fruit: 'cherries',
    fruitSpots: spots(
      [3.5, 11],
      [7.5, 9],
      [11.5, 6],
      [14, 7],
      [18.5, 4],
      [20.5, 7.5],
      [23, 9],
      [24.5, 12],
      [12.5, 12],
    ),
  }),
  room('basin', '退潮泻湖', 3, 2, 'wreck', 'mist', '退潮后，可从这里返回水闸或登上升降台', {
    start: at(2, 14),
    doors: [door('gate', 2, 14), door('lift', 13, 6, 'lift'), door('reef', 26, 9)],
    items: [crew('修船工阿杜', 22, 14), electric(17, 14, 5), hook(8, 4.5)],
    platforms: [ground(0, 14, 28), island(5, 10, 5), island(11, 6, 5), lift(17, 8, 4), island(23, 9, 5)],
    hazards: [fire(10, 14, 0.4)],
    enemies: [foe('snail', 6, 14, 1.5)],
    fruit: 'pineapple',
    fruitSpots: spots([5, 9], [8, 9], [11, 5], [15, 5], [17, 6], [21, 7], [24, 8], [20, 13]),
  }),
  // Above the harbour. The cable car bypasses the wind bridge, but never the echo lock.
  room('climb', '风筝崖', 1, 1, 'cliff', 'wind', '踩弹簧后还能二段跳，顶层和机房都通往合鸣庭院', {
    start: at(7, 14),
    doors: [door('garden', 2, 11), door('wind', 13, 5), door('mill', 26, 9), door('wharf', 7, 14)],
    items: [hook(11, 3), hook(20, 5), rock(16, 14, 4), chest('鲤鱼风筝', 24, 14)],
    platforms: [ground(0, 14, 28), island(0, 11, 5), island(10, 5, 6), crumble(19, 8), island(23, 9, 5)],
    springs: spots([9.5, 14]),
    enemies: [foe('bird', 22, 5.8, 2.1)],
    fruit: 'strawberry',
    fruitSpots: spots([4, 10], [9, 11], [10, 8], [12, 6.5], [15, 4], [18, 6], [20, 7], [24, 8], [22, 13]),
  }),
  room('wind', '风轮悬桥', 1, 0, 'cliff', 'wind', '等水柱消退后搭浮台，碎桥只能停一瞬', {
    start: at(2, 14),
    doors: [door('climb', 2, 14), door('choir', 26, 7)],
    items: [hook(12, 4), crew('气象员多云', 18, 13)],
    platforms: [
      ground(0, 14, 6),
      crumble(8, 11),
      lift(12, 8, 5),
      island(15, 13, 6),
      crumble(20, 10),
      ground(23, 7, 5),
    ],
    hazards: [saw(11, 14, 1.3)],
    fruit: 'apple',
    fruitSpots: spots([4, 13], [7, 11], [9, 10], [12, 7], [16, 7], [19.5, 12], [21, 9], [24, 6]),
  }),
  room('choir', '合鸣庭院', 2, 0, 'cliff', 'clear', '录下左侧蓝板的落脚动作，再去右侧同时点亮双板', {
    start: at(2, 14),
    doors: [door('wind', 2, 14), door('lamp', 26, 7, 'echo'), door('mill', 14, 14)],
    items: [echo(5, 7), pad(22, 11), hook(7, 4)],
    platforms: [
      ground(0, 14, 28),
      island(2, 7, 6),
      island(8, 11, 4),
      island(13, 8, 4),
      island(19, 11, 5),
      island(24, 7, 4),
    ],
    hazards: [spikes(17, 14, 2)],
    fruit: 'cherries',
    fruitSpots: spots([4, 6], [7, 6], [10, 10], [12, 8], [15, 7], [17.5, 9], [20, 10], [23, 9], [24.5, 6]),
  }),
  room('lamp', '日晷灯塔', 3, 0, 'cliff', 'mist', '避开灯芯的火舌，登顶让航标重亮', {
    start: at(2, 14),
    doors: [door('choir', 2, 14), door('nest', 26, 6, 'lamp'), door('lift', 25, 14, 'lamp')],
    items: [item('lamp', '点亮灯塔', 14, 5), hook(9, 4), electric(20, 14, 4)],
    platforms: [ground(0, 14, 28), island(5, 10, 5), island(11, 5, 6), island(18, 10, 4), island(23, 6, 5)],
    springs: spots([4, 14]),
    hazards: [fire(7.5, 10, 1.6), fire(16, 14, 0.8)],
    enemies: [foe('bat', 18, 7, 1.6)],
    fruit: 'orange',
    fruitSpots: spots(
      [4, 12],
      [4, 9],
      [8.5, 9],
      [10.5, 6],
      [12.5, 4],
      [15.5, 4],
      [19, 8],
      [21, 9],
      [24, 5],
      [22, 13],
    ),
  }),
  room('nest', '穹顶鸟巢', 4, 0, 'cliff', 'wind', '清除鸟群，取回失落的宝藏', {
    start: at(2, 14),
    doors: [door('lamp', 2, 14), door('eye', 26, 14)],
    items: [chest('金羽胸针', 14, 5, 'clear'), hook(22, 4)],
    platforms: [ground(0, 14, 28), island(3, 10, 5), island(11, 5, 6), island(20, 10, 5)],
    enemies: [foe('bird', 6, 9, 1.6), foe('chicken', 14, 14, 2), foe('bird', 21, 9, 1.6)],
    fruit: 'bananas',
    fruitSpots: spots([4, 9], [7, 8], [10, 6], [12, 4], [16, 4], [18, 6], [21, 8], [24, 9], [14, 11]),
  }),
  room('mill', '缆车机房', 2, 1, 'cliff', 'mist', '借缆车越过锯轮，升降台通电后可走近道', {
    start: at(2, 14),
    doors: [door('climb', 2, 14), door('choir', 23, 5), door('lift', 26, 14, 'lift')],
    items: [hook(11, 5), hook(21, 3), rock(19, 14, 4)],
    platforms: [ground(0, 14, 7), lift(8, 10, 5), crumble(16, 7), island(20, 5, 6), ground(17, 14, 11)],
    springs: spots([22, 14]),
    hazards: [saw(12, 13, 3.1)],
    fruit: 'kiwi',
    fruitSpots: spots([5, 13], [8, 9], [12, 9], [16, 6], [19.5, 4], [24, 6.5], [22, 9], [24, 13]),
  }),
  room('lift', '星轨升降台', 3, 1, 'cliff', 'wind', '接通缆车和泻湖，巨鲸战中获得弹簧支援', {
    start: at(12, 6),
    doors: [
      door('lamp', 12, 6, 'lamp'),
      door('mill', 2, 11, 'lift'),
      door('eye', 26, 11),
      door('basin', 21, 14, 'lift'),
    ],
    items: [item('lift', '修复升降台', 7, 14), electric(16, 14, 5), hook(16, 4)],
    platforms: [ground(0, 14, 28), island(0, 11, 5), island(9, 6, 6), island(23, 11, 5), lift(18, 8, 3)],
    hazards: [saw(11.5, 13, 1.4)],
    fruit: 'melon',
    fruitSpots: spots([4, 10], [5.5, 12.5], [9, 7.5], [13.5, 5], [17, 7], [21, 7], [24, 10], [19, 13]),
  }),
  room('grotto', '萤砂洞', 1, 3, 'cave', 'mist', '电闸可用瞬移穿越，也可经岩壁上方绕行', {
    start: at(2, 10),
    doors: [door('wharf', 2, 10), door('prism', 26, 14)],
    items: [chest('萤砂怀表', 16, 14), electric(12, 14, 6), hook(14, 3.5), rock(20, 14, 4)],
    platforms: [island(0, 10, 5), ground(0, 14, 28), island(6, 7, 4), crumble(14, 6), island(20, 8, 5)],
    hazards: [spikes(6, 14, 2)],
    enemies: [foe('ghost', 17, 9, 1.6)],
    fruit: 'kiwi',
    fruitSpots: spots([4, 9], [7, 6], [11, 5], [15, 5], [18, 6], [21, 7], [24, 9.5], [18, 13], [9, 13]),
  }),
  room('prism', '镜潮暗室', 2, 3, 'cave', 'clear', '留下回声压住低处蓝板，利用升降浮台登上实体板', {
    start: at(2, 14),
    doors: [door('grotto', 2, 14), door('gate', 14, 5, 'drained'), door('wreck', 26, 14, 'echo')],
    items: [echo(7, 14), pad(22, 7), hook(19, 4)],
    platforms: [
      ground(0, 14, 10),
      island(4, 10, 5),
      lift(10, 9, 6),
      island(12, 5, 5),
      island(19, 7, 6),
      ground(18, 14, 10),
    ],
    hazards: [saw(14, 14, 2.2)],
    fruit: 'strawberry',
    fruitSpots: spots([4, 13], [6, 9], [9, 8], [12, 4], [16, 4], [19, 6], [23, 6], [24, 10], [21, 13]),
  }),
  room('wreck', '海燕号船腹', 3, 3, 'wreck', 'mist', '下砸击碎船舱隔板，或从桅杆上绕过', {
    start: at(2, 14),
    doors: [door('prism', 2, 14), door('engine', 26, 8)],
    items: [crew('钟匠小贝', 22, 14), chest('沉船日志', 5, 5), rock(12, 14, 6), hook(9, 4)],
    platforms: [
      ground(0, 14, 28),
      island(2, 5, 6),
      island(7, 10, 4),
      island(14, 6, 4),
      crumble(19, 10),
      island(23, 8, 5),
    ],
    hazards: [fire(16, 14, 0.2)],
    enemies: [foe('snail', 5.5, 14, 1.5), foe('bat', 21, 6, 2.1)],
    fruit: 'bananas',
    fruitSpots: spots([3, 4], [7, 4], [8, 9], [10, 9], [13, 6], [16, 5], [20, 9], [24, 7], [24, 13]),
  }),
  room('engine', '余烬轮机舱', 4, 3, 'wreck', 'clear', '清空轮机舱，登上投炉台为轮机供能', {
    start: at(2, 14),
    doors: [door('wreck', 2, 14), door('reef', 26, 6, 'engine')],
    items: [item('engine', '启动轮机', 13, 6, 'clear'), hook(9, 4)],
    platforms: [ground(0, 14, 28), island(3, 10, 5), island(10, 6, 6), island(17, 10, 5), island(23, 6, 5)],
    hazards: [fire(8, 14, 1.4), fire(16, 14, 0.15)],
    enemies: [foe('mushroom', 5.5, 10, 1.5), foe('bunny', 12, 14, 1.7), foe('chicken', 20, 10, 1.65)],
    fruit: 'orange',
    fruitSpots: spots(
      [4, 9],
      [7, 9],
      [9.5, 6.5],
      [11.5, 5],
      [15, 5],
      [19, 9],
      [21, 8],
      [24, 5],
      [22, 13],
      [12, 13],
    ),
  }),
  room('reef', '雷鸣礁盘', 4, 2, 'storm', 'rain', '从上方踩掉礁石上的守卫，跳过贴地浪潮', {
    start: at(2, 14),
    doors: [door('basin', 2, 14), door('pier', 26, 9, 'clear'), door('engine', 21, 14, 'engine')],
    items: [chest('琉璃航标', 15, 5, 'clear'), hook(18, 3.5)],
    platforms: [ground(0, 14, 28), island(5, 10, 5), island(12, 5, 6), crumble(19, 8), island(22, 9, 6)],
    enemies: [foe('slime', 8, 10, 1.35), foe('duck', 14, 14, 2.1)],
    fruit: 'apple',
    fruitSpots: spots([5, 9], [8, 9], [11, 7], [13, 4], [16.5, 4], [20, 7], [23, 8], [19.5, 11.5], [8, 13]),
  }),
  room('pier', '断桅码头', 5, 2, 'storm', 'rain', '修好吊桥可直达观测站，也能减弱巨鲸的浪潮', {
    start: at(2, 14),
    doors: [door('reef', 2, 14), door('eye', 4, 6, 'bridge'), door('whale', 26, 7, 'ready')],
    items: [item('bridge', '升起吊桥', 15, 14), hook(10, 4), rock(20, 14, 5)],
    platforms: [ground(0, 14, 28), island(1, 6, 6), island(7, 10, 4), lift(12, 7, 6), island(23, 7, 5)],
    hazards: [spikes(11, 14, 2)],
    enemies: [foe('ghost', 21, 6, 1.5)],
    fruit: 'pineapple',
    fruitSpots: spots([2.5, 5], [6, 5], [8, 9], [10, 9], [14, 6], [17, 6], [22, 6], [24, 6], [17, 13]),
  }),
  room('eye', '暴雨观测站', 4, 1, 'storm', 'rain', '雷光锁定脚下位置，等预警出现再躲开', {
    start: at(2, 14),
    doors: [
      door('lift', 2, 14),
      door('nest', 6, 6, 'lamp'),
      door('whale', 26, 8, 'ready'),
      door('pier', 21, 14, 'bridge'),
    ],
    items: [chest('追风海图', 14, 5), electric(17, 14, 5), hook(18.5, 3.5)],
    platforms: [
      ground(0, 14, 28),
      island(3, 6, 6),
      island(8, 10, 5),
      island(12, 5, 5),
      crumble(19, 7),
      island(23, 8, 5),
    ],
    springs: spots([5.5, 14], [24, 14]),
    hazards: [saw(12, 13, 2.2)],
    fruit: 'cherries',
    fruitSpots: spots([4, 5], [8, 5], [10, 9], [12.5, 4], [16, 4], [20, 6], [24, 7], [22.5, 12]),
  }),
  room('whale', '鲸歌深渊', 5, 1, 'storm', 'rain', '回避水柱和浪潮，在亮起的鸣潮钟前互动破除诅咒', {
    start: at(2, 14),
    doors: [door('eye', 2, 14), door('pier', 26, 14)],
    items: [bell(1, 5, 10), bell(2, 14, 7), bell(3, 23, 10), hook(10, 4.5), hook(18, 4.5)],
    platforms: [ground(0, 14, 28), island(2, 10, 6), island(11, 7, 6), island(20, 10, 6)],
    fruit: 'melon',
    fruitSpots: spots(
      [3.5, 8.5],
      [7, 9],
      [10, 7],
      [12.5, 6],
      [15.5, 6],
      [18, 7],
      [21, 9],
      [24.5, 9],
      [12, 13],
      [16, 13],
    ),
  }),
]
export const byId = new Map(rooms.map((r) => [r.id, r]))

// The relay charts share the coastal palette, fixtures and coordinate system.
export { room, door, rock, hook, electric, echo, pad }
