import { byId } from './rooms.ts'
import { bayStats } from './state.ts'
import type { BaySave } from './types.ts'

// The rescue order controls the berths in both the scene and interaction model.
const berths = [188, 295, 327, 360]
export function shipmates(save: BaySave) {
  return save.crew.flatMap((id, i) => {
    const name = byId.get(id)?.items.find((item) => item.kind === 'crew')?.label
    return name && i < berths.length ? [{ id, name, x: berths[i], y: 224 }] : []
  })
}

export function homecoming(save: BaySave) {
  const s = bayStats(save)
  return (
    Object.values(save.flags).every(Boolean) &&
    s.rooms === s.maxRooms &&
    s.chests === s.maxChests &&
    s.crew === s.maxCrew &&
    s.fruit === s.maxFruit
  )
}

export function advice(id: string, save: BaySave) {
  const f = save.flags
  switch (id) {
    case 'wharf':
      if (!f.drained) return '小满 · 鱼市往东，按顺序接通三个按钮再开闸。'
      if (!f.engine) return '小满 · 退潮了！从水闸下到暗室，穿过沉船。'
      if (!f.lamp) return '小满 · 风筝崖向上或向右，都能到合鸣庭院。'
      return f.won ? '小满 · 航道亮了，等着我们下一次出发。' : '小满 · 看海图上的金线，跟着它驶向深渊。'
    case 'basin':
      if (!f.lift) return '阿杜 · 去灯塔东边修复升降台，我送弹簧到深渊。'
      if (!f.bridge) return '阿杜 · 升起断桅码头的吊桥，就能拦住巨浪。'
      return '阿杜 · 缆绳收紧，吊桥升起。深渊的两处支援都到位了！'
    case 'wind':
      if (!f.won) return '多云 · 等雷光瞄准再移动，别急着交出二段跳。'
      return save.stormMedal === 2
        ? '多云 · 真了不起！谁能想到你能踏着风暴毫发无伤？'
        : '多云 · 去深渊敲右钟，挑战没有支援的风暴。'
    default:
      if (!f.won) return '小贝 · 第一遍从左到右，第二遍左、右、中。钟亮了再敲！'
      return '小贝 · 还想再听鲸歌吗？回到深渊，敲响正中的钟吧。'
  }
}
