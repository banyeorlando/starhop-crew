import { actions, names, type Action, type Settings, type PadKeys } from '../game/devices.ts'
import { PadDraft, slots, type PadScheme } from '../game/pad-profiles.ts'
import { closeButton } from './dialog.ts'
import { icon } from './icons.ts'
import { currentGeometry, setPositions, touchControls } from './touch.ts'
import { encodeKeys, moveKey, positionKeys, type PadGeometry } from './pad-layout.ts'
import { beginTrial } from './pad-trial.ts'

type Panel = 'profiles' | 'adjust'
type Edit = 'sizes' | 'opacity' | 'gap'
type Drag = {
  id: number
  key: Action
  dx: number
  dy: number
  moved: boolean
  button: HTMLButtonElement
  before: PadKeys
}

const mode = (p: PadDraft) => (p.group === 'voyage' ? '远征' : '经典')
const tag = (p: PadDraft, key: Action) => (p.group === 'classic' && key === 'skill' ? '星盾' : names[key])
const choose = (id: string, title: string, on: boolean) =>
  `<button data-tool="${id}" aria-pressed="${on}">${title}</button>`
const value = (p: PadDraft, v: PadGeometry, k: Action, name: Edit) => {
  const data = p.style(v.orientation)
  return name === 'gap' ? v.gap : (data[name]?.[k] ?? 100)
}

function profiles(p: PadDraft) {
  return `<div class="pad-line">${choose('classic', '经典 / 无限', p.group === 'classic')}${choose('voyage', '远征 / 试炼', p.group === 'voyage')}</div>
    <div class="pad-line"><span>方案</span>${slots.map((s) => choose(s, s, p.active === s)).join('')}</div>
    <div class="pad-line"><span>方向键</span>${choose('west', '全局左侧', !p.southpaw)}${choose('east', '全局右侧', p.southpaw)}</div>
    <div class="pad-line"><button data-tool="small">小手</button><button data-tool="large">大手</button><button data-action="pad-reset">恢复默认</button></div>
    <small>预设和恢复只影响此方案、此屏幕方向</small>`
}

function tuning(p: PadDraft, v: PadGeometry, key: Action, all: boolean) {
  const slider = (name: Edit, title: string, min: number, max: number, step: number) => {
    const n = value(p, v, key, name)
    return `<label>${title}<input type="range" aria-label="${title}" data-adjust="${name}" min="${min}" max="${max}" step="${step}" value="${n}">
      <output>${n}${name === 'gap' ? 'px' : '%'}</output></label>`
  }
  return `<div class="pad-line">${choose('one', tag(p, key) + '键', !all)}${choose('all', '全部按键', all)}</div>
    ${slider('sizes', '大小', 75, 150, 5)}
    ${slider('opacity', '不透明度', 25, 100, 5)}
    ${slider('gap', '最小间距', 4, 20, 1)}
    <small>间距影响整套按键。${tag(p, key)}键实际 <span data-actual>${v.size(key)}</span>px</small>`
}

export function editorView(
  p: PadDraft,
  v: PadGeometry,
  key: Action = 'jump',
  panel?: Panel,
  all = false,
  testing = false,
) {
  const current = mode(p) + ' ' + p.active
  return `<header><h2>自定义按键</h2>
    <button data-tool="profiles" aria-label="切换方案 · ${current}" aria-expanded="${panel === 'profiles'}">${current}<i></i></button>
    <button data-tool="adjust" aria-expanded="${panel === 'adjust'}">${icon('gear')}调节</button>
    <button data-tool="trial" aria-pressed="${testing}">${icon('gamepad')}${testing ? '编辑' : '试跳'}</button>
    <button data-action="pad-save" aria-label="保存布局">保存<span>布局</span></button>
    ${closeButton('pad-cancel')}
  </header>
  <p role="status"${panel ? ' hidden' : ''}></p>
  <div class="pad-preview">${touchControls(p.group === 'classic' ? 'fight' : 'voyage', !testing)}</div>
  <aside class="pad-sheet ${panel ?? ''}" ${panel ? '' : 'hidden'}>
    <div class="pad-line"><b>${panel === 'profiles' ? '选择布局' : all ? '调节全部按键' : '调节' + tag(p, key) + '键'}</b><button data-tool="done">完成</button></div>
    <section ${panel === 'profiles' ? '' : 'hidden'}>${profiles(p)}</section>
    <section ${panel === 'adjust' ? '' : 'hidden'}>${tuning(p, v, key, all)}</section>
  </aside>`
}

export class PadEditor {
  private readonly element: HTMLElement
  private readonly settings: Settings
  private readonly draft: PadDraft
  private view!: PadGeometry
  private keys!: PadKeys
  private selected: Action = 'jump'
  private panel?: Panel
  private all = false
  private testing = false
  private preview?: AbortController
  private drag?: Drag

  constructor(ui: HTMLElement, settings: Settings, scheme: PadScheme = 'classic') {
    this.settings = settings
    this.draft = new PadDraft(settings, scheme)
    ui.innerHTML = '<div class="pad-editor" role="dialog" aria-modal="true" aria-label="自定义按键"></div>'
    const host = (this.element = ui.querySelector<HTMLElement>('.pad-editor')!)
    this.render()
    host.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button')
      const id = button?.dataset.tool
      if (id) this.tool(id)
      else if (button?.dataset.pad && !e.detail && !this.testing) {
        this.selected = button.dataset.pad as Action
        this.all = false
        this.panel = 'adjust'
        this.render()
      }
    })
    host.addEventListener('input', (e) => {
      const input = e.target
      if (input instanceof HTMLInputElement && input.dataset.adjust)
        this.adjust(input, input.dataset.adjust as Edit)
    })
    host.addEventListener('pointerdown', (e) => {
      const target = e.target as Element
      const button = target.closest<HTMLButtonElement>('.edit-pad button[data-pad]')
      if (!button || e.button !== 0) {
        if (this.panel && !target.closest('header,aside')) this.tool('done')
        return
      }
      if (this.drag && e.isPrimary) this.cancelDrag()
      if (this.drag) return
      e.preventDefault()
      const key = button.dataset.pad as Action
      const { x, y } = this.keys[key]
      try {
        button.setPointerCapture(e.pointerId)
      } catch {
        return
      }
      this.drag = {
        id: e.pointerId,
        key,
        dx: x - e.clientX,
        dy: y - e.clientY,
        moved: false,
        button,
        before: this.keys,
      }
      button.classList.add('moving')
      this.caption('正在调整「' + tag(this.draft, key) + '」')
    })
    host.addEventListener('pointermove', (e) => {
      const drag = this.drag
      if (!drag || drag.id !== e.pointerId) return
      const to = { x: e.clientX + drag.dx, y: e.clientY + drag.dy }
      const at = drag.before[drag.key]
      if (!drag.moved && Math.hypot(to.x - at.x, to.y - at.y) < 5) return
      drag.moved = true
      this.keys = moveKey(this.view, drag.before, drag.key, to)
      setPositions(host, this.view, this.keys)
    })
    host.addEventListener('touchcancel', () => this.cancelDrag())
    host.addEventListener('touchend', (e) => {
      if (!e.touches.length) this.finish(true)
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      host.addEventListener(event, (e) => {
        if (e.pointerId !== this.drag?.id) return
        this.finish(event === 'pointerup')
      })
    }
  }

  private preferences() {
    return { ...this.settings, pads: this.draft.pads, southpaw: this.draft.southpaw }
  }
  private position() {
    this.view = currentGeometry(this.preferences(), this.draft.group)
    this.keys = positionKeys(this.view, { southpaw: this.draft.southpaw })
    setPositions(this.element, this.view, this.keys)
  }
  private render() {
    this.preview?.abort()
    this.position()
    const host = this.element
    host.innerHTML = editorView(this.draft, this.view, this.selected, this.panel, this.all, this.testing)
    if (this.panel === 'adjust') {
      host.querySelector('[data-pad="' + this.selected + '"]')?.classList.add('adjusting')
      const sheet = host.querySelector('.pad-sheet')!
      sheet.classList.toggle('to-right', this.keys[this.selected].x < this.view.width / 2)
      sheet.classList.toggle('below', this.keys[this.selected].y < this.view.height / 2)
    }
    this.caption()
    if (this.testing) {
      this.preview = beginTrial(host.querySelector('.pad-preview')!, this.view, this.preferences(), (s) =>
        this.caption(s),
      )
    }
  }
  private tool(id: string) {
    this.finish(false)
    const p = this.draft
    const slot = slots.find((s) => s === id)
    this.testing = id === 'trial' && !this.testing
    if (id === 'adjust' || id === 'profiles') this.panel = this.panel === id ? undefined : id
    else if (slot) p.select(slot)
    else if (id === 'classic' || id === 'voyage') {
      p.group = id
      this.selected = 'jump'
    } else if (id === 'west' || id === 'east') p.southpaw = id === 'east'
    else if (id === 'one' || id === 'all') this.all = id === 'all'
    else {
      if (id === 'small' || id === 'large') p.preset(this.view.orientation, id)
      this.panel = undefined
    }
    this.render()
  }
  private adjust(input: HTMLInputElement, name: Edit) {
    const n = input.valueAsNumber
    const face = this.view.orientation
    if (name === 'gap') this.draft.patch(face, { gap: n })
    else {
      const values = { ...this.draft.style(face)[name] }
      for (const id of this.all ? this.view.visible : [this.selected]) values[id] = n
      this.draft.patch(face, { [name]: values })
    }
    input.nextElementSibling!.textContent = n + (name === 'gap' ? 'px' : '%')
    this.position()
    this.element.querySelector('[data-actual]')!.textContent = String(this.view.size(this.selected))
  }
  private caption(message = '拖动摆放 · 点按调节大小和透明度') {
    this.element.querySelector('p')!.textContent =
      (this.view.orientation === 'landscape' ? '横屏' : '竖屏') + ' · ' + message
  }
  private remember() {
    this.draft.patch(this.view.orientation, { keys: encodeKeys(this.view, this.keys, this.draft.southpaw) })
  }
  private finish(commit: boolean) {
    const drag = this.drag
    if (!drag) return
    this.drag = undefined
    drag.button.classList.remove('moving')
    if (!commit) {
      this.keys = drag.before
      setPositions(this.element, this.view, this.keys)
      this.caption()
      return
    }
    this.selected = drag.key
    this.all = false
    this.panel = drag.moved ? undefined : 'adjust'
    if (drag.moved) this.remember()
    this.render()
  }
  cancelDrag() {
    this.finish(false)
  }
  resize() {
    this.cancelDrag()
    this.render()
  }
  key(e: KeyboardEvent) {
    const key = (e.target as HTMLElement)?.dataset?.pad as Action
    if (this.testing || !actions.includes(key) || !e.key.startsWith('Arrow')) return
    e.preventDefault()
    const step = e.shiftKey ? 8 : 2
    const at = this.keys[key]
    this.keys = moveKey(this.view, this.keys, key, {
      x: at.x + step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
      y: at.y + step * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')),
    })
    this.remember()
    setPositions(this.element, this.view, this.keys)
  }
  reset() {
    this.cancelDrag()
    this.draft.reset(this.view.orientation)
    this.panel = undefined
    this.render()
    this.caption('已恢复当前方向的默认布局，保存后生效')
  }
  save() {
    this.finish(true)
    this.draft.commit(this.settings)
  }
  destroy() {
    this.preview?.abort()
  }
}
