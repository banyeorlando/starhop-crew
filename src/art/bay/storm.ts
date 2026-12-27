import type { GameObjects, Scene } from 'phaser'
import type { BayWorld, BayThreat, Whale } from '../../game/bay/index.ts'
import { image } from './terrain.ts'
import { whaleArt } from './places.ts'
import { surgeFrames } from './frames.ts'

type Pen = GameObjects.Graphics
export function whaleFrame(t: number, charging: boolean, previous = 0) {
  return (previous + t * (charging ? 15 : 9)) % 12
}

function leviathan(scene: Scene, w: Whale, body: string) {
  const whale = scene.add.image(w.x, w.y, 'bay/' + body, 0).setDepth(-6)
  const aura = scene.add.graphics().setDepth(-7)
  const glyphs = scene.add.graphics().setDepth(-5)
  const phaseColors = [0x82e5ff, 0xd080ff, 0xff6881, 0xffb740]
  let hp = w.hp
  let struck = 0,
    swim = 0,
    elapsed = 0
  return (t: number) => {
    const x = Math.round(w.x),
      y = Math.round(w.y)
    if (hp !== w.hp) {
      struck = t
      hp = w.hp
      if (!hp) whale.setTexture('bay/whale')
    }
    const color = phaseColors[w.hp ? w.phase : 0]
    const flash = t - struck
    // Accumulate only simulation time so pauses cannot change the animation phase.
    swim = whaleFrame(Math.max(0, t - elapsed), w.attack, swim)
    elapsed = t
    whale
      .setPosition(x, y + (!w.hp ? Math.round(Math.sin(t * 3) * 3) : 0))
      .setFrame(Math.floor(swim))
      .setFlipX(w.facing === 1)
    whale.setAlpha(w.hit && flash < 0.24 ? 0.53 : 1)
    whale.setTint(w.hit && flash < 0.55 ? 0xffddaa : w.attack ? 0xffaaa1 : 0xffffff)
    aura.clear()
    glyphs.clear()
    for (let j = 0; j < 3; j++) {
      aura.fillStyle(color, 0.1 + 0.02 * Math.sin(t * 4 + j)).fillEllipse(x, y, 130 + j * 14, 48 + j * 14)
    }
    const eyeX = x + w.facing * 30
    if (w.hp) {
      glyphs.fillStyle(color, w.attack ? 0.98 : 0.5).fillRect(eyeX - 2, y - 4, 5, 4)
      glyphs.fillStyle(0xfffcdd).fillRect(eyeX - 1, y - 4, 2, 2)
    }
    for (let i = 0; i < 12; i++) {
      const a = t * 0.81 + (i * Math.PI) / 6
      const u = x + Math.round(Math.cos(a) * 75)
      const v = y + Math.round(Math.sin(a) * 28)
      const pen = Math.sin(a) > 0 ? glyphs : aura
      pen
        .fillStyle(color, 0.6)
        .fillRect(u - 2, v, 5, 1)
        .fillRect(u, v - 2, 1, 5)
      pen.fillStyle(0xfff6d7).fillRect(u, v, 1, 1)
    }
    if (struck && flash < 0.8) {
      for (let i = 0; i < 3; i++)
        glyphs
          .lineStyle(2, 0xffe3a2, Math.max(0, 0.65 - flash))
          .strokeCircle(x, y, Math.max(1, Math.round(flash * 145 - i * 10)))
    }
  }
}

function warning(g: Pen, h: BayThreat, t: number) {
  const x = Math.round(h.x),
    y = h.y,
    w = h.width,
    end = y + h.height
  const pulse = 0.22 + 0.09 * Math.sin(t * 17)
  g.fillStyle(0xff4737, pulse).fillRect(x, y, w, h.height)
  g.fillStyle(0xffce6b, 0.94)
  // Broken amber rails foretell attacks. A solid red rim appears only with damage.
  for (let v = y; v < end; v += 7) {
    const d = Math.min(4, end - v)
    g.fillRect(x, v, 2, d).fillRect(x + w - 2, v, 2, d)
  }
  g.fillRect(x, y, w, 2).fillRect(x, end - 2, w, 2)
  if (h.kind === 'wave') {
    const dir = h.direction ?? 1
    const cx = x + w / 2
    for (let i = 0; i < 5; i++) {
      const u = cx + dir * (9 - i * 2)
      g.fillRect(u, y + 14 - i * 2, 3, 3).fillRect(u, y + 14 + i * 2, 3, 3)
    }
  } else {
    const speed = h.kind === 'jet' ? -25 : 25
    const v = Math.floor((t * speed + 100000) % 18)
    for (let a = y + v; a < end - 4; a += 18) g.fillRect(x + w / 2 - 1, a, 2, 5)
  }
}

export function storm(scene: Scene, world: BayWorld) {
  const whale = world.whale ? leviathan(scene, world.whale, whaleArt(world).body) : undefined
  const pen = scene.add.graphics().setDepth(4.8)
  const alerts: GameObjects.Image[] = []
  const surges: GameObjects.Image[] = []
  return (t: number) => {
    whale?.(t)
    pen.clear()
    let count = 0
    let active = 0
    for (const hit of world.threats) {
      if (hit.warning) {
        warning(pen, hit, t)
        const sign = (alerts[count] ??= image(scene, 'alert', 0, 0, 5))
        sign
          .setPosition(
            Math.round(hit.x + hit.width / 2),
            Math.max(60, hit.y + (hit.kind === 'wave' ? -2 : 18)) + Math.round(Math.sin(t * 12) * 1.5),
          )
          .setVisible(true)
        count++
      } else {
        const key = 'bay/surge-' + hit.kind
        const sprite = (surges[active] ??= scene.add.image(0, 0, key).setOrigin(0).setDepth(4.9))
        if (sprite.texture.key !== key) sprite.setTexture(key)
        sprite
          .setVisible(true)
          .setFrame(Math.floor(t * surgeFrames[hit.kind].fps) % 8)
          .setFlipX(hit.direction === -1)
          .setPosition(Math.round(hit.x), hit.y)
          .setDisplaySize(hit.width, hit.height)
        active++
      }
    }
    for (let i = count; i < alerts.length; i++) alerts[i].setVisible(false)
    for (let i = active; i < surges.length; i++) surges[i].setVisible(false)
  }
}
