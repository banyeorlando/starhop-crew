import type { Scene } from 'phaser'
import type { BayRoom, BayWorld, TrialGoal } from '../../game/bay/index.ts'
import { image } from './terrain.ts'

// The highlighted object follows the current action. Only smash requires
// aiming at the roof of an obstacle. A dash is accepted along the whole gate.
export function trialFocus(room: BayRoom, goal: TrialGoal, parked: boolean) {
  const { x, y } = goal
  switch (goal.kind) {
    case 'glide':
      return { x, y, rx: 24, ry: 24 }
    case 'launch':
      return { x, y: y - 6, rx: 19, ry: 7 }
    case 'hook':
      return { x, y, rx: 11, ry: 11 }
    case 'smash': {
      const rock = room.items.find((i) => i.kind === 'rock')!
      return { x, y: y - rock.height! + 8, rx: 17, ry: 9 }
    }
    case 'dash': {
      const gate = room.items.find((i) => i.kind === 'electric')!
      const half = gate.height! / 2
      return { x, y: y - half, rx: 9, ry: half + 1 }
    }
    case 'echo': {
      const plate = parked ? room.items.find((i) => i.kind === 'pad')! : goal
      return { x: plate.x, y: plate.y - 16, rx: 18, ry: 17 }
    }
  }
}

export function trainingOpacity(goals: TrialGoal[], at: number, index: number) {
  const goal = goals[index]
  const same = (g: TrialGoal) => g.kind === goal.kind && g.x === goal.x && g.y === goal.y
  const next = goals.findIndex((g, i) => i >= at && same(g))
  const visible = next < 0 ? goals.findIndex(same) : next
  if (visible !== index) return 0
  return index < at ? 0.14 : index === at ? 1 : 0.64
}

export function trialCursor(box: ReturnType<typeof trialFocus>, goal: TrialGoal, bob: number) {
  const { x, y, rx, ry } = box
  const direction = goal.direction ?? (y - ry < 53 ? -1 : 0)
  return direction
    ? { x: x - direction * (rx + 10 + bob), y, angle: -90 * direction }
    : { x, y: y - ry - 9 - bob, angle: 0 }
}

export function training(scene: Scene, world: BayWorld) {
  const goals = world.trial!.goals
  const painted = goals.map((goal) => {
    if (goal.kind === 'glide') return scene.add.image(goal.x, goal.y, 'bay/glide').setDepth(2)
    if (goal.kind === 'launch') return scene.add.image(goal.x, goal.y, 'bay/launch').setOrigin(0.5, 1).setDepth(2)
  })
  const echo = world.room.items.find((i) => i.kind === 'echo')
  const cursor = image(scene, 'arrow', 0, 0, 4.1).setOrigin(0.5, 42 / 48)
  const frame = scene.add.graphics().setDepth(4)
  return (t: number) => {
    const at = world.trialCount
    painted.forEach((part, i) => part?.setAlpha(trainingOpacity(goals, at, i)))
    frame.clear()
    const target = goals[at]
    cursor.setVisible(!!target)
    if (!target) return
    const area = trialFocus(world.room, target, !!echo && world.active(echo))
    const { x, y, rx, ry } = area
    const d = Math.round(1.5 * Math.sin(t * 6))
    const marker = trialCursor(area, target, d)
    cursor.setPosition(marker.x, marker.y).setAngle(marker.angle)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const cx = x + a * (rx + d),
          cy = y + b * (ry + d)
        const horizontal = cx - (a > 0 ? 6 : 0),
          vertical = cy - (b > 0 ? 6 : 0)
        frame
          .fillStyle(0x171944, 0.94)
          .fillRect(horizontal - 1, cy - 1, 10, 4)
          .fillRect(cx - 1, vertical - 1, 4, 10)
        frame.fillStyle(0xffdd56).fillRect(horizontal, cy, 8, 2).fillRect(cx, vertical, 2, 8)
        frame.fillStyle(0xffffd0).fillRect(cx, cy, 2, 2)
      }
    if (target.kind === 'glide') {
      for (let i = 0; i < 3; i++) {
        const angle = t * 2 + (i * 2 * Math.PI) / 3
        const u = x + Math.round(Math.cos(angle) * 19),
          v = y + Math.round(Math.sin(angle) * 19)
        frame
          .fillStyle(0xfff7db)
          .fillRect(u - 2, v, 5, 1)
          .fillRect(u, v - 2, 1, 5)
      }
    }
  }
}
