import { actions, type Action, type PadKeys, type Settings } from '../game/devices.ts'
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
) {
  const layout = padLayout(width, height, edge, bottom, large)
  const orientation: 'portrait' | 'landscape' = width > height ? 'landscape' : 'portrait'
  const side = Math.max(6, edge + 4)
  const top = Math.min(height * 0.35, safeTop + (orientation === 'portrait' ? 116 : 76))
  const size = (id: Action) => (id === 'left' || id === 'right' || id === 'jump' ? layout.main : layout.unit)
  return { ...layout, orientation, side, top, width, height, size }
}
export type PadGeometry = ReturnType<typeof geometry>

function mirror(id: Action): Action {
  return id === 'left' ? 'right' : id === 'right' ? 'left' : id
}

function defaults(v: PadGeometry) {
  const { width, height, base, inset, unit, main, gap, stacked } = v
  const foot = height - base
  const far = inset + main / 2
  const near = far + main + gap
  const action = far + (main + unit) / 2 + gap
  const drop = stacked ? inset + main - unit / 2 : near + (main + unit) / 2 + gap
  const swap = stacked ? inset + main + gap + unit / 2 : action + 2 * (unit + gap)
  const y = foot - main / 2
  const z = foot - unit / 2
  const top = stacked ? z - main - gap : z
  return {
    left: { x: far, y },
    right: { x: near, y },
    drop: { x: drop, y: top },
    echo: { x: drop + unit + gap, y: top },
    jump: { x: width - far, y },
    skill: { x: width - action, y: z },
    swap: { x: width - swap, y: top },
    interact: { x: width - swap + unit + gap, y: top },
  }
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
  const blocked = actions
    .filter((k) => k !== id && keys[k])
    .map((k) => ({ ...keys[k]!, reach: r + v.size(k) / 2 + 4 }))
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
  return { ...keys, [key]: nearest(v, keys, key, to) ?? keys[key] }
}

export function positionKeys(v: PadGeometry, p: Pick<Settings, 'layout' | 'southpaw'>): PadKeys {
  const saved = p.layout[v.orientation]
  const plain = defaults(v)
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
    const spot = nearest(v, result, k, to)
    if (!spot) return saved ? positionKeys(v, { layout: {}, southpaw: p.southpaw }) : plain
    result[k] = spot
  }
  return result as PadKeys
}

export function hintSlot(v: PadGeometry, keys: PadKeys) {
  const half = 30
  let best = { x: v.width / 2, y: v.height - v.space - 38, width: Math.min(300, v.width * 0.8) }
  let high = -Infinity
  for (let y = v.height - v.base - half; y >= v.top + half; y -= 10) {
    const edges = actions
      .map((id) => ({ ...keys[id], r: v.size(id) / 2 + 5 }))
      .filter((b) => Math.abs(y - b.y) < b.r + half)
      .sort((a, b) => a.x - b.x)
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
  return best
}
