import type { Controls } from './run.ts'

export type Button = 'left' | 'right' | 'jump' | 'drop'
export const bindings: Partial<Record<string, Button>> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyS: 'drop',
  ArrowDown: 'drop',
  KeyW: 'jump',
  ArrowUp: 'jump',
  Space: 'jump',
}

export class ControlsPad {
  private buttons = new Map<string, Button>()
  private jump = false
  private drop = false

  press(id: string, button: Button) {
    if (button === 'jump' && !this.buttons.has(id)) this.jump = true
    if (button === 'drop' && !this.buttons.has(id)) this.drop = true
    this.buttons.set(id, button)
  }

  release(id: string) {
    this.buttons.delete(id)
  }

  clear() {
    this.buttons.clear()
    this.drop = false
    this.jump = false
  }

  sample(): Controls {
    const down = new Set(this.buttons.values())
    const drop = this.drop
    this.drop = false
    const pressed = this.jump
    this.jump = false
    return {
      ...(drop && { drop }),
      axis: Number(down.has('right')) - Number(down.has('left')),
      pressed,
      held: down.has('jump'),
    }
  }
}
