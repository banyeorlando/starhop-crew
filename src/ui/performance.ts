import type { Core } from 'phaser'
import type { Settings } from '../game/devices.ts'
import { FrameRate, renderLimit } from '../game/timing.ts'

export class PerformanceDisplay {
  private readonly meter = new FrameRate()
  private show = false
  private limit = 0
  private requested = -1
  private loop?: Core.TimeStep

  apply(loop: Core.TimeStep, settings: Settings) {
    this.loop = loop
    document.documentElement.toggleAttribute('data-show-fps', settings.showFps)
    if (this.show !== settings.showFps) this.reset()
    this.show = settings.showFps
    this.limit = settings.fps
  }

  private reset() {
    this.meter.reset()
    document.documentElement.style.removeProperty('--frame-rate')
  }

  frame(time: number, idle: boolean) {
    const limit = renderLimit(this.limit, idle)
    if (this.requested !== limit) {
      this.requested = limit
      this.reset()
      // Finish the current rAF callback before Phaser restarts its loop.
      queueMicrotask(() => {
        if (this.loop && this.loop.fpsLimit !== this.requested) this.loop.setFPSLimit(this.requested)
      })
    }
    if (!this.show) return
    const fps = this.meter.sample(time)
    if (fps !== undefined) document.documentElement.style.setProperty('--frame-rate', '"' + fps + ' FPS"')
  }
}
