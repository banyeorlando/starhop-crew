import { verifiedRoute } from './route.ts'
import { levels, stageIds, isMode, regions, routes } from '../game/levels.ts'
import { Run } from '../game/run.ts'
import { Recorder, decodeTape, playRoute } from '../game/replay.ts'
import { type Circuit } from '../game/courses/puzzleRules.ts'
import { type Weather } from '../game/courses/travelRules.ts'
import { compile, enemyNames, fruits, template, pieceNames, type Board, type Kind, type Piece } from './board.ts'

export interface Project {
  board: Board
  tape?: string
}
export { proof, type Proof } from './route.ts'
export const MAX_SIZE = 512 * 1024
export const MAX_PIECES = 256
export const ranges = {
  width: [16, 6144, 16],
  height: [16, 512, 1],
  x: [-64, 6208, 0.1],
  y: [-2048, 288, 0.1],
  range: [0, 512, 0.1],
  travel: [0, 512, 0.1],
  phase: [0, 30, 0.01],
  mask: [0, 7, 1],
  pair: [1, 32, 1],
  seconds: [0, 60, 0.1],
  storm: [0, 240, 1],
  duration: [0, 300, 1],
  exitMask: [0, 7, 1],
  relaySeconds: [0, 60, 0.1],
} as const

type JsonMap = Record<string, unknown>
function record(value: unknown): value is JsonMap {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function schema(value: JsonMap, keys: string[]) {
  if (Object.keys(value).length !== keys.length || !keys.every((key) => Object.hasOwn(value, key)))
    throw new Error('草稿字段不完整或包含未知数据')
}
function inRange(key: keyof typeof ranges, value: unknown) {
  const [min, max, step] = ranges[key]
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    Math.abs(value / step - Math.round(value / step)) > 1e-6
  )
    throw new Error('属性超出范围或精度不符 · ' + key)
}
function known<T extends object>(names: T, key: unknown): key is keyof T {
  return typeof key === 'string' && Object.hasOwn(names, key)
}
const attributes: Record<Kind, (keyof typeof ranges | 'enemy')[]> = {
  ground: ['width'],
  island: ['width'],
  spikes: ['width'],
  crumble: [],
  lift: ['travel'],
  saw: ['travel'],
  start: [],
  goal: [],
  flag: [],
  fruit: [],
  spring: [],
  wind: ['height'],
  fence: ['height', 'phase'],
  enemy: ['enemy', 'range', 'phase'],
  fire: ['phase'],
  token: ['mask'],
  gate: ['mask'],
  pad: ['mask', 'seconds'],
  portal: ['pair'],
}
function checkPiece(raw: unknown): asserts raw is Piece {
  if (!record(raw) || !known(pieceNames, raw.type)) throw new Error('无法识别的物件')
  if ((raw.type === 'gate' || raw.type === 'token') && ![0, 1, 2, 4].some((m) => m === raw.mask))
    throw new Error('能量门和收集物只能使用一种颜色')
  if (raw.type === 'gate' && raw.y !== 224) throw new Error('能量门的底座需要固定在第 14 格')
  const extra = attributes[raw.type]
  schema(raw, ['type', 'x', 'y', ...extra])
  inRange('x', raw.x)
  inRange('y', raw.y)
  for (const key of extra) {
    if (key !== 'enemy') inRange(key, raw[key])
    else if (!known(enemyNames, raw.enemy)) throw new Error('无法识别的敌人')
  }
}
function checkBoard(raw: unknown): asserts raw is Board {
  if (!record(raw)) throw new Error('无效的画布')
  schema(raw, [
    'mode',
    'name',
    'tip',
    'theme',
    'duration',
    'width',
    'fruit',
    'script',
    'logic',
    'exitMask',
    'relaySeconds',
    'noMeteor',
    'consume',
    'storm',
    'pieces',
  ])
  if (!isMode(raw.mode) || !known(fruits, raw.fruit) || typeof raw.theme !== 'number' || !regions[raw.theme])
    throw new Error('未知地图模式、区域或水果')
  if (
    typeof raw.name !== 'string' ||
    !raw.name.trim() ||
    raw.name.length > 28 ||
    typeof raw.tip !== 'string' ||
    raw.tip.length > 96
  )
    throw new Error('关卡名与提示最多 28 和 96 字')
  if (
    !['add', 'toggle', 'last'].some((item) => item === raw.logic) ||
    typeof raw.consume !== 'boolean' ||
    typeof raw.noMeteor !== 'boolean'
  )
    throw new Error('不支持的玩法设置')
  if (typeof raw.script !== 'string' || (raw.script && !stageIds.includes(raw.script)))
    throw new Error('无效编队脚本')
  for (const key of ['duration', 'width', 'storm', 'relaySeconds', 'exitMask'] as const) inRange(key, raw[key])
  if (typeof raw.width !== 'number' || raw.width < 384) throw new Error('画布最窄为 24 格')
  if (!Array.isArray(raw.pieces) || raw.pieces.length > MAX_PIECES)
    throw new Error('每关最多 ' + MAX_PIECES + ' 个物件')
  for (const p of raw.pieces) checkPiece(p)
  const count = (kind: Kind) => (raw.pieces as Piece[]).filter((p) => p.type === kind).length
  if (count('start') !== 1 || count('goal') !== 1 || count('flag') > 1)
    throw new Error('需要唯一的出生点与终点，最多一面旗')
}

// A draft may contain an unfinished portal or unsupported goal. Structural
// data validation is independent of gameplay diagnostics so edits survive a reload.
export function readProject(text: string): Project {
  if (text.length > MAX_SIZE) throw new Error('文件过大，请选择小于 512 KB 的工坊草稿')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('无法读取 JSON 文件')
  }
  if (!record(raw) || raw.version !== 1 || raw.format !== 'starhop.workshop')
    throw new Error('文件格式或版本不符，请导入工坊 JSON')
  const withTape = Object.hasOwn(raw, 'tape')
  schema(raw, ['format', 'version', 'board', ...(withTape ? ['tape'] : [])])
  checkBoard(raw.board)
  if (raw.board.script) compile(raw.board)
  if (!withTape) return { board: raw.board }
  if (typeof raw.tape !== 'string' || !decodeTape(raw.tape)) throw new Error('通关录像损坏')
  return { board: raw.board, tape: raw.tape }
}
export function writeProject(p: Project, pretty = true) {
  return JSON.stringify(
    { format: 'starhop.workshop', version: 1, board: p.board, tape: p.tape },
    null,
    pretty ? 2 : 0,
  )
}

export function classicProject(index: number): Project {
  const board = template(index)
  const run = new Run(levels[index])
  const route = routes[index]
  const recorder = new Recorder()
  for (let tick = 0; tick < route.length * 8 && run.status === 'playing'; tick++) {
    const input = playRoute(route, tick)
    recorder.push(input)
    run.tick(input)
  }
  return { board, tape: recorder.encode() }
}

// The generated module is intended for src/game/. No text from a draft
// becomes executable code. Only known rule factories are emitted.
export function typeScript({ board, tape }: Project): string {
  const { rules, ...level } = compile(board)
  const route = verifiedRoute({ board, tape })
  const imports = ["import type { Level } from './schema.ts'"]
  const setup: string[] = []
  const fields: string[] = []
  const data = (value: unknown) => JSON.stringify(value, null, 2).replaceAll('\n', '\n  ')
  const plan = rules as { weather?: Weather; circuit?: Circuit } | undefined
  if (board.script) {
    imports.push("import { levels, stageIds } from './levels.ts'")
    setup.push('const formation = levels[stageIds.indexOf(' + JSON.stringify(board.script) + ')]')
    fields.push('enemies: formation.enemies', 'rules: formation.rules')
  } else if (plan?.weather) {
    imports.push("import { weather } from './courses/travelRules.ts'")
    fields.push('rules: weather(' + data(plan.weather) + ')')
  } else if (plan?.circuit) {
    imports.push("import { puzzleRules } from './courses/puzzleRules.ts'")
    fields.push('rules: puzzleRules(' + data(plan.circuit) + ')')
  }
  for (const [key, value] of Object.entries(level)) {
    if (value !== undefined && !(board.script && key === 'enemies')) fields.push(key + ': ' + data(value))
  }
  return [
    ...imports,
    '',
    ...setup,
    'export const level: Level = {',
    '  ' + fields.join(',\n  ') + ',',
    '}',
    ...(tape ? ['', 'export const tape = ' + JSON.stringify(tape)] : []),
    ...(route ? ['export const route = ' + JSON.stringify(route)] : []),
    '',
  ].join('\n')
}
