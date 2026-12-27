import type { GameObjects, Scene } from 'phaser'
import type { Run } from '../game/run.ts'
import { power, type TravelRules } from '../game/courses/travelRules.ts'

function drawStorm(g: GameObjects.Graphics, scene: Scene, run: Run, t: number) {
  const front = run.custom.storm
  if (front === undefined) return
  const across = run.level.mode === 'trail'
  const camera = scene.cameras.main
  const length = across ? camera.height : camera.width
  const depth = across ? camera.width : camera.height
  const at = Math.floor(front)
  const start = across ? camera.scrollY : camera.scrollX
  const relative = across ? at - camera.scrollX : at + camera.scrollY + depth
  if (relative < -12 || relative > depth + 80) return
  function paint(x: number, y: number, w: number, h: number) {
    if (across) g.fillRect(x, y, w, h)
    else g.fillRect(y, -x - w, h, w)
  }
  g.fillStyle(0x2e123f, 0.69)
  paint(at - depth - 12, start, depth + 12, length)
  g.fillStyle(0xf24361, 0.36)
  paint(at - 23, start, 31, length)
  g.fillStyle(0xff412e, 0.74)
  paint(at - 7, start, 8, length)
  const beat = Math.floor(t * 9)
  for (let i = 0; i < length; i += 6) {
    const ripple = Math.round(2 * Math.sin(i * 0.37 + beat * 0.5) + Math.cos(i * 0.2 + t * 5))
    g.fillStyle(0xffb036)
    paint(at + ripple - 4, start + i, 5, 6)
    g.fillStyle(0xfff4b8)
    paint(at + ripple - 1, start + i, 2, 6)
    if (i % 18 === 0) {
      g.fillStyle(0xffaa43, 0.72)
      paint(at - 28 - ((beat + i) % 11), start + i, 7, 3)
      paint(at + 5 + ((beat + i) % 7), start + i, 2, 2)
    }
  }
}

export function attachTraversal(scene: Scene, run: Run) {
  const config = (run.level.rules as TravelRules | undefined)?.weather
  if (!config) return () => {}
  const { gusts = [], gates = [], storm } = config
  const glow = scene.add.graphics().setDepth(1)
  const fields = scene.add.graphics().setDepth(4)
  const front = storm ? scene.add.graphics().setDepth(5) : undefined
  for (const gust of gusts) {
    for (const dx of [-12, 12]) {
      scene.add
        .sprite(gust.x + dx, gust.y, 'fan')
        .setOrigin(0.5, 1)
        .setDepth(2)
        .play('fan')
    }
    glow.fillStyle(0x23f6ff, 0.2).fillRect(gust.x - 23, gust.y - gust.height, 46, gust.height)
    glow.fillStyle(0x155e90, 0.45)
    for (const dx of [-23, 22]) glow.fillRect(gust.x + dx, gust.y - gust.height, 1, gust.height)
  }
  const camera = scene.cameras.main
  const nearCamera = (x: number, y: number, height: number) =>
    x > camera.scrollX - 28 &&
    x < camera.scrollX + camera.width + 28 &&
    y > camera.scrollY - 8 &&
    y - height < camera.scrollY + camera.height + 18
  return (t: number) => {
    fields.clear()
    for (const { x, y, height } of gusts) {
      if (!nearCamera(x, y, height)) continue
      for (let i = 0; i < height - 11; i += 25) {
        const v = y - 10 - Math.floor((i + t * 63) % (height - 10))
        fields.fillStyle(0x1c729f, 0.74)
        for (let j = 0; j < 4; j++) {
          fields.fillRect(x + j * 2 - 8, v - j, 2, 3)
          fields.fillRect(x + 6 - j * 2, v - j, 2, 3)
        }
        fields.fillStyle(0xd9fffe)
        for (let j = 0; j < 4; j++) {
          fields.fillRect(x + j * 2 - 8, v - j - 1, 2, 2)
          fields.fillRect(x + 6 - j * 2, v - j - 1, 2, 2)
        }
        for (const side of [-1, 1]) fields.fillRect(x + side * 17, v, 1, 5)
      }
    }
    for (const gate of gates) {
      const { x, y, height } = gate
      if (!nearCamera(x, y, height)) continue
      const top = y - height
      const phase = power(gate, t)
      const live = phase === 'live'
      const color = live ? 0xff365d : phase === 'warn' ? 0xffbe25 : 0x58ffc9
      fields.fillStyle(color, live ? 0.42 : 0.18).fillRect(x - 5, top, 10, height)
      for (const cap of [y - 6, top - 1]) {
        fields.fillStyle(0x17213b).fillRect(x - 7, cap, 14, 7)
        fields.fillStyle(0x6278a6).fillRect(x - 6, cap + 1, 12, 5)
        fields.fillStyle(color).fillRect(x - 4, cap + 2, 8, 3)
        fields.fillStyle(0xfffadc).fillRect(x - 3, cap + 2, 4, 1)
      }
      if (live) {
        fields.fillStyle(0x932e63).fillRect(x - 4, top + 5, 9, height - 11)
        fields.fillStyle(0xff4266).fillRect(x - 3, top + 5, 7, height - 11)
        for (let i = 6; i < height - 7; i += 3) {
          const u = x + Math.round(Math.sin(i * 0.38 + Math.floor(t * 9)) * 2)
          fields.fillStyle(0xffc84a).fillRect(u - 2, top + i, 5, 3)
          fields.fillStyle(0xfffce1).fillRect(u - 1, top + i, 3, 3)
        }
      } else {
        const gap = phase === 'open' ? 12 : 5
        for (let i = 7; i < height - 8; i += gap) {
          fields.fillStyle(0x293c58, 0.68).fillRect(x - 2, top + i - 1, 5, 4)
          fields.fillStyle(color).fillRect(x - 1, top + i, 3, 2)
        }
        if (phase === 'warn') {
          fields.fillStyle(0x342040).fillRect(x - 5, top - 17, 10, 15)
          fields
            .fillStyle(color)
            .fillRect(x - 2, top - 15, 4, 7)
            .fillRect(x - 2, top - 7, 4, 3)
        }
      }
    }
    if (front) drawStorm(front.clear(), scene, run, t)
  }
}
