import type { Scene } from 'phaser'
import type { Run } from '../game/run.ts'
import { type Circuit, SKY, SUN, ROSE, lights, circuitFor, gateOpen, lit } from '../game/courses/puzzleRules.ts'

const ink = 0x192344
const shine = 0xfff9dc
const colors: Record<number, number> = { [SKY]: 0x56e8ff, [SUN]: 0xffcc38, [ROSE]: 0xff67b6 }
type Draw = (color: number, x: number, y: number, w: number, h: number, alpha: number) => void

// One pixel grid for the portal rims, locks and switches. Symbols distinguish
// channels even when two colours look alike against a particular sky.
export function drawCircuit(r: Run, plan: Circuit, time: number, draw: Draw) {
  const rect = (c: number, x: number, y: number, w = 1, h = 1, a = 1) =>
    draw(c, Math.round(x), Math.round(y), w, h, a)
  const beat = Math.floor(time * 12)
  const symbol = (x: number, y: number, bit: number, on: boolean) => {
    const c = colors[bit]
    if (on) rect(c, x - 7, y - 7, 15, 15, 0.33)
    rect(ink, x - 5, y - 4, 11, 9)
    rect(ink, x - 4, y - 5, 9, 11)
    const fill = on ? shine : c
    if (bit === SKY) {
      rect(c, x - 4, y - 1, 9, 3)
      rect(c, x - 2, y - 3, 5, 7)
      rect(c, x - 3, y - 2, 7, 5)
      rect(c, x, y - 4, 1, 9)
      rect(on ? shine : ink, x - 1, y - 1, 3, 3)
    } else if (bit === SUN) {
      rect(c, x - 4, y - 1, 9, 3)
      rect(c, x - 1, y - 4, 3, 9)
      rect(fill, x - 1, y - 1, 3, 3)
    } else {
      rect(c, x - 4, y + 2, 9, 2)
      rect(c, x - 3, y, 7, 2)
      rect(c, x - 2, y - 2, 5, 2)
      rect(c, x - 1, y - 4, 3, 2)
      rect(on ? shine : ink, x - 1, y, 3, 2)
    }
    if (on) rect(shine, x - 5, y - 5, 3)
  }

  for (const gate of plan.gates ?? []) {
    const x = gate.x
    // Stone partitions have no switch; paired rings are their only crossing.
    if (!gate.mask) {
      rect(ink, x - 5, -2, 10, 226)
      for (let y = 0; y < 224; y += 16) {
        rect(0x485580, x - 4, y, 8, 15)
        rect(0x7789af, x - 4, y, 8, 2)
        rect(0x5e709e, x - 4, y + 2, 2, 12)
        rect(0x344169, x + 2, y + 2, 2, 13)
        if (y % 48 === 0) {
          rect(ink, x - 7, y + 4, 14, 8)
          rect(0x798eac, x - 6, y + 5, 12, 5)
          rect(0xc1d9df, x - 6, y + 5, 12)
          rect(ink, x - 2, y + 6, 4, 3)
        }
      }
    } else {
      const open = gateOpen(r, gate)
      const c = colors[gate.mask]
      if (!open) {
        rect(ink, x - 4, 0, 9, 224, 0.84)
        rect(c, x - 3, 0, 7, 224, 0.57)
        rect(c, x - 1, 0, 3, 224)
        for (let y = beat % 14; y < 220; y += 14) rect(shine, x - 1, y, 3, 4)
        symbol(x, 76, gate.mask, false)
      }
      rect(ink, x - 8, 217, 17, 7)
      rect(c, x - 6, 218, 13, 3)
      symbol(x, 213, gate.mask, open)
    }
  }

  for (const [pair, ends] of (plan.portals ?? []).entries()) {
    const c = pair ? 0x56ff99 : 0xbd8bff
    for (const point of ends) {
      const { x, y } = point
      rect(ink, x - 13, y - 4, 26, 5)
      rect(c, x - 11, y - 3, 22, 2)
      for (let row = 0; row < 15; row++) {
        const span = Math.round(9 * Math.sqrt(1 - ((row - 7) / 7.1) ** 2))
        rect(ink, x - span - 2, y - 32 + row * 2, 2 * span + 5, 2, 0.84)
        rect(c, x - span - 1, y - 32 + row * 2, 2 * span + 3, 2, 0.32)
        for (const side of [-1, 1])
          rect((row + side * beat + 180) % 9 < 3 ? shine : c, x + side * span - 1, y - 32 + row * 2, 3, 2)
      }
      // A single chevron pair for violet, a double bar for green.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          rect(c, x + side * (2 + i) - 1, y - 20 + i, 3, 2)
          rect(c, x + side * (2 + i) - 1, y - 15 - i, 3, 2)
        }
      }
      if (pair) rect(shine, x - 1, y - 22, 3, 10)
      for (let k = 0; k < 3; k++) rect(c, x + ((beat + k * 5) % 11) - 5, y - 34 - ((beat + k * 3) % 8), 2, 2)
    }
  }

  for (const [index, pad] of (plan.pads ?? []).entries()) {
    const { x, y, mask } = pad
    const bits = lights.filter((bit) => (mask & bit) !== 0)
    const pressed = r.custom.plate === index + 1
    const top = pressed ? y - 4 : y - 6
    rect(ink, x - 14, top, 28, y - top + 1)
    rect(0x566491, x - 13, top + 1, 26, 2)
    for (const [i, bit] of bits.entries()) {
      const on = lit(r, bit)
      const c = colors[bit]
      const center = x + (i - (bits.length - 1) / 2) * 12
      rect(c, center - 6, top + 1, 12, 3, on ? 1 : 0.64)
      rect(on ? shine : c, center - 6, top + 1, 12)
      symbol(center, top - 5, bit, on)
      if (pad.seconds) {
        const left = (r.custom['timer' + bit] || 0) - r.elapsed
        rect(ink, x - 12, y + 1, 24, 4)
        if (left > 0) rect(c, x - 11, y + 2, Math.ceil((22 * left) / pad.seconds), 2)
      }
    }
  }

  for (const [i, mask] of (plan.locks ?? []).entries()) {
    if (!mask || r.activated.has(i)) continue
    const p = r.level.tokens[i]
    const open = lit(r, mask)
    const c = colors[mask]
    if (!open) {
      // Inward corner brackets track the fixed collision centre, leaving the
      // moving key or rune legible. A matching tiny gem shows which pad to use.
      for (const side of [-1, 1])
        for (const dir of [-1, 1]) {
          const x = p.x + side * 13
          const y = p.y + dir * 13
          rect(ink, x - 1, y - (dir > 0 ? 5 : 1), 4, 8)
          rect(ink, x - (side > 0 ? 5 : 1), y - 1, 8, 4)
          rect(c, x, y - (dir > 0 ? 4 : 0), 2, 6)
          rect(c, x - (side > 0 ? 4 : 0), y, 6, 2)
        }
      symbol(p.x, p.y - 14, mask, false)
    } else {
      for (const side of [-1, 1]) {
        const x = p.x + side * 14
        const y = p.y + side * (((beat + i) % 16) - 8)
        rect(c, x - 2, y, 5)
        rect(c, x, y - 2, 1, 5)
        rect(shine, x, y)
      }
    }
  }
  const exit = plan.exitMask
  if (exit && !r.exitOpen) {
    const { x, y } = r.level.goal
    lights.forEach((bit, i) => {
      if (!(exit & bit)) return
      const lampX = x + 12 * (i - 1),
        lampY = Math.max(y - 59, 46)
      symbol(lampX, lampY, bit, lit(r, bit))
      if (!lit(r, bit)) rect(ink, lampX - 5, lampY - 5, 11, 11, 0.55)
    })
  }
}

export function attachPuzzles(scene: Scene, run: Run) {
  const plan = circuitFor(run)
  if (!plan) return () => {}
  const g = scene.add.graphics().setDepth(3.5)
  const render: Draw = (color, x, y, w, h, alpha) => {
    g.fillStyle(color, alpha).fillRect(x, y, w, h)
  }
  let frame = -1
  return (time: number) => {
    const next = Math.floor(time * 20)
    if (frame === next) return
    frame = next
    g.clear()
    drawCircuit(run, plan, time, render)
  }
}
