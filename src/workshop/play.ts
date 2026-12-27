import Phaser from 'phaser'
import { preloadAssets, prepareAssets } from '../art/assets.ts'
import { landscape } from '../art/landscape.ts'
import { Stage } from '../art/stage.ts'
import { AudioBus } from '../game/audio.ts'
import { bindings, ControlsPad, type Button } from '../game/controls.ts'
import { clock } from '../game/profile.ts'
import { FixedClock, frameSeconds, gameFps } from '../game/timing.ts'
import { PerformanceDisplay } from '../ui/performance.ts'
import { mission } from '../ui/screens.ts'
import { bindTouch, playfield, sizeTouch, touching } from '../ui/touch.ts'
import { LAYOUT_KEY, readSettings } from '../game/devices.ts'
import { drawZones, type Incident } from './overlay.ts'
import { type Project } from './project.ts'
import { Session } from './session.ts'
import { button, escape, mark, previewControls } from './ui.ts'

let zone: HTMLElement
let host: HTMLElement
let ui: HTMLElement
const pad = new ControlsPad()
const performanceDisplay = new PerformanceDisplay()
let prefs = readSettings(null)
let engine: Phaser.Game | undefined
let scene: Preview | undefined
let session: Session | undefined
let latest: Project
let onBest: (p: Project) => void
let muted = true
let sensors = false
let exitPreview: (incidents: Incident[], enabled: boolean) => void

class Preview extends Phaser.Scene {
  private stage?: Stage
  private missingArt!: Set<string>
  private sky?: ReturnType<typeof landscape>
  private bus!: AudioBus
  private current?: Session
  private readonly simulation = new FixedClock()
  private lastSize = ''
  private held = false

  preload() {
    this.load.on('progress', (value: number) => {
      const bar = ui.querySelector('progress')
      if (bar) bar.value = value
    })
    this.missingArt = preloadAssets(this)
  }
  create() {
    if (this.missingArt.size) {
      this.game.destroy(true)
      engine = undefined
      if (session)
        ui.innerHTML = `<div class="result"><section>图片加载中断，请联网后再试。${button('run-back', '返回编辑')}</section></div>`
      return
    }
    prepareAssets(this)
    resizeControls()
    this.bus = new AudioBus(this, muted)
    scene = this
    if (session) this.begin(session)
    else this.stop()
  }
  private layout() {
    const s = this.current!
    this.lastSize = host.clientWidth + '/' + host.clientHeight
    const { level } = s.run
    const view = playfield(level, Math.max(240, host.clientWidth), Math.max(128, host.clientHeight))
    this.tweens.killAll()
    for (const child of [...this.children.list]) child.destroy()
    this.scale.resize(view.width, view.height)
    this.cameras.main.setViewport(0, 0, view.width, view.height).setScroll(0, 0).setRoundPixels(true)
    this.sky = landscape(this, level.theme, view)
    this.stage = new Stage(this, s.run, view, 'frog')
    this.sky(s.run.elapsed, this.cameras.main.scrollX)
  }
  private status() {
    const s = this.current!
    const run = s.run
    const text = (selector: string, value: string) => {
      const node = ui.querySelector(selector)
      if (node && node.textContent !== value) node.textContent = value
    }
    text('#run-hp', '♥'.repeat(run.hearts) + '♡'.repeat(run.maxHearts - run.hearts))
    text('#run-fruit', run.collected.size + ' / ' + run.level.fruitSpots.length)
    text('#run-clock', clock(run.elapsed, true))
    text(
      '#run-objective',
      run.level.mode === 'boss' && !run.level.rules && !run.exitOpen
        ? '敌人剩余生命 ' + run.enemies.reduce((t, e) => t + e.hp, 0)
        : mission(run)[0] || '抵达奖杯',
    )
    const hint = ui.querySelector<HTMLElement>('#run-tip')!
    hint.hidden = !s.ready
  }
  begin(s: Session) {
    this.current = s
    this.held = false
    this.simulation.clear()
    this.layout()
    this.refresh()
  }
  refresh() {
    const s = this.current
    if (!s) return
    const { run } = s
    this.sound.mute = muted
    this.bus.musicFor(!s.done && !s.paused && !s.ready, run.level.mode)
    this.anims.globalTimeScale = s.speed
    this.tweens.timeScale = s.speed
    if (s.paused) {
      this.anims.pauseAll()
      this.tweens.pauseAll()
    } else {
      this.anims.resumeAll()
      this.tweens.resumeAll()
    }
    const controls = s.replay ? button('run-speed', s.speed + '×') : ''
    const tip = touching() ? '滑动换向 · 连按 ↑ 二段跳 · ↓ 下穿' : '移动或跳跃开始 · 空格二段跳 · S 下穿'
    ui.innerHTML = `<canvas id="play-zones" aria-hidden="true" ${sensors ? '' : 'hidden'}></canvas><header>
      <div class="play-status"><b>${s.replay ? '录像' : '试玩'}</b><span id="run-hp"></span><span id="run-fruit"></span><span id="run-objective"></span><time id="run-clock"></time></div>
      <div class="group">${controls}${button('run-sensors', '', 'reticle', 'quiet', '判定辅助 · B')}${button('run-sound', '', muted ? 'muted' : 'sound', 'quiet', muted ? '开启声音' : '静音')}
      ${button('run-pause', '', s.paused ? 'play' : 'pause', 'quiet', s.paused ? '继续 · P' : '暂停 · P', s.done)}
      ${button('run-retry', '', 'restart', 'quiet', '重试 · R')}${button('run-back', '返回编辑', 'back', '', '返回编辑 · Esc')}</div>
      </header>
      <div id="run-tip"><strong>${escape(run.level.name)}</strong>${run.level.tip ? ' · ' + escape(run.level.tip) : ''}<p>${tip}</p></div>
      ${previewControls(s.replay, s.paused)}
      ${s.paused ? `<div class="result"><section><h2>已暂停</h2>${button('run-pause', '继续', 'play', 'primary')}${button('run-back', '返回编辑')}</section></div>` : ''}`
    ui.querySelector('[data-act=run-sensors]')!.setAttribute('aria-pressed', String(sensors))
    this.status()
    this.overlay()
    if (s.paused) this.focusResult()
  }
  private overlay() {
    if (!sensors || !this.current) return
    const layer = ui.querySelector<HTMLCanvasElement>('#play-zones')!
    const camera = this.cameras.main
    if (layer.width !== camera.width || layer.height !== camera.height) {
      layer.width = camera.width
      layer.height = camera.height
    }
    const ctx = layer.getContext('2d')!
    ctx.clearRect(0, 0, layer.width, layer.height)
    ctx.save()
    ctx.translate(-camera.scrollX, -camera.scrollY)
    drawZones(ctx, this.current.run, 1.35)
    ctx.restore()
  }
  private focusResult() {
    ui.querySelector('header .group')?.remove()
    ui.querySelector('.touch')?.remove()
    ui.querySelector<HTMLButtonElement>('.result button.primary')?.focus({ preventScroll: true })
  }
  stop() {
    this.bus.musicFor(false)
    this.current = undefined
    this.game.loop.sleep()
  }
  update(time: number, delta: number) {
    const s = this.current
    performanceDisplay.frame(time, !s || this.held || s.paused || document.hidden)
    if (this.registry.get('powerSave') !== performanceDisplay.reduced)
      this.registry.set('powerSave', performanceDisplay.reduced)
    if (!s || this.held || s.paused || !this.stage || !this.sky) return
    if (host.clientWidth + '/' + host.clientHeight !== this.lastSize) this.layout()
    const dt = frameSeconds(delta) * s.speed
    const wasReady = s.ready
    const steps = this.simulation.advance(dt)
    for (let i = 0; i < steps && !s.done; i++) {
      this.simulation.capture(s.run)
      s.tick(pad.sample())
    }
    const r = s.run
    if (wasReady && !s.ready) this.bus.musicFor(true, r.level.mode)
    for (const event of r.events) {
      this.stage.effect(event)
      this.bus.cue(event.type)
    }
    r.events.length = 0
    this.sky(r.elapsed, this.stage.update(r, dt, this.simulation.position(r)))
    this.overlay()
    this.status()
    if (!s.done) return
    this.held = true
    this.bus.musicFor(false)
    const best = s.best()
    if (best) {
      latest = best
      onBest(best)
    }
    const passed = r.status === 'finished'
    const title = passed ? (s.replay ? '回放完成' : '验证通关') : '再试一次'
    const details = passed
      ? best
        ? '已保存最佳录像'
        : s.replay
          ? '与通关记录一致'
          : s.project.tape
            ? '保留已有最佳录像'
            : '本局超出录像时长'
      : '编辑可调整布局，或从头挑战'
    ui.insertAdjacentHTML(
      'beforeend',
      `<div class="result"><section><h2>${title}</h2>
      ${passed ? `<div class="stars">${mark('star').repeat(r.stars)}</div>` : ''}
      <p>${clock(r.elapsed, true)}　·　${details}</p>
      <div class="group">${button('run-retry', s.replay ? '再看一次' : '重试', 'restart')}${button('run-back', '返回编辑', 'back', 'primary')}</div>
    </section></div>`,
    )
    this.focusResult()
  }
}

function action(name: string) {
  const s = session
  if (!s) return
  if (name === 'run-back' || name === 'run-retry' || name === 'run-pause') pad.clear()
  if (name === 'run-back') {
    scene?.stop()
    exitPreview(s.incidents, sensors)
    session = undefined
    ui.replaceChildren()
    zone.hidden = true
    for (const el of document.querySelectorAll<HTMLElement>('#columns,#top,footer')) el.inert = false
    document.getElementById('scene')?.focus({ preventScroll: true })
    return
  }
  if (!scene) return
  if (name === 'run-retry') {
    session = new Session(latest, s.replay)
    scene.begin(session)
  } else if (!s.done) {
    if (name === 'run-pause') s.paused = !s.paused
    else if (name === 'run-sound') muted = !muted
    else if (name === 'run-sensors') sensors = !sensors
    else if (name === 'run-speed') s.changeSpeed()
    else return
    scene.refresh()
  }
}

function resizeControls() {
  let settings = null
  try {
    settings = localStorage.getItem(LAYOUT_KEY)
  } catch {
    // Playtesting also works without local storage.
  }
  prefs = readSettings(settings)
  sizeTouch(prefs)
  if (engine) performanceDisplay.apply(engine.loop, prefs)
}

// Keep DOM access behind the first preview, even in a single-file IIFE.
function bindPreview() {
  if (zone) return
  zone = document.getElementById('test-zone')!
  host = document.getElementById('play-field')!
  ui = document.getElementById('play-ui')!
  ui.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest('button')
    if (btn?.dataset.act) action(btn.dataset.act)
  })
  const fingers = bindTouch(
    ui,
    undefined,
    (key, down) => {
      const id = 'touch-' + key
      if (!down) pad.release(id)
      else if (session && !session.paused && !session.done) pad.press(id, key as Button)
    },
    () => prefs,
  )
  window.addEventListener('resize', resizeControls)
  matchMedia('(orientation: landscape)').addEventListener('change', () => {
    if (touching()) suspend()
  })
  window.addEventListener('keydown', (e) => {
    if (!session || e.metaKey || e.altKey || e.ctrlKey) return
    const code = e.code
    if (
      (code === 'Enter' || code === 'Space') &&
      e.target instanceof HTMLButtonElement &&
      e.target.closest('.result')
    )
      return
    const key = bindings[code]
    if (key || code === 'Escape' || code === 'KeyP' || code === 'KeyR' || code === 'KeyM' || code === 'Enter')
      e.preventDefault()
    if (e.repeat) return
    if (code === 'Escape') action('run-back')
    else if (code === 'KeyP' || (session.replay && code === 'Space')) action('run-pause')
    else if (code === 'KeyR') action('run-retry')
    else if (code === 'KeyM') action('run-sound')
    else if (code === 'KeyB') action('run-sensors')
    else if (code === 'Enter' && (session.done || session.paused))
      action(session.paused ? 'run-pause' : 'run-back')
    else if (key && !session.paused && !session.done) pad.press(code, key)
  })
  window.addEventListener('keyup', (e) => pad.release(e.code))
  function suspend() {
    fingers.clear()
    pad.clear()
    if (session && !session.paused && !session.ready && !session.done) action('run-pause')
  }
  window.addEventListener('blur', suspend)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend()
  })
}

export function preview(
  project: Project,
  replay: boolean,
  save: (p: Project) => void,
  enabled: boolean,
  onExit: typeof exitPreview,
) {
  bindPreview()
  resizeControls()
  sensors = enabled
  exitPreview = onExit
  session = new Session(project, replay)
  latest = project
  onBest = save
  pad.clear()
  zone.hidden = false
  for (const el of document.querySelectorAll<HTMLElement>('#columns,#top,footer')) el.inert = true
  if (scene && engine) {
    engine.loop.wake()
    scene.begin(session)
    return
  }
  ui.innerHTML = `<div class="result"><section>载入场景<progress max="1" value="0"></progress>${button('run-back', '返回编辑')}</section></div>`
  if (!engine)
    engine = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'play-field',
      width: 480,
      height: 270,
      scene: [Preview],
      fps: gameFps,
      scale: { mode: Phaser.Scale.NONE },
      input: { mouse: false, touch: false, keyboard: false },
      pixelArt: true,
      roundPixels: true,
      banner: false,
      backgroundColor: '#132445',
    })
}
