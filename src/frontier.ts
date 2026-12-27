import type { Scene } from 'phaser'
import type { AudioBus } from './game/audio.ts'
import { type Button, bindings, ControlsPad } from './game/controls.ts'
import type { Hero } from './game/heroes.ts'
import type { Fleet } from './game/fleet.ts'
import { type Settings, withKeys } from './game/devices.ts'
import { FixedClock } from './game/timing.ts'
import { clock } from './game/profile.ts'
import { Hub, type Entry, type Destination } from './hub.ts'
import { focusNeighbor } from './ui/options.ts'
import type { Place } from './game/continue.ts'
import { playfield, sizeTouch, touching, touchManual } from './ui/touch.ts'
import { HudClearance } from './ui/layout.ts'
import { heartRow, mission } from './ui/screens.ts'
import { battleView, infiniteView } from './ui/infinite.ts'
import { portView } from './ui/harbor.ts'
import { landscape } from './art/landscape.ts'
import { fortification } from './art/fleet.ts'
import { Stage } from './art/stage.ts'

import type { Preparation } from './ui/preparation.ts'

interface Display {
  preparation: Preparation
  scene: Scene
  ui: HTMLElement
  audio: AudioBus
  settings: Settings
  actor: Hero
  enter: (place: Place) => void
  backdrop: () => void
  exit: (place: Destination) => void
}
export class Frontier {
  private readonly hub: Hub
  private readonly display: Display
  private readonly pad = new ControlsPad()
  private readonly clearance = new HudClearance()
  private ready = true
  private readonly simulation = new FixedClock()
  private delay = 0
  private stage?: Stage
  private sky?: ReturnType<typeof landscape>
  private guard?: () => void
  private epoch = 0

  constructor(view: Display, fleet: Fleet, entry: Entry, task?: string) {
    this.hub = new Hub(fleet, entry)
    if (task) this.hub.act('view-job-' + task)
    this.display = view
    this.render()
  }
  get activeRun() {
    return this.hub.page === 'play' && !this.delay ? this.hub.fight?.run : undefined
  }
  private clear() {
    this.simulation.clear()
    this.pad.clear()
  }
  private updateClock() {
    const { audio, scene } = this.display
    const g = this.hub.guide
    scene.anims.globalTimeScale = scene.tweens.timeScale = g?.speed ?? 1
    if (this.hub.page === 'play' || (g && !g.paused) || this.delay > 0) {
      scene.anims.resumeAll()
      scene.tweens.resumeAll()
      const mode = this.hub.fight!.run.level.mode
      audio.musicFor(true, mode === 'boss' ? 'whale' : mode === 'tower' ? 'duo' : mode)
    } else {
      scene.anims.pauseAll()
      scene.tweens.pauseAll()
      audio.musicFor(false)
    }
  }
  rebuild() {
    const { fight } = this.hub
    if (!fight) {
      this.display.backdrop()
      this.updateClock()
      return
    }
    const { scene, actor, ui } = this.display
    scene.tweens.killAll()
    for (const child of [...scene.children.list]) child.destroy()
    const r = this.hub.guide?.run ?? fight.run
    sizeTouch(this.display.settings, 'fight')
    const view = playfield(r.level)
    scene.scale.resize(view.width, view.height)
    scene.cameras.main.setViewport(0, 0, view.width, view.height).setScroll(0, 0).setRoundPixels(true)
    this.sky = landscape(scene, r.level.theme, view)
    this.stage = new Stage(scene, r, view, actor, 0x65ffea)
    this.guard = this.hub.guide ? undefined : fortification(scene, fight)
    this.sky(r.elapsed, this.stage.update(r, 0))
    this.guard?.()
    if (this.hub.page === 'play' || this.hub.guide) this.clearance.connect(ui, view.width, view.height)
  }
  render() {
    const m = this.hub
    const { scene, ui, settings } = this.display
    if (m.page === 'port' || m.page === 'jobs' || m.page === 'log') this.display.enter('port')
    else if (m.trip && !m.guide) this.display.enter(`sea/${m.trip.kind}`)
    this.updateClock()
    if (this.delay) return
    this.clear()
    this.clearance.clear()
    if (m.page === 'play' || m.page === 'guide') {
      ui.innerHTML = withKeys(
        battleView(m.fight!, scene.sound.mute, !!document.fullscreenElement, m.guide),
        settings,
      )
      const cam = scene.cameras.main
      this.clearance.connect(ui, cam.width, cam.height)
      this.hud()
      return
    }
    const args = {
      kind: m.kind,
      roomHearts: m.trip?.phase === 'battle' ? m.fight?.run.hearts : undefined,
      selected: m.selected,
      trip: m.trip,
      now: Date.now(),
      message: m.message,
    }
    const page = m.page
    this.epoch = Math.floor(args.now / 60000)
    const markup =
      page === 'port' || page === 'jobs' || page === 'log'
        ? portView(m.fleet, { page, task: m.task, site: m.site, message: m.message, scenery: settings.scenery })
        : infiniteView(m.fleet, { page, ...args })
    ui.innerHTML =
      page === 'instructions' && touching() ? touchManual(markup, settings, true) : withKeys(markup, settings)
  }
  private exit(place: Destination) {
    this.clear()
    this.clearance.clear()
    const { scene, audio } = this.display
    scene.anims.resumeAll()
    scene.tweens.resumeAll()
    scene.cameras.main.resetFX()
    audio.musicFor(false)
    this.display.exit(place)
  }
  action(name: string) {
    if (this.delay) return
    if (this.hub.needsBay(name)) return this.display.preparation.open('voyage', () => this.perform(name))
    if (name.startsWith('sail-') || name === 'begin' || name === 'again') {
      this.display.preparation.open('fight', () => this.perform(name))
      return
    }
    this.perform(name)
  }
  private perform(name: string) {
    const { audio, ui } = this.display
    const prior = this.hub.fight
    const watching = this.hub.guide?.run
    const focus = document.activeElement
    const key = focus instanceof HTMLButtonElement && ui.contains(focus) ? focus.dataset.action : undefined
    const target = this.hub.act(name)
    if (target) return this.exit(target)
    audio.cue(
      name === 'build' || name === 'claim'
        ? 'open'
        : name.startsWith('take-') || name === 'upgrade'
          ? 'key'
          : 'menu',
    )
    if (this.hub.fight !== prior && this.hub.fight) {
      this.ready = true
      this.rebuild()
    } else if (watching !== this.hub.guide?.run) this.rebuild()
    this.render()
    if ((key || name.startsWith('kind-')) && this.hub.page !== 'play') {
      const current = Array.from(ui.querySelectorAll<HTMLButtonElement>('button:enabled')).find(
        (b) => b.dataset.action === key,
      )
      current?.focus({ preventScroll: true })
    }
  }
  interrupt() {
    this.clear()
    if (this.hub.page === 'play' && !this.delay) this.action('pause')
    else if (this.hub.guide && !this.hub.guide.paused) this.action('hold')
  }
  press(id: string, key: string) {
    if (this.hub.page !== 'play' || this.delay) return
    if (key === 'skill') {
      if (this.hub.fight?.cast()) this.ready = false
    } else if (['left', 'right', 'jump', 'drop'].includes(key)) {
      this.ready = false
      this.pad.press(id, key as Button)
    }
  }
  release(id: string) {
    this.pad.release(id)
  }
  keyboard(e: KeyboardEvent, key: string) {
    if (this.delay) return
    if (e.target instanceof HTMLButtonElement && (key === 'Enter' || key === 'Space') && this.hub.page !== 'play')
      return
    if (key === 'Escape' || key === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) this.action('back')
      return
    }
    if (this.hub.guide && (key === 'Space' || key === 'Enter')) {
      e.preventDefault()
      if (!e.repeat) this.action('hold')
      return
    }
    if (this.hub.page === 'play') {
      const move = bindings[key] ?? (key === 'KeyX' || key === 'KeyJ' || key.startsWith('Shift') ? 'skill' : '')
      if (move) {
        e.preventDefault()
        if (!e.repeat) this.press(e.code, move)
      }
    } else if (key.startsWith('Arrow')) {
      e.preventDefault()
      focusNeighbor(this.display.ui, key)
    } else if (!e.repeat && (key === 'Space' || key === 'Enter')) {
      e.preventDefault()
      this.activate()
    }
  }
  private activate() {
    const { ui } = this.display
    const active = document.activeElement
    if (active instanceof HTMLButtonElement && ui.contains(active)) return active.click()
    const main = ui.querySelector<HTMLButtonElement>(
      '.primary,.boon,.course-card,.contracts button,.job-buttons button',
    )
    if (main) main.click()
    else focusNeighbor(ui, 'ArrowDown')
  }
  gamepad(key: string, id: string) {
    if (this.delay) return
    if (key === 'Escape') return this.action('back')
    if (this.hub.guide && key === 'Space') return this.action('hold')
    if (this.hub.page === 'play') {
      const move = bindings[key] ?? (key === 'KeyX' ? 'skill' : undefined)
      if (move) this.press(id, move)
    } else if (key === 'KeyE') this.action('back')
    else if (key.startsWith('Arrow')) focusNeighbor(this.display.ui, key)
    else if (key === 'Space') this.activate()
  }
  private hud() {
    const fight = this.hub.fight!
    const { ui, scene, settings } = this.display
    const guide = this.hub.guide
    const r = guide?.run ?? fight.run
    const node = (selector: string) => ui.querySelector<HTMLElement>(selector)!
    const put = (selector: string, s: string) => {
      const el = node(selector)
      if (el.textContent !== s) el.textContent = s
    }
    const hearts = node('#sea-life')
    if (hearts.dataset.value !== String(r.hearts)) {
      hearts.dataset.value = String(r.hearts)
      hearts.innerHTML = heartRow(r.hearts, r.maxHearts)
      hearts.setAttribute('aria-label', '剩余生命 ' + r.hearts)
    }
    put('#sea-fruit', String(r.collected.size))
    put('#sea-clock', clock(r.clockTime))
    const [goal, percent] = mission(r)
    put('#mission', goal)
    node('.track i').style.width = Math.round(Math.max(0, Math.min(1, percent)) * 100) + '%'
    const cam = scene.cameras.main
    this.clearance.update(r.x - cam.scrollX, r.y - cam.scrollY, cam.zoom)
    if (guide) {
      put('#guide-act', guide.hint)
      put('[data-action="hold"]', guide.done ? '重播' : guide.paused ? '播放' : '暂停')
      return
    }
    put('#energy', '×' + fight.energy + (r.aids?.guards ? '　护符 ' + r.aids.guards : ''))
    node('.sea-charge').classList.toggle('on', !!r.invincible)
    node('[data-pad="skill"]').classList.toggle('empty', !fight.energy)
    const tip = node('.tip')
    const content = this.ready
      ? r.level.tip + '<span class="launch">移动或跳跃开始</span>'
      : fight.message ||
        (r.status === 'hurt' && r.hearts
          ? '从' + (r.checkpoint ? '存档旗' : '入口') + '继续'
          : r.elapsed < 3.2
            ? fight.trip.pact === 'silent'
              ? '无声航行 · 本站停用主动星盾'
              : touching()
                ? '点星盾抵挡碰撞 · 每站充能'
                : '按 <kbd>X</kbd> 展开星盾 · 每站充能'
            : '')
    const html = withKeys(content, settings)
    if (tip.innerHTML !== html) tip.innerHTML = html
  }
  update(dt: number) {
    const m = this.hub
    if (this.delay > 0) {
      this.delay = Math.max(0, this.delay - dt)
      if (!this.delay) this.render()
      return
    }
    if (m.guide) {
      const g = m.guide
      if (g.paused) return
      const steps = this.simulation.advance(dt * g.speed)
      for (let i = 0; i < steps && !g.done; i++) {
        this.simulation.capture(g.run)
        m.tick(this.pad.sample())
      }
      for (const event of g.run.events) {
        this.stage!.effect(event)
        this.display.audio.cue(event.type)
      }
      g.run.events.length = 0
      this.sky!(g.run.elapsed, this.stage!.update(g.run, dt * g.speed, this.simulation.position(g.run)))
      this.hud()
      if (g.done) this.updateClock()
      return
    }
    if (m.page !== 'play') {
      if (m.page === 'lobby' && Math.floor(Date.now() / 60000) !== this.epoch) this.render()
      return
    }
    const fight = m.fight!
    const r = fight.run
    const steps = this.ready ? 0 : this.simulation.advance(dt)
    for (let i = 0; i < steps && !fight.done; i++) {
      this.simulation.capture(r)
      m.tick(this.pad.sample())
    }
    for (const e of r.events) {
      this.display.audio.cue(e.type)
      this.stage!.effect(e)
    }
    r.events.length = 0
    this.sky!(r.elapsed, this.stage!.update(r, dt, this.simulation.position(r)))
    this.guard!()
    this.hud()
    if (fight.done) {
      this.clear()
      this.delay = r.status === 'lost' ? 0.35 : 0.74
    }
  }
}
