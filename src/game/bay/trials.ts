import { at, crumble, fire, ground, island, lift, saw, spots, spikes } from '../schema.ts'
import type { Point } from '../schema.ts'
import type { BayTrial, TrialGoal } from './types.ts'
import { room, door, rock, hook, electric, echo, pad } from './rooms.ts'

function goal(kind: TrialGoal['kind'], pos: Point, label: string, hint: string): TrialGoal {
  return { kind, x: pos.x, y: pos.y, label, hint }
}
const hookGoal = (x: number, y: number) =>
  goal('hook', at(x, y), '抓住金环', '忍者蛙在金环斜下方使用飞舌，拉到环边')
const launchGoal = (x: number, y: number) =>
  goal('launch', at(x, y), '粉垫弹射', '粉红侠在粉色标记处放弹垫，借力升空')
const glideGoal = (x: number, y: number) =>
  goal('glide', at(x, y), '滑翔穿环', '粉红侠在空中按住技能，从粉色圆环中心滑过')
const dashGoal = (x: number, y: number, direction: -1 | 1 = 1): TrialGoal => ({
  ...goal(
    'dash',
    at(x, y),
    direction > 0 ? '向右穿闸' : '闪移折返',
    direction > 0 ? '蓝星人站在电闸左侧，朝右闪移穿过' : '蓝星人回到电闸右侧，朝左闪移到起点',
  ),
  direction,
})
const smashGoal = (x: number, y: number) =>
  goal('smash', at(x, y), '击碎裂岩', '面具客站在裂岩上或跳到正上方，使用重击')
const echoGoal = (x: number, y: number) => goal('echo', at(x, y), '双板共鸣', '录制回声并停在蓝板，自己踩下黄板')

function trial(config: Omit<BayTrial, 'id' | 'name'>): BayTrial {
  const { room } = config
  room.level.goal = { x: room.doors[0].x, y: room.doors[0].y }
  return { ...config, id: room.id, name: room.name }
}

export const trials: BayTrial[] = [
  trial({
    team: ['frog', 'pink'],
    reward: '繁花',
    color: '#ff8fc8',
    gold: 11,
    route: 'iiXrrrrrrrrrrrrrrrrriiiQiiXrrrrrrR>rrrrrii',
    goals: [hookGoal(8, 5), launchGoal(16, 14)],
    room: room('canopy', '呢喃树冠', 0, 0, 'cliff', 'clear', '飞舌越过树梢，再用弹垫弹上右侧高台', {
      start: at(2, 14),
      doors: [door('finish', 25, 5)],
      items: [hook(8, 5)],
      platforms: [ground(0, 14, 7), island(6, 8, 6), ground(12, 14, 9), island(21, 5, 7)],
      fruit: 'strawberry',
      fruitSpots: spots([4, 11], [5.5, 9], [11, 5], [12.5, 8], [14, 11], [18, 9], [20, 6], [22, 4]),
    }),
  }),
  trial({
    team: ['virtual', 'frog'],
    reward: '霓虹',
    color: '#60f6ff',
    gold: 13,
    route: 'rrrrrrrXrrQXrrrrrrrrrrrrrriiillXlllllllllllllQXlllliiI^^^iiI^^^iiii',
    goals: [dashGoal(7, 14), hookGoal(17, 5), dashGoal(7, 14, -1)],
    room: room('arc', '光脉灯桥', 0, 0, 'port', 'wind', '穿闸抓环后，沿反方向再次穿闸返回左侧高台', {
      start: at(2, 14),
      doors: [door('finish', 3, 7)],
      items: [electric(7, 14, 7), hook(17, 5)],
      platforms: [ground(0, 14, 14), island(0, 7, 6), crumble(15, 11), crumble(19, 11), ground(22, 8, 6)],
      hazards: [fire(13, 14, 0.3), saw(18, 14, 2.3)],
      fruit: 'kiwi',
      fruitSpots: spots([4, 13], [9, 13], [11, 13], [13, 10], [15, 7], [19, 5], [21, 6], [23, 7], [4, 10]),
    }),
  }),
  trial({
    team: ['frog', 'mask'],
    reward: '棱晶',
    color: '#bd9bff',
    gold: 16,
    route: 'rrrrXrrrrrrrrrriQXrrrCrrrrrrrrrrrllliiiiCiiXlllllllllllllliiirrrrrXrrrrrrrrR>>>rrrrrrrrrrrr',
    goals: [hookGoal(10, 4), smashGoal(14, 14), echoGoal(19, 14)],
    room: room('quarry', '晶岩矿井', 0, 0, 'cave', 'mist', '牵引登上矿柱，重击开路后由回声守住蓝板', {
      start: at(2, 14),
      doors: [door('finish', 25, 7)],
      items: [hook(10, 4), rock(14, 14, 7), echo(19, 14), pad(5, 7)],
      platforms: [ground(0, 14, 28), island(2, 7, 6), island(9, 10, 3), island(21, 7, 7)],
      hazards: [spikes(8, 14, 2)],
      fruit: 'apple',
      fruitSpots: spots([5, 11], [8.5, 7], [12, 4], [15, 5], [17, 13], [21, 13], [22, 6], [3.5, 6]),
    }),
  }),
  trial({
    team: ['pink', 'virtual'],
    reward: '风羽',
    color: '#9ef8bf',
    gold: 13,
    route: 'rrrrrrrGggggggggggggggrrrrrrQXrrQXiiiL<llllllLlllBbbbbbbbbbbL<<llllllllllll',
    goals: [
      { ...glideGoal(11, 6.5), hint: '走出左侧高台边缘，再按住技能向右滑翔' },
      glideGoal(16, 9),
      dashGoal(22, 14),
      {
        ...glideGoal(16, 4),
        direction: -1,
        label: '逆向滑翔',
        hint: '登上右侧高台，朝左按住粉红侠的技能滑过上环',
      },
    ],
    room: room('sail', '逆风帆场', 0, 0, 'cliff', 'wind', '顺风穿两环，过电闸登高再滑回左侧', {
      start: at(4, 6),
      doors: [door('finish', 1.5, 6)],
      items: [electric(22, 14, 7)],
      platforms: [ground(0, 6, 7), island(9, 12, 4), ground(15, 14, 13), island(19, 5, 5)],
      hazards: [saw(12, 14, 1.2)],
      fruit: 'melon',
      fruitSpots: spots([5.5, 5], [8, 5], [13.5, 7.5], [18, 10], [19, 13], [24, 13], [22, 4], [12, 4]),
    }),
  }),
  trial({
    team: ['mask', 'pink'],
    reward: '熔金',
    color: '#ffb044',
    gold: 10,
    route: 'rrrrRrrrXrrrrrrrrrriQXrrrrrrrrGggggggR>>>rrrrr',
    goals: [smashGoal(7, 14), launchGoal(11, 14), glideGoal(19, 9)],
    room: room('foundry', '熔心铸坊', 0, 0, 'wreck', 'clear', '击碎矿柱，从发射位起跳滑过熔炉上空', {
      start: at(2, 8),
      doors: [door('finish', 26, 6)],
      items: [rock(7, 14, 6)],
      platforms: [ground(0, 14, 14), island(0, 8, 5), lift(15, 13, 4), ground(22, 14, 6), island(23, 6, 5)],
      hazards: [fire(5, 14, 1.8), fire(23, 14, 0.7), saw(17, 15, 2)],
      fruit: 'orange',
      fruitSpots: spots([4, 7], [7, 6], [9, 13], [12, 10], [14, 7], [16, 7.5], [21.5, 6.5], [24, 5]),
    }),
  }),
  trial({
    team: ['virtual', 'mask'],
    reward: '雷纹',
    color: '#95abff',
    gold: 14,
    route: 'rrrrrrrXrrQR>rrR>rrrXrrrrrrCrrrrrrrrrriiiCL<lllL<llliiiiR>rrR>rrrrrrrrrR>rrrR>riiiiiiii',
    goals: [dashGoal(6, 14), smashGoal(15, 14), echoGoal(23, 14)],
    room: room('rifts', '风暴裂隙', 0, 0, 'storm', 'rain', '闪移与重击穿过双闸，迎着雷暴点亮双板', {
      start: at(2, 14),
      doors: [door('finish', 25, 6)],
      items: [electric(6, 14, 6), rock(15, 14, 6), echo(23, 14), pad(10, 8)],
      platforms: [ground(0, 14, 28), island(8, 8, 5), crumble(18, 10), island(22, 6, 6)],
      hazards: [spikes(11, 14, 2)],
      fruit: 'cherries',
      fruitSpots: spots([4, 13], [8, 13], [10, 11], [12, 7], [15, 6], [17, 11], [20, 13], [24.5, 12.5], [22, 5]),
    }),
  }),
]
