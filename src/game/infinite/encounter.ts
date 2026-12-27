import { shuffled, stream, type Trip } from './route.ts'

// The player always has a guaranteed supply option. A visitor's pact lasts
// exactly one room, including if the game is closed before entering that room.
const offers = [
  {
    id: 'garden',
    place: 'garden',
    name: '珊瑚商旅',
    title: '满篮之约',
    story: '这些露珠能把水果变成星砂。把篮子装满，我再赠你一颗心。',
    effect: '每颗水果多得 2 星砂，全收集回一心',
    sand: 8,
    heart: 0,
  },
  {
    id: 'pilot',
    place: 'climb',
    name: '追风信使',
    title: '顺风急件',
    story: '船队还在等这封信。能赶在星冠时限前送到吗？',
    effect: '限时内 +500 分，超时仍有 100 分',
    sand: 0,
    heart: 1,
  },
  {
    id: 'lantern',
    place: 'lamp',
    name: '守灯人',
    title: '双灯护航',
    story: '点燃这两盏航灯，水手们会替你挡住前方的风浪。',
    effect: '多两次碰撞保护，过关返还 6 星砂',
    sand: 14,
    heart: 0,
  },
  {
    id: 'silent',
    place: 'prism',
    name: '沉默的钟匠',
    title: '无声航行',
    story: '镜潮会放大星盾的回响。收起它，静静穿过下一站。',
    effect: '本房禁用主动星盾，过关 +22 星砂',
    sand: 0,
    heart: 0,
  },
  {
    id: 'storm',
    place: 'eye',
    name: '雷云猎人',
    title: '借一道闪电',
    story: '把闪电装进瓶子里吧。多出来的电，也会落在你的盾上。',
    effect: '星盾额外充能两次，过关 +200 分',
    sand: 10,
    heart: 0,
  },
  {
    id: 'salvage',
    place: 'wreck',
    name: '沉船打捞员',
    title: '深海宝箱',
    story: '这把钥匙已经沉睡了几十年。你愿意下水一趟吗？',
    effect: '过关 +28 星砂，无伤额外 +200 分',
    sand: 0,
    heart: 1,
  },
] as const
export type Pact = (typeof offers)[number]['id']
export function offerAt(t: Trip) {
  if (t.kind !== 'rogue') return
  const n = [2, 6, 10].indexOf(t.cleared)
  if (n < 0) return
  return shuffled(offers, stream(t.seed, 0, 30))[n]
}
export const priceOf = (id: Pact) => offers.find((o) => o.id === id)!
export function resolve(t: Trip, choice: 'safe' | 'pact') {
  const guest = offerAt(t)
  if (!guest || t.phase !== 'encounter') return false
  if (choice === 'safe') t.sand += 8
  else {
    if (t.hearts <= guest.heart || t.sand < guest.sand) return false
    t.pact = guest.id
    t.hearts -= guest.heart
    t.sand -= guest.sand
  }
  t.phase = 'route'
  return true
}

export function reward(t: Trip, fruit: number, full: boolean, quick: boolean, clean: boolean) {
  let sand = 0,
    score = 0,
    heal = 0
  switch (t.pact) {
    case 'garden':
      sand = fruit * 2
      heal = Number(full)
      break
    case 'pilot':
      score = quick ? 500 : 100
      break
    case 'lantern':
      sand = 6
      break
    case 'silent':
      sand = 22
      break
    case 'storm':
      score = 200
      break
    case 'salvage':
      sand = 28
      score = clean ? 200 : 0
      break
  }
  return { sand, score, heal }
}
