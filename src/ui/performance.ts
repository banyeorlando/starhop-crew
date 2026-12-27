import type { Core } from 'phaser'
import type { Settings } from '../game/devices.ts'
import { FrameBudget, FrameRate, renderLimit } from '../game/timing.ts'

export class PerformanceDisplay {
  private readonly meter = new FrameRate()
  private show = false
  private limit: Settings['fps'] = 0
  private readonly budget = new FrameBudget()
  private stalls = 0
  private previous = -1
  private stats = ''
  private playing = false
  get reduced() {
    return this.limit === 30 || (this.limit === 'auto' && this.budget.reduced)
  }
  get lastReading() {
    return this.stats
  }
  private requested = -1
  private loop?: Core.TimeStep

  apply(loop: Core.TimeStep, settings: Settings) {
    this.loop = loop
    document.documentElement.toggleAttribute('data-show-fps', settings.showFps)
    if (this.show !== settings.showFps || this.limit !== settings.fps) this.reset()
    if (this.limit !== settings.fps) this.budget.reset()
    this.show = settings.showFps
    this.limit = settings.fps
  }

  private reset() {
    this.meter.reset()
    this.stalls = 0
    this.previous = -1
    document.documentElement.style.removeProperty('--frame-rate')
  }

  frame(time: number, idle: boolean, playing = !idle) {
    const auto = this.limit === 'auto'
    const limit = renderLimit(this.limit === 'auto' ? this.budget.cap : this.limit, idle)
    if (this.playing !== playing) {
      this.playing = playing
      this.reset()
    }
    if (this.requested !== limit) {
      this.requested = limit
      this.reset()
      // Finish the current rAF callback before Phaser restarts its loop.
      queueMicrotask(() => {
        if (this.loop && this.loop.fpsLimit !== this.requested) this.loop.setFPSLimit(this.requested)
      })
    }
    if (!this.show && !auto) return
    const gap = time - this.previous
    if (this.previous >= 0 && gap > 50 && gap <= 500) this.stalls++
    if (gap > 500) this.stalls = 0
    this.previous = time
    const fps = this.meter.sample(time)
    if (fps === undefined) return
    if (this.show) document.documentElement.style.setProperty('--frame-rate', '"' + fps + ' FPS"')
    if (playing && !idle) {
      if (auto) this.budget.observe(fps, this.stalls)
      this.stats =
        '上次采样 ' + fps + ' FPS · 超过 50 毫秒 ' + this.stalls + ' 帧' + (this.reduced ? ' · 特效精简' : '')
    }
    this.stalls = 0
  }
}
