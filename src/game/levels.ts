import { trails, towers } from './courses/traversal.ts'
import { keys, runes } from './courses/puzzles.ts'
import { bosses, survival } from './courses/showdowns.ts'
import { arenas } from './courses/arena.ts'
import { type CourseEntry, type Mode, modeNames } from './schema.ts'
export * from './schema.ts'

export const modes: Mode[] = ['trail', 'keys', 'arena', 'tower', 'runes', 'survive', 'boss']
export const ranks = ['启程', '进阶', '险境', '大师']
export const info: Record<Mode, { name: string; intro: string; trail: string; color: string }> = {
  trail: { name: '疾风横越', intro: '跨越悬崖，抢在风暴前夺杯', trail: '流金', color: '#ffcd45' },
  keys: { name: '密室寻钥', intro: '穿过传送环，集齐钥匙开门', trail: '潮汐', color: '#66f3e5' },
  arena: { name: '怪物清场', intro: '踩倒敌群，瓦解护盾与增援', trail: '火花', color: '#ff8659' },
  tower: { name: '高塔攀登', intro: '借风跳跃，攀上云端的塔顶', trail: '冰晶', color: '#77c8ff' },
  runes: { name: '符文解谜', intro: '切换机关，依次激活符文', trail: '幻梦', color: '#d4a6ff' },
  survive: { name: '极限生存', intro: '躲开持续攻势，坚持到最后', trail: '翡翠', color: '#9bfa6b' },
  boss: { name: '首领对决', intro: '看准破绽，击败强敌', trail: '蔷薇', color: '#ff81a3' },
}
export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && Object.hasOwn(modeNames, value)
}

const groups: Record<Mode, CourseEntry[]> = {
  trail: trails,
  keys,
  arena: arenas,
  tower: towers,
  runes,
  survive: survival,
  boss: bosses,
}
export const CHAPTER_SIZE = 12
export const chapters = ['初航', '远行', '巅峰']
export const chapterRanks = [ranks, ['探路', '破阵', '涉险', '破浪'], ['疾行', '绝境', '极限', '传奇']]
// Keep the original 84 indices stable for old routes and workshop templates.
const entries = chapters.flatMap((_, page) =>
  modes.flatMap((mode) => groups[mode].slice(page * CHAPTER_SIZE, (page + 1) * CHAPTER_SIZE)),
)
export const levels = entries.map((entry) => entry.level)
export const routes = entries.map((entry) => entry.route)
export const stageIds = entries.map(({ level, legacy }) =>
  legacy === undefined ? level.mode + '/' + level.name : 'base/' + legacy,
)
export const byMode = Object.fromEntries(
  modes.map((mode) => [mode, levels.flatMap((level, i) => (level.mode === mode ? [i] : []))]),
) as Record<Mode, number[]>

export function rank(index: number) {
  return byMode[levels[index].mode].indexOf(index)
}
export function chapter(index: number) {
  return Math.floor(rank(index) / CHAPTER_SIZE)
}
export function onPage(index: number, page: number) {
  return byMode[levels[index].mode].slice(page * CHAPTER_SIZE, (page + 1) * CHAPTER_SIZE)
}
export function tier(index: number) {
  return Math.min(3, Math.floor(rank(index) / 3))
}
export function next(index: number): number | undefined {
  return byMode[levels[index].mode][rank(index) + 1]
}
export function numberInMode(index: number) {
  return String(rank(index) + 1).padStart(2, '0')
}

// Each recorded control lasts eight 120 Hz physics steps. Time trials always
// allow a little more than the verified perfect route, even on master courses.
export function timeLimit(index: number) {
  const best = routes[index].length / 15
  if (levels[index].mode === 'survive') return Math.ceil(best + 5 - tier(index))
  return Math.ceil(best * [1.8, 1.55, 1.4, 1.25][tier(index)] + 2)
}
