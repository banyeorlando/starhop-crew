import { prepareInstall } from './install.ts'
import Phaser from 'phaser'
import { preloadHome, prepareHome, AssetStream } from './art/stream.ts'
import { Preparation } from './ui/preparation.ts'
import { scoreCard } from './ui/score-card.ts'
import { KeepAwake } from './ui/awake.ts'
import { bindHandheld, filters, type LevelFilter } from './ui/handheld.ts'
import { ContinueBook, Countdown, homeTarget } from './game/continue.ts'
import { SaveSession } from './game/storage.ts'
import { Voyage } from './game/voyage.ts'
import { Expedition } from './expedition.ts'
import { Fleet } from './game/fleet.ts'
import { Frontier } from './frontier.ts'
import type { Destination, Entry } from './hub.ts'
import { home } from './art/home.ts'
import { landscape } from './art/landscape.ts'
import { Stage } from './art/stage.ts'
import { AudioBus } from './game/audio.ts'
import { bindings, ControlsPad, type Button } from './game/controls.ts'
import type { Guide } from './game/guide.ts'
import { Race, type ReplayKind } from './game/race.ts'
import { TapeLibrary } from './game/replay.ts'
import { TrialBook } from './game/duo.ts'
import {
  keyboardCode,
  LAYOUT_KEY,
  PadEdges,
  readSettings,
  suggestButtons,
  withKeys,
  nextScenery,
  saveSettings,
} from './game/devices.ts'
import { OptionsMenu } from './options.ts'
import { focusNeighbor, moveHelp, firstSteps, type LessonStep } from './ui/options.ts'
import { isHero } from './game/heroes.ts'
import { levels, info, isMode, modes, type Mode, next, chapter, onPage } from './game/levels.ts'
import { clock, readSave, record, resume, remember, earned, SAVE_KEY, OLD_SAVE_KEY } from './game/profile.ts'
import type { Run } from './game/run.ts'
import { FixedClock, frameSeconds, gameFps, idleRendering } from './game/timing.ts'
import { PerformanceDisplay } from './ui/performance.ts'
import {
  toggleOverview,
  resetOverview,
  bindTouch,
  playfield,
  sizeTouch,
  touching,
  touchQuery,
} from './ui/touch.ts'
import { HudClearance, viewport } from './ui/layout.ts'
import { heartRow, levelHint, modeHint, mission, screen, tools, type Screen } from './ui/screens.ts'
import './ui/style.css'
import './ui/voyage.css'
import './ui/replay.css'
import './ui/duo.css'
import './ui/options.css'
import './ui/frontier.css'
import './ui/harbor.css'
import './ui/infinite.css'
import './ui/touch.css'
import './ui/score-card.css'

// Landscape locking is an optional enhancement on mobile browsers.
const screenOrientation = () =>
  window.screen.orientation as
    | (ScreenOrientation & {
        lock?: (mode: 'landscape') => Promise<void>
      })
    | undefined
const ui = document.querySelector<HTMLElement>('#ui')!
const measure = (minWidth = 256) => viewport(window.innerWidth, window.innerHeight, minWidth)

class Adventure extends Phaser.Scene {
  private mode: Screen = 'home'
  private index = 0
  private profile = readSave(null)
  private pad = new ControlsPad()
  private audio!: AudioBus
  private run?: Run
  private demo?: Guide
  private exercise?: Guide
  private race?: Race
  private library!: TapeLibrary
  private ghost = true
  private beforeWatch = false
  private stage?: Stage
  private sky!: ReturnType<typeof landscape>
  private readonly simulation = new FixedClock()
  private readonly performance = new PerformanceDisplay()
  private ambient = 0
  private endDelay = 0
  private tip = ''
  private tipUntil = 0
  private lesson?: LessonStep
  private dirtySize = false
  private clearance = new HudClearance()
  private ready = false
  private missingArt!: Set<string>
  private stream!: AssetStream
  private preparation!: Preparation
  private dismissCard?: () => void
  private readonly awake = new KeepAwake()
  private wakeRequested = false
  private lastActivity = 0
  private fromHonors: Screen = 'home'
  private reward?: Mode
  private expedition?: Expedition
  private fleet?: Fleet
  private frontier?: Frontier
  private voyage?: Voyage
  private storage?: SaveSession
  private book = new ContinueBook()
  private countdown = new Countdown()
  private interruptedRun?: Run
  private previousBest = 0
  private elapsedToNext = 0
  private filter: LevelFilter = 'all'
  private counter?: HTMLElement
  private stale = false
  private temporary = false
  private medals!: TrialBook
  private settings = readSettings(null)
  private options?: OptionsMenu
  private readonly gamepad = new PadEdges()
  private padAccessible = true

  preload() {
    const progress = ui.querySelector('progress')!
    const report = (value: number) => {
      progress.value = value
    }
    this.load.on('progress', report)
    this.load.once('complete', () => this.load.off('progress', report))
    this.missingArt = preloadHome(this)
  }

  create() {
    if (this.missingArt.size) {
      const panel = ui.querySelector<HTMLElement>('.loading')!
      panel.querySelector('progress')?.remove()
      panel.classList.add('interrupted')
      panel
        .querySelector('a')!
        .insertAdjacentHTML('beforebegin', '<p role="alert">图片加载中断，请检查网络后重试。</p>')
      this.scene.pause()
      return
    }
    prepareHome(this)
    this.stream = new AssetStream(this)
    this.preparation = new Preparation(ui, this.stream)
    try {
      this.storage = new SaveSession(localStorage, () => queueMicrotask(() => this.syncProgress()))
      this.profile = readSave(this.storage.getItem(SAVE_KEY) ?? this.storage.getItem(OLD_SAVE_KEY))
      this.index = resume(this.profile)
    } catch {
      this.storage = undefined
      this.temporary = true
    }
    this.book = new ContinueBook(this.storage)
    this.audio = new AudioBus(this, this.profile.muted, (key) => this.stream.audio(key))
    this.library = new TapeLibrary(this.storage)
    this.medals = new TrialBook(this.storage)
    try {
      const saved = this.storage?.getItem(LAYOUT_KEY) ?? null
      this.settings = readSettings(saved)
      if (!saved && matchMedia(touchQuery).matches) this.settings.large = suggestButtons(innerWidth, innerHeight)
    } catch {
      /* Device defaults. */
    }
    this.applySettings()
    try {
      this.ghost = this.storage?.getItem('starhop-crew.ghost') !== 'off'
    } catch {
      /* Session preference. */
    }
    this.rebuild()
    this.show('home')
    this.bindInput()
    const last = this.book.last
    const first =
      last === 'bay' || last?.startsWith('trial/') ? 'voyage' : last?.startsWith('sea/') ? 'fight' : 'classic'
    const warm = window.setTimeout(() => {
      this.audio.warm()
      // Give the first playable group a head start over the offline cache.
      void Promise.race([this.stream.warmup(first), new Promise((resolve) => setTimeout(resolve, 3200))]).then(
        () => gameReady?.(),
      )
    }, 45)
    this.events.once('shutdown', () => {
      clearTimeout(warm)
      this.stream.dispose()
      this.dismissCard?.()
      this.preparation.cancel()
      this.keepAwake(false)
    })
  }

  private keepAwake(enabled: boolean) {
    const wanted = enabled && this.settings.awake && !document.hidden
    if (wanted === this.wakeRequested) return
    this.wakeRequested = wanted
    void this.awake.sync(wanted)
  }
  private get scheme() {
    return this.frontier ? 'fight' : (this.expedition?.scheme ?? 'classic')
  }
  private get activeRun() {
    if (this.options || this.stale) return
    if (this.frontier) return this.frontier.activeRun
    if (this.expedition) return this.expedition.activeRun
    if (this.mode === 'play' && (this.run?.status === 'playing' || this.run?.status === 'hurt')) return this.run
  }
  private applySettings() {
    sizeTouch(this.settings, this.scheme)
    const root = document.documentElement
    for (const key of ['largeLife', 'largeFruit', 'largeMission', 'compactHud'] as const)
      root.toggleAttribute('data-' + key.toLowerCase(), this.settings[key])
    this.performance.apply(this.game.loop, this.settings)
    this.registry.set('shake', this.settings.shake)
    this.registry.set('scenery', this.settings.scenery)
    this.audio.mix(this.settings.music, this.settings.effects)
  }

  private syncProgress() {
    if (this.stale || !this.storage) return
    try {
      const home = this.mode === 'home' && !this.options && !this.expedition && !this.frontier
      if (!this.storage.changed()) {
        if (home && this.book.refresh()) {
          this.preparation.cancel()
          this.show('home')
        }
        return
      }
      this.preparation.cancel()
      if (home) {
        this.storage = new SaveSession(localStorage, () => queueMicrotask(() => this.syncProgress()))
        this.restore()
        this.audio.mute(this.profile.muted)
        this.show('home')
        return
      }
    } catch {
      this.temporary = true
      return
    }
    this.stale = true
    this.dismissCard?.()
    this.keepAwake(false)
    this.cancelAutoNext()
    this.countdown.cancel()
    this.clearCounter()
    this.audio.musicFor(false)
    this.anims.pauseAll()
    this.tweens.pauseAll()
    ui.innerHTML = screen('sync', { profile: this.profile, index: this.index, fullscreen: false })
    ui.querySelector<HTMLButtonElement>('[data-action="reload"]')?.focus()
  }

  private restore() {
    if (!this.storage) return
    this.profile = readSave(this.storage.getItem(SAVE_KEY) ?? this.storage.getItem(OLD_SAVE_KEY))
    this.index = resume(this.profile)
    this.medals = new TrialBook(this.storage)
    this.library = new TapeLibrary(this.storage)
    this.book = new ContinueBook(this.storage)
    this.voyage = undefined
    this.fleet = undefined
    this.rebuild()
  }

  private save() {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.profile))
      this.temporary = !this.storage
    } catch {
      this.temporary = true
    }
  }

  private rebuild() {
    this.tweens.killAll()
    for (const child of [...this.children.list]) child.destroy()
    sizeTouch(this.settings, 'classic')
    const view = this.run ? playfield(this.run.level) : measure()
    this.scale.resize(view.width, view.height)
    this.cameras.main.setViewport(0, 0, view.width, view.height).setZoom(1).setScroll(0, 0).setRoundPixels(true)
    this.sky = landscape(this, this.run?.level.theme ?? 8, view)
    if (this.run) {
      const dust = this.profile.dust ? parseInt(info[this.profile.dust].color.slice(1), 16) : undefined
      const actor = this.demo?.actor ?? this.exercise?.actor ?? this.profile.hero
      this.stage = new Stage(this, this.run, view, actor, dust)
    } else {
      this.stage = undefined
      home(this, view, this.profile.hero)
    }
    this.sky(this.ambient, this.cameras.main.scrollX)
    if (this.mode === 'play' || this.mode === 'demo') this.clearance.connect(ui, view.width, view.height)
  }

  private show(mode: Screen, firstFinish = false) {
    if (mode === 'pause' && this.race && !this.demo && !this.exercise) this.book.capture(this.race, true)
    this.mode = mode
    delete ui.dataset.lesson
    if (mode === 'modes') this.filter = 'all'
    this.elapsedToNext =
      firstFinish && mode === 'finished' && this.settings.autoNext && next(this.index) !== undefined ? 4000 : 0
    this.pad.clear()
    this.simulation.clear()
    const paused = mode === 'pause' || mode === 'practice-end' || !!this.demo?.paused
    if (paused) {
      this.anims.pauseAll()
      this.tweens.pauseAll()
    } else {
      this.anims.resumeAll()
      this.tweens.resumeAll()
    }
    this.audio.musicFor(!paused && (mode === 'play' || mode === 'demo'), this.run?.level.mode)
    ui.innerHTML = withKeys(
      screen(mode, {
        index: this.index,
        reward: this.reward,
        run: this.run,
        profile: this.profile,
        fullscreen: !!document.fullscreenElement,
        southpaw: this.settings.southpaw,
        movement: this.settings.movement,
        temporary: this.temporary,
        filter: this.filter,
        autoNext: !!this.elapsedToNext,
        previousBest: this.previousBest,
        quick: mode === 'home' ? this.quick() : undefined,
        safePoint: mode === 'home' && !this.profile.trial && !!this.book.lookup(resume(this.profile)),
        cinema: this.race
          ? { best: !!this.race.best, last: this.race.watchable, racing: this.ghost, saved: this.race.saved }
          : undefined,
        review: this.demo,
        exercise: !!this.exercise,
      }),
      this.settings,
    )
    if (mode === 'play' || mode === 'demo') {
      this.clearance.connect(ui, this.cameras.main.width, this.cameras.main.height)
      this.paintHud()
    } else this.clearance.clear()
  }

  private refreshTools() {
    if (this.stale) return
    const bar = ui.querySelector('.tools')
    if (!bar) return
    // A tool change must not discard a finger holding a direction or a skill.
    const chart = bar.querySelector('[data-action="chart"]')?.outerHTML ?? ''
    bar.innerHTML =
      chart +
      tools(
        this.profile.muted,
        !!document.fullscreenElement,
        !!bar.querySelector('[data-action="pause"]'),
        !!bar.querySelector('[data-action="options"]'),
      )
  }

  private get preparingResume() {
    return this.countdown.protects(
      this.settings.countdown,
      !!this.interruptedRun && this.interruptedRun === this.activeRun,
    )
  }
  private clearCounter() {
    this.counter?.remove()
    this.counter = undefined
  }
  private cancelAutoNext() {
    if (!this.elapsedToNext) return
    this.elapsedToNext = 0
    ui.querySelector('[data-action="stay"]')?.remove()
  }
  private waiting(delta: number) {
    if (this.elapsedToNext) {
      this.elapsedToNext = Math.max(0, this.elapsedToNext - Math.min(delta, 100))
      if (!this.elapsedToNext) {
        this.action('next')
        return true
      }
      const n = ui.querySelector('[data-action="stay"] span')
      const label = String(Math.ceil(this.elapsedToNext / 1000))
      if (n && n.textContent !== label) n.textContent = label
    }
    if (this.interruptedRun && this.activeRun) {
      this.countdown.resume(this.settings.countdown && this.activeRun === this.interruptedRun)
      this.interruptedRun = undefined
    }
    if (!this.countdown.running) return false
    if (!this.activeRun) {
      this.countdown.cancel()
      this.clearCounter()
      return false
    }
    if (!this.counter) {
      this.counter = document.createElement('div')
      this.counter.className = 'resume-count'
      this.counter.innerHTML =
        '<strong aria-live="polite"></strong><button data-action="skip-count">跳过倒数</button>'
      ui.append(this.counter)
    }
    const count = this.countdown.tick(delta)
    if (!count) this.clearCounter()
    else if (this.counter.firstElementChild!.textContent !== String(count))
      this.counter.firstElementChild!.textContent = String(count)
    return true
  }
  private browseChapter(page: number) {
    const visible = onPage(this.index, page)
    if (!visible.length) return
    const saved = resume(this.profile, levels[this.index].mode)
    this.index = visible.includes(saved) ? saved : visible[0]
    this.show('levels')
    ui.querySelector<HTMLButtonElement>('.choice.current')?.focus({ preventScroll: true })
  }

  private quick() {
    if (!this.book.last || this.book.last === 'classic') return
    return homeTarget(this.book.last, this.harbor().fleet, Date.now())
  }
  private continuePlaying() {
    this.book.refresh()
    const quick = this.quick()
    if (!quick) return this.start(resume(this.profile), true)
    if (quick.destination === 'port') return this.openHarbor('port')
    if (quick.kind) {
      this.openHarbor('lobby')
      this.frontier?.action('kind-' + quick.kind)
      if (quick.resumeTrip) this.frontier?.action('begin')
      return
    }
    this.preparation.open('voyage', () => {
      this.action('expedition')
      if (quick.trial) this.expedition?.action('duo-' + quick.trial)
      else this.expedition?.action('embark')
    })
  }
  private start(index: number, recover = false) {
    if (!levels[index]) return
    if (!this.stream.ready('classic')) return this.preparation.open('classic', () => this.start(index, recover))
    this.index = index
    const previous = recover && !this.profile.trial ? this.book.lookup(index) : undefined
    const resumed = previous && Race.recover(index, this.profile.hero, this.library, previous)
    if (!resumed || resumed.recoveredEarlier) this.book.clear()
    if (resumed?.recoveredEarlier) this.book.capture(resumed, true)
    this.interruptedRun = undefined
    this.book.remember('classic')
    this.race = resumed ?? new Race(index, this.profile.trial, this.profile.hero, this.library)
    const score = this.profile.records[index]
    this.previousBest = this.profile.trial ? score.crown : score.time
    this.run = this.race.run
    this.ready = true
    this.reward = undefined
    remember(this.profile, index)
    this.save()
    this.endDelay = 0
    const touch = touching()
    this.tip = resumed?.recoveredEarlier
      ? '落点附近有危险，已退回稍早的位置'
      : resumed
        ? '已恢复到上次落脚点'
        : previous
          ? '恢复点已失效，从关卡入口出发'
          : index === 0
            ? touch
              ? moveHelp[this.settings.movement] + '　连按 ↑ 二段跳'
              : '<kbd>A</kbd> <kbd>D</kbd> 移动　<kbd>空格</kbd> 跳跃　再按一次二段跳'
            : this.run.level.tip
    this.lesson = touch && !previous && !this.profile.trial && index === 0 && !score.stars ? 'move' : undefined
    this.tipUntil = this.run.elapsed + (resumed ? 1.4 : 4.3)
    this.rebuild()
    this.show('play')
  }

  private stopDemo() {
    const guide = this.demo ?? this.exercise
    if (!guide) return
    this.run = guide.previous
    this.demo = undefined
    this.exercise = undefined
    this.ready = this.beforeWatch
    this.anims.globalTimeScale = 1
    this.tweens.timeScale = 1
    this.endDelay = 0
    this.rebuild()
    this.show(guide.previousScreen)
  }

  private watch(kind: ReplayKind) {
    if (
      !this.race ||
      this.exercise ||
      !(this.mode === 'pause' || this.mode === 'lost' || this.mode === 'finished')
    )
      return
    const tape = this.race.movie(kind, this.mode)
    if (!tape) return
    this.demo = tape
    this.beforeWatch = this.ready
    this.run = tape.run
    this.endDelay = 0
    this.rebuild()
    this.show('demo')
  }

  private seek(frame: number) {
    if (!this.demo) return
    this.demo.seek(frame)
    this.run = this.demo.run
    this.simulation.clear()
    this.endDelay = 0
    this.rebuild()
    this.paintHud()
  }

  private practice() {
    const guide = this.demo ?? this.exercise
    const fork = guide?.fork()
    if (!fork || !guide) return
    this.exercise = guide
    this.demo = undefined
    this.run = fork
    this.ready = true
    this.anims.globalTimeScale = this.tweens.timeScale = 1
    this.endDelay = 0
    this.rebuild()
    this.show('play')
  }

  private harbor() {
    const voyage = (this.voyage ??= new Voyage(this.profile.hero, this.storage))
    this.fleet ??= new Fleet(this.profile, voyage.world.save, this.storage)
    voyage.world.connect(this.fleet)
    return { voyage, fleet: this.fleet }
  }

  private openHarbor(page: Entry, task?: string) {
    const { fleet } = this.harbor()
    this.pad.clear()
    this.clearance.clear()
    this.frontier = new Frontier(
      {
        scene: this,
        ui,
        audio: this.audio,
        settings: this.settings,
        actor: this.profile.hero,
        preparation: this.preparation,
        enter: (place) => this.book.remember(place),
        backdrop: () => {
          if (this.expedition) this.expedition.rebuild()
          else this.rebuild()
        },
        exit: (place) => this.leaveHarbor(place),
      },
      fleet,
      page,
      task,
    )
  }
  private leaveHarbor(place: Destination) {
    this.frontier = undefined
    this.harbor()
    if (place === 'classic') {
      this.expedition?.action('home')
      this.rebuild()
      this.show('modes')
      return
    }
    if (place === 'quest' || place === 'bay') {
      if (!this.expedition) this.action('expedition')
      if (place === 'quest') this.expedition?.returnToSea(true)
      else this.expedition?.returnToSea()
      return
    }
    if (this.expedition) return this.expedition.returnToSea()
    this.rebuild()
    this.show('home')
  }

  private openOptions(action: 'phone' | 'options') {
    const paused = !!(this.frontier || this.expedition || this.mode === 'pause')
    this.audio.cue('menu')
    this.options = new OptionsMenu(
      {
        ui,
        paused,
        scheme: this.scheme,
        settings: this.settings,
        store: this.storage,
        stats: () => this.performance.lastReading,
        apply: () => this.applySettings(),
        restored: () => this.restore(),
        exit: () => {
          this.options = undefined
          if (this.frontier) {
            this.frontier.rebuild()
            this.frontier.render()
          } else if (this.expedition) {
            this.expedition.rebuild()
            this.expedition.render()
          } else {
            if (paused) this.rebuild()
            this.show(paused ? 'pause' : 'home')
          }
        },
      },
      action === 'phone' ? 'phone' : touching() ? 'camera' : 'keys',
    )
  }

  private action(action: string) {
    if (this.stale) {
      if (action === 'reload') location.reload()
      return
    }
    if (this.preparation.busy) return this.preparation.action(action)
    if (this.dismissCard) {
      if (action === 'close-card') {
        this.dismissCard()
        this.dismissCard = undefined
        this.show('finished')
        this.cancelAutoNext()
      }
      return
    }
    if (this.options) return this.options.action(action)
    if (action === 'skip-count') {
      this.countdown.cancel()
      this.clearCounter()
      return
    }
    if (action === 'stay') return this.cancelAutoNext()
    if (action.startsWith('filter-') && this.mode === 'levels') {
      const key = action.slice(7)
      if (Object.hasOwn(filters, key)) {
        this.filter = key as LevelFilter
        this.show('levels')
      }
      return
    }
    if (action === 'overview') {
      const button = ui.querySelector<HTMLElement>('button.lens')
      if (button) {
        toggleOverview(button)
        this.dirtySize = true
      }
      return
    }
    if (action === 'home' || action === 'start') this.interruptedRun = undefined
    if (action === 'home' || action === 'start' || action === 'phone' || action === 'options') resetOverview()
    if (action === 'phone' || action === 'options') return this.openOptions(action)
    if (this.frontier && action !== 'sound' && action !== 'full') return this.frontier.action(action)
    if (this.expedition && action === 'cycle-scenery') {
      this.settings.scenery = nextScenery(this.settings.scenery)
      this.applySettings()
      saveSettings(this.settings, this.storage)
      this.audio.cue('menu')
      this.expedition.rebuild()
      this.expedition.render()
      ui.querySelector<HTMLButtonElement>('[data-action="cycle-scenery"]')?.focus({ preventScroll: true })
      return
    }
    if (this.expedition && action !== 'full' && action !== 'sound' && action !== 'harbor')
      return this.expedition.action(action)
    if (action !== 'sound' && action !== 'full') this.audio.cue('menu')
    switch (action) {
      case 'infinite':
      case 'harbor':
        this.openHarbor(action === 'infinite' ? 'lobby' : 'port')
        break
      case 'share':
        if (this.mode === 'finished' && this.run) {
          this.cancelAutoNext()
          this.dismissCard = scoreCard(ui, this.run, this.index, this.profile.hero)
        }
        break
      case 'expedition':
        if (!this.stream.ready('voyage')) return this.preparation.open('voyage', () => this.action('expedition'))
        this.expedition = new Expedition(
          this,
          ui,
          this.audio,
          this.harbor().voyage,
          this.medals,
          this.settings,
          () => {
            this.expedition = undefined
            this.rebuild()
            this.show('home')
          },
          (task) => this.openHarbor('port', task),
          (place) => this.book.remember(place),
        )
        break
      case 'last':
      case 'best':
      case 'demo':
        this.watch(action)
        break
      case 'seek-left':
      case 'seek-right':
        if (this.demo) this.seek(this.demo.frame + (action === 'seek-left' ? -240 : 240))
        break
      case 'race':
        this.ghost = !this.ghost
        try {
          this.storage?.setItem('starhop-crew.ghost', this.ghost ? 'on' : 'off')
        } catch {
          /* Session preference. */
        }
        this.show('pause')
        break
      case 'practice':
        this.practice()
        break
      case 'return-tape':
        if (this.exercise) {
          this.demo = this.exercise
          this.exercise = undefined
          this.demo.paused = true
          this.run = this.demo.run
          this.anims.globalTimeScale = this.tweens.timeScale = this.demo.speed
          this.rebuild()
          this.show('demo')
        }
        break
      case 'hold':
        if (this.demo) {
          if (this.demo.done) {
            this.seek(0)
            this.demo.paused = true
          }
          this.demo.togglePause()
          const paused = this.demo.paused
          if (paused) {
            this.anims.pauseAll()
            this.tweens.pauseAll()
          } else {
            this.anims.resumeAll()
            this.tweens.resumeAll()
          }
          ui.querySelector('[data-action="hold"]')!.textContent = paused ? '播放' : '暂停'
          this.audio.musicFor(!paused, this.run?.level.mode)
        }
        break
      case 'speed':
        if (this.demo) {
          this.demo.changeSpeed()
          this.anims.globalTimeScale = this.demo.speed
          this.tweens.timeScale = this.demo.speed
          ui.querySelector('[data-action="speed"]')!.textContent = this.demo.speed + '×'
        }
        break
      case 'back':
        this.stopDemo()
        break
      case 'home':
      case 'modes':
      case 'levels':
        if (this.run) {
          this.run = undefined
          this.race = undefined
          this.rebuild()
        }
        this.show(action)
        break
      case 'normal':
      case 'trial':
        this.profile.trial = action === 'trial'
        this.save()
        this.show('levels')
        break
      case 'honors':
        this.fromHonors = this.mode
        this.show('honors')
        break
      case 'heroes':
      case 'help':
        this.show(action)
        break
      case 'start': {
        this.continuePlaying()
        break
      }
      case 'next': {
        const target = next(this.index)
        if (target === undefined) this.action('levels')
        else this.start(target)
        break
      }
      case 'retry':
        if (this.exercise) return this.practice()
        this.start(this.index)
        break
      case 'pause':
        if (this.run?.status === 'playing' || this.run?.status === 'hurt') this.show('pause')
        break
      case 'resume':
        this.show('play')
        break
      case 'sound':
        this.profile.muted = !this.profile.muted
        this.audio.mute(this.profile.muted)
        this.audio.cue('menu')
        this.save()
        this.refreshTools()
        break
      case 'full': {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => this.refreshTools())
        else if (document.fullscreenEnabled) {
          void document.documentElement
            .requestFullscreen()
            .then(() => {
              if (touching()) return screenOrientation()?.lock?.('landscape')
            })
            .catch(() => this.refreshTools())
        }
        break
      }
      default: {
        if (action.startsWith('mode-')) {
          const mode = action.slice(5)
          if (isMode(mode)) {
            this.index = resume(this.profile, mode)
            this.show('levels')
          }
        }
        if (action.startsWith('dust-')) {
          const mode = action.slice(5)
          if (isMode(mode) && earned(this.profile, mode)) {
            this.profile.dust = this.profile.dust === mode ? undefined : mode
            this.save()
            this.show('honors')
          }
        }
        if (action.startsWith('chapter-')) this.browseChapter(Number(action.slice(8)))
        if (action.startsWith('level-')) this.start(Number(action.slice(6)))
        if (action.startsWith('hero-')) {
          const id = action.slice(5)
          if (isHero(id)) {
            this.profile.hero = id
            this.save()
            this.rebuild()
            this.show('home')
          }
        }
      }
    }
  }

  private bindInput() {
    const listener = new AbortController()
    const options = { signal: listener.signal }
    const notice = () => {
      this.lastActivity = performance.now()
    }
    notice()
    for (const event of ['pointerdown', 'keydown', 'pageshow', 'focus'])
      window.addEventListener(event, notice, { ...options, passive: true })
    bindHandheld(
      ui,
      options.signal,
      (delta) => {
        if (this.mode === 'levels') this.browseChapter(chapter(this.index) + delta)
      },
      (index) => {
        if (this.mode !== 'levels' || !levels[index]) return
        this.index = index
        this.show('preview')
      },
    )
    this.events.once('shutdown', () => {
      listener.abort()
      this.clearance.clear()
    })
    ui.addEventListener(
      'input',
      (e) => {
        if (this.options && e.target instanceof HTMLInputElement) this.options.slider(e.target)
        if (e.target instanceof HTMLInputElement && e.target.id === 'seek' && this.demo) {
          if (!this.demo.paused && !this.demo.done) this.action('hold')
          this.seek(e.target.valueAsNumber)
        }
      },
      options,
    )
    ui.addEventListener(
      'change',
      (e) => {
        if (e.target instanceof HTMLInputElement && e.target.id === 'progress-file' && e.target.files?.[0])
          void this.options?.load(e.target.files[0])
      },
      options,
    )
    ui.addEventListener(
      'click',
      (e) => {
        const button = (e.target as Element).closest<HTMLButtonElement>('button[data-action]')
        if (button && !button.disabled) {
          if (!this.frontier) button.blur()
          const action = button.dataset.action!
          this.action(action === 'home' && this.mode === 'honors' ? this.fromHonors : action)
        }
      },
      options,
    )
    const choose = (e: Event) => {
      if (this.expedition || this.frontier) return
      const mode = (e.target as Element).closest<HTMLElement>('[data-mode]')?.dataset.mode
      if (mode)
        document.getElementById('mode-hint')!.textContent = isMode(mode)
          ? modeHint(mode)
          : '查看进度，解锁七种星光尾迹'
      const el = (e.target as Element).closest<HTMLElement>('[data-index]')
      if (el)
        document.getElementById('level-hint')!.textContent = levelHint(this.profile, Number(el.dataset.index))
    }
    ui.addEventListener('focusin', choose, options)
    ui.addEventListener('pointerover', choose, options)
    const fingers = bindTouch(
      ui,
      listener.signal,
      (key, down) => {
        if (down && this.preparingResume && key !== 'left' && key !== 'right') return
        const id = 'touch-' + key
        if (!down) {
          this.pad.release(id)
          this.frontier?.release(id)
          this.expedition?.release(id)
        } else if (this.frontier) this.frontier.press(id, key)
        else if (this.expedition) this.expedition.press(id, key)
        else if (this.mode === 'play') {
          this.ready = false
          this.pad.press(id, key as Button)
        }
      },
      () => this.settings,
    )
    window.addEventListener('keydown', (e) => this.keydown(e), options)
    window.addEventListener(
      'keyup',
      (e) => {
        this.pad.release(e.code)
        this.frontier?.release(e.code)
        this.expedition?.release(e.code)
      },
      options,
    )
    const resize = () => {
      sizeTouch(this.settings, this.scheme)
      this.options?.resize()
      this.dirtySize = true
    }
    window.addEventListener('resize', resize, options)
    matchMedia(touchQuery).addEventListener('change', resize, options)
    document.addEventListener('fullscreenchange', () => this.refreshTools(), options)
    window.addEventListener('storage', () => this.syncProgress(), options)
    window.addEventListener('pageshow', () => this.syncProgress(), options)
    const interrupt = () => {
      if (this.stale) return
      this.keepAwake(false)
      if (this.preparation.busy) this.preparation.cancel()
      if (this.activeRun) {
        this.interruptedRun = this.activeRun
        this.countdown.interrupt()
        this.clearCounter()
      }
      this.cancelAutoNext()
      fingers.clear()
      this.options?.interrupt()
      if (this.frontier) return this.frontier.interrupt()
      if (this.expedition) return this.expedition.interrupt()
      this.pad.clear()
      if (this.demo) {
        if (!this.demo.paused && !this.demo.done) this.action('hold')
      } else if (this.mode === 'play' && (this.run?.status === 'playing' || this.run?.status === 'hurt'))
        this.show('pause')
    }
    document.addEventListener('freeze', interrupt, options)
    window.addEventListener('blur', interrupt, options)
    window.addEventListener('pagehide', interrupt, options)
    matchMedia('(orientation: landscape)').addEventListener(
      'change',
      () => {
        if (touching()) interrupt()
        resize()
      },
      options,
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) interrupt()
        else this.syncProgress()
      },
      options,
    )
    ui.addEventListener(
      'contextmenu',
      (e) => {
        if (!(e.target as Element).closest('.score-card img')) e.preventDefault()
      },
      options,
    )
  }

  private closeDialog() {
    const close = ui.querySelector<HTMLButtonElement>('[role="dialog"] .dialog-close')
    if (!close) return false
    close.click()
    return true
  }

  private keydown(e: KeyboardEvent) {
    if (this.stale || e.ctrlKey || e.metaKey || e.altKey) return
    if (this.preparation.busy || this.dismissCard) {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault()
        if (!e.repeat) this.closeDialog()
      } else if (e.code.startsWith('Arrow')) focusNeighbor(ui, e.code)
      return
    }
    if (this.options) return this.options.key(e)
    const key = keyboardCode(this.settings, e.code)
    if (
      this.preparingResume &&
      !['Escape', 'KeyP', 'KeyM'].includes(key) &&
      bindings[key] !== 'left' &&
      bindings[key] !== 'right'
    ) {
      if (key === 'Enter' || key === 'Space') this.action('skip-count')
      e.preventDefault()
      return
    }
    if ((key === 'Escape' || key === 'KeyP') && !e.repeat && this.closeDialog()) {
      e.preventDefault()
      return
    }
    if (this.frontier && key !== 'KeyM') return this.frontier.keyboard(e, key)
    if (this.expedition && key !== 'KeyM') return this.expedition.keyboard(e, key)
    const move = bindings[key]
    if (e.target instanceof HTMLButtonElement && (key === 'Enter' || key === 'Space')) return
    if (this.mode === 'levels' && (key === 'PageUp' || key === 'PageDown')) {
      e.preventDefault()
      this.browseChapter(chapter(this.index) + (key === 'PageUp' ? -1 : 1))
      return
    }
    if (key === 'Escape' || key === 'KeyP') {
      if (e.repeat) return
      if (this.demo) this.stopDemo()
      else if (this.mode === 'play') this.action('pause')
    } else if (this.mode === 'demo' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      e.preventDefault()
      if (!e.repeat) this.action(key === 'ArrowLeft' ? 'seek-left' : 'seek-right')
    } else if (this.mode === 'play' && move) {
      e.preventDefault()
      if (!e.repeat) {
        this.ready = false
        this.pad.press(e.code, move)
      }
    } else if (
      key === 'KeyR' &&
      !e.repeat &&
      ['pause', 'lost', 'play', 'finished', 'practice-end'].includes(this.mode)
    )
      this.action('retry')
    else if (key === 'KeyM' && !e.repeat) this.action('sound')
    else if ((key === 'Enter' || key === 'Space') && !e.repeat) {
      e.preventDefault()
      switch (this.mode) {
        case 'home':
          ui.querySelector<HTMLButtonElement>('.launchpad .primary')?.click()
          break
        case 'help':
          this.action('modes')
          break
        case 'modes':
          this.action('mode-' + this.profile.active)
          break
        case 'demo':
          this.action('hold')
          break
        case 'lost':
        case 'practice-end':
          this.action('retry')
          break
        case 'pause':
          this.action('resume')
          break
        case 'finished':
          this.action(next(this.index) !== undefined ? 'next' : 'levels')
          break
        case 'preview':
          this.action('level-' + this.index)
          break
        case 'levels':
          ui.querySelector<HTMLButtonElement>('.choice.current')?.click()
          break
      }
    } else if (key.startsWith('Arrow') && this.mode !== 'play') {
      e.preventDefault()
      if (this.mode === 'levels' || this.mode === 'home') return focusNeighbor(ui, key)
      const items = [
        ...ui.querySelectorAll<HTMLButtonElement>(
          '.mode-card,.choice:enabled, .hero-card, .button:not(.square),.medal:enabled',
        ),
      ]
      const current = items.findIndex((b) => b === document.activeElement)
      if (!items.length) return
      const columns =
        items.filter((b) => b.offsetTop === items[0].offsetTop && b.parentElement === items[0].parentElement)
          .length || 1
      const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : key === 'ArrowUp' ? -columns : columns
      const first = this.mode === 'modes' ? modes.indexOf(this.profile.active) : 0
      items[current < 0 ? first : (current + step + items.length) % items.length]?.focus()
    }
  }

  private paintHud() {
    const r = this.run!
    const camera = this.cameras.main
    this.clearance.update(r.x - camera.scrollX, r.y - camera.scrollY, camera.zoom)
    const text = (id: string, value: string) => {
      const node = document.getElementById(id)!
      if (node.textContent !== value) node.textContent = value
    }
    text('fruit-count', String(r.collected.size))
    const remaining = r.limit ? Math.ceil(Math.max(0, r.limit - r.clockTime)) : r.clockTime
    text('time', clock(remaining))
    document.getElementById('time')!.classList.toggle('urgent', !!r.limit && remaining <= 5)
    const lives = document.getElementById('hearts')!
    if (lives.dataset.lives !== String(r.hearts)) {
      lives.dataset.lives = String(r.hearts)
      lives.innerHTML = heartRow(r.hearts, r.maxHearts)
      lives.setAttribute('aria-label', '剩余生命 ' + r.hearts)
    }
    const track = ui.querySelector<HTMLElement>('.track i')!
    const [task, progress] = mission(r)
    text('mission', task)
    track.style.width = Math.min(100, Math.max(0, Math.round(progress * 100))) + '%'
    if (this.demo) {
      text('input-hint', this.demo.hint)
      text('elapsed', clock(r.elapsed, true))
      const slider = document.getElementById('seek') as HTMLInputElement
      slider.value = String(this.demo.frame)
      const take = ui.querySelector<HTMLButtonElement>('[data-action="practice"]')!
      take.disabled = this.demo.done || r.status !== 'playing'
      const hold = ui.querySelector<HTMLButtonElement>('[data-action="hold"]')!
      const verb = this.demo.done ? '重播' : this.demo.paused ? '播放' : '暂停'
      if (hold.textContent !== verb) hold.textContent = verb
      return
    }
    const tip = ui.querySelector<HTMLElement>('.tip')!
    const step =
      this.exercise || !touching() || r.elapsed > 10
        ? undefined
        : this.lesson === 'move' && !this.ready
          ? 'jump'
          : this.lesson
    if (ui.dataset.lesson !== (step ?? '')) ui.dataset.lesson = step ?? ''
    const content = step
      ? firstSteps(step, this.settings)
      : this.exercise
        ? this.ready
          ? '分段练习 · 移动或跳跃开始，不计成绩'
          : ''
        : this.ready
          ? this.tip + '<span class="launch">移动或跳跃开始</span>'
          : r.elapsed < this.tipUntil
            ? this.tip
            : ''
    const html = withKeys(content, this.settings)
    if (tip.innerHTML !== html) tip.innerHTML = html
  }

  private joy(key: string, down: boolean) {
    if (down) this.lastActivity = performance.now()
    const id = 'pad-' + key
    if (!down) {
      this.pad.release(id)
      this.frontier?.release(id)
      this.expedition?.release(id)
      return
    }
    if (this.preparingResume && !['ArrowLeft', 'ArrowRight', 'Escape'].includes(key)) {
      if (key === 'Space') this.action('skip-count')
      return
    }
    if ((key === 'Escape' || key === 'KeyE') && this.closeDialog()) return
    if (this.preparation.busy || this.dismissCard) {
      if (key.startsWith('Arrow')) focusNeighbor(ui, key)
      if (key === 'Space' && document.activeElement instanceof HTMLElement && ui.contains(document.activeElement))
        document.activeElement.click()
      return
    }
    if (!this.options && this.frontier) return this.frontier.gamepad(key, id)
    if (
      !this.options &&
      (this.expedition?.controlling || this.expedition?.watching || (this.expedition && key === 'Tab'))
    )
      return this.expedition.gamepad(key, id)
    if (!this.expedition && this.mode === 'play') {
      if (key === 'Escape') return this.action('pause')
      const move = bindings[key]
      if (move) {
        this.ready = false
        this.pad.press(id, move)
      }
      return
    }
    if (this.mode === 'demo') {
      if (key === 'Space') this.action('hold')
      if (key === 'KeyX') this.action('practice')
      if (key === 'ArrowLeft' || key === 'ArrowRight')
        this.action(key === 'ArrowLeft' ? 'seek-left' : 'seek-right')
      if (key === 'KeyE' || key === 'Escape') this.action('back')
      return
    }
    const focused = document.activeElement
    if (key.startsWith('Arrow')) {
      if (
        focused instanceof HTMLInputElement &&
        focused.type === 'range' &&
        (key === 'ArrowLeft' || key === 'ArrowRight')
      ) {
        if (key === 'ArrowLeft') focused.stepDown()
        else focused.stepUp()
        this.options?.slider(focused)
      } else focusNeighbor(ui, key)
    }
    if (key === 'Space') {
      const selected =
        (focused instanceof HTMLButtonElement || focused instanceof HTMLAnchorElement) && ui.contains(focused)
          ? focused
          : ui.querySelector<HTMLButtonElement>(
              '.primary,.choice.current,.here,.exp-itinerary button,.duo-card,.mode-card,.option-tabs button[aria-pressed=true],.bay-mini',
            )
      selected?.click()
    }
  }

  private pollGamepad() {
    if (!this.padAccessible || !navigator.getGamepads || document.hidden || !document.hasFocus()) return
    let pad: Gamepad | undefined
    try {
      pad = Array.from(navigator.getGamepads()).find(
        (p): p is Gamepad => p?.connected === true && p.mapping === 'standard',
      )
    } catch {
      this.padAccessible = false
    }
    this.gamepad.poll(pad ?? null, (k, down) => this.joy(k, down))
  }

  update(_time: number, delta: number) {
    if (this.stale) return
    const run = this.activeRun
    const activity =
      this.options && this.settings.showFps
        ? 'preview'
        : this.options || ui.firstElementChild?.classList.contains('veil')
          ? 'menu'
          : run
            ? run.elapsed || this.preparingResume
              ? 'playing'
              : 'waiting'
            : this.mode === 'home' && !this.expedition && !this.frontier
              ? 'home'
              : 'preview'
    const idle = idleRendering(activity, _time - this.lastActivity)
    this.keepAwake(!!run && !idle)
    this.performance.frame(_time, idle || document.hidden, !!run && !this.preparingResume)
    if (this.registry.get('powerSave') !== this.performance.reduced)
      this.registry.set('powerSave', this.performance.reduced)
    this.pollGamepad()
    if (this.dirtySize) {
      this.dirtySize = false
      if (this.frontier) this.frontier.rebuild()
      else if (this.expedition) this.expedition.rebuild()
      else this.rebuild()
    }
    if (document.hidden || this.options || this.preparation.busy || this.dismissCard || this.waiting(delta)) return
    const dt = frameSeconds(delta)
    if (this.frontier) return this.frontier.update(dt)
    if (this.expedition) return this.expedition.update(dt)
    if (this.mode === 'pause' || this.demo?.paused) return
    this.ambient += dt
    if (!this.run || !this.stage) {
      this.sky(this.ambient, 0)
      return
    }
    if (this.mode !== 'play' && this.mode !== 'demo') return
    const r = this.run
    if (this.ready && !this.demo) {
      this.sky(this.ambient, this.cameras.main.scrollX)
      return
    }
    const steps = this.simulation.advance(dt * (this.demo?.speed ?? 1))
    for (let i = 0; i < steps; i++) {
      this.simulation.capture(r)
      if (this.demo) this.demo.advance()
      else if (this.exercise) r.tick(this.pad.sample())
      else this.race!.tick(this.pad.sample())
    }
    for (const e of r.events) {
      this.audio.cue(e.type)
      this.stage.effect(e)
      if (this.demo || this.exercise) continue
      if (this.lesson) {
        if (e.type === 'jump') this.lesson = 'again'
        if (e.type === 'flip' || e.type === 'hurt' || e.type === 'finish' || e.type === 'flag') {
          this.lesson = undefined
          this.tipUntil = 0
        }
      }
      if (e.type === 'open' && r.level.mode !== 'trail' && (r.level.mode !== 'tower' || r.level.tokens.length)) {
        this.tip = '星门已开启，进入蓝色光门'
        this.tipUntil = r.elapsed + 2.7
      }
      if (e.type === 'flag') {
        this.tip = '已激活存档旗'
        this.tipUntil = r.elapsed + 1.7
      }
      if (e.type === 'hurt') {
        this.tip = r.hearts ? (r.checkpoint ? '从存档旗继续' : '从起点继续') : ''
        this.tipUntil = r.elapsed + 1.4
      }
      if (e.type === 'finish') {
        const mode = r.level.mode
        const wasEarned = earned(this.profile, mode)
        record(this.profile, this.index, r.stars, r.elapsed, !!r.limit)
        if (!wasEarned && earned(this.profile, mode)) {
          this.reward = mode
          this.profile.dust ??= mode
        }
        this.save()
      }
    }
    r.events.length = 0
    if (!this.demo && !this.exercise && this.race) this.book.capture(this.race)
    if (!this.demo && !this.exercise) this.stage.project(this.ghost ? this.race?.shade : undefined, r.elapsed)
    this.sky(this.ambient, this.stage.update(r, dt * (this.demo?.speed ?? 1), this.simulation.position(r)))
    this.paintHud()
    if (this.demo) {
      if (this.demo.done) {
        this.demo.paused = true
        this.anims.pauseAll()
        this.tweens.pauseAll()
        this.audio.musicFor(false)
      }
      return
    }
    if (this.exercise && (r.status === 'lost' || r.status === 'finished')) {
      this.endDelay += dt
      if (this.endDelay > 0.48) this.show('practice-end')
      return
    }
    if (r.status === 'lost') this.show('lost')
    if (r.status === 'finished') {
      this.endDelay += dt
      if (this.endDelay > 0.87) this.show('finished', true)
    }
  }
}

const gameReady = prepareInstall()
const view = measure()
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'field',
  width: view.width,
  height: view.height,
  scale: { mode: Phaser.Scale.NONE },
  scene: [Adventure],
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#52bcf3',
  banner: false,
  input: { keyboard: false, mouse: false, touch: false },
  fps: gameFps,
})
