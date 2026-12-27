import { type Point } from '../game/levels.ts'
import { type EnemyKind } from '../game/enemies.ts'
import { frames } from '../art/frames.ts'
import { enemySheets } from '../art/enemySheets.ts'
import { drawZones, drawIncidents, type Incident } from './overlay.ts'
import { Run } from '../game/run.ts'
import { compile, hasCup, type Board, type Piece, type Kind } from './board.ts'
import { type Issue } from './check.ts'
import { layer, rect, type Rect } from './edit.ts'

type Context = CanvasRenderingContext2D
export type Artwork = (key: string) => CanvasImageSource | undefined
export interface Drawing {
  board: Board
  selected: number
  hover: number
  step: number
  grid: boolean
  issues: Issue[]
  trace?: Point[]
  sensors?: boolean
  incidents?: Incident[]
}

export function bounds(board: Board): Rect {
  const y = board.mode === 'tower' ? Math.min(-144, ...board.pieces.map((p) => p.y - 128)) : 0
  return { x: 0, y, w: board.width, h: 270 - y }
}

export class Lens {
  width = 1
  height = 1
  left = 0
  top = 0
  scale = 1
  standard = 1
  reset(board: Board, width: number, height: number, fit = false) {
    this.width = Math.max(56, width)
    this.height = Math.max(56, height)
    const a = bounds(board)
    this.standard = Math.min((this.width - 32) / Math.min(board.width, 576), (this.height - 32) / 270)
    this.scale = fit ? Math.min((this.width - 32) / a.w, (this.height - 32) / a.h) : this.standard
    const spawn = board.pieces.find((p) => p.type === 'start')!
    this.focus({ x: fit || a.w <= 576 ? a.w / 2 : Math.max(288, spawn.x), y: fit ? a.y + a.h / 2 : 135 })
  }
  focus({ x, y }: Point) {
    this.left = x - this.width / 2 / this.scale
    this.top = y - this.height / 2 / this.scale
  }
  screen({ x, y }: Point): Point {
    return { x: (x - this.left) * this.scale, y: (y - this.top) * this.scale }
  }
  world({ x, y }: Point): Point {
    return { x: x / this.scale + this.left, y: y / this.scale + this.top }
  }
  zoomAt(factor: number, origin: Point = { x: this.width / 2, y: this.height / 2 }) {
    const point = this.world(origin)
    this.scale = Math.max(this.standard * 0.08, Math.min(9, this.scale * factor))
    this.left = point.x - origin.x / this.scale
    this.top = point.y - origin.y / this.scale
  }
  pan(board: Board, dx: number, dy: number) {
    const a = bounds(board)
    const at = this.world({ x: this.width / 2 + dx, y: this.height / 2 + dy })
    this.focus({ x: Math.max(0, Math.min(a.w, at.x)), y: Math.max(a.y, Math.min(270, at.y)) })
  }
}

function sheet(
  c: Context,
  get: Artwork,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  frame = 0,
  scale = 1,
) {
  const pic = get(name)
  if (pic)
    c.drawImage(
      pic,
      frame * w,
      0,
      w,
      h,
      Math.round(x - (w * scale) / 2),
      Math.round(y - h * scale),
      w * scale,
      h * scale,
    )
}

function tile(c: Context, get: Artwork, theme: number, x: number, y: number, w: number, h: number) {
  const pic = get('art/terrain.png')
  if (!pic) return
  const baseX = (theme === 3 ? 17 : 6) * 16
  const baseY = [0, 4, 8, 4, 8, 0, 0, 8][theme] * 16
  for (let i = 0; i < h; i++)
    for (let j = 0; j < w; j++) {
      const sx = baseX + (j === 0 ? 0 : j === w - 1 ? 32 : 16)
      const sy = baseY + (i === 0 ? 0 : i === h - 1 ? 32 : 16)
      c.drawImage(pic, sx, sy, 16, 16, x + j * 16, y + i * 16, 16, 16)
    }
  if (theme === 5 || theme === 7 || theme === 6) {
    c.fillStyle = theme === 5 ? '#12ffff26' : theme === 6 ? '#d8fcff54' : '#460cb433'
    c.fillRect(x, y + 2, w * 16, h * 16 - 2)
    if (theme === 6) {
      c.fillStyle = '#d8fcff'
      c.fillRect(x, y, w * 16, 3)
    }
  }
}

function foliage(c: Context, get: Artwork, theme: number, p: Piece, i: number) {
  const pic = get('scenery/grove-' + theme + '.png')
  if (!pic) return
  function plant(key: keyof typeof frames, x: number, y: number, scale: number) {
    const [u, v, w, h] = frames[key]
    c.drawImage(
      pic!,
      u,
      v,
      w,
      h,
      Math.round(x - (w * scale) / 2),
      Math.round(y - h * scale),
      Math.round(w * scale),
      Math.round(h * scale),
    )
  }
  if (p.type === 'ground') {
    if (p.x === 0) plant('tree', p.x + 4, p.y + 7, 0.8)
    if (p.width > 64 && p.x !== 0) plant(i % 2 ? 'shrub' : 'bush', p.x + 36, p.y + 2, 0.74)
    for (let j = 58; j < p.width - 18; j += 88) plant('tufts', p.x + j, p.y, 0.76)
    plant(i % 3 ? 'tulip' : 'daisy', p.x + p.width - 14, p.y + 2, 0.76)
  }
  if (p.type === 'island') {
    plant(i % 2 ? 'sprout' : 'daisy', p.x + 13, p.y + 2, 0.62)
    plant('vine', p.x + p.width - 12, p.y + 46, 0.54)
  }
}

function backdrop(c: Context, lens: Lens, b: Board, get: Artwork) {
  const atlas = get('scenery/valley-' + b.theme + '.png')
  if (!atlas) return
  const visibleWidth = lens.width / lens.scale
  const bottom = lens.top + lens.height / lens.scale
  const a = bounds(b)
  const h = Math.max(270, Math.min(a.h, lens.height / lens.scale))
  const span = Math.round((768 * h) / 270)
  const y = Math.floor(Math.max(a.y, Math.min(bottom, 270) - h))
  for (let t = 0; t < 3; t++) {
    const edge = lens.left - span + (((visibleWidth - span) / 2 - lens.left * (0.04 + t * 0.12)) % span)
    for (let x = edge; x < lens.left + visibleWidth; x += span)
      c.drawImage(atlas, 0, t * 270, 768, 270, Math.round(x), y, span, Math.ceil(h))
  }
}

const colors = ['#8698c3', '#4cf1ee', '#ffda45', '#ff68a8']
function light(c: Context, x: number, y: number, mask: number) {
  const lights = [1, 2, 4].filter((bit) => bit & mask)
  for (const [i, bit] of lights.entries()) {
    const xx = x + (i - (lights.length - 1) / 2) * 10
    c.fillStyle = '#1d2643'
    c.fillRect(xx - 5, y - 5, 10, 10)
    c.fillStyle = colors[bit === 4 ? 3 : bit]
    c.fillRect(xx - 3, y - 3, 6, 6)
    c.fillStyle = '#ffffff'
    c.fillRect(xx - 2, y - 2, 2, 2)
  }
}

function piece(c: Context, get: Artwork, b: Board, p: Piece, tokenIndex = 0, icon = false) {
  const x = Math.round(p.x),
    y = Math.round(p.y)
  const art = (key: string, w: number, h: number, yy = y, xx = x) =>
    sheet(c, get, 'art/' + key + '.png', xx, yy, w, h)
  switch (p.type) {
    case 'ground':
    case 'island':
      tile(
        c,
        get,
        b.theme,
        x,
        y,
        p.width / 16,
        p.type === 'ground' ? (icon ? 2 : Math.max(2, Math.ceil((270 - y) / 16))) : 1,
      )
      break
    case 'crumble':
      art('crumble', 32, 10, y + 10, x + 16)
      break
    case 'lift':
      for (let u = 0; u < 64; u += 32) art('lift', 32, 8, y + 8, x + 16 + u)
      break
    case 'spring':
      art('spring', 28, 28)
      break
    case 'spikes':
      for (let u = 0; u < p.width; u += 16) art('spikes', 16, 16, y, x + 8 + u)
      break
    case 'saw':
      art('saw', 38, 38, y + 19)
      break
    case 'fire':
      art('flame', 16, 32)
      break
    case 'fruit':
      sheet(c, get, 'art/fruit/' + b.fruit + '.png', x, y + 16, 32, 32, 0, 1.12)
      break
    case 'enemy': {
      const strip = enemySheets['enemy/' + p.enemy + '/idle']
      sheet(c, get, strip.path, x, y, strip.width, strip.height)
      break
    }
    case 'start':
      art('hero/frog/idle', 32, 32)
      break
    case 'goal':
      if (hasCup(b)) art('trophy', 64, 64)
      else sheet(c, get, 'objects/gate.png', x, y, 40, 56, 1)
      if (b.exitMask) light(c, x, y - 58, b.exitMask)
      break
    case 'flag':
      art('flag', 64, 64, y, x + 8)
      break
    case 'token':
      if (b.mode === 'runes') sheet(c, get, 'objects/runes.png', x, y + 10, 20, 20, Math.min(8, tokenIndex))
      else sheet(c, get, 'objects/tokens.png', x, y + 10, 20, 20)
      if (p.mask) light(c, x, y - 17, p.mask)
      break
    case 'wind':
      c.fillStyle = '#1f8fc16e'
      c.fillRect(x - 22, y - p.height, 44, p.height)
      c.fillStyle = '#baffff'
      for (let h = 12; h < p.height - 8; h += 20)
        for (let k = 0; k < 4; k++) {
          c.fillRect(x - k * 2 - 2, y - h + k, 3, 2)
          c.fillRect(x + k * 2, y - h + k, 3, 2)
        }
      art('fan', 24, 8, y, x - 12)
      art('fan', 24, 8, y, x + 12)
      break
    case 'fence':
    case 'gate': {
      const color = p.type === 'fence' ? '#ff436b' : p.mask ? '#39e3fe' : '#7c8cb9'
      const h = p.type === 'fence' ? p.height : icon ? 36 : 224
      c.fillStyle = '#172343'
      c.fillRect(x - 5, y - h, 10, h)
      c.fillStyle = color
      c.fillRect(x - 3, y - h, 6, h)
      for (const row of [y - h, y - 7]) {
        c.fillStyle = '#172343'
        c.fillRect(x - 8, row, 16, 7)
        c.fillStyle = color
        c.fillRect(x - 5, row + 2, 10, 3)
      }
      c.fillStyle = '#fff3d9'
      for (let d = 8; d < h - 7; d += 6) c.fillRect(x - 1, y - d, 2, 3)
      if (p.type === 'gate') light(c, x, y - h / 2, p.mask)
      break
    }
    case 'pad':
      c.fillStyle = '#182043'
      c.fillRect(x - 13, y - 6, 26, 7)
      c.fillStyle = '#98a7d7'
      c.fillRect(x - 10, y - 4, 20, 2)
      light(c, x, y - 11, p.mask)
      break
    case 'portal':
      c.fillStyle = '#332965'
      c.beginPath()
      c.ellipse(x, y - 16, 12, 16, 0, 0, Math.PI * 2)
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = p.pair % 2 ? '#e98aff' : '#53ffc2'
      c.stroke()
      c.fillStyle = '#fff'
      c.font = 'bold 11px monospace'
      c.textAlign = 'center'
      c.fillText(String(p.pair), x, y - 12)
      break
  }
}

function ornament(c: Context, p: Piece) {
  if (!('range' in p || 'travel' in p)) return
  const radius = 'range' in p ? p.range : p.travel
  if (!radius) return
  const x = p.x + (p.type === 'lift' ? 32 : 0),
    y = p.y + (p.type === 'lift' ? 4 : p.type === 'enemy' ? -8 : 0)
  const from = p.type === 'lift' ? x : x - radius
  c.save()
  c.strokeStyle = '#142443a6'
  c.lineWidth = 2
  c.setLineDash([4, 3])
  c.beginPath()
  c.moveTo(from, y)
  c.lineTo(x + radius, y)
  c.stroke()
  c.fillStyle = '#ffcf58'
  for (const at of [from, x + radius]) c.fillRect(at - 2, y - 2, 4, 4)
  c.restore()
}

function grid(c: Context, w: number, h: number, step: number, left: number, top: number, lens: Lens) {
  const scale = lens.scale
  while (step * scale < 10) step *= 2
  const x = Math.floor(left / step) * step
  const y = Math.floor(top / step) * step
  c.beginPath()
  for (let u = x; u < left + w; u += step) {
    c.moveTo(u, top)
    c.lineTo(u, top + h)
  }
  for (let v = y; v < top + h; v += step) {
    c.moveTo(left, v)
    c.lineTo(left + w, v)
  }
  c.lineWidth = 1 / scale
  c.strokeStyle = '#1e315733'
  c.stroke()
}

function outline(c: Context, p: Piece, color: string, lens: Lens, active = false) {
  const { x, y, w, h } = rect(p)
  const u = 1 / lens.scale
  c.save()
  c.fillStyle = color + '24'
  c.fillRect(x, y, w, h)
  c.strokeStyle = '#151d3e'
  c.lineWidth = 3.5 * u
  c.strokeRect(x, y, w, h)
  c.strokeStyle = color
  c.lineWidth = 2 * u
  c.strokeRect(x, y, w, h)
  if (active) {
    for (const xx of [x, x + w])
      for (const yy of [y, y + h]) {
        c.fillStyle = '#151d3e'
        c.fillRect(xx - 4 * u, yy - 4 * u, 8 * u, 8 * u)
        c.fillStyle = color
        c.fillRect(xx - 3 * u, yy - 3 * u, 6 * u, 6 * u)
      }
    if ('width' in p) {
      c.fillStyle = '#151d3e'
      c.fillRect(x + w - 5 * u, y + h / 2 - 8 * u, 10 * u, 16 * u)
      c.fillStyle = color
      c.fillRect(x + w - 3 * u, y + h / 2 - 6 * u, 6 * u, 12 * u)
    }
  }
  c.restore()
}

function path(c: Context, trail: Point[], lens: Lens) {
  c.save()
  c.beginPath()
  let last: Point | undefined
  for (const p of trail) {
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 32) c.moveTo(p.x, p.y - 12)
    else c.lineTo(p.x, p.y - 12)
    last = p
  }
  c.lineCap = 'round'
  c.lineWidth = 4 / lens.scale
  c.strokeStyle = '#172543b8'
  c.stroke()
  c.lineWidth = 2.5 / lens.scale
  c.setLineDash([5 / lens.scale, 6 / lens.scale])
  c.strokeStyle = '#fff676'
  c.stroke()
  c.restore()
}

export function paint(c: Context, lens: Lens, frame: Drawing, get: Artwork) {
  const { board: b, selected, hover, step, issues } = frame
  const { left, top, scale, width, height } = lens
  const w = width / scale,
    h = height / scale
  const a = bounds(b)
  c.save()
  c.imageSmoothingEnabled = false
  c.clearRect(0, 0, width, height)
  c.scale(scale, scale)
  c.translate(-left, -top)
  c.save()
  c.beginPath()
  c.rect(a.x, a.y, a.w, a.h)
  c.clip()
  c.fillStyle = '#4283c9'
  c.fillRect(a.x, a.y, a.w, a.h)
  backdrop(c, lens, b, get)
  const keys = b.pieces.filter((p) => p.type === 'token')
  const visible = b.pieces.filter((p) => {
    const area = rect(p)
    return (
      area.x + area.w >= left - 135 &&
      area.x <= left + w + 135 &&
      area.y + area.h >= top - 96 &&
      area.y <= top + h + 120
    )
  })
  visible.sort((x, y) => layer(x) - layer(y))
  visible.forEach((p, i) => foliage(c, get, b.theme, p, i))
  if (frame.grid) grid(c, w, h, step, left, top, lens)
  for (const p of visible) ornament(c, p)
  for (const p of visible) piece(c, get, b, p, keys.indexOf(p))
  if (frame.trace) path(c, frame.trace, lens)
  if (frame.sensors) {
    try {
      drawZones(c, new Run(compile(b)), scale)
    } catch {
      /* A draft may temporarily contain an unpaired portal. */
    }
  }
  if (frame.incidents) drawIncidents(c, frame.incidents, scale)
  c.restore()
  c.strokeStyle = '#c1dcff70'
  c.lineWidth = 1 / scale
  c.strokeRect(a.x, a.y, a.w, a.h)
  for (const issue of issues) {
    if (issue.index !== undefined)
      outline(c, b.pieces[issue.index], issue.severity === 'error' ? '#ff436b' : '#ffbc45', lens)
  }
  if (hover !== selected && b.pieces[hover]) outline(c, b.pieces[hover], '#fdf7dc', lens)
  if (b.pieces[selected]) outline(c, b.pieces[selected], '#fff16a', lens, true)
  c.restore()
}

export function swatch(c: Context, b: Board, kind: Kind, enemy: EnemyKind, size: number, get: Artwork) {
  const p: Piece =
    kind === 'enemy'
      ? { type: 'enemy', enemy, range: 0, phase: 0, x: 0, y: 0 }
      : kind === 'ground' || kind === 'island' || kind === 'spikes'
        ? { type: kind, width: kind === 'island' ? 48 : 32, x: 0, y: 0 }
        : kind === 'pad'
          ? { type: kind, mask: 1, seconds: 0, x: 0, y: 0 }
          : kind === 'gate' || kind === 'token'
            ? { type: kind, mask: kind === 'gate' ? 1 : 0, x: 0, y: 0 }
            : kind === 'saw' || kind === 'lift'
              ? { type: kind, travel: 0, x: 0, y: 0 }
              : kind === 'portal'
                ? { type: kind, pair: 1, x: 0, y: 0 }
                : kind === 'wind' || kind === 'fence'
                  ? { type: kind, height: 36, phase: 0, x: 0, y: 0 }
                  : kind === 'fire'
                    ? { type: kind, phase: 0, x: 0, y: 0 }
                    : { type: kind, x: 0, y: 0 }
  const box = rect(p)
  if (p.type === 'ground') box.h = 32
  if (p.type === 'gate') {
    box.h = 36
    box.y = -36
  }
  if (p.type === 'portal') {
    box.h = 32
    box.y = -32
  }
  if (p.type === 'goal') {
    box.h = 56
    box.y = -56
  }
  if (p.type === 'enemy') {
    box.w = Math.max(32, box.w)
    box.x = -box.w / 2
    box.h += 5
    box.y = -box.h
  }
  const scale = (size - 4) / Math.max(box.w, box.h, 24)
  c.save()
  c.clearRect(0, 0, size, size)
  c.imageSmoothingEnabled = false
  c.translate(size / 2, size / 2)
  c.scale(scale, scale)
  c.translate(-box.x - box.w / 2, -box.y - box.h / 2)
  piece(c, get, b, p, 0, true)
  c.restore()
}
