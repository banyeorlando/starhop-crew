import { asset } from '../art/resources.ts'
import { type EnemyKind } from '../game/enemies.ts'
import { type Point } from '../game/levels.ts'
import { line } from './actions.ts'
import { pieceNames, type Kind, type Board, type Piece, template } from './board.ts'
import { type Issue } from './check.ts'
import { Lens, bounds, paint, swatch } from './draw.ts'
import { hit, locked, place, rect, shift, stretch } from './edit.ts'
import { type Incident } from './overlay.ts'
import { type Proof } from './project.ts'

export type Tool = Kind | 'move' | 'hand' | 'erase'
interface Gesture {
  id: number
  kind: Tool | 'stretch'
  index: number
  initial: Point
  previous: Point
  draft: Board
}
type Host = {
  current: () => Board
  commit: (next: Board, selected: number) => void
  message: (text: string) => void
}

function context(canvas: HTMLCanvasElement) {
  const dpi = Math.max(1, Math.min(3, devicePixelRatio))
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  const w = Math.round(width * dpi),
    h = Math.round(height * dpi)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const c = canvas.getContext('2d')!
  c.setTransform(dpi, 0, 0, dpi, 0, 0)
  return c
}

function mouse(canvas: HTMLCanvasElement, e: MouseEvent) {
  const box = canvas.getBoundingClientRect()
  return { x: e.clientX - box.left, y: e.clientY - box.top }
}

// On tall maps the overview is rotated so that the tower base is on the left.
function overview(b: Board, w: number, h: number) {
  const a = bounds(b)
  const tower = b.mode === 'tower'
  const pixel = ({ x, y }: Point) =>
    tower ? { x: ((270 - y) * w) / a.h, y: (x * h) / a.w } : { x: (x * w) / a.w, y: (y * h) / a.h }
  const world = ({ x, y }: Point) =>
    tower ? { x: (y * a.w) / h, y: 270 - (x * a.h) / w } : { x: (x * a.w) / w, y: (y * a.h) / h }
  return { pixel, world }
}

export class CanvasDesk {
  private readonly canvas = document.querySelector<HTMLCanvasElement>('#scene')!
  private readonly mini = document.querySelector<HTMLCanvasElement>('#mini')!
  private readonly position = document.getElementById('cursor')!
  private readonly images = new Map<string, HTMLImageElement>()
  private readonly lens = new Lens()
  private readonly host: Host
  private frame = 0
  private iconFrame = 0
  private gesture?: Gesture
  private pointer?: Point
  private dragKind?: Kind
  tool: Tool = 'move'
  selected = -1
  hand = false
  step = 16
  grid = true
  trace = false
  sensors = false
  incidents: Incident[] = []
  enemy: EnemyKind = 'mushroom'
  result?: Proof
  issues: Issue[] = []

  constructor(host: Host) {
    this.host = host
    this.events()
    this.reset()
    new ResizeObserver(() => this.reset()).observe(this.canvas)
  }

  reset(fit = false) {
    this.lens.reset(this.host.current(), this.canvas.clientWidth, this.canvas.clientHeight, fit)
    this.draw()
  }
  jumpTo(at: Point) {
    this.lens.focus(at)
    this.draw()
  }
  center(p: Piece) {
    const box = rect(p)
    this.lens.focus({ x: box.x + box.w / 2, y: box.y + Math.min(box.h / 2, 16) })
    this.draw()
  }
  zoom(amount: number) {
    this.lens.zoomAt(amount)
    this.draw()
  }
  cancel() {
    this.gesture = undefined
    this.pointer = undefined
    this.dragKind = undefined
    this.hand = false
    this.draw()
  }
  get busy() {
    return !!this.gesture
  }

  private readonly image = (key: string) => {
    let pic = this.images.get(key)
    if (!pic) {
      pic = new Image()
      this.images.set(key, pic)
      pic.onload = () => {
        this.draw()
        this.icons()
      }
      pic.onerror = () => this.host.message('素材读取失败 · ' + key)
      pic.src = asset(key)
    }
    return pic.complete && pic.naturalWidth ? pic : undefined
  }

  icons() {
    if (this.iconFrame) return
    this.iconFrame = requestAnimationFrame(() => {
      this.iconFrame = 0
      const b = this.host.current()
      const p = b.pieces[this.selected]
      for (const c of document.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]'))
        swatch(
          c.getContext('2d')!,
          b,
          c.dataset.icon as Kind,
          c.dataset.selected && p?.type === 'enemy' ? p.enemy : this.enemy,
          c.width,
          this.image,
        )
      for (const el of document.querySelectorAll<HTMLCanvasElement>('canvas[data-theme]')) {
        const img = this.image('scenery/valley-' + el.dataset.theme + '.png')
        if (!img) continue
        const ctx = el.getContext('2d')!
        ctx.imageSmoothingEnabled = false
        for (let k = 0; k < 3; k++) ctx.drawImage(img, 368, k * 270, 400, 270, 0, 0, el.width, el.height)
      }
      for (const c of document.querySelectorAll<HTMLCanvasElement>('dialog[open] canvas[data-preview]')) {
        const board = template(Number(c.dataset.preview))
        const lens = new Lens()
        lens.reset(board, c.width + 32, c.height + 32)
        lens.width = c.width
        lens.height = c.height
        lens.focus({ x: Math.min(board.width / 2, 230), y: 135 })
        paint(
          c.getContext('2d')!,
          lens,
          { board, selected: -1, hover: -1, step: 16, grid: false, issues: [] },
          this.image,
        )
      }
    })
  }
  draw() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      const live = this.gesture
      let board = live?.draft ?? this.host.current()
      let selected = live ? live.index : this.selected
      const at = this.pointer
      const tool = this.hand ? 'hand' : this.tool
      const preview = at && !live && !this.hand && Object.hasOwn(pieceNames, tool) && this.inMap(at)
      if (preview) {
        board = structuredClone(board)
        selected = place(board, tool as Kind, at, this.step, undefined, this.enemy)
      }
      const hover = at && !live && !preview && tool !== 'hand' ? hit(board, at) : -1
      const c = context(this.canvas)
      paint(
        c,
        this.lens,
        {
          board,
          selected,
          hover,
          step: this.step,
          grid: this.grid,
          issues: live ? [] : this.issues,
          trace: this.trace && !live ? this.result?.trace : undefined,
          sensors: this.sensors,
          incidents: this.incidents,
        },
        this.image,
      )
      this.canvas.style.cursor = this.cursor(tool, hover, at)
      this.position.textContent = at ? 'X ' + Math.round(at.x) + '　Y ' + Math.round(at.y) : 'X –　Y –'
      document.getElementById('zoom')!.textContent = Math.round((this.lens.scale / this.lens.standard) * 100) + '%'
      this.drawMini(board, selected)
    })
  }
  private drawMini(board: Board, selected: number) {
    const c = context(this.mini)
    const { clientWidth: w, clientHeight: h } = this.mini
    const tower = board.mode === 'tower'
    const { pixel } = overview(board, w, h)
    c.clearRect(0, 0, w, h)
    document.getElementById('dimensions')!.textContent = tower
      ? '塔高 ' + Math.ceil(bounds(board).h / 16) + ' 格 ↑'
      : '全图 ' + board.width / 16 + ' 格'
    for (const [i, p] of board.pieces.entries()) {
      if (p.type === 'fruit' && i !== selected) continue
      const bb = rect(p)
      const a = pixel({ x: bb.x, y: bb.y }),
        b = pixel({ x: bb.x + bb.w, y: bb.y + bb.h })
      c.fillStyle =
        i === selected
          ? '#fff'
          : p.type === 'goal'
            ? '#ffda4d'
            : p.type === 'start'
              ? '#9ef956'
              : ['ground', 'island', 'lift', 'crumble'].includes(p.type)
                ? '#83a3cb'
                : ['fire', 'spikes', 'saw', 'enemy'].includes(p.type)
                  ? '#f78492'
                  : '#75dedf'
      c.fillRect(
        Math.floor(Math.min(a.x, b.x)),
        Math.floor(Math.min(a.y, b.y)),
        Math.max(3, Math.abs(a.x - b.x)),
        Math.max(3, Math.abs(a.y - b.y)),
      )
    }
    const a = pixel({ x: this.lens.left, y: this.lens.top })
    const b = pixel(this.lens.world({ x: this.lens.width, y: this.lens.height }))
    const left = Math.max(0, Math.min(a.x, b.x))
    const top = Math.max(0, Math.min(a.y, b.y))
    const width = Math.min(w, Math.max(a.x, b.x)) - left,
      height = Math.min(h, Math.max(a.y, b.y)) - top
    if (width < 1 || height < 1) return
    c.fillStyle = '#72dbc526'
    c.fillRect(left, top, width, height)
    c.lineWidth = 1.5
    c.strokeStyle = '#70eacb'
    c.strokeRect(left + 1, top + 1, width - 2, height - 2)
  }
  private handle(at: Point) {
    const p = this.host.current().pieces[this.selected]
    if (!p || !('width' in p)) return false
    const box = rect(p)
    return Math.abs(box.x + box.w - at.x) * this.lens.scale <= 9 && at.y >= box.y - 5 && at.y <= box.y + box.h + 5
  }
  private cursor(tool: Tool, hit: number, at?: Point) {
    if (tool === 'hand' || this.gesture?.kind === 'hand') return this.busy ? 'grabbing' : 'grab'
    if (tool === 'erase') return 'cell'
    if (tool !== 'move') return 'crosshair'
    if (at && this.handle(at)) return 'ew-resize'
    return hit >= 0 || this.busy ? 'move' : 'default'
  }
  private inMap(p: Point) {
    const b = this.host.current()
    return p.x >= 0 && p.x < b.width && p.y >= bounds(b).y && p.y <= 256
  }
  private down(e: PointerEvent) {
    if (this.busy || e.button > 2) return
    e.preventDefault()
    this.canvas.focus({ preventScroll: true })
    const at = this.lens.world(mouse(this.canvas, e))
    const draft = structuredClone(this.host.current())
    let kind: Gesture['kind'] = e.button === 1 || this.hand ? 'hand' : e.button === 2 ? 'erase' : this.tool
    let i = this.selected
    if (kind === 'move') {
      if (!e.altKey && this.handle(at)) kind = 'stretch'
      else i = hit(draft, at, e.altKey ? this.selected : -1)
    } else if (kind === 'erase') {
      const index = hit(draft, at)
      const p = draft.pieces[index]
      if (p && (p.type === 'goal' || p.type === 'start' || locked(draft, p))) {
        this.host.message(locked(draft, p) ? '请先解除编队锁定' : '起终点只能移动')
        return
      }
      i = line(draft, 'erase', at, at, this.step)
    } else if (kind !== 'hand') {
      if (!this.inMap(at)) return
      i = place(draft, kind, at, this.step, undefined, this.enemy)
      if (i < 0) {
        this.host.message('请检查当前模式与可用物件数量')
        return
      }
    }
    this.pointer = at
    this.gesture = { id: e.pointerId, kind, index: i, initial: at, previous: at, draft }
    this.canvas.setPointerCapture(e.pointerId)
    this.draw()
  }
  private move(e: PointerEvent) {
    const g = this.gesture
    if (g && g.id !== e.pointerId) return
    const at = this.lens.world(mouse(this.canvas, e))
    this.pointer = at
    if (g) {
      const dx = at.x - g.initial.x,
        dy = at.y - g.initial.y
      if (g.kind === 'hand') this.lens.pan(g.draft, -dx * this.lens.scale, -dy * this.lens.scale)
      else if (g.kind === 'erase' || g.kind === 'fruit') {
        g.index = line(g.draft, g.kind, g.previous, at, this.step)
      } else {
        g.draft = structuredClone(this.host.current())
        if (g.kind === 'stretch') stretch(g.draft.pieces[g.index], at.x)
        else if (g.kind === 'move') shift(g.draft, g.index, dx, dy, this.step)
        else {
          const span = ['ground', 'island', 'spikes'].includes(g.kind)
          if (this.inMap(at))
            g.index = place(
              g.draft,
              g.kind,
              g.initial,
              this.step,
              span && Math.abs(dx) < this.step / 2 ? undefined : at,
              this.enemy,
            )
        }
      }
      g.previous = at
    }
    this.draw()
  }
  private finish(e: PointerEvent) {
    const g = this.gesture
    if (!g || g.id !== e.pointerId) return
    this.gesture = undefined
    this.pointer = undefined
    if (g.kind !== 'hand') this.host.commit(g.draft, g.index)
    this.draw()
  }
  private events() {
    const c = this.canvas
    c.addEventListener('pointerdown', (e) => this.down(e))
    c.addEventListener('pointermove', (e) => this.move(e))
    c.addEventListener('pointerleave', () => {
      this.pointer = undefined
      this.draw()
    })
    c.addEventListener('pointerup', (e) => this.finish(e))
    c.addEventListener('pointercancel', () => this.cancel())
    c.addEventListener('contextmenu', (e) => e.preventDefault())
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (this.busy) return
        if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))
          this.lens.pan(this.host.current(), e.deltaX || e.deltaY, 0)
        else this.lens.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002), mouse(c, e))
        this.pointer = undefined
        this.draw()
      },
      { passive: false },
    )
    const relocate = (e: PointerEvent) => {
      if (!this.mini.hasPointerCapture(e.pointerId)) return
      const p = overview(this.host.current(), this.mini.clientWidth, this.mini.clientHeight).world(
        mouse(this.mini, e),
      )
      this.lens.focus(p)
      this.lens.pan(this.host.current(), 0, 0)
      this.draw()
    }
    this.mini.addEventListener('pointerdown', (e) => {
      this.mini.setPointerCapture(e.pointerId)
      relocate(e)
    })
    this.mini.addEventListener('pointermove', relocate)
    document.getElementById('toolbox')!.addEventListener('dragstart', (e) => {
      const target = (e.target as Element).closest<HTMLButtonElement>('[data-brush]')
      if (!target || target.disabled || !e.dataTransfer) return
      this.dragKind = target.dataset.brush as Kind
      e.dataTransfer.effectAllowed = 'copy'
      e.dataTransfer.setData('text/plain', this.dragKind)
    })
    document.addEventListener('dragend', () => {
      this.dragKind = undefined
      this.pointer = undefined
      this.draw()
    })
    c.addEventListener('dragover', (e) => {
      if (!this.dragKind) return
      e.preventDefault()
      this.tool = this.dragKind
      this.pointer = this.lens.world(mouse(c, e))
      this.draw()
    })
    c.addEventListener('drop', (e) => {
      if (!this.dragKind) return
      e.preventDefault()
      const kind = this.dragKind
      const p = this.lens.world(mouse(c, e))
      this.cancel()
      if (!this.inMap(p)) return
      const draft = structuredClone(this.host.current())
      this.host.commit(draft, place(draft, kind, p, this.step, undefined, this.enemy))
    })
  }
}
