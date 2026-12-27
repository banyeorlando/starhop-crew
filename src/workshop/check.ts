import { Run } from '../game/run.ts'
import { bodies } from '../game/enemies.ts'
import { compile, hasToken, isPuzzle, isTravel, pieceNames, type Board, type Kind, type Piece } from './board.ts'
import { MAX_PIECES } from './project.ts'

export interface Issue {
  severity: 'warning' | 'error'
  code: string
  text: string
  index?: number
}

export function allowed(mode: Board['mode'], kind: Kind) {
  if (kind === 'wind' || kind === 'fence') return isTravel(mode)
  if (kind === 'token') return hasToken(mode)
  if (kind === 'pad' || kind === 'gate' || kind === 'portal') return isPuzzle(mode)
  return true
}

export function span(p: Piece): { x: number; right: number } {
  let x = p.x,
    right = p.x
  if ('width' in p) right += p.width
  else if (p.type === 'crumble') right += 32
  else if (p.type === 'lift') right += 64 + p.travel
  else if (p.type === 'enemy') {
    x -= p.range
    right += p.range
  } else if (p.type === 'saw') {
    x -= p.travel
    right += p.travel
  }
  return { x, right }
}

interface Landing {
  left: number
  right: number
  top: number
  bottom: number
  boost: boolean
  link?: number
}
function landing(p: Piece): Landing | undefined {
  const { x, right } = span(p)
  const flat = { left: x, right, top: p.y, bottom: p.y, boost: false }
  switch (p.type) {
    case 'ground':
    case 'island':
    case 'lift':
    case 'crumble':
      return flat
    case 'portal':
      return { ...flat, link: p.pair }
    case 'spring':
      return { ...flat, boost: true }
    case 'wind':
      return { ...flat, top: p.y - p.height }
    case 'enemy': {
      const hover = ['bird', 'bat', 'ghost', 'fatBird', 'duck', 'bunny', 'skull'].includes(p.enemy)
      return { ...flat, top: p.y - bodies[p.enemy][1] - (hover ? 96 : 0) }
    }
  }
}

// Conservative movement envelope for a running double jump, with slack for
// coyote time, spring launches, enemy bounces and full moving-platform travel.
// Obstacles and precise timing are ignored. Only a completed replay is proof.
function reachable(board: Board, start: Piece) {
  const nodes = board.pieces.map(landing).filter((p) => p !== undefined)
  const found = new Set<Landing>()
  const queue: Landing[] = [{ left: start.x, right: start.x, top: start.y, bottom: start.y, boost: false }]
  function canJump(a: Landing, b: Landing) {
    if (a.link && a.link === b.link) return true
    const fall = b.bottom - a.top
    const gap = Math.max(0, b.left - a.right, a.left - b.right)
    return fall >= -(a.boost ? 208 : 140) && gap <= (a.boost ? 275 : 215) + Math.max(0, fall) * 0.36
  }
  for (let i = 0; i < queue.length; i++) {
    for (const dest of nodes) {
      if (!found.has(dest) && canJump(queue[i], dest)) {
        found.add(dest)
        queue.push(dest)
      }
    }
  }
  return (p: Piece) => {
    const collect = p.type === 'token' || p.type === 'fruit'
    const target = { left: p.x - 12, right: p.x + 12, top: p.y, bottom: p.y + (collect ? 28 : 0), boost: false }
    return queue.some((source) => canJump(source, target))
  }
}

export function diagnose(board: Board): Issue[] {
  const issues: Issue[] = []
  function problem(code: string, text: string, index?: number, severity: Issue['severity'] = 'error') {
    issues.push({ severity, code, text, index })
  }
  const { mode, pieces } = board
  if (pieces.length > MAX_PIECES) {
    problem('capacity', '每关最多放置 ' + MAX_PIECES + ' 个物件')
    return issues
  }
  const start = pieces.find((p) => p.type === 'start')
  const goal = pieces.find((p) => p.type === 'goal')
  const floor = pieces.filter((p) => p.type === 'ground' || p.type === 'island')
  const tokens = pieces.filter((p) => p.type === 'token')
  const portalCount = new Map<number, Piece[]>()
  const power = pieces.reduce((m, p) => (p.type === 'pad' ? m | p.mask : m), 0)
  for (const p of pieces)
    if (p.type === 'portal') {
      const ends = portalCount.get(p.pair) ?? []
      ends.push(p)
      portalCount.set(p.pair, ends)
    }
  if (!start || !goal) {
    problem('anchors', '需要出生点和终点')
    return issues
  }
  if (mode !== 'trail' && board.width > 768) problem('bounds', '单屏和高塔地图请缩至 48 格以内')
  if ((mode === 'boss' || mode === 'arena') && !pieces.some((p) => p.type === 'enemy'))
    problem('objective', '请添加至少一个敌人')
  if (mode === 'survive' && board.duration < 1) problem('objective', '生存时长至少 1 秒')
  if (isPuzzle(mode)) {
    if (!tokens.length && !board.exitMask)
      problem('objective', mode === 'keys' ? '请添加钥匙或设置出口能量' : '请添加符文或设置出口能量')
    if (mode === 'runes' && tokens.length > 9)
      problem('capacity', '符文最多 9 枚，请移除多余符文', pieces.indexOf(tokens[9]))
    if ((board.exitMask & power) !== board.exitMask) problem('power', '没有匹配出口能量的压板')
  }
  if (board.script && board.width !== 384) problem('formation', '原版编队需要 24 格宽的战场')
  if (board.storm && mode === 'trail' && goal.x <= start.x) problem('storm', '雷墙向右推进，奖杯应在起点右侧')
  if (mode === 'tower' && goal.y >= start.y) problem('tower', '高塔终点应在出生点上方', pieces.indexOf(goal))
  const canReach = reachable(board, start)
  let tileCount = 0
  const duplicates = new Set<string>()
  for (const [i, p] of pieces.entries()) {
    const { x, right } = span(p)
    const label = pieceNames[p.type]
    if (!allowed(mode, p.type)) problem('mode', label + ' 不适用于当前模式', i)
    if (x < 0 || right > board.width || p.y > 256 || (mode !== 'tower' && p.y < 0))
      problem('bounds', label + ' 或它的移动范围超出画布', i)
    if (p.type === 'ground' || p.type === 'island' || p.type === 'spikes')
      tileCount += (p.width / 16) * (p.type === 'ground' ? Math.ceil((270 - p.y) / 16) + 2 : 3)
    if (p.type === 'portal' && portalCount.get(p.pair)?.length !== 2)
      problem('portal', '第 ' + p.pair + ' 组传送环需要两个端点', i)
    if (p.type === 'gate' && p.mask && !(p.mask & power))
      problem('gate-power', '当前能量门没有配套压板，完成目标前无法通过', i, 'warning')
    if (p.type === 'gate' && p.mask === 0) {
      const left = (q: Piece) => q.x < p.x
      const connected = [...portalCount.values()].some(
        (pair) => pair.length === 2 && left(pair[0]) !== left(pair[1]),
      )
      if (!connected && [...tokens, goal].some((q) => left(q) !== left(start)))
        problem('barrier', '封闭墙隔断了必经路线，请在两侧放置一对传送环', i)
    }
    if (p.type === 'pad' && !p.mask) problem('power', '选择压板的能量颜色', i)
    if (p.type === 'token' && (p.mask & power) !== p.mask)
      problem('power', '没有压板能提供这枚收集物所需的能量', i)
    if (['start', 'goal', 'flag', 'pad', 'portal'].includes(p.type)) {
      const support = floor.find((f) => 'width' in f && f.y === p.y && p.x >= f.x && p.x <= f.x + f.width)
      if (!support) problem('support', label + ' 必须放在稳定的平台表面', i)
      if (!isTravel(mode) && p.y < 34) problem('height', label + ' 高于角色可到达的上限', i)
    }
    if (
      !['ground', 'gate', 'wind', 'fence', 'spikes', 'enemy'].includes(p.type) &&
      floor.some((f) => f.type === 'ground' && p.x > f.x && p.x < f.x + f.width && p.y > f.y)
    )
      problem('buried', label + ' 埋在地面内', i)
    if (['goal', 'token', 'flag', 'fruit'].includes(p.type) && !canReach(p))
      problem('gap', label + ' 可能跳不到，尝试增加中间平台或弹簧', i, 'warning')
    if (p.type === 'goal' || p.type === 'flag') {
      const spikes = pieces.some(
        (t) => t.type === 'spikes' && p.y > t.y - 6 && p.y < t.y + 18 && p.x > t.x - 4 && p.x < t.x + t.width + 4,
      )
      if (spikes)
        problem(
          p.type + '-danger',
          p.type === 'flag' ? '存档旗的复活位置有尖刺' : '终点中心有尖刺，可能无法安全抵达',
          i,
          'warning',
        )
    }
    if (p.type === 'goal' && pieces.some((t) => t.type === 'spring' && t.y === p.y && Math.abs(t.x - p.x) < 9))
      problem('bounce', '弹簧可能阻止角色站稳结算', i, 'warning')
    if (
      ['fruit', 'token', 'spring', 'portal', 'pad', 'enemy'].includes(p.type) &&
      !(p.type === 'enemy' && board.script && mode === 'arena')
    ) {
      const key = p.type + '/' + p.x + '/' + p.y
      if (duplicates.has(key)) problem('duplicate', label + ' 与同类物件重叠', i, 'warning')
      duplicates.add(key)
    }
  }
  if (tileCount > 3800) problem('capacity', '地形块过多，请缩小地面或改用浮台')
  if (!issues.some((i) => ['portal', 'capacity', 'mode', 'anchors'].includes(i.code))) {
    try {
      const run = new Run(compile(board))
      for (let i = 0; i < 120; i++) {
        run.tick({ axis: 0, pressed: false, held: false })
        if (run.status === 'hurt') {
          problem(
            'spawn-hit',
            i < 12 ? '出生时立即受伤' : '原地停留 1 秒内会受伤',
            pieces.indexOf(start),
            i < 12 ? 'error' : 'warning',
          )
          break
        }
        if (run.status === 'finished') {
          if (!i) problem('auto', '出生时会自动通关，请移动终点', pieces.indexOf(goal))
          break
        }
      }
    } catch (error) {
      problem('script', error instanceof Error ? error.message : '脚本加载失败')
    }
  }
  return issues.sort((a, b) => Number(a.severity === 'warning') - Number(b.severity === 'warning'))
}
