import type { Scene, GameObjects } from 'phaser'
import { type Crew, type Shadow, type Flair, traits } from '../game/crew.ts'
import { heroKey, type Hero } from '../game/heroes.ts'
import type { Run } from '../game/run.ts'

export function poseName(frame: Shadow): [string, boolean] {
  return [heroKey(frame.actor, frame.pose), frame.pose !== 'jump' && frame.pose !== 'fall']
}

export class Avatar {
  readonly sprite: GameObjects.Sprite
  private pose = ''
  constructor(scene: Scene, actor: Hero, depth = 6) {
    this.sprite = scene.add.sprite(0, 0, heroKey(actor, 'idle')).setOrigin(0.5, 1).setDepth(depth)
  }
  show(frame: Shadow, bump = 0) {
    const [key, animated] = poseName(frame)
    if (key !== this.pose) {
      if (animated) this.sprite.play(key)
      else this.sprite.stop().setTexture(key)
      this.pose = key
    }
    this.sprite
      .setVisible(true)
      .setPosition(Math.round(frame.x), Math.round(frame.y - bump) + (frame.pose === 'run' ? 1 : 0))
      .setFlipX(frame.direction < 0)
  }
}

const ink = 0x22284c
const pale = 0xfffbe2
const mint = 0x81ffee
const trailSymbols: Record<string, string[]> = {
  canopy: ['..##..', '.####.', '##**##', '##**##', '.####.', '..##..'],
  arc: ['....#..', '...#..#', '..*..#.', '.*..*..', '#..*...', '..#....'],
  quarry: ['..#..', '.###.', '#*###', '#*###', '.###.', '..#..'],
  sail: ['...###', '..#**#', '.##*#.', '.#*...', '.*##..', '#.....'],
  foundry: ['...#..', '.#.##.', '.####.', '##*###', '#***##', '.####.'],
  rifts: ['..###.', '.###..', '.#*...', '##**##', '...##.', '..##..', '..#...'],
}
export function trailStamp(id: string) {
  return trailSymbols[id]
}

export function paintWisp(g: GameObjects.Graphics, tint: number, id?: string) {
  const symbol = id ? trailStamp(id) : undefined
  if (!symbol) {
    g.fillStyle(tint, 0.97)
      .fillRect(-1, -3, 2, 6)
      .fillRect(-3, -1, 6, 2)
      .fillStyle(0xffffff)
      .fillRect(-1, -1, 2, 2)
    return
  }
  for (const [y, row] of symbol.entries()) {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue
      g.fillStyle(row[i] === '*' ? pale : tint).fillRect(i - 3, y - 3, 1, 1)
    }
  }
}
export class Projection {
  private readonly shade: Avatar
  private readonly glints: GameObjects.Graphics
  constructor(scene: Scene, actor: Hero, race: boolean) {
    this.shade = new Avatar(scene, actor, 5.3)
    this.shade.sprite.setTint(race ? 0xffdf8b : mint).setAlpha(race ? 0.43 : 0.64)
    this.glints = scene.add.graphics().setDepth(5.5)
  }
  show(frame: Shadow | undefined, time: number) {
    const g = this.glints.clear()
    if (!frame) {
      this.shade.sprite.setVisible(false)
      return
    }
    this.shade.show(frame)
    const x = Math.round(frame.x),
      y = Math.round(frame.y)
    const offset = Math.round(Math.sin(time * 5))
    g.fillStyle(ink, 0.7)
      .fillRect(x - 4, y - 34 + offset, 9, 4)
      .fillRect(x - 2, y - 30 + offset, 5, 2)
    g.fillStyle(mint)
      .fillRect(x - 3, y - 33 + offset, 7, 2)
      .fillRect(x - 1, y - 31 + offset, 3, 2)
    for (let i = 0; i < 4; i++) {
      const px = x + Math.round(Math.sin(time * 5 + i * 2) * 12)
      const py = y - Math.floor((time * 19 + i * 7) % 28)
      g.fillStyle(mint, 0.65).fillRect(px, py, 2, 2)
    }
  }
}

export class RelayArt {
  private readonly scene: Scene
  private readonly g: GameObjects.Graphics
  private readonly behind: GameObjects.Graphics
  private trailAt = 0
  constructor(scene: Scene) {
    this.scene = scene
    this.g = scene.add.graphics().setDepth(7)
    this.behind = scene.add.graphics().setDepth(5.7)
  }
  draw(r: Run, c: Crew, person: Avatar) {
    const g = this.g.clear(),
      bg = this.behind.clear()
    const x = Math.round(r.x),
      y = Math.round(r.y)
    const t = r.elapsed
    if (c.hook) {
      const dx = c.hook.x - x,
        dy = c.hook.y - y + 13
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.75))
      for (let i = 0; i <= steps; i++) {
        const px = x + Math.round((dx * i) / steps),
          py = y - 13 + Math.round((dy * i) / steps)
        bg.fillStyle(0x6d355a).fillRect(px - 1, py - 1, 4, 4)
        bg.fillStyle(0xff81a6).fillRect(px, py, 2, 2)
      }
    }
    if (c.pad && (c.pad.life > 1 || Math.floor(t * 9) % 2)) {
      const u = c.pad.x,
        v = c.pad.y
      bg.fillStyle(ink)
        .fillRect(u - 15, v - 7, 30, 7)
        .fillRect(u - 11, v - 9, 22, 2)
      bg.fillStyle(0xe34997).fillRect(u - 13, v - 5, 26, 4)
      bg.fillStyle(0xff9cc6)
        .fillRect(u - 10, v - 8, 20, 5)
        .fillRect(u - 14, v - 6, 28, 2)
      bg.fillStyle(pale)
        .fillRect(u - 8, v - 7, 7, 2)
        .fillRect(u + 10, v - 6, 2, 2)
      for (let i = -1; i <= 1; i++) bg.fillStyle(ink).fillRect(u + i * 8 - 1, v - 3, 3, 2)
    }
    if (c.recording) {
      const at = y - 35
      g.fillStyle(ink).fillRect(x - 13, at, 26, 5)
      g.fillStyle(0xff7494).fillRect(x - 12, at + 1, Math.ceil(24 * (1 - c.progress)), 3)
      if (Math.floor(t * 4) % 2) g.fillStyle(pale).fillRect(x - 18, at, 4, 4)
    }
    if (c.dashing && t - this.trailAt > 0.021) {
      this.trailAt = t
      const s = person.sprite
      const after = this.scene.add
        .image(s.x, s.y, s.texture.key, s.frame.name)
        .setOrigin(0.5, 1)
        .setFlipX(s.flipX)
        .setDepth(5.1)
        .setTint(0x75ffff)
        .setAlpha(0.5)
      this.scene.tweens.add({ targets: after, alpha: 0, duration: 190, onComplete: () => after.destroy() })
    }
    if (c.gliding) {
      for (let i = -3; i <= 3; i++) {
        const px = x + i * 4,
          py = y - 33 + i * i
        bg.fillStyle(ink).fillRect(px - 3, py - 2, 7, 6)
        bg.fillStyle(i % 2 ? 0xff739e : 0xffc3db).fillRect(px - 2, py - 1, 5, 4)
      }
      bg.fillStyle(0xffc1e1)
        .fillRect(x - 12, y - 22, 1, 8)
        .fillRect(x + 12, y - 22, 1, 8)
    }
    if (c.slamming || c.dashing) {
      const color = c.slamming ? 0xffb54a : 0x81ecff
      for (let i = 0; i < 7; i++) {
        const distance = (Math.floor(t * 270) + i * 11) % 26
        if (c.slamming) bg.fillStyle(color, 0.82).fillRect(x - 9 + i * 3, y - 13 - distance, 2, 10)
        else bg.fillStyle(color, 0.75).fillRect(x - r.direction * (9 + distance) - 6, y - 3 - i * 3, 11, 1)
      }
    }
  }
  flash(e: Flair) {
    const color = e.type === 'rewind' ? mint : parseInt(traits[e.actor].color.slice(1), 16)
    const impact = e.type === 'impact'
    const rewind = e.type === 'record' || e.type === 'rewind'
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const radius = impact ? 32 : rewind ? 24 : 18
      const px = Math.cos(a) * radius,
        py = Math.sin(a) * (impact ? 6 : radius)
      const start = e.type === 'rewind' ? 1 : 0.3
      const end = e.type === 'rewind' ? 0.25 : 1
      const y = e.y - (impact ? 2 : 13)
      const square = this.scene.add
        .rectangle(e.x + px * start, y + py * start, impact ? 5 : 3, i % 2 ? 3 : 2, i % 3 ? color : pale)
        .setDepth(8)
      this.scene.tweens.add({
        targets: square,
        x: e.x + px * end,
        y: y + py * end - 3,
        alpha: 0.12,
        scale: 0.5,
        duration: rewind ? 340 : 225,
        ease: 'Quad.out',
        onComplete: () => square.destroy(),
      })
    }
    if (impact && this.scene.registry.get('shake') !== false) this.scene.cameras.main.shake(75, 0.002)
  }
}
