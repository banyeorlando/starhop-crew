import { at, type Point } from './schema.ts'
import type { Kind } from './infinite/route.ts'

export const sites = ['chart', 'dock', 'weather', 'bell'] as const
export type Site = (typeof sites)[number]
export const cost = [3, 6]
export const buildings = {
  chart: {
    name: '航图馆',
    owner: 'wharf',
    benefits: ['可在海图上标记目的地，金线为你引路', '揭示全部地点，显示未带回的珍藏与船员'],
  },
  dock: {
    name: '修船坞',
    owner: 'basin',
    benefits: ['远航、高塔、连战出发时获 8 星砂', '出港补给提高到 16 星砂，海燕号扬帆'],
  },
  weather: {
    name: '气象台',
    owner: 'wind',
    benefits: ['可将海湾露天区域切换为晴天或雨天', '解锁顺风天气，在四处地点开启上升气流'],
  },
  bell: {
    name: '潮汐钟楼',
    owner: 'wreck',
    benefits: ['远征进入新地点时获得 3 秒保护', '远征每个地点额外抵挡一次碰撞伤害'],
  },
} as const
export const sailors = { wharf: '领航员小满', basin: '修船工阿杜', wind: '气象员多云', wreck: '钟匠小贝' }
export const climates = { local: '原貌', clear: '放晴', rain: '落雨', wind: '顺风' }
export type Climate = keyof typeof climates
export const updrafts = {
  port: at(11.5, 14),
  wharf: at(6, 14),
  climb: at(20, 14),
  lamp: at(15.5, 14),
} as Record<string, Point>

export interface Stop extends Point {
  room: string
  action: string
}
const stop = (room: string, x: number, y: number, action: string): Stop => ({ room, ...at(x, y), action })
export interface Request {
  id: string
  name: string
  story: string
  owner?: keyof typeof sailors
  site?: Site
  wood: number
  stops?: Stop[]
  target?: Kind | 'classic' | 'crew' | 'any' | 'chests'
  count?: number
}
export const requests: Request[] = [
  {
    id: 'post',
    name: '第一封港信',
    story: '港口的第一班船到了。把高台上的信送到鱼市。',
    wood: 3,
    stops: [stop('port', 11.5, 11, '取走港信'), stop('wharf', 6, 10, '投递港信')],
  },
  {
    id: 'stars',
    name: '夜航的灯火',
    story: '在经典模式攒下 6 颗星，点亮渔船的夜灯。',
    wood: 3,
    target: 'classic',
    count: 6,
  },
  {
    id: 'sail',
    name: '初次远航',
    story: '在任意无限冒险中完成一站，带回航路记录。',
    wood: 3,
    target: 'any',
    count: 1,
  },
  {
    id: 'aid',
    name: '团圆的码头',
    story: '远征救回两名船员，让岸上的朋友安心。',
    wood: 4,
    target: 'crew',
    count: 2,
  },
  {
    id: 'maps',
    site: 'chart',
    owner: 'wharf',
    name: '失落的星图',
    story: '我的图被吹散了。在苗圃、风筝崖和庭院找回三片星图。',
    wood: 5,
    stops: [
      stop('garden', 11, 10, '找回星图左页'),
      stop('climb', 21, 14, '拾取星图中页'),
      stop('choir', 15.5, 8, '拼好星图'),
    ],
  },
  {
    id: 'treasures',
    owner: 'wharf',
    name: '瓶中的远方',
    story: '从海湾找回四件珍藏，我想把它们画进新图里。',
    wood: 4,
    target: 'chests',
    count: 4,
  },
  {
    id: 'repairs',
    site: 'dock',
    owner: 'basin',
    name: '海燕号大修',
    story: '去洞里取铜销，再回船上装好齿轮，最后到轮机舱试车。',
    wood: 5,
    stops: [
      stop('grotto', 8, 7, '捡起铜销'),
      stop('wreck', 16, 6, '拧紧齿轮'),
      stop('engine', 20, 14, '试转副轮机'),
    ],
  },
  {
    id: 'logs',
    owner: 'basin',
    name: '船长日志',
    story: '试试新帆。在一次随机远航中完成 4 站。',
    wood: 4,
    target: 'rogue',
    count: 4,
  },
  {
    id: 'gauges',
    site: 'weather',
    owner: 'wind',
    name: '风从哪里来',
    story: '从悬桥到鸟巢，再到观测站。帮我沿途架好风标。',
    wood: 5,
    stops: [
      stop('wind', 23.5, 7, '升起风向旗'),
      stop('nest', 22, 10, '测量巢边风速'),
      stop('eye', 10, 10, '校准风标'),
    ],
  },
  {
    id: 'clouds',
    owner: 'wind',
    name: '云层之上',
    story: '在无尽高塔连续登上 3 层，捎回云上的气象记录。',
    wood: 4,
    target: 'tower',
    count: 3,
  },
  {
    id: 'harmony',
    site: 'bell',
    owner: 'wreck',
    name: '潮声三部曲',
    story: '在暗室收集回声，去礁盘定调，最后在断桅码头试响。',
    wood: 5,
    stops: [
      stop('prism', 4.5, 14, '采集水滴声'),
      stop('reef', 8.5, 10, '拨响音叉'),
      stop('pier', 9, 10, '敲响试音钟'),
    ],
  },
  {
    id: 'duel',
    owner: 'wreck',
    name: '胜利的节拍',
    story: '在首领连战中连胜两场，我会为你鸣钟。',
    wood: 4,
    target: 'rush',
    count: 2,
  },
]
export const requestById = (id: string) => requests.find((q) => q.id === id)
export const upgradeQuest = (site: Site) => requests.find((q) => q.site === site)!
