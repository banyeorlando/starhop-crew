import { offerAt } from './encounter.ts'
import { shuffled, stream, type Trip } from './route.ts'

export const relics = {
  heart: { name: '珊瑚心', max: 3, color: '#ffa3b2', effect: (n: number) => '生命上限 +' + n + '，获得时回一心' },
  shell: { name: '玄甲螺', max: 2, color: '#86f6ef', effect: (n: number) => '每间房自动挡下 ' + n + ' 次碰撞' },
  rope: { name: '救生索', max: 2, color: '#ffc976', effect: (n: number) => '每间房前 ' + n + ' 次坠落免扣心' },
  wing: { name: '飞鱼靴', max: 2, color: '#96eaff', effect: (n: number) => '落地前可多跳 ' + n + ' 次' },
  spur: { name: '雷羽', max: 3, color: '#f4b5ff', effect: (n: number) => '踩中敌人后无敌 ' + n + ' 秒' },
  magnet: { name: '潮汐磁石', max: 3, color: '#8dc9ff', effect: (n: number) => '吸果范围扩大 ' + 8 * n + ' 像素' },
  nectar: {
    name: '蜜露瓶',
    max: 3,
    color: '#ffb9ce',
    effect: (n: number) => '每收集 ' + (15 - 3 * n) + ' 颗水果回一心',
  },
  prism: {
    name: '星光棱镜',
    max: 3,
    color: '#e2bcff',
    effect: (n: number) => '主动星盾持续 ' + ((4 + 3 * n) / 5).toFixed(1) + ' 秒',
  },
  coil: {
    name: '蓄电珊瑚',
    max: 3,
    color: '#a6fbff',
    effect: (n: number) => '本房每 ' + (10 - 2 * n) + ' 颗水果充一格星盾',
  },
  pouch: {
    name: '聚砂袋',
    max: 3,
    color: '#ffdb76',
    effect: (n: number) => '每过一站额外获得 ' + 4 * n + ' 星砂',
  },
  bell: {
    name: '航海钟',
    max: 3,
    color: '#aceac5',
    effect: (n: number) => '拿钥匙、亮符文或激活旗帜时无敌 ' + n + ' 秒',
  },
  scale: {
    name: '金鳞',
    max: 3,
    color: '#ffe3a6',
    effect: (n: number) => '无伤通过时额外获得 ' + n * 100 + ' 分',
  },
}
export type Relic = keyof typeof relics
export type Inventory = Partial<Record<Relic, number>>
export type Choice = Relic | 'heal' | 'sand' | 'points'
export const itemIds = Object.keys(relics) as Relic[]
export const isRelic = (name: string): name is Relic => Object.hasOwn(relics, name)
export const supplies = {
  heal: { name: '热汤', desc: '恢复两颗心', color: '#ffb3af', icon: 'heart' },
  sand: { name: '星砂箱', desc: '带走 20 星砂', color: '#ffdc79', icon: 'pouch' },
  points: { name: '旧航海图', desc: '获得 500 分', color: '#87efff', icon: 'scale' },
} as const
export const combos = [
  { pair: ['shell', 'rope'], name: '深海救援', effect: '每房多一次坠落保护' },
  { pair: ['magnet', 'nectar'], name: '丰收季', effect: '每次回血少需两颗水果' },
  { pair: ['prism', 'coil'], name: '双星环', effect: '每房多一格初始星盾' },
  { pair: ['wing', 'spur'], name: '雷翼', effect: '空中翻跳时无敌半秒' },
  { pair: ['heart', 'bell'], name: '胜利钟声', effect: '击败首领后回满生命' },
  { pair: ['pouch', 'scale'], name: '黄金潮', effect: '金鳞加分翻倍' },
] as const
export function activeCombos(bag: Inventory) {
  return combos.filter(({ pair }) => pair.every((k) => bag[k]))
}
export function bonuses(t: Trip) {
  const b = t.bag
  return {
    capacity: 3 + (b.heart ?? 0),
    hearts: t.hearts,
    guards: (b.shell ?? 0) + (t.pact === 'lantern' ? 2 : 0),
    ropes: (b.rope ?? 0) + Number(!!(b.shell && b.rope)),
    jumps: b.wing ?? 0,
    magnet: (b.magnet ?? 0) * 8,
    bite: b.nectar ? 15 - b.nectar * 3 - (b.magnet ? 2 : 0) : Infinity,
    shield: (4 + (b.prism ?? 0) * 3) / 5,
    energy: t.pact === 'silent' ? 0 : (b.prism && b.coil ? 2 : 1) + (t.pact === 'storm' ? 2 : 0),
    charge: t.pact !== 'silent' && b.coil ? 10 - 2 * b.coil : Infinity,
    landing: !!(b.wing && b.spur),
    bossHeal: !!(b.heart && b.bell),
    perfectBonus: (b.scale ?? 0) * (b.pouch ? 200 : 100),
  }
}
export const REPAIR_COST = 12
export const ROLL_COST = 8
export function price(t: Trip, id: Relic) {
  const level = t.bag[id] ?? 0
  return !level || level >= relics[id].max ? Infinity : level === 1 ? 18 : 28
}
const between = (t: Trip) => t.phase === 'route' || t.phase === 'prize'
export function repair(t: Trip) {
  if (!between(t) || t.sand < REPAIR_COST || t.hearts >= bonuses(t).capacity) return false
  t.sand -= REPAIR_COST
  t.hearts++
  return true
}
function award(t: Trip, id: Relic) {
  t.bag[id] = (t.bag[id] ?? 0) + 1
  if (id === 'heart') t.hearts++
  if (id === 'nectar' || id === 'magnet') t.nectar = Math.min(t.nectar, bonuses(t).bite - 1)
}
export function upgrade(t: Trip, id: Relic) {
  if (!between(t) || t.sand < price(t, id)) return false
  t.sand -= price(t, id)
  award(t, id)
  return true
}

export function draft(t: Trip): Choice[] {
  if (t.phase !== 'draft' && t.phase !== 'prize') return []
  const draw = stream(t.seed, t.cleared, 8 + t.roll)
  const pool = shuffled(
    itemIds.filter((id) => (t.bag[id] ?? 0) < relics[id].max),
    draw,
  )
  // Offer a complementary item often, while still leaving two independent options.
  const partner = pool.find(
    (id) => !t.bag[id] && combos.some((c) => c.pair.some((x) => x === id) && c.pair.some((k) => t.bag[k])),
  )
  if (partner && draw(3) !== 0) pool.unshift(...pool.splice(pool.indexOf(partner), 1))
  const offers: Choice[] = pool.slice(0, 3)
  if (offers.length < 3) offers.push('heal', 'sand', 'points')
  return offers.slice(0, 3)
}
export function reroll(t: Trip) {
  if (t.sand < ROLL_COST || !draft(t).some(isRelic)) return false
  const original = draft(t)
  for (let step = 1; step <= 8; step++) {
    const next = draft({ ...t, roll: t.roll + step })
    if (next.some((c) => !original.includes(c))) {
      t.sand -= ROLL_COST
      t.roll += step
      return true
    }
  }
  return false
}
export function equip(t: Trip, choice: Choice) {
  if (!draft(t).includes(choice)) return false
  if (isRelic(choice)) award(t, choice)
  else if (choice === 'heal') t.hearts = Math.min(bonuses(t).capacity, t.hearts + 2)
  else if (choice === 'sand') t.sand += 20
  else t.score += 500
  t.roll = 0
  t.phase = offerAt(t) ? 'encounter' : 'route'
  return true
}
