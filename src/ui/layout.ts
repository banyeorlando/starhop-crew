export function viewport(w: number, h: number, minWidth = 256, controls = 0) {
  // Keep the floor at y=224 and its lip above the buttons. Reuse the space
  // below the floor before zooming out, especially on tall phone screens.
  const scale = Math.max(
    minWidth / Math.max(1, w),
    270 / Math.max(1, h),
    232 / Math.max(h * 0.55, h - controls, 1),
  )
  const width = Math.round(w * scale)
  const height = Math.round(h * scale)
  const offsetY = Math.max(0, Math.round(Math.min((height - 270) * 0.6, height - 232 - controls * scale)))
  return { width, height, offsetY }
}
export type Viewport = ReturnType<typeof viewport>

export function cameraOffset(view: Viewport, feet: number) {
  return Math.max(view.offsetY, 74 - feet)
}

export function menuLayout({ width, height }: Viewport) {
  const compact = width < 320
  const portrait = height > width
  const cliffY = Math.round(height * (portrait ? 0.81 : 0.77))
  const rightY = cliffY - (compact ? 10 : 20)
  const gap = Math.round(Math.max(62, Math.min(width * 0.21, 92)))
  const left = Math.round(width / 2) - gap
  const right = Math.round(width / 2) + gap
  const heroScale = Math.min(2.05, (left - 5) / 55)
  const a = Math.round(left - 15 * heroScale)
  const b = Math.round(left - 42 * heroScale)
  return { compact, cliffY, rightY, left, right, heroScale, positions: [a, b, width - a, width - b] }
}

export function towerOffset(view: Viewport, feet: number, summit: number) {
  const follow = Math.min(151 - feet, 95 - summit)
  return view.offsetY + Math.max(0, follow, 74 - feet)
}

type Bounds = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>

export function overlapsHud(x: number, feet: number, box: Bounds) {
  return (
    box.left < box.right &&
    box.top < box.bottom &&
    x + 17 >= box.left &&
    x - 17 <= box.right &&
    feet + 5 >= box.top &&
    feet - 34 <= box.bottom
  )
}

// Convert HUD measurements to world pixels only when the layout changes.
// Per-frame checks never force a layout read, including on portrait displays.
export class HudClearance {
  private readonly panels = new Map<HTMLElement, Bounds>()
  private readonly observer = new ResizeObserver(() => this.measure())
  private width = 1
  private height = 1
  private host?: HTMLElement

  connect(host: HTMLElement, width: number, height: number) {
    this.clear()
    this.host = host
    this.width = width
    this.height = height
    this.observer.observe(host)
    for (const node of host.querySelectorAll<HTMLElement>(
      '.time,.hud,.stage-name,.tip,.tools,.watch,.duo-clock,.trial-chip',
    )) {
      this.panels.set(node, { left: 0, top: 0, right: 0, bottom: 0 })
      this.observer.observe(node)
    }
    this.measure()
  }

  private measure() {
    if (!this.host) return
    const root = this.host.getBoundingClientRect()
    const scaleX = this.width / root.width,
      scaleY = this.height / root.height
    for (const panel of this.panels.keys()) {
      // Read an interaction prompt at its normal anchor even if it was
      // temporarily moved to the top to avoid obscuring the player.
      if (panel.classList.contains('bay-tip')) panel.classList.remove('over-hero')
      const rect = panel.getBoundingClientRect()
      this.panels.set(panel, {
        left: (rect.left - root.left) * scaleX,
        right: (rect.right - root.left) * scaleX,
        top: (rect.top - root.top) * scaleY,
        bottom: (rect.bottom - root.top) * scaleY,
      })
    }
  }

  update(x: number, feet: number) {
    for (const [node, bounds] of this.panels) {
      // Instructions sit immediately below the main platform. Keep them
      // legible while the player's feet are safely on that platform.
      const below = node.classList.contains('bay-tip') && bounds.top >= feet - 5
      node.classList.toggle('over-hero', !below && overlapsHud(x, feet, bounds))
    }
  }

  clear() {
    this.observer.disconnect()
    this.panels.clear()
    this.host = undefined
  }
}
