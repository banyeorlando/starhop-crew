import type { Scene } from 'phaser'
import { attachBay } from './art/bay/index.ts'
import { Stage } from './art/stage.ts'
import type { AudioBus } from './game/audio.ts'
import { bindings, type Button, ControlsPad } from './game/controls.ts'
import { relayBindings, type RelayKey, RelayPad } from './game/crew.ts'
import { isHero } from './game/heroes.ts'
import { Pilot } from './game/pilot.ts'
import { FixedClock } from './game/timing.ts'
import { Voyage } from './game/voyage.ts'
import { findTrial, type TrialBook } from './game/duo.ts'
import type { Place } from './game/continue.ts'
import { playfield, sizeTouch, touching, touchManual } from './ui/touch.ts'
import { HudClearance } from './ui/layout.ts'
import { BayHud, type Page, voyagePanel } from './ui/voyage.ts'
import { withKeys, type Settings } from './game/devices.ts'
import { focusNeighbor } from './ui/options.ts'

export class Expedition {
  private readonly scene: Scene
  private readonly ui: HTMLElement
  private readonly bus: AudioBus
  private readonly voyage: Voyage
  private readonly medals: TrialBook
  private readonly settings: Settings
  private tandem?: Voyage
  private readonly enter: (place: Place) => void
  private readonly exit: () => void
  private readonly desk: (id: string) => void
  private readonly pad = new ControlsPad()
  private readonly relay = new RelayPad()
  private readonly clearance = new HudClearance()
  private stage!: Stage
  private sky!: ReturnType<typeof attachBay>
  private pilot?: Pilot
  private hud?: BayHud
  private pages: Page[] = ['depart']
  private selected = 'port'
  private ready = true
  private priorReady = true
  private readonly simulation = new FixedClock()
  private finishDelay = 0
  private pilotEnding = 0

  constructor(
    scene: Scene,
    ui: HTMLElement,
    bus: AudioBus,
    voyage: Voyage,
    medals: TrialBook,
    settings: Settings,
    exit: () => void,
    desk: (id: string) => void,
    enter: (place: Place) => void,
  ) {
    this.scene = scene
    this.ui = ui
    this.bus = bus
    this.voyage = voyage
    this.medals = medals
    this.settings = settings
    this.exit = exit
    this.desk = desk
    this.enter = enter
    ui.parentElement!.classList.add('voyaging')
    this.rebuild()
    this.render()
  }

  returnToSea(quest = false) {
    if (quest) {
      this.voyage.embark()
      const target = this.voyage.world.harbor?.objective
      if (target) this.voyage.travel(target)
      this.sail(this.voyage.world.run.status === 'lost')
    } else {
      this.rebuild()
      this.render()
    }
  }

  private get page() {
    return this.pages.at(-1)!
  }
  private get active() {
    return this.pilot?.voyage ?? this.tandem ?? this.voyage
  }
  private get playing() {
    return this.page === 'sail' || this.page === 'pilot'
  }
  get scheme() {
    return this.active.world.trial ? 'trial' : 'voyage'
  }
  get activeRun() {
    return this.controlling && !this.finishDelay ? this.active.world.run : undefined
  }
  get controlling() {
    return this.page === 'sail'
  }
  get watching() {
    return this.page === 'pilot'
  }

  private syncClock() {
    const scene = this.scene
    const { world: w } = this.active
    const running = this.playing && !this.pilot?.paused
    scene.anims.globalTimeScale = scene.tweens.timeScale = this.pilot?.speed ?? 1
    if (running) {
      scene.anims.resumeAll()
      scene.tweens.resumeAll()
    } else {
      scene.anims.pauseAll()
      scene.tweens.pauseAll()
    }
    this.bus.musicFor(
      running,
      w.trial
        ? 'duo'
        : w.inBattle
          ? 'whale'
          : w.room.biome === 'cave' || w.room.biome === 'wreck'
            ? 'cavern'
            : 'harbor',
    )
  }

  private clear() {
    this.pad.clear()
    this.relay.clear()
    this.simulation.clear()
  }

  private close() {
    this.clear()
    this.clearance.clear()
    this.scene.anims.globalTimeScale = this.scene.tweens.timeScale = 1
    this.scene.cameras.main.resetFX()
    this.ui.parentElement!.classList.remove('voyaging')
    this.exit()
  }

  private open(page: Page) {
    this.pages.push(page)
    this.render()
  }

  private back() {
    if (this.page === 'sail') return this.open('pause')
    if (this.tandem && (this.page === 'duo-end' || this.page === 'lost')) return this.browse()
    if (this.page === 'depart' || this.page === 'lost') return this.close()
    if (this.page === 'pilot') {
      this.pilot = undefined
      this.pilotEnding = 0
      this.ready = this.priorReady
      this.rebuild()
    }
    if (this.page === 'arrange') this.voyage.team = [...this.voyage.crew.team]
    this.pages.pop()
    this.render()
  }

  private browse(id?: string) {
    this.tandem = undefined
    this.pages = ['depart', 'duos']
    if (id && findTrial(id)) {
      this.selected = id
      this.pages.push('duo-brief')
    }
    this.rebuild()
    this.render()
  }

  private sail(restart = false) {
    this.pages = ['sail']
    this.ready = true
    this.finishDelay = 0
    if (restart) this.active.retry()
    this.rebuild()
    this.render()
  }

  rebuild() {
    const s = this.scene
    s.tweens.killAll()
    for (const child of [...s.children.list]) child.destroy()
    const { world: w, crew } = this.active
    sizeTouch(this.settings, this.scheme)
    const view = playfield(w.run.level)
    s.scale.resize(view.width, view.height)
    s.cameras.main.setViewport(0, 0, view.width, view.height).setScroll(0, 0).setRoundPixels(true)
    this.sky = attachBay(s, w, view, this.settings.scenery)
    const dust = this.medals.equipped
    this.stage = new Stage(
      s,
      w.run,
      view,
      crew.actor,
      dust ? parseInt(dust.color.slice(1), 16) : undefined,
      crew,
      dust?.id,
    )
    if (this.playing) this.clearance.connect(this.ui, view.width, view.height)
  }

  render() {
    this.clear()
    this.syncClock()
    const markup = voyagePanel(
      this.active,
      this.page,
      this.selected,
      !!document.fullscreenElement,
      this.scene.sound.mute,
      this.pilot,
      this.medals,
      this.settings.scenery,
    )
    this.ui.innerHTML =
      this.page === 'manual' && touching() ? touchManual(markup, this.settings) : withKeys(markup, this.settings)
    this.hud = undefined
    if (this.controlling) this.enter(this.active.world.trial ? `trial/${this.active.world.trial.id}` : 'bay')
    if (this.playing) {
      this.hud = new BayHud(this.ui, this.settings)
      this.hud.update(this.active, this.ready && !this.pilot, this.pilot)
      const camera = this.scene.cameras.main
      this.clearance.connect(this.ui, camera.width, camera.height)
    } else this.clearance.clear()
  }

  interrupt() {
    this.clear()
    if (this.page === 'sail' && !this.finishDelay) this.open('pause')
    else if (this.page === 'pilot' && this.pilot) {
      this.pilot.paused = true
      this.render()
    }
  }

  press(id: string, key: string) {
    if (this.page !== 'sail' || this.finishDelay) return
    this.ready = false
    if (['left', 'right', 'jump', 'drop'].includes(key)) this.pad.press(id, key as Button)
    else this.relay.press(id, key as RelayKey)
  }

  release(id: string) {
    this.pad.release(id)
    this.relay.release(id)
  }

  action(name: string) {
    if (this.finishDelay) return
    this.bus.cue('menu')
    if (name === 'home') return this.close()
    if (name === 'back') return this.back()
    if (name === 'pause' && this.page === 'sail') return this.open('pause')
    if (name === 'retry' && !this.pilot) return this.sail(true)
    if (name === 'duos') return this.browse()
    if (name === 'duo-start') {
      const trial = findTrial(this.selected)!
      this.tandem = new Voyage(trial.team[0], undefined, trial)
      this.tandem.embark()
      return this.sail()
    }
    if (name === 'equip') {
      this.medals.choose(this.selected)
      return this.render()
    }
    if (name.startsWith('duo-')) return this.browse(name.slice(4))
    if (name === 'arrange' || name === 'manual' || name === 'manifest' || name === 'itinerary')
      return this.open(name)
    if (name === 'chart' && !this.tandem) {
      this.selected = this.active.world.room.id
      return this.open('chart')
    }
    if (name === 'pin' && this.page === 'chart') {
      const w = this.voyage.world
      if (w.harbor?.pin(w.harbor.save.pin === this.selected ? '' : this.selected)) w.connect(w.harbor)
      return this.render()
    }
    if (name === 'travel' && this.voyage.travel(this.selected)) return this.sail()
    if (name.startsWith('locate-')) {
      this.selected = name.slice(7)
      this.render()
      this.ui.querySelector<HTMLElement>('[data-action="travel"]')?.focus()
      return
    }
    if (name.startsWith('choose-')) {
      const id = name.slice(7)
      if (isHero(id)) this.voyage.pick(id)
      return this.render()
    }
    if (name === 'embark') {
      this.voyage.embark()
      if (this.page === 'arrange' && this.voyage.world.run.status === 'playing') {
        this.pages = ['sail']
        this.stage.update(this.voyage.world.run, 0)
        return this.render()
      }
      return this.sail(this.voyage.world.run.status === 'lost')
    }
    if (name === 'pilot') {
      this.priorReady = this.ready
      const trial = this.page === 'duo-brief' ? findTrial(this.selected) : this.tandem?.world.trial
      const w = this.active.world
      const repeat = trial ? undefined : w.stormMode ? 'storm' : w.rematch ? 'encore' : undefined
      this.pilot = new Pilot(this.active.team, trial, repeat)
      if (!trial && !repeat && this.page !== 'depart') this.pilot.seekRoom(this.voyage.world.room.id)
      this.rebuild()
      return this.open('pilot')
    }
    if (this.pilot) {
      const p = this.pilot
      this.pilotEnding = 0
      if (name === 'hold') {
        if (p.done) {
          p.seek(0)
          this.rebuild()
          p.paused = false
        } else p.paused = !p.paused
      } else if (name === 'speed') p.changeSpeed()
      else if (name === 'prev' || name === 'next' || name.startsWith('preview-')) {
        if (name.startsWith('preview-')) {
          p.seekRoom(name.slice(8))
          this.pages.pop()
          p.paused = false
        } else {
          p.seek(p.index + (name === 'prev' ? -1 : 1))
          if (p.total === 1) p.paused = false
        }
        this.rebuild()
      }
      this.render()
    }
  }

  keyboard(e: KeyboardEvent, key = e.code) {
    if (e.target instanceof HTMLButtonElement && (key === 'Space' || key === 'Enter')) return
    if (key === 'Escape' || key === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) this.action('back')
    } else if (this.page === 'pilot' && ['Enter', 'Space', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      e.preventDefault()
      if (!e.repeat) this.action(key === 'ArrowLeft' ? 'prev' : key === 'ArrowRight' ? 'next' : 'hold')
    } else if (
      !this.tandem &&
      ((key === 'Tab' && this.page === 'sail') || key === 'KeyT') &&
      (this.page === 'chart' || this.page === 'sail')
    ) {
      e.preventDefault()
      if (!e.repeat) this.action(this.page === 'chart' ? 'back' : 'chart')
    } else if (key === 'KeyR' && ['pause', 'lost', 'sail'].includes(this.page)) {
      if (!e.repeat) this.action('retry')
    } else if (this.page === 'sail') {
      const move = bindings[key] ?? relayBindings[key]
      if (move) {
        e.preventDefault()
        if (!e.repeat) this.press(e.code, move)
      }
    } else if (key.startsWith('Arrow')) {
      e.preventDefault()
      focusNeighbor(this.ui, key)
    } else if (!e.repeat && (key === 'Enter' || key === 'Space')) {
      e.preventDefault()
      this.action(
        this.page === 'depart' || this.page === 'arrange'
          ? 'embark'
          : this.page === 'duo-brief'
            ? 'duo-start'
            : this.page === 'lost'
              ? 'retry'
              : 'back',
      )
    }
  }

  gamepad(key: string, id: string) {
    if (key === 'Escape') return this.action('back')
    if (key === 'Tab' && !this.tandem && !this.pilot && (this.page === 'chart' || this.page === 'sail'))
      return this.action(this.page === 'chart' ? 'back' : 'chart')
    if (this.controlling) {
      const code = bindings[key] ?? relayBindings[key]
      if (code) this.press(id, code)
    } else if (this.watching) {
      if (key === 'Space') this.action('hold')
      if (key === 'KeyE') this.action('back')
      if (key === 'ArrowLeft' || key === 'ArrowRight') this.action(key === 'ArrowLeft' ? 'prev' : 'next')
    }
  }

  update(dt: number) {
    if (!this.playing || this.pilot?.paused) return
    const { world: w, crew } = this.active
    const speed = this.pilot?.speed ?? 1
    const r = w.run
    const steps = this.finishDelay || (this.ready && !this.pilot) ? 0 : this.simulation.advance(dt * speed)
    for (let i = 0; i < steps; i++) {
      this.simulation.capture(r)
      const battle = w.inBattle
      if (this.pilot) this.pilot.advance()
      else this.active.tick(this.pad.sample(), this.relay.sample())
      const request = w.takeRequest()
      if (request) {
        this.clear()
        this.ready = true
        this.clearance.clear()
        return this.desk(request)
      }
      if (w.run !== r) {
        this.ready = true
        this.rebuild()
        this.render()
        if (!matchMedia('(prefers-reduced-motion:reduce)').matches) this.scene.cameras.main.fadeIn(140, 16, 30, 64)
        return
      }
      if (!this.pilot && battle && !w.inBattle) {
        this.finishDelay = 1.4
        this.clear()
        break
      }
      if (!this.pilot && w.trial && r.status === 'finished') {
        this.medals.record(w.trial, w.trialMedal, r.elapsed)
        this.finishDelay = 0.8
        this.clear()
        break
      }
      if (this.pilot?.done || r.status === 'lost') break
    }
    for (const e of r.events) {
      this.bus.cue(e.type)
      this.stage.effect(e)
    }
    r.events.length = 0
    for (const e of crew.effects) {
      this.stage.flair(e)
      this.bus.cue(
        e.type === 'impact'
          ? 'stomp'
          : e.type === 'record'
            ? 'key'
            : e.type === 'rewind'
              ? 'open'
              : e.type === 'pad'
                ? 'spring'
                : 'flip',
      )
    }
    crew.effects.length = 0
    this.sky(r.elapsed, this.stage.update(r, dt * speed, this.simulation.position(r)))
    this.hud?.update(this.active, this.ready && !this.pilot, this.pilot)
    const cam = this.scene.cameras.main
    this.clearance.update(r.x - cam.scrollX, r.y - cam.scrollY, cam.zoom)
    if (this.pilot?.done) {
      this.simulation.clear()
      this.pilotEnding += dt
      if (this.pilotEnding < 1.35) return
      this.pilotEnding = 0
      this.pilot.paused = true
      this.render()
    } else if (r.status === 'lost') this.open('lost')
    else if (this.finishDelay > 0 && (this.finishDelay = Math.max(0, this.finishDelay - dt)) === 0)
      this.open(w.trial ? 'duo-end' : 'victory')
  }
}
