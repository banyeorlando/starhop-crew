import { type Mode, type Point } from '../game/levels.ts'
import { type EnemyKind, bodies } from '../game/enemies.ts'
import { Recorder } from '../game/replay.ts'
import { Run } from '../game/run.ts'
import { type Board, type Kind, type Piece, blank, compile, isTravel, isPuzzle } from './board.ts'
import { allowed } from './check.ts'
import { MAX_PIECES, type Project, ranges } from './project.ts'

export function starter(): Project {
  const board: Board = {
    ...blank(),
    name: '青柠海角',
    tip: '沿着苹果的弧线起跳，飞越两道海峡。',
    width: 512,
    pieces: [
      { type: 'ground', x: 0, y: 224, width: 128 },
      { type: 'ground', x: 208, y: 208, width: 96 },
      { type: 'ground', x: 384, y: 224, width: 128 },
      { type: 'island', x: 64, y: 128, width: 64 },
      { type: 'island', x: 192, y: 80, width: 48 },
      { type: 'island', x: 304, y: 80, width: 48 },
      { type: 'island', x: 384, y: 128, width: 64 },
      { type: 'spring', x: 96, y: 128 },
      { type: 'enemy', x: 416, y: 128, enemy: 'mushroom', phase: 0, range: 16 },
      { type: 'start', x: 40, y: 224 },
      { type: 'goal', x: 464, y: 224 },
      { type: 'flag', x: 256, y: 208 },
      ...[
        [80, 208],
        [112, 192],
        [136, 160],
        [160, 144],
        [184, 160],
        [208, 184],
        [280, 192],
        [304, 160],
        [328, 136],
        [352, 128],
        [376, 152],
        [400, 192],
        [424, 208],
      ].map(([x, y]) => ({ type: 'fruit' as const, x, y })),
    ],
  }
  const run = new Run(compile(board))
  const rec = new Recorder()
  for (let t = 0; t < 480 && run.status === 'playing'; t++) {
    const input = { axis: 1, pressed: t === 56 || t === 200, held: (t >= 56 && t < 147) || (t >= 200 && t < 291) }
    rec.push(input)
    run.tick(input)
  }
  return { board, tape: rec.encode() }
}

export function switchMode(board: Board, mode: Mode) {
  if (board.mode === mode) return
  board.script = ''
  board.mode = mode
  board.duration = mode === 'survive' ? 25 : 0
  board.noMeteor = false
  if (!isTravel(mode)) board.storm = 0
  if (!isPuzzle(mode)) {
    board.consume = false
    board.relaySeconds = board.exitMask = 0
    board.logic = 'add'
    for (const p of board.pieces) if (p.type === 'token') p.mask = 0
  }
}

export function locked(board: Board, p: Piece) {
  return !!board.script && p.type === 'enemy'
}
export function mandatory(p: Piece) {
  return p.type === 'start' || p.type === 'goal'
}
export function unique(p: Piece) {
  return mandatory(p) || p.type === 'flag'
}
export function remove(b: Board, i: number) {
  const p = b.pieces[i]
  if (!p || locked(b, p) || mandatory(p)) return false
  b.pieces.splice(i, 1)
  return true
}

export function reorder(b: Board, i: number, delta: number) {
  const indices = b.pieces.flatMap((p, n) => (p.type === 'token' ? [n] : []))
  const j = indices[indices.indexOf(i) + delta]
  if (j === undefined || b.pieces[i]?.type !== 'token') return i
  const t = b.pieces[i]
  b.pieces[i] = b.pieces[j]
  b.pieces[j] = t
  return j
}

const clip = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const snap = (v: number, step: number) => Math.round(v / step) * step
const tile = (v: number, step: number) => Math.floor(v / step) * step
const centre = (v: number, step: number) => tile(v, step) + Math.floor(step / 2)
const rounded = (v: number) => Math.round(v * 10) / 10

function nextPair(b: Board) {
  const counts = new Map<number, number>()
  for (const p of b.pieces) if (p.type === 'portal') counts.set(p.pair, (counts.get(p.pair) ?? 0) + 1)
  for (const [id, n] of counts) if (n === 1) return id
  for (let i = 1; i <= 32; i++) if (!counts.has(i)) return i
  return 0
}

export function shift(b: Board, i: number, dx: number, dy: number, step: number) {
  const p = b.pieces[i]
  if (!p || locked(b, p)) return
  p.x = rounded(clip(p.x + snap(dx, step), ranges.x[0], ranges.x[1]))
  if (p.type !== 'gate') p.y = rounded(clip(p.y + snap(dy, step), ranges.y[0], ranges.y[1]))
}
export function stretch(p: Piece, right: number) {
  if ('width' in p) p.width = clip(snap(right - p.x, 16), 16, ranges.width[1])
}

export function duplicate(b: Board, i: number) {
  const p = b.pieces[i]
  if (!p || locked(b, p) || unique(p) || b.pieces.length >= MAX_PIECES) return -1
  const copy = { ...p }
  if (copy.type === 'portal') {
    copy.pair = nextPair(b)
    if (!copy.pair) return -1
  }
  b.pieces.push(copy)
  const index = b.pieces.length - 1
  shift(b, index, copy.x + 32 >= b.width ? -32 : 32, 0, 16)
  return index
}

export function place(b: Board, type: Kind, at: Point, step: number, end?: Point, enemy: EnemyKind = 'mushroom') {
  if (!allowed(b.mode, type) || (type === 'enemy' && b.script)) return -1
  const origin = end ?? at
  const x = clip(centre(origin.x, step), 0, b.width)
  const y = clip(Math.ceil(origin.y / step) * step, b.mode === 'tower' ? -2048 : 0, 256)
  const top = clip(snap(at.y, step), b.mode === 'tower' ? -2048 : 0, 256)
  const mid = clip(centre(origin.y, step), b.mode === 'tower' ? -2048 : 0, 256)
  const left = clip(tile(Math.min(at.x, origin.x), step), 0, b.width - 16)
  const width = clip(snap(Math.abs(tile(origin.x, step) - tile(at.x, step)), 16) + 16, 16, ranges.width[1])
  const p = (): Piece => {
    switch (type) {
      case 'ground':
      case 'island':
        return { type, x: left, y: top, width: end ? width : Math.min(64, tile(b.width - left, 16)) }
      case 'spikes':
        return {
          type,
          x: left,
          y: clip(Math.ceil(at.y / step) * step, b.mode === 'tower' ? -2048 : 0, 256),
          width,
        }
      case 'crumble':
        return { type, x: left, y: top }
      case 'lift':
        return { type, x: left, y: top, travel: 48 }
      case 'fruit':
        return { type, x, y: mid }
      case 'token':
        return { type, x, y: mid, mask: 0 }
      case 'saw':
        return { type, x, y: mid, travel: 24 }
      case 'fire':
        return { type, x, y, phase: 0 }
      case 'wind':
        return { type, x, y, height: 96 }
      case 'fence':
        return { type, x, y, height: 64, phase: 0 }
      case 'gate':
        return { type, x, y: 224, mask: 1 }
      case 'pad':
        return { type, x, y, mask: 1, seconds: 0 }
      case 'portal':
        return { type, x, y, pair: nextPair(b) }
      case 'enemy':
        return { type, x, y, phase: 0, enemy, range: 0 }
      default:
        return { type, x, y }
    }
  }
  const piece = p()
  if (piece.type === 'portal' && !piece.pair) return -1
  const existing = b.pieces.findIndex(
    (q) => q.type === type && (unique(piece) || (q.x === piece.x && q.y === piece.y)),
  )
  if (existing >= 0) {
    if (unique(piece)) b.pieces[existing] = piece
    else if ('width' in piece && end) b.pieces[existing] = piece
    return existing
  }
  if (b.pieces.length >= MAX_PIECES) return -1
  b.pieces.push(piece)
  return b.pieces.length - 1
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export function rect(p: Piece): Rect {
  const { x, y } = p
  const feet = (w: number, h: number) => ({ x: x - w / 2, y: y - h, w, h })
  switch (p.type) {
    case 'ground':
      return { x, y, w: p.width, h: Math.max(16, 270 - y) }
    case 'island':
      return { x, y, w: p.width, h: 16 }
    case 'crumble':
      return { x, y, w: 32, h: 12 }
    case 'lift':
      return { x, y, w: 64, h: 12 }
    case 'spikes':
      return { x, y: y - 13, w: p.width, h: 13 }
    case 'goal':
      return feet(42, 48)
    case 'flag':
      return { x: x - 7, y: y - 45, w: 30, h: 45 }
    case 'start':
      return feet(24, 27)
    case 'spring':
      return feet(26, 16)
    case 'fire':
      return feet(18, 30)
    case 'enemy':
      return feet(bodies[p.enemy][0] * 2 + 4, bodies[p.enemy][1] + 5)
    case 'pad':
      return feet(24, 16)
    case 'portal':
      return feet(26, 24)
    case 'saw':
      return { x: x - 17, y: y - 17, w: 34, h: 34 }
    case 'wind':
      return feet(46, p.height)
    case 'fence':
      return feet(14, p.height)
    case 'gate':
      return feet(14, 224)
    default:
      return { x: x - 9, y: y - 9, w: 18, h: 18 }
  }
}

export const layer = (p: Piece) =>
  p.type === 'ground'
    ? 0
    : ['wind', 'fence', 'gate'].includes(p.type)
      ? 1
      : ['island', 'crumble', 'lift'].includes(p.type)
        ? 2
        : mandatory(p)
          ? 4
          : 3
export function hit(board: Board, point: Point, after = -1) {
  const hits = board.pieces
    .flatMap((p, i) => {
      const box = rect(p)
      return point.x >= box.x && point.x < box.x + box.w && point.y >= box.y && point.y < box.y + box.h ? [i] : []
    })
    .sort((i, j) => layer(board.pieces[j]) - layer(board.pieces[i]) || j - i)
  return hits[(hits.indexOf(after) + 1) % hits.length] ?? -1
}

// Each gesture commits one snapshot. Display-only changes retain a valid proof.
function gameplay(board: Board) {
  return JSON.stringify({ ...board, name: '', tip: '', fruit: '', theme: 0 })
}
export class History {
  current: Project
  private past: Project[] = []
  private future: Project[] = []
  constructor(first: Project) {
    this.current = first
  }
  get canUndo() {
    return this.past.length > 0
  }
  get canRedo() {
    return this.future.length > 0
  }
  change(fn: (b: Board) => void) {
    const board = structuredClone(this.current.board)
    fn(board)
    return this.commit(board)
  }
  commit(board: Board) {
    if (JSON.stringify(board) === JSON.stringify(this.current.board)) return false
    const tape = gameplay(board) === gameplay(this.current.board) ? this.current.tape : undefined
    this.replace({ board, tape })
    return true
  }
  replace(project: Project) {
    this.past.push(this.current)
    if (this.past.length > 64) this.past.shift()
    this.future = []
    this.current = project
  }
  undo() {
    const previous = this.past.pop()
    if (!previous) return false
    this.future.push(this.current)
    this.current = previous
    return true
  }
  redo() {
    const following = this.future.pop()
    if (!following) return false
    this.past.push(this.current)
    this.current = following
    return true
  }
}
