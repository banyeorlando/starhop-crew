import { actions, type Action, type PadKeys, type Settings } from '../game/devices.ts'
import type { PadScheme, PadStyle } from '../game/pad-profiles.ts'
import type { Point } from '../game/schema.ts'
export type ButtonPositions = PadKeys

// Touch geometry and camera clearance share a single source of truth.
// A handset in portrait gets two short rows, a landscape phone one low row.
export function padLayout(w: number, h: number, side: number, bottom: number, large: boolean) {
  const gap = Math.max(5, Math.min(9, Math.round(w / 150)))
  const inset = Math.max(side + 7, Math.min(36, Math.round(Math.min(w, h) * 0.045)))
  const base = Math.max(bottom + 5, Math.min(30, Math.round(h * 0.032)))
  const size = Math.round(Math.min(w, h) * (large ? 0.185 : 0.15))
  // When the whole row would squeeze the prompt, move secondary actions
  // above the primary pair. Leave room for at least a short line of Chinese.
  const room = w - 2 * inset
  const max = Math.floor((room - 5 * gap) / 4)
  const withTip = w > h ? Math.max(50, Math.floor((room - 4 * gap - 120) / 4)) : max
  const main = Math.min(max, withTip, Math.max(50, Math.min(size, large ? 90 : 74)))
  const unit = Math.min(main - 2, Math.max(44, Math.round(main * 0.84)))
  const stacked = w <= h || room - 4 * (main + unit + 2 * gap) < 120
  const space = main + base + (stacked ? unit + gap : 0)
  return { unit, main, stacked, inset, base, gap, space }
}

export function geometry(
  width: number,
  height: number,
  edge: number,
  bottom: number,
  safeTop: number,
  large: boolean,
  style?: PadStyle,
  scheme: PadScheme = 'voyage',
) {
  const layout = padLayout(width, height, edge, bottom, large)
  const orientation: 'portrait' | 'landscape' = width > height ? 'landscape' : 'portrait'
  const side = Math.max(6, edge + 4)
  const top = Math.min(height * 0.35, safeTop + (orientation === 'portrait' ? 116 : 76))
  const sizes = {} as Record<Action, number>
  const size = (id: Action) => sizes[id]
  const alpha = (id: Action) => (style?.opacity?.[id] ?? 100) / 100
  for (const id of actions) {
    const base = id === 'left' || id === 'right' || id === 'jump' ? layout.main : layout.unit
    sizes[id] = Math.max(44, Math.round((base * (style?.sizes?.[id] ?? 100)) / 100))
  }
  const voyage = scheme === 'voyage' || scheme === 'trial'
  const visible = voyage ? actions : actions.filter((k) => k !== 'swap' && k !== 'echo' && k !== 'interact')
  const gap = style?.gap ?? layout.gap
  const room = width - 2 * layout.inset
  const span = (row: Action[]) => row.reduce((sum, k) => sum + size(k) + gap, -gap)
  const stacked = layout.stacked || room - span(visible) < 120
  let space = layout.space
  if (style?.sizes || style?.gap) {
    const main: Action[] = ['left', 'right', 'jump', 'skill']
    const extra: Action[] = voyage ? ['drop', 'echo', 'swap', 'interact'] : ['drop']
    const tallest = (row: Action[]) => Math.max(...row.map(size))
    // A large jump button can borrow spare room from the other keys.
    // Limit only the largest buttons when the whole row no longer fits.
    if (stacked) {
      for (const row of [main, extra]) {
        while (span(row) > room && tallest(row) > 44) {
          const biggest = tallest(row)
          for (const id of row) if (size(id) === biggest) sizes[id]--
        }
      }
      const available = Math.min(height - top - layout.base, Math.max(88 + gap, Math.floor(height * 0.42)))
      while (tallest(main) + tallest(extra) + gap > available && tallest(visible) > 44) {
        const biggest = tallest(visible)
        for (const id of visible) if (size(id) === biggest) sizes[id]--
      }
    }
    space = layout.base + (stacked ? tallest(main) + gap + tallest(extra) : tallest(visible))
  }
  return { ...layout, gap, stacked, space, orientation, side, top, width, height, size, alpha, style, visible }
}
export type PadGeometry = ReturnType<typeof geometry>

function mirror(id: Action): Action {
  return id === 'left' ? 'right' : id === 'right' ? 'left' : id
}

function defaults(v: PadGeometry, southpaw: boolean) {
  const { width, height, base, inset, gap, stacked } = v
  const foot = height - base
  const keys = {} as PadKeys
  const row = (list: Action[], right: boolean, y: number, start = inset) => {
    let edge = start
    for (const id of list) {
      const r = v.size(southpaw ? mirror(id) : id) / 2
      keys[id] = { x: right ? width - edge - r : edge + r, y: y - r }
      edge += r * 2 + gap
    }
    return edge
  }
  const left = row(['left', 'right'], false, foot)
  const right = row(['jump', 'skill'], true, foot)
  const second = foot - Math.max(v.size('jump'), v.size('left'), v.size('right'), v.size('skill')) - gap
  // Mirror the centred auxiliary rows of the uncustomised flex layout.
  const extra = (ids: Action[], rightSide: boolean, primaryEnd: number) => {
    const width = ids.filter((k) => v.visible.includes(k)).reduce((w, k) => w + v.size(k) + gap, 0)
    const start = inset + Math.max(0, (primaryEnd - inset - width) / 2)
    row(ids, rightSide, stacked ? second : foot, stacked ? start : primaryEnd)
  }
  extra(['drop', 'echo'], false, left)
  extra(['interact', 'swap'], true, right)
  return keys
}

// Store a centre relative to the usable area rather than a device-specific
// pixel offset. Mirroring keeps the left arrow left of the right arrow.
export function encodeKeys(v: PadGeometry, keys: PadKeys, southpaw: boolean) {
  const result = {} as PadKeys
  for (const k of actions) {
    const { x, y } = keys[k]
    const clamp = (value: number) => Math.max(0, Math.min(1, value))
    result[southpaw ? mirror(k) : k] = {
      x: clamp(((southpaw ? v.width - x : x) - v.side) / (v.width - 2 * v.side)),
      y: clamp((y - v.top) / (v.height - v.top - v.base)),
    }
  }
  return result
}

function nearest(v: PadGeometry, keys: Partial<PadKeys>, id: Action, to: Point) {
  const r = v.size(id) / 2
  const bounds = (value: number, low: number, high: number) =>
    Math.max(low, Math.min(high, Math.round(2 * value) / 2))
  const px = (x: number) => bounds(x, v.side + r, v.width - v.side - r)
  const py = (y: number) => bounds(y, v.top + r, v.height - v.base - r)
  const blocked = v.visible
    .filter((k) => k !== id && keys[k])
    .map((k) => ({ ...keys[k]!, reach: r + v.size(k) / 2 + (v.style?.gap ?? 4) }))
  const free = (x: number, y: number) =>
    blocked.every((b) => Math.abs(x - b.x) >= b.reach || Math.abs(y - b.y) >= b.reach)
  const x = px(to.x),
    y = py(to.y)
  if (free(x, y)) return { x, y }
  // The closest valid point is on a key edge, the safe boundary, or an
  // intersection of two edges. Avoid drifting the other buttons as we drag.
  const xs = [x, ...blocked.flatMap((b) => [px(b.x - b.reach), px(b.x + b.reach)])]
  const ys = [y, ...blocked.flatMap((b) => [py(b.y - b.reach), py(b.y + b.reach)])]
  let best: Point | undefined,
    distance = Infinity
  for (const u of xs)
    for (const w of ys) {
      const d = (x - u) ** 2 + (y - w) ** 2
      if (d < distance && free(u, w)) {
        distance = d
        best = { x: u, y: w }
      }
    }
  return best
}

export function moveKey(v: PadGeometry, keys: PadKeys, key: Action, to: Point) {
  const next = { ...keys, [key]: nearest(v, keys, key, to) ?? keys[key] }
  return findHint(v, next) ? next : keys
}

export function positionKeys(
  v: PadGeometry,
  p: Pick<Settings, 'southpaw'> & Partial<Pick<Settings, 'layout'>>,
): PadKeys {
  const saved = p.layout ? p.layout[v.orientation] : v.style?.keys
  const plain = defaults(v, p.southpaw)
  const result: Partial<PadKeys> = {}
  for (const k of actions) {
    const key = p.southpaw ? mirror(k) : k
    const value = saved?.[key]
    const origin = value
      ? {
          x: v.side + (v.width - 2 * v.side) * value.x,
          y: v.top + (v.height - v.base - v.top) * value.y,
        }
      : plain[key]
    const to = { x: p.southpaw ? v.width - origin.x : origin.x, y: origin.y }
    const spot = v.visible.includes(k) ? nearest(v, result, k, to) : to
    if (!spot) return saved ? positionKeys(v, { layout: {}, southpaw: p.southpaw }) : plain
    result[k] = spot
  }
  const keys = result as PadKeys
  return saved && !findHint(v, keys) ? positionKeys(v, { layout: {}, southpaw: p.southpaw }) : keys
}

// A free strip can end at a key edge or the lower safe boundary. Testing
// these edges also catches narrow gaps that a regularly spaced scan misses.
function findHint(v: PadGeometry, keys: PadKeys, half = 30): { x: number; y: number; width: number } | undefined {
  let best
  let high = -Infinity
  const boxes = v.visible
    .map((id) => ({ ...keys[id], r: v.size(id) / 2 + 5 }))
    .sort((a, b) => a.x - a.r - (b.x - b.r))
  for (const y of [v.height - v.base - half, ...boxes.map((b) => b.y - b.r - half)]) {
    if (y < v.top + half) continue
    const edges = boxes.filter((b) => Math.abs(y - b.y) < b.r + half)
    let start = v.side
    for (const b of [...edges, { x: v.width - v.side, r: 0 }]) {
      const end = b.x - b.r
      const width = Math.min(end - start, Math.min(330, Math.max(210, v.width * 0.4)))
      const x = Math.min(end - width / 2, Math.max(start + width / 2, v.width / 2))
      const score = width - Math.abs(x - v.width / 2) * 0.5 - (v.height - y) * 0.88
      if (width >= 105 && score > high) {
        best = { x, y, width }
        high = score
      }
      start = Math.max(start, b.x + b.r)
    }
  }
  return best ?? (half === 30 ? findHint(v, keys, 23) : undefined)
}

export function hintSlot(v: PadGeometry, keys: PadKeys) {
  return findHint(v, keys) ?? { x: v.width / 2, y: v.top + 23, width: Math.min(300, v.width * 0.8) }
}
