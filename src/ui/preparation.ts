import type { ArtMode, AssetStream } from '../art/stream.ts'
import { loadingView } from './handheld.ts'

// A cancelled navigation returns to the original selection, including tab,
// scroll position and focus. Completion of a cancelled request cannot enter play.
export class Preparation {
  private readonly ui: HTMLElement
  private readonly art: AssetStream
  private pending?: { controller: AbortController; mode: ArtMode; enter: () => void; restore: () => void }
  constructor(ui: HTMLElement, art: AssetStream) {
    this.ui = ui
    this.art = art
  }
  get busy() {
    return !!this.pending
  }
  open(mode: ArtMode, enter: () => void) {
    if (this.pending) return
    if (this.art.ready(mode)) return enter()
    const saved = document.createDocumentFragment()
    const focus = document.activeElement
    const dialog = this.ui.querySelector<HTMLElement>('.dialog')
    const scroll = dialog?.scrollTop ?? 0
    saved.append(...this.ui.childNodes)
    const restore = () => {
      this.ui.replaceChildren(saved)
      if (dialog) dialog.scrollTop = scroll
      if (focus instanceof HTMLElement) focus.focus({ preventScroll: true })
    }
    this.pending = { enter, restore, mode, controller: new AbortController() }
    this.request()
  }
  cancel() {
    this.pending?.controller.abort()
    this.pending?.restore()
    this.pending = undefined
  }
  action(action: string) {
    if (action === 'cancel-load') this.cancel()
    if (action === 'retry-load') this.request()
  }
  private request() {
    const job = this.pending
    if (!job) return
    this.ui.innerHTML = loadingView(job.mode, false)
    const meter = this.ui.querySelector('progress')!
    const text = this.ui.querySelector('[role="status"]')!
    const progress = (fraction: number) => {
      meter.value = fraction
      text.textContent = '正在准备关卡 · ' + Math.round(fraction * 100) + '%'
    }
    void this.art.request(job.mode, progress, job.controller.signal).then((ok) => {
      if (this.pending !== job) return
      if (!ok) {
        this.ui.innerHTML = loadingView(job.mode, true)
        this.ui.querySelector<HTMLElement>('[data-action="retry-load"]')?.focus()
        return
      }
      this.pending = undefined
      job.restore()
      job.enter()
    })
  }
}
