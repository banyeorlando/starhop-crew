import Phaser from 'phaser'
import { preloadAssets, prepareAssets } from './art/assets.ts'
import { home } from './art/home.ts'
import { landscape } from './art/landscape.ts'
import { Stage } from './art/stage.ts'
import { AudioBus } from './game/audio.ts'
import { bindings, ControlsPad, type Button } from './game/controls.ts'
import { Guide } from './game/guide.ts'
import { isHero } from './game/heroes.ts'
import { levels, info, isMode, modes, type Mode, next, timeLimit } from './game/levels.ts'
import { clock, readSave, record, resume, remember, earned, SAVE_KEY, OLD_SAVE_KEY } from './game/profile.ts'
import { Run, STEP } from './game/run.ts'
import { HudClearance, viewport } from './ui/layout.ts'
import { heartRow, levelHint, mission, screen, tools, type Screen } from './ui/screens.ts'
import './ui/style.css'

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
  private stage?: Stage
  private sky!: ReturnType<typeof landscape>
  private accrued = 0
  private ambient = 0
  private endDelay = 0
  private tip = ''
  private tipUntil = 0
  private dirtySize = false
  private clearance = new HudClearance()
  private ready = false
  private fromHonors: Screen = 'home'
  private reward?: Mode

  preload() {
    const progress = ui.querySelector('progress')!
    this.load.on('progress', (value: number) => {
      progress.value = value
    })
    preloadAssets(this)
  }

  create() {
    prepareAssets(this)
    try {
      this.profile = readSave(localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(OLD_SAVE_KEY))
      this.index = resume(this.profile)
    } catch {
      /* Private window. */
    }
    this.audio = new AudioBus(this, this.profile.muted)
    this.rebuild()
    this.show('home')
    this.bindInput()
  }

  private save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.profile))
    } catch {
      /* In-memory progress remains usable. */
    }
  }

  private rebuild() {
    this.tweens.killAll()
    for (const child of [...this.children.list]) child.destroy()
    const view = measure(this.run && this.run.level.mode !== 'trail' ? this.run.level.width + 8 : 256)
    this.scale.resize(view.width, view.height)
    this.cameras.main.setViewport(0, 0, view.width, view.height).setScroll(0, 0).setRoundPixels(true)
    this.sky = landscape(this, this.run?.level.theme ?? 8, view)
    if (this.run) {
      const dust = this.profile.dust ? parseInt(info[this.profile.dust].color.slice(1), 16) : undefined
      this.stage = new Stage(this, this.run, view, this.profile.hero, dust)
    } else {
      this.stage = undefined
      home(this, view, this.profile.hero)
    }
    this.sky(this.ambient, this.cameras.main.scrollX)
    if (this.mode === 'play' || this.mode === 'demo') this.clearance.connect(ui, view.width, view.height)
  }

  private show(mode: Screen) {
    this.mode = mode
    this.pad.clear()
    this.accrued = 0
    const paused = mode === 'pause'
    if (paused) {
      this.anims.pauseAll()
      this.tweens.pauseAll()
    } else {
      this.anims.resumeAll()
      this.tweens.resumeAll()
    }
    this.audio.musicFor(mode === 'play' || mode === 'demo', this.run?.level.mode)
    ui.innerHTML = screen(mode, {
      index: this.index,
      reward: this.reward,
      run: this.run,
      profile: this.profile,
      fullscreen: !!document.fullscreenElement,
    })
    if (mode === 'play' || mode === 'demo') {
      this.clearance.connect(ui, this.cameras.main.width, this.cameras.main.height)
      this.paintHud()
    } else this.clearance.clear()
  }

  private refreshTools() {
    const bar = ui.querySelector('.tools')
    if (bar) bar.innerHTML = tools(this.profile.muted, !!document.fullscreenElement, this.mode === 'play')
  }

  private start(index: number) {
    if (!levels[index]) return
    this.index = index
    this.run = new Run(levels[index], this.profile.trial ? timeLimit(index) : 0)
    this.ready = true
    this.reward = undefined
    remember(this.profile, index)
    this.save()
    this.endDelay = 0
    const touch = matchMedia('(any-pointer: coarse), (max-width: 510px), (max-height: 460px)').matches
    this.tip =
      index === 0
        ? touch
          ? '左侧移动　右侧跳跃　可二段跳'
          : '<kbd>A</kbd> <kbd>D</kbd> 移动　<kbd>空格</kbd> 跳跃　再按一次二段跳'
        : this.run.level.tip
    this.tipUntil = 4.3
    this.rebuild()
    this.show('play')
  }

  private stopDemo() {
    const guide = this.demo
    if (!guide) return
    this.run = guide.previous
    this.demo = undefined
    this.anims.globalTimeScale = 1
    this.tweens.timeScale = 1
    this.endDelay = 0
    this.rebuild()
    this.show(guide.previousScreen)
  }

  private action(action: string) {
    if (action !== 'sound' && action !== 'full') this.audio.cue('menu')
    switch (action) {
      case 'demo':
        if (this.run && (this.mode === 'pause' || this.mode === 'lost')) {
          this.demo = new Guide(this.index, this.run, this.mode)
          this.run = this.demo.run
          this.rebuild()
          this.show('demo')
        }
        break
      case 'hold':
        if (this.demo) {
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
        this.start(resume(this.profile))
        break
      }
      case 'next': {
        const target = next(this.index)
        if (target === undefined) this.action('levels')
        else this.start(target)
        break
      }
      case 'retry':
        this.start(this.index)
        break
      case 'pause':
        if (this.run?.status === 'playing') this.show('pause')
        break
      case 'resume':
        this.show('play')
        break
      case 'sound':
        this.profile.muted = !this.profile.muted
        this.sound.mute = this.profile.muted
        this.audio.musicFor(
          this.mode === 'play' || (this.mode === 'demo' && !this.demo?.paused),
          this.run?.level.mode,
        )
        this.audio.cue('menu')
        this.save()
        this.refreshTools()
        break
      case 'full': {
        const task = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        void task.catch(() => this.refreshTools())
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
    this.events.once('shutdown', () => {
      listener.abort()
      this.clearance.clear()
    })
    ui.addEventListener(
      'click',
      (e) => {
        const button = (e.target as Element).closest<HTMLButtonElement>('button[data-action]')
        if (button && !button.disabled) {
          button.blur()
          const action = button.dataset.action!
          this.action(action === 'home' && this.mode === 'honors' ? this.fromHonors : action)
        }
      },
      options,
    )
    const choose = (e: Event) => {
      const mode = (e.target as Element).closest<HTMLElement>('[data-mode]')?.dataset.mode
      if (mode)
        document.getElementById('mode-hint')!.textContent = isMode(mode)
          ? info[mode].intro
          : '查看进度，解锁七种星光尾迹'
      const el = (e.target as Element).closest<HTMLElement>('[data-index]')
      if (el)
        document.getElementById('level-hint')!.textContent = levelHint(this.profile, Number(el.dataset.index))
    }
    ui.addEventListener('focusin', choose, options)
    ui.addEventListener('pointerover', choose, options)
    ui.addEventListener(
      'pointerdown',
      (e) => {
        const button = (e.target as Element).closest<HTMLElement>('[data-pad]')
        if (!button || this.mode !== 'play') return
        e.preventDefault()
        button.setPointerCapture(e.pointerId)
        this.ready = false
        this.pad.press('touch-' + e.pointerId, button.dataset.pad as Button)
      },
      options,
    )
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      ui.addEventListener(name, (e) => this.pad.release('touch-' + e.pointerId), options)
    }
    window.addEventListener('keydown', (e) => this.keydown(e), options)
    window.addEventListener('keyup', (e) => this.pad.release(e.code), options)
    window.addEventListener(
      'resize',
      () => {
        this.dirtySize = true
      },
      options,
    )
    document.addEventListener('fullscreenchange', () => this.refreshTools(), options)
    const interrupt = () => {
      this.pad.clear()
      if (this.demo) this.stopDemo()
      else if (this.mode === 'play' && this.run?.status === 'playing') this.show('pause')
    }
    window.addEventListener('blur', interrupt, options)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) interrupt()
      },
      options,
    )
    ui.addEventListener('contextmenu', (e) => e.preventDefault(), options)
  }

  private keydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = e.code
    const move = bindings[key]
    if (e.target instanceof HTMLButtonElement && (key === 'Enter' || key === 'Space')) return
    if (key === 'Escape' || key === 'KeyP') {
      if (e.repeat) return
      if (this.demo) this.stopDemo()
      else if (this.mode === 'play') this.action('pause')
      else if (this.mode === 'pause') this.action('resume')
      else if (this.mode === 'levels') this.action('modes')
      else if (this.mode === 'honors') this.action(this.fromHonors)
      else if (this.mode !== 'finished' && this.mode !== 'lost') this.action('home')
    } else if (this.mode === 'play' && move) {
      e.preventDefault()
      if (!e.repeat) {
        this.ready = false
        this.pad.press(key, move)
      }
    } else if (key === 'KeyR' && !e.repeat && ['pause', 'lost', 'play', 'finished'].includes(this.mode))
      this.action('retry')
    else if (key === 'KeyM' && !e.repeat) this.action('sound')
    else if ((key === 'Enter' || key === 'Space') && !e.repeat) {
      e.preventDefault()
      switch (this.mode) {
        case 'home':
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
          this.action('retry')
          break
        case 'pause':
          this.action('resume')
          break
        case 'finished':
          this.action(next(this.index) !== undefined ? 'next' : 'levels')
          break
        case 'levels':
          this.start(resume(this.profile, levels[this.index].mode))
          break
      }
    } else if (key.startsWith('Arrow') && this.mode !== 'play') {
      e.preventDefault()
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
      const first =
        this.mode === 'levels'
          ? Math.max(
              0,
              items.findIndex((b) => b.classList.contains('current')),
            )
          : this.mode === 'modes'
            ? modes.indexOf(this.profile.active)
            : 0
      items[current < 0 ? first : (current + step + items.length) % items.length]?.focus()
    }
  }

  private paintHud() {
    const r = this.run!
    const camera = this.cameras.main
    this.clearance.update(r.x - camera.scrollX, r.y - camera.scrollY)
    const text = (id: string, value: string) => {
      const node = document.getElementById(id)!
      if (node.textContent !== value) node.textContent = value
    }
    text('fruit-count', String(r.collected.size))
    const remaining = r.limit ? Math.ceil(Math.max(0, r.limit - r.elapsed)) : r.elapsed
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
      return
    }
    const tip = ui.querySelector<HTMLElement>('.tip')!
    const content = this.ready
      ? this.tip + '<span class="launch">移动或跳跃开始</span>'
      : r.elapsed < this.tipUntil
        ? this.tip
        : ''
    if (tip.innerHTML !== content) tip.innerHTML = content
  }

  update(_time: number, delta: number) {
    if (this.dirtySize) {
      this.dirtySize = false
      this.rebuild()
    }
    if (this.mode === 'pause' || this.demo?.paused) return
    const dt = Math.min(0.066, delta / 1000)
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
    this.accrued += dt * (this.demo?.speed ?? 1)
    while (this.accrued >= STEP) {
      if (this.demo) this.demo.advance()
      else r.tick(this.pad.sample())
      this.accrued -= STEP
    }
    for (const e of r.events) {
      this.audio.cue(e.type)
      this.stage.effect(e)
      if (this.demo) continue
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
    this.sky(this.ambient, this.stage.update(r, dt * (this.demo?.speed ?? 1)))
    this.paintHud()
    if (this.demo) {
      if (this.demo.done) this.endDelay += dt
      if (this.endDelay > 1.1) this.stopDemo()
      return
    }
    if (r.status === 'lost') this.show('lost')
    if (r.status === 'finished') {
      this.endDelay += dt
      if (this.endDelay > 0.87) this.show('finished')
    }
  }
}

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
  fps: { target: 60 },
})
