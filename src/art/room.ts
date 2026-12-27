import type { Scene } from 'phaser'
import type { Enemy } from '../game/enemies.ts'
import type { Run } from '../game/run.ts'
import type { Viewport } from '../ui/layout.ts'
import { plant, landscapeDetail } from './landscape.ts'

export function frameRoom(scene: Scene, run: Run, view: Viewport) {
  const { width, theme, mode, goal } = run.level
  const pad = (view.width - width) / 2
  const top = (mode === 'tower' ? goal.y - 195 : 0) - view.offsetY
  const bottom = view.height - view.offsetY
  const arena = mode === 'arena' || mode === 'boss' || theme === 3
  const detail = landscapeDetail(scene.registry.get('scenery'), theme)
  if (arena && detail.castle) {
    scene.add
      .image(width / 2, 220, 'ruins', 'castle')
      .setScale(1.55)
      .setOrigin(0.5, 1)
      .setDepth(-11)
      .setAlpha(detail.castle)
  }
  for (const left of [true, false]) {
    const edge = left ? 0 : width,
      side = left ? -1 : 1
    const col = edge + side * 10
    scene.add
      .rectangle(edge, top, pad + 8, bottom - top, 0x172241, 0.49)
      .setOrigin(left ? 1 : 0, 0)
      .setDepth(-8)
    for (let y = 225; y > top; y -= 144) {
      scene.add.image(col, y, 'ruins', 'column').setOrigin(0.5, 1).setDepth(-6)
      if (!detail.particles) continue
      plant(scene, theme, 'vine', edge, y - 142, 0.85)
        .setAlpha(detail.ambient)
        .setOrigin(0.5, 0)
        .setDepth(-5)
      if (arena || mode === 'tower') {
        scene.add
          .image(edge + side * 28, y - 142, 'ruins', 'banner')
          .setAlpha(detail.ambient)
          .setOrigin(0.5, 0)
          .setDepth(-7)
        scene.add
          .image(col, y - 29, 'ruins', 'torch')
          .setDepth(-5)
          .setAlpha(detail.ambient)
      }
    }
    plant(scene, theme, 'shrub', edge, 224).setDepth(-3)
    plant(scene, theme, 'canopy', edge + side * 42, top, 0.72)
      .setOrigin(left ? 0 : 1, 0)
      .setFlipX(!left)
      .setDepth(-4)
    plant(scene, theme, 'hedge', edge + side * 86, bottom + 45).setDepth(1)
    for (let y = bottom; y > 220; y -= 70) plant(scene, theme, 'hedge', edge + side * 96, y + 41).setDepth(-6)
  }
  if (mode === 'tower') {
    for (let y = 136; y > goal.y; y -= 166) {
      const arrow = scene.add.graphics().setDepth(-7).fillStyle(0xffffec, 0.43)
      for (let i = 0; i < 5; i++) {
        arrow.fillRect(width / 2 - i * 2, y + i * 2, 3, 4)
        arrow.fillRect(width / 2 + i * 2, y + i * 2, 3, 4)
      }
    }
  }
}

export function animateEnemy(scene: Scene, run: Run, enemy: Enemy) {
  const { kind } = enemy
  const size = enemy.spawn.champion?.scale ?? 1
  const enemyIndex = run.enemies.indexOf(enemy)
  const idle = 'enemy/' + kind + '/idle'
  const sprite = scene.add.sprite(enemy.x, enemy.y, idle).setDepth(4).setOrigin(0.5, 1).setScale(size)
  const warn = scene.add.image(0, 0, 'tokens', 6).setDepth(5).setScale(0.77)
  const shot = ['bee', 'plant', 'trunk', 'skull'].includes(kind)
    ? scene.add
        .image(0, 0, kind === 'skull' ? 'shot-ember' : 'shot-' + kind)
        .setDepth(5)
        .setScale(1.35)
    : undefined
  const shadow = scene.add.ellipse(0, 0, enemy.radius * 1.8, 4, 0x291642, 0.35).setDepth(2)
  const crown = kind === 'skull' ? scene.add.image(0, 0, 'tokens', 7).setDepth(5) : undefined
  let playing = ''
  return (time: number) => {
    const notYet = run.level.mode === 'arena' && enemyIndex >= run.custom.last
    const gone =
      notYet || (!enemy.hp && enemy.stunnedUntil < time) || (run.level.mode === 'survive' && run.objectiveComplete)
    const fading = enemy.intangible || enemy.stunnedUntil > time
    const dx = kind === 'chameleon' ? 20 : kind === 'trunk' ? 5 : 0
    const dy = kind === 'skull' ? 13 : kind === 'fatBird' ? 4 : 0
    const key = 'enemy/' + kind + '/' + enemy.pose
    if (key !== playing) {
      playing = key
      const texture = scene.textures.exists(key) ? key : idle
      if (scene.anims.exists(texture)) sprite.play(texture)
      else sprite.stop().setTexture(texture)
    }
    sprite
      .setVisible(!gone)
      .setFlipX(enemy.facing > 0)
      .setAlpha(enemy.intangible ? 0.28 : fading ? 0.65 : 1)
      .setPosition(Math.round(enemy.x + dx * enemy.facing * size), Math.round(enemy.y) + dy * size)
    shadow
      .setPosition(Math.round(enemy.x), enemy.spawn.y)
      .setVisible(!gone && !['bird', 'bat', 'bee', 'ghost'].includes(kind))
    warn
      .setVisible(!gone && enemy.warning)
      .setPosition(Math.round(enemy.x), Math.round(enemy.top - 16 + Math.sin(time * 15) * 2))
    if (shot) {
      shot.setVisible(!gone && !enemy.intangible && !!enemy.shot)
      if (enemy.shot) shot.setPosition(Math.round(enemy.shot.x), Math.round(enemy.shot.y))
    }
    crown
      ?.setVisible(!gone && !enemy.warning)
      .setPosition(Math.round(enemy.x), Math.round(enemy.top - (enemy.guarded ? 20 : 10)))
  }
}

export function animateGoals(scene: Scene, run: Run) {
  const { mode, tokens, goal } = run.level
  const marks = tokens.map((p, i) =>
    scene.add.image(p.x, p.y, mode === 'runes' ? 'runes' : 'tokens', mode === 'runes' ? i : 0).setDepth(4),
  )
  const door = scene.add.sprite(goal.x, goal.y, 'gate', 0).setOrigin(0.5, 1).setDepth(-1)
  const glow = scene.add.ellipse(goal.x, goal.y - 22, 50, 50, 0x61ffe4, 0.21).setDepth(-2)
  const mark = scene.add.image(goal.x, goal.y - 63, 'tokens', 7).setDepth(1)
  const beam = scene.add.rectangle(0, 0, 22, 212, 0xff4158, 0.2).setDepth(2)
  const warning = scene.add.image(0, 0, 'tokens', 6).setDepth(5)
  const meteor = scene.add.image(0, 0, 'shot-ember').setScale(2.2).setDepth(5)
  return (t: number) => {
    door.setFrame(run.exitOpen ? 1 + (Math.floor(t * 5) % 2) : 0)
    glow.setVisible(run.exitOpen).setAlpha(0.18 + Math.sin(t * 5) * 0.08)
    mark.setVisible(run.exitOpen).setY(goal.y - 65 + Math.round(Math.sin(t * 5) * 2))
    marks.forEach((sprite, i) => {
      const active = run.activated.has(i)
      const ready = mode !== 'runes' || i === run.activated.size
      sprite
        .setVisible(!active || mode === 'runes')
        .setTexture(mode === 'runes' && !active ? 'runes' : 'tokens', active ? 5 : mode === 'runes' ? i : 0)
        .setScale(ready ? 1.14 : 1)
        .setAlpha(ready ? 1 : active ? 0.82 : 0.65)
        .setY(tokens[i].y + (ready ? Math.round(Math.sin(t * 3 + i) * 2) : 0))
    })
    const rock = run.meteor
    beam.setVisible(!!rock)
    warning.setVisible(!!rock && rock.y < 34)
    meteor.setVisible(!!rock && rock.y >= 0)
    if (rock) {
      beam.setPosition(rock.x, 116).setAlpha(0.19 + 0.09 * Math.sin(t * 28))
      warning.setPosition(rock.x, 38)
      meteor.setPosition(rock.x, rock.y)
    }
  }
}
