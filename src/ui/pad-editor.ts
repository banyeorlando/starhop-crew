import { actions, names, type Action, type Settings, type PadKeys, type PadLayouts } from '../game/devices.ts'
import { closeButton } from './dialog.ts'
import { currentGeometry, setPositions, touchControls } from './touch.ts'
import { encodeKeys, moveKey, positionKeys, type PadGeometry } from './pad-layout.ts'

export function editorView() {
  return `<div class="pad-editor" role="dialog" aria-modal="true" aria-label="自定义按键">
    <header><h2>自定义按键</h2>
      <button data-action="pad-reset">恢复默认</button>
      <button data-action="pad-save">保存布局</button>
      ${closeButton('pad-cancel')}
    </header>
    <p role="status"></p>
    ${touchControls('voyage', true)}
  </div>`
}

type Drag = { id: number; key: Action; dx: number; dy: number; button: HTMLButtonElement; before: PadKeys }

export class PadEditor {
  private readonly element: HTMLElement
  private readonly settings: Settings
  private readonly draft: PadLayouts
  private view!: PadGeometry
  private keys!: PadKeys
  private drag?: Drag

  constructor(ui: HTMLElement, settings: Settings) {
    this.settings = settings
    this.draft = { ...settings.layout }
    ui.innerHTML = editorView()
    this.element = ui.querySelector<HTMLElement>('.pad-editor')!
    this.resize()
    const host = this.element
    host.addEventListener('pointerdown', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-pad]')
      if (!button || e.button !== 0) return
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
      this.drag = { id: e.pointerId, key, button, dx: x - e.clientX, dy: y - e.clientY, before: this.keys }
      button.classList.add('moving')
      this.caption('正在调整「' + names[key] + '」')
    })
    host.addEventListener('pointermove', (e) => {
      const drag = this.drag
      if (!drag || drag.id !== e.pointerId) return
      this.keys = moveKey(this.view, drag.before, drag.key, { x: e.clientX + drag.dx, y: e.clientY + drag.dy })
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

  private caption(message = '拖动按键调整位置，横竖屏分别保存') {
    this.element.querySelector('p')!.textContent =
      (this.view.orientation === 'landscape' ? '横屏' : '竖屏') + ' · ' + message
  }
  private remember() {
    this.draft[this.view.orientation] = encodeKeys(this.view, this.keys, this.settings.southpaw)
  }
  private finish(commit: boolean) {
    if (!this.drag) return
    const drag = this.drag
    this.drag = undefined
    drag.button.classList.remove('moving')
    if (commit) this.remember()
    else this.keys = drag.before
    setPositions(this.element, this.view, this.keys)
    this.caption()
  }
  cancelDrag() {
    this.finish(false)
  }
  resize() {
    this.finish(false)
    this.view = currentGeometry(this.settings)
    this.keys = positionKeys(this.view, { layout: this.draft, southpaw: this.settings.southpaw })
    setPositions(this.element, this.view, this.keys)
    this.caption()
  }
  key(e: KeyboardEvent) {
    const key = (e.target as HTMLElement)?.dataset?.pad as Action
    if (!actions.includes(key) || !e.key.startsWith('Arrow')) return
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
    delete this.draft[this.view.orientation]
    this.resize()
    this.caption('已恢复默认位置，保存后生效')
  }
  save() {
    this.finish(true)
    this.settings.layout = this.draft
  }
}
