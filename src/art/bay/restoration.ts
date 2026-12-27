import type { Scene } from 'phaser'
import type { BayWorld } from '../../game/bay/index.ts'

// Trigger once on the repair frame. Returning to a repaired installation
// starts at its final position, including during a resize or a saved journey.
export function restoration(repaired: boolean) {
  let started = repaired ? -Infinity : undefined
  return (t: number, active: boolean) => {
    if (!active) return 0
    started ??= t
    const f = Math.max(0, Math.min(1, (t - started) / 1.25))
    return f * f * (3 - 2 * f)
  }
}

export function cabinPosition(elapsed: number) {
  const x = Math.round(246 + 112 * Math.sin(elapsed * 0.54))
  return { x, y: Math.round(122 - ((x + 144) * 37) / 707) }
}

function cabin(scene: Scene, world: BayWorld, opacity: number) {
  const g = scene.add.graphics().setDepth(-16).setAlpha(opacity)
  const flags = world.save.flags
  let repaired = flags.lift ? 0 : undefined
  return (t: number) => {
    if (flags.lift) repaired ??= t
    const { x, y } = cabinPosition(t - (repaired ?? t))
    const lit = flags.lift
    g.clear()
    g.fillStyle(0x352555, 0.88)
      .fillRect(x - 5, y - 3, 11, 6)
      .fillRect(x - 2, y, 5, 18)
      .fillRect(x - 18, y + 14, 37, 25)
    g.fillStyle(lit ? 0xf47659 : 0x945877, 0.89).fillRect(x - 16, y + 16, 33, 20)
    g.fillStyle(lit ? 0xffcb63 : 0x815272, 0.88).fillRect(x - 16, y + 16, 33, 3)
    for (let i = -1; i <= 1; i++)
      g.fillStyle(lit ? 0xffebae : 0x373e78, 0.87).fillRect(x - 4 + i * 10, y + 20, 8, 8)
    g.fillStyle(0xe3a674, 0.9).fillRect(x - 15, y + 30, 31, 2)
  }
}

function sluice(scene: Scene, world: BayWorld, opacity: number) {
  const g = scene.add.graphics().setDepth(-16).setAlpha(opacity)
  const flow = restoration(world.save.flags.drained)
  return (t: number) => {
    const open = flow(t, world.save.flags.drained)
    g.clear()
    if (open === 0) return
    const bottom = 208
    for (let i = 0; i < 3; i++) {
      const x = 72 + i * 114
      const h = Math.max(0, Math.min(54, Math.round((open * 1.32 - i * 0.16) * 54)))
      if (!h) continue
      g.fillStyle(0x2b5581).fillRect(x, bottom - h, 80, h)
      g.fillStyle(0x388bb0).fillRect(x + 4, bottom - h + 3, 72, Math.max(0, h - 3))
      const tint = [0x76dcff, 0xff9cad, 0xffdf8c][i]
      g.fillStyle(tint, 0.9).fillRect(x, bottom - h - 3, 80, 3)
      if (h === 54) g.fillStyle(tint, 0.52).fillCircle(x + 40, 142, 11)
      for (let j = 0; j < 16; j++) {
        const dy = Math.floor((t * 108 + j * 13) % h)
        g.fillStyle(0xb8feff, 0.53).fillRect(x + 4 + ((j * 13) % 72), bottom - h + dy, 2, Math.min(9, h - dy))
      }
      if (h > 14) {
        for (let k = 0; k < 6; k++) {
          const v = bottom - 1 + Math.round(Math.cos(t * 8 + k) * 2)
          g.fillStyle(0x99ebff, 0.44).fillEllipse(x + 9 + k * 12, v, 15, 5)
        }
      }
    }
  }
}

function bridge(scene: Scene, world: BayWorld, opacity: number) {
  const g = scene.add.graphics().setDepth(-16).setAlpha(opacity)
  const raise = restoration(world.save.flags.bridge)
  return (t: number) => {
    g.clear()
    const open = raise(t, world.save.flags.bridge)
    const angle = (1 - open) * 1.07
    for (const dir of [1, -1]) {
      const foot = dir > 0 ? 98 : 260
      g.fillStyle(0x1c1e49).fillRect(foot - 4, 145, 9, 80)
      g.fillStyle(0x653865).fillRect(foot - 2, 145, 5, 80)
      g.fillStyle(open === 1 ? 0xffef99 : 0xc13f63).fillRect(foot - 4, 146, 9, 5)
      for (let j = 0; j < 81; j += 3) {
        const x = foot + Math.round(Math.cos(angle) * j * dir)
        const y = 188 + Math.round(Math.sin(angle) * j)
        g.fillStyle(0x21193e).fillRect(x - 1, y, 4, 9)
        g.fillStyle(0x793859).fillRect(x - 1, y + 1, 4, 3)
        if (j % 12 === 0) g.fillStyle(0xc0666e).fillRect(x, y - 7, 2, 9)
        const rope = 148 + Math.round(j * (Math.sin(angle) + 0.25))
        g.fillStyle(0x403557).fillRect(x - 1, rope, 4, 3)
        if (j % 12 === 0) g.fillRect(x, rope, 1, y - rope)
      }
    }
  }
}

export function harborWorks(scene: Scene, world: BayWorld, opacity: number) {
  switch (world.room.id) {
    case 'gate':
      return sluice(scene, world, opacity)
    case 'pier':
      return bridge(scene, world, opacity)
    case 'lift':
    case 'mill':
      return cabin(scene, world, opacity)
  }
}
