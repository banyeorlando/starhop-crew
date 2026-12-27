import type { Point } from '../game/schema.ts'
import type { GameObjects, Scene } from 'phaser'
import { firePhase, sawX, type Run, type RunEvent } from '../game/run.ts'
import { frameCamera, sceneryBounds, type Viewport } from '../ui/layout.ts'
import type { Hero } from '../game/heroes.ts'
import { shadow, type Crew, type Flair, type Shadow } from '../game/crew.ts'
import { Avatar, Projection, RelayArt, paintWisp } from './relay.ts'
import { attachPuzzles } from './puzzles.ts'
import { attachShowdowns } from './showdowns.ts'
import { attachArena } from './arena.ts'
import { attachTraversal } from './traversal.ts'
import { animateEnemy, animateGoals, frameRoom } from './room.ts'
import { plant, terrain } from './landscape.ts'

export class Stage {
  private readonly scene: Scene
  private readonly view: Viewport
  private readonly character: Hero
  private readonly hero: Avatar
  private readonly crew?: Crew
  private readonly relay?: RelayArt
  private projection?: Projection
  private readonly flag?: GameObjects.Sprite
  private readonly cup?: GameObjects.Sprite
  private readonly fruit: GameObjects.Sprite[]
  private readonly springs: GameObjects.Sprite[]
  private readonly motions: ((t: number) => void)[] = []
  private readonly dust?: number
  private readonly trailId?: string
  private lastStep = 0
  private lastWisp = 0
  private scroll = 0
  private rise = 0

  constructor(
    scene: Scene,
    run: Run,
    view: Viewport,
    character: Hero,
    dust?: number,
    crew?: Crew,
    trailId?: string,
  ) {
    this.trailId = trailId
    this.crew = crew
    if (crew) this.relay = new RelayArt(scene)
    this.dust = dust
    this.character = character
    this.scene = scene
    this.view = view
    const { level } = run
    const { theme } = level
    const enclosed = level.mode !== 'trail'
    if (level.mode === 'boss' || level.mode === 'survive') this.motions.push(attachShowdowns(scene, run))
    if (!crew && (level.mode === 'keys' || level.mode === 'runes')) this.motions.push(attachPuzzles(scene, run))
    if (level.mode === 'arena') this.motions.push(attachArena(scene, run))
    if (level.mode === 'trail' || level.mode === 'tower') this.motions.push(attachTraversal(scene, run))
    const bounds = sceneryBounds(view, enclosed ? level.width : 0)
    if (enclosed && !crew) frameRoom(scene, run, bounds)
    for (const enemy of run.enemies) this.motions.push(animateEnemy(scene, run, enemy))
    for (const [i, p] of run.platforms.entries()) {
      const { x, y, width } = p
      if (p.kind === 'lift' || p.kind === 'crumble') {
        if (p.travel) {
          for (let u = x + width / 2; u <= x + width / 2 + p.travel; u += 8) {
            scene.add
              .image(u, y + 4, 'link')
              .setAlpha(0.45)
              .setDepth(-4)
          }
        }
        for (let u = 0; u < width; u += 32) {
          const body = scene.add
            .sprite(x + u, y, p.kind)
            .setOrigin(0)
            .play(p.kind)
          this.motions.push((t) => {
            const shake = p.age ? Math.round(Math.sin(t * 80)) : 0
            body.setPosition(Math.round(p.x) + u + shake, Math.round(p.y))
          })
        }
        continue
      }
      if (crew) continue
      const grounded = p.kind === 'ground'
      if (enclosed && !grounded) {
        terrain(scene, theme, x, y, width / 16, 1)
        scene.add
          .rectangle(x + 1, y + 15, width - 2, 1, 0x171a37)
          .setOrigin(0)
          .setDepth(1)
        plant(scene, theme, i % 2 ? 'sprout' : 'daisy', x + width - 9, y + 1, 0.56)
        if (i % 3 === 0)
          plant(scene, theme, 'vine', x + 5, y + 10, 0.5)
            .setOrigin(0.5, 0)
            .setDepth(1)
        continue
      }
      const rows = grounded ? Math.ceil((bounds.height - bounds.offsetY - y) / 16) + 2 : 3
      terrain(scene, theme, x, y, width / 16, rows)
      if (enclosed) {
        for (const u of [45, 129, 252, 328]) plant(scene, theme, 'tufts', u, y + 1, 0.7)
        plant(scene, theme, 'ivy', x + 51, y + 12)
          .setOrigin(0.5, 0)
          .setDepth(1)
        plant(scene, theme, 'ivy', x + width - 51, y + 12)
          .setOrigin(0.5, 0)
          .setDepth(1)
      } else if (grounded) {
        const first = i === 0
        const last = x + width === level.width
        if (first || last || i % 3 === 0) {
          plant(
            scene,
            theme,
            first || last ? 'tree' : 'willow',
            first ? x + 1 : x + width - 16,
            y + 2,
            first ? 0.86 : 0.78,
          )
        }
        plant(scene, theme, i % 2 ? 'thicket' : 'bush', x + 33, y + 4, 0.83)
        plant(scene, theme, 'shrub', x + width - 28, y + 2)
        for (let u = x + 48; u < x + width - 12; u += 87) plant(scene, theme, 'tufts', u, y + 1, 0.72)
        plant(scene, theme, i % 2 ? 'tulip' : 'daisy', x + 17, y + 1, 0.82)
        plant(scene, theme, 'mushroom', x + width - 24, y + 1, 0.75)
        plant(scene, theme, 'ivy', x + 36, y + 10, 0.85)
          .setOrigin(0.5, 0)
          .setDepth(1)
        plant(scene, theme, 'vine', x + width - 12, y + 12, 0.85)
          .setOrigin(0.5, 0)
          .setDepth(1)
      } else {
        plant(scene, theme, 'sprout', x + 14, y + 1, 0.75)
        plant(scene, theme, i % 2 ? 'daisy' : 'tulip', x + width - 12, y + 1, 0.6)
        if (i % 2)
          plant(scene, theme, 'vine', x + 9, y + 10, 0.72)
            .setDepth(1)
            .setOrigin(0.5, 0)
      }
    }
    if (!enclosed) scene.add.sprite(30, level.start.y, 'sign').setOrigin(0.5, 1).play('sign').setDepth(-1)
    if (level.flag) {
      this.flag = scene.add
        .sprite(level.flag.x + 8, level.flag.y, 'pole')
        .setOrigin(0.5, 1)
        .setDepth(2)
      if (run.checkpoint) this.flag.play('flag')
    }
    if (!enclosed || (level.mode === 'tower' && !level.tokens.length)) {
      this.cup = scene.add.sprite(level.goal.x, level.goal.y, 'trophy').setOrigin(0.5, 1).setDepth(2)
    } else if (!crew) this.motions.push(animateGoals(scene, run))
    this.fruit = level.fruitSpots.map((f, i) => {
      const key = 'fruit/' + level.fruit
      const sprite = scene.add.sprite(f.x, f.y, key).play(key).setDepth(3).setScale(1.13)
      sprite.setVisible(!run.collected.has(i))
      return sprite
    })
    this.springs = level.springs.map((s) => scene.add.sprite(s.x, s.y, 'spring').setOrigin(0.5, 1).setDepth(2))
    for (const h of level.hazards) {
      if (h.kind === 'spikes') {
        for (let x = h.x; x < h.x + h.width; x += 16) {
          scene.add.image(x, h.y, 'spikes').setOrigin(0, 1).setDepth(3).setScale(1, 1.35)
        }
      } else if (h.kind === 'saw') {
        for (let u = -h.travel; u <= h.travel; u += 8) scene.add.image(h.x + u, h.y, 'link').setDepth(1)
        const blade = scene.add.sprite(h.x, h.y, 'saw').setDepth(3).play('saw')
        this.motions.push((t) => blade.setX(Math.round(sawX(h, t))))
      } else {
        const plate = scene.add.image(h.x, h.y, 'burner').setOrigin(0.5, 1).setDepth(2)
        const flame = scene.add.sprite(h.x, h.y, 'flame').setOrigin(0.5, 1).play('flame').setDepth(3)
        this.motions.push((t) => {
          const phase = firePhase(h, t)
          flame.setVisible(phase < 1.35)
          plate.setTint(phase > 2.12 && Math.sin(45 * t) > 0 ? 0xff5734 : 0xffffff)
        })
      }
    }
    this.hero = new Avatar(scene, character)
    this.update(run, 1)
  }

  update(run: Run, dt: number, position: Point = run) {
    const { width } = this.view
    const target = frameCamera(this.view, run.level, position)
    if (Math.abs(this.scroll - target.x) > width * 0.45) this.scroll = target.x
    else this.scroll += (target.x - this.scroll) * (1 - Math.exp(-dt * 10))
    const rise = -target.y
    if (Math.abs(rise - this.rise) > this.view.height * 0.45) this.rise = rise
    this.rise += (rise - this.rise) * (1 - Math.exp(-dt * (rise > this.rise ? 20 : 9)))
    const track = this.view.tracking
    if (track) {
      // A fall or a sudden teleport can outrun the camera easing.
      const border = Math.min(width * 0.3, track.side + 12)
      this.scroll = Math.max(position.x - width + border, Math.min(position.x - border, this.scroll))
      this.rise = Math.min(track.feet - Math.min(position.y, 224), Math.max(33 - position.y, this.rise))
    }
    this.scene.cameras.main.setScroll(Math.round(this.scroll), -Math.round(this.rise))
    for (const motion of this.motions) motion(run.elapsed)
    this.fruit.forEach((sprite, i) => {
      if (run.collected.has(i)) sprite.setVisible(false)
      else sprite.setY(run.level.fruitSpots[i].y + Math.round(Math.sin(run.elapsed * 4 + i * 0.85) * 2))
    })
    const frame = shadow(run, this.crew?.actor ?? this.character)
    frame.x = position.x
    frame.y = position.y
    const bump = frame.pose === 'hit' ? Math.sin(run.hurtTime * 6) * 13 : 0
    this.hero.show(frame, bump)
    this.hero.sprite.setAlpha(run.invincible && Math.sin(run.elapsed * 32) > 0 ? 0.46 : 1)
    if (this.crew) {
      this.relay?.draw(run, this.crew, this.hero)
      this.project(this.crew.echo, run.elapsed)
    }
    if (
      this.dust &&
      run.status === 'playing' &&
      (Math.abs(run.vx) > 38 || Math.abs(run.vy) > 125) &&
      run.elapsed - this.lastWisp > 0.055
    ) {
      this.lastWisp = run.elapsed
      const x = run.x - run.direction * 8,
        y = run.y - 7 + Math.random() * 6
      const glint = this.scene.add.graphics().setDepth(5)
      paintWisp(glint, this.dust, this.trailId)
      glint.setPosition(x, y)
      this.scene.tweens.add({
        targets: glint,
        y: y - 7,
        alpha: 0,
        scale: 0,
        duration: 370,
        onComplete: () => glint.destroy(),
      })
    }
    if (frame.pose === 'run' && run.elapsed - this.lastStep > 0.14) {
      this.lastStep = run.elapsed
      this.burst(run.x - run.direction * 8, run.y - 2, 0xffedc2, 2, 6)
    }
    return Math.round(this.scroll)
  }

  project(shade: Shadow | undefined, time: number) {
    if (shade && !this.projection) this.projection = new Projection(this.scene, shade.actor, !this.crew)
    this.projection?.show(shade, time)
  }

  flair(e: Flair) {
    this.relay?.flash(e)
  }

  effect(e: RunEvent) {
    const { x, y, type } = e
    switch (type) {
      case 'fruit': {
        const pop = this.scene.add.sprite(x, y, 'fruit/collected').setDepth(4).play('fruit/collected')
        pop.once('animationcomplete', () => pop.destroy())
        this.burst(x, y, 0xfff475, 5, 14)
        break
      }
      case 'flag':
        this.flag?.play('flag-up').chain('flag')
        this.burst(x, y - 32, 0xffde58, 12, 28)
        break
      case 'spring': {
        const spring = this.springs.find((s) => s.x === x && s.y === y)!
        spring.play('boost').once('animationcomplete', () => spring.setTexture('spring'))
        this.burst(x, y - 12, 0xf3ffff, 6, 12)
        break
      }
      case 'finish':
        this.cup?.play('finish')
        for (let i = 0; i < 40; i++) {
          const part = this.scene.add.image(x, y - 34, 'confetti', i % 6).setDepth(8)
          this.scene.tweens.add({
            targets: part,
            x: x + Math.random() * 156 - 78,
            y: y - 45 - Math.random() * 89,
            angle: Math.random() * 360,
            duration: 550 + Math.random() * 350,
            ease: 'Cubic.out',
            alpha: 0,
            onComplete: () => part.destroy(),
          })
        }
        break
      case 'warning':
        break
      case 'open':
        this.burst(x, y - 26, 0x80ffdc, 17, 35)
        break
      case 'key':
        this.burst(x, y, 0xffec54, 11, 18)
        break
      case 'stomp':
        this.burst(x, y, 0xffc762, 13, 21)
        break
      case 'hurt':
        if (this.scene.registry.get('shake') !== false) this.scene.cameras.main.shake(120, 0.005)
        this.burst(x, y - 10, 0xff8b67, 10, 20)
        break
      default:
        this.burst(x, y - 2, type === 'flip' ? 0xaffffe : 0xfff8dd, type === 'land' ? 4 : 7, 14)
    }
  }

  private burst(x: number, y: number, color: number, count: number, radius: number) {
    for (let i = 0; i < count; i++) {
      const size = (i % 2) + 2
      const dot = this.scene.add.rectangle(x, y, size, size, color).setDepth(7)
      this.scene.tweens.add({
        targets: dot,
        x: x + (Math.random() - 0.5) * radius * 2,
        y: y - Math.random() * radius,
        alpha: 0,
        scale: 0.3,
        ease: 'Quad.out',
        duration: 200 + Math.random() * 180,
        onComplete: () => dot.destroy(),
      })
    }
  }
}
