import { levels, stageIds, type Level, type Mode, type Point } from '../game/levels.ts'
import { type EnemyKind } from '../game/enemies.ts'
import { type Circuit, puzzleRules } from '../game/courses/puzzleRules.ts'
import { type TravelRules, type Weather, weather } from '../game/courses/travelRules.ts'

export const fruits = {
  apple: '苹果',
  cherries: '樱桃',
  orange: '橘子',
  pineapple: '菠萝',
  strawberry: '草莓',
  kiwi: '奇异果',
  bananas: '香蕉',
  melon: '西瓜',
} satisfies Record<Level['fruit'], string>

export const enemyNames = {
  mushroom: '蘑菇',
  slime: '史莱姆',
  snail: '蜗牛',
  chicken: '小鸡',
  pig: '野猪',
  bunny: '跳兔',
  duck: '鸭子',
  radish: '萝卜',
  rino: '犀牛',
  bird: '蓝鸟',
  bat: '蝙蝠',
  bee: '蜜蜂',
  fatBird: '巨鸟',
  ghost: '幽灵',
  turtle: '刺龟',
  chameleon: '变色龙',
  plant: '食人花',
  trunk: '树精',
  rock: '岩怪',
  skull: '骷髅王',
} satisfies Record<EnemyKind, string>

export type Piece = Point &
  (
    | { type: 'start' | 'goal' | 'flag' | 'fruit' | 'spring' | 'crumble' }
    | { type: 'ground' | 'island' | 'spikes'; width: number }
    | { type: 'lift' | 'saw'; travel: number }
    | { type: 'enemy'; enemy: EnemyKind; range: number; phase: number }
    | { type: 'fire'; phase: number }
    | { type: 'wind'; height: number }
    | { type: 'fence'; height: number; phase: number }
    | { type: 'token' | 'gate'; mask: number }
    | { type: 'pad'; mask: number; seconds: number }
    | { type: 'portal'; pair: number }
  )
export type Kind = Piece['type']

export const pieceNames = {
  ground: '地面',
  island: '浮台',
  lift: '移动台',
  crumble: '碎裂台',
  spring: '弹簧',
  spikes: '尖刺',
  saw: '圆锯',
  fire: '火焰',
  start: '出生点',
  goal: '终点',
  flag: '存档旗',
  fruit: '水果',
  token: '钥匙',
  enemy: '敌人',
  wind: '风场',
  fence: '电栅',
  gate: '能量门',
  pad: '压板',
  portal: '传送环',
} satisfies Record<Kind, string>

export interface Board extends Pick<Level, 'name' | 'mode' | 'width' | 'theme' | 'fruit' | 'tip' | 'duration'> {
  pieces: Piece[]
  storm: number
  logic: 'add' | 'last' | 'toggle'
  consume: boolean
  relaySeconds: number
  exitMask: number
  noMeteor: boolean
  // Only an existing, trusted stage identifier can refer to formation behaviour.
  script: string
}

export const isTravel = (mode: Mode) => mode === 'trail' || mode === 'tower'
export const isPuzzle = (mode: Mode) => mode === 'keys' || mode === 'runes'
export const hasToken = (mode: Mode) => isPuzzle(mode) || mode === 'tower'
export const hasCup = (b: Board) =>
  b.mode === 'trail' || (b.mode === 'tower' && !b.pieces.some((p) => p.type === 'token'))

export function blank(): Board {
  return {
    mode: 'trail',
    name: '未命名关卡',
    tip: '穿过平台，站到奖杯旁。',
    theme: 0,
    width: 480,
    fruit: 'apple',
    duration: 0,
    storm: 0,
    logic: 'add',
    consume: false,
    relaySeconds: 0,
    exitMask: 0,
    noMeteor: false,
    script: '',
    pieces: [
      { type: 'ground', x: 0, y: 224, width: 480 },
      { type: 'start', x: 48, y: 224 },
      { type: 'goal', x: 432, y: 224 },
    ],
  }
}

function point({ x, y }: Point): Point {
  return { x, y }
}

export function template(index: number): Board {
  const l = levels[index]
  if (!l) throw new Error('未知模板')
  const { mode, name, tip, width, fruit, theme, duration } = l
  const sky = (l.rules as TravelRules | undefined)?.weather
  const circuit = (l.rules as { circuit?: Circuit } | undefined)?.circuit
  const script = l.rules && !sky && !circuit ? stageIds[index] : ''
  const pieces: Piece[] = []
  for (const p of l.platforms) {
    if (p.kind === 'lift') pieces.push({ type: p.kind, ...point(p), travel: p.travel ?? 0 })
    else if (p.kind === 'crumble') pieces.push({ type: p.kind, ...point(p) })
    else pieces.push({ type: p.kind, ...point(p), width: p.width })
  }
  for (const p of l.hazards) {
    if (p.kind === 'spikes') pieces.push({ type: p.kind, ...point(p), width: p.width })
    if (p.kind === 'saw') pieces.push({ type: p.kind, ...point(p), travel: p.travel })
    if (p.kind === 'fire') pieces.push({ type: p.kind, ...point(p), phase: p.phase })
  }
  for (const p of l.springs) pieces.push({ type: 'spring', ...point(p) })
  for (const p of l.fruitSpots) pieces.push({ type: 'fruit', ...point(p) })
  for (const p of l.enemies)
    pieces.push({ type: 'enemy', enemy: p.kind, ...point(p), range: p.range, phase: p.phase })
  for (const p of sky?.gusts ?? []) pieces.push({ type: 'wind', ...p })
  for (const p of sky?.gates ?? []) pieces.push({ type: 'fence', ...p })
  for (const p of circuit?.pads ?? []) pieces.push({ type: 'pad', ...p, seconds: p.seconds ?? 0 })
  for (const p of circuit?.gates ?? []) pieces.push({ type: 'gate', ...p, y: 224 })
  circuit?.portals?.forEach((ends, pair) => {
    for (const end of ends) pieces.push({ type: 'portal', ...point(end), pair: pair + 1 })
  })
  l.tokens.forEach((token, i) => pieces.push({ type: 'token', ...point(token), mask: circuit?.locks?.[i] ?? 0 }))
  if (l.flag) pieces.push({ type: 'flag', ...point(l.flag) })
  pieces.push({ type: 'start', ...point(l.start) }, { type: 'goal', ...point(l.goal) })
  return {
    mode,
    name,
    tip,
    width,
    fruit,
    theme,
    duration,
    pieces,
    script,
    storm: sky?.storm ?? 0,
    logic: circuit?.logic ?? 'add',
    consume: circuit?.consume ?? false,
    relaySeconds: circuit?.relaySeconds ?? 0,
    exitMask: circuit?.exitMask ?? 0,
    noMeteor: !!l.noMeteor,
  }
}

function formation(b: Board, l: Level) {
  const source = levels[stageIds.indexOf(b.script)]
  if (!source?.rules || source.mode !== b.mode || !['boss', 'arena', 'survive'].includes(b.mode))
    throw new Error('未知关卡脚本')
  if (
    source.enemies.length !== l.enemies.length ||
    source.enemies.some((e, i) => {
      const actual = l.enemies[i]
      return (
        e.kind !== actual.kind ||
        e.x !== actual.x ||
        e.y !== actual.y ||
        e.range !== actual.range ||
        e.phase !== actual.phase
      )
    })
  )
    throw new Error('原版编队与脚本不符，请先解除编队锁定')
  l.enemies = source.enemies.map((enemy) => ({ ...enemy }))
  l.rules = source.rules
}

// Only data is persisted. Collision and timing are evaluated by the game itself.
export function compile(b: Board): Level {
  const { mode, name, width, tip, fruit, theme, duration } = b
  const anchor = (kind: Kind) => {
    const p = b.pieces.find((piece) => piece.type === kind)
    if (!p) throw new Error('缺少' + pieceNames[kind])
    return point(p)
  }
  const l: Level = {
    mode,
    name,
    width,
    tip,
    fruit,
    theme,
    duration,
    noMeteor: b.noMeteor,
    start: anchor('start'),
    goal: anchor('goal'),
    platforms: [],
    enemies: [],
    springs: [],
    hazards: [],
    tokens: [],
    fruitSpots: [],
  }
  const sky: Weather = { storm: b.storm }
  const c: Circuit = { exitMask: b.exitMask, consume: b.consume, relaySeconds: b.relaySeconds }
  if (b.logic !== 'add') c.logic = b.logic
  const links = new Map<number, Point[]>()
  for (const p of b.pieces) {
    const { x, y } = p
    switch (p.type) {
      case 'start':
      case 'goal':
        break
      case 'flag':
        l.flag = { x, y }
        break
      case 'ground':
      case 'island':
        l.platforms.push({ kind: p.type, x, y, width: p.width })
        break
      case 'crumble':
        l.platforms.push({ kind: p.type, x, y, width: 32 })
        break
      case 'lift':
        l.platforms.push({ kind: p.type, x, y, width: 64, travel: p.travel })
        break
      case 'saw':
        l.hazards.push({ kind: p.type, x, y, travel: p.travel })
        break
      case 'spikes':
        l.hazards.push({ kind: p.type, x, y, width: p.width })
        break
      case 'fire':
        l.hazards.push({ kind: p.type, x, y, phase: p.phase })
        break
      case 'enemy':
        l.enemies.push({ kind: p.enemy, x, y, range: p.range, phase: p.phase })
        break
      case 'fruit':
        l.fruitSpots.push({ x, y })
        break
      case 'spring':
        l.springs.push({ x, y })
        break
      case 'wind':
        ;(sky.gusts ??= []).push({ x, y, height: p.height })
        break
      case 'fence':
        ;(sky.gates ??= []).push({ x, y, height: p.height, phase: p.phase })
        break
      case 'token':
        l.tokens.push({ x, y })
        ;(c.locks ??= []).push(p.mask)
        break
      case 'pad':
        ;(c.pads ??= []).push({ x, y, mask: p.mask, seconds: p.seconds })
        break
      case 'gate':
        ;(c.gates ??= []).push({ x, mask: p.mask })
        break
      case 'portal': {
        const pair = links.get(p.pair) ?? []
        pair.push({ x, y })
        links.set(p.pair, pair)
        break
      }
    }
  }
  for (const ends of links.values()) {
    if (ends.length !== 2) throw new Error('传送环必须成对')
    ;(c.portals ??= []).push([ends[0], ends[1]])
  }
  if (b.script) formation(b, l)
  else if (isTravel(mode) && (sky.gusts || sky.gates || b.storm)) l.rules = weather(sky)
  else if (isPuzzle(mode)) l.rules = puzzleRules(c)
  return l
}
