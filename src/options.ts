import { PadEditor } from './ui/pad-editor.ts'
import { exportArchive, MAX_ARCHIVE_BYTES, planArchive, type ArchivePlan } from './game/archive.ts'
import {
  phoneSwitches,
  zoomLevels,
  frameRates,
  movements,
  type PhoneSwitch,
  actions,
  defaults,
  isScenery,
  saveSettings,
  remap,
  type Action,
  type Settings,
} from './game/devices.ts'
import { availableTab, focusNeighbor, optionBody, optionsView, type TabName } from './ui/options.ts'
import { installAction } from './install.ts'

interface Config {
  ui: HTMLElement
  settings: Settings
  paused?: boolean
  scheme?: 'classic' | 'voyage' | 'trial' | 'fight'
  store?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  stats?: () => string
  apply: () => void
  restored: () => void
  exit: () => void
}

export class OptionsMenu {
  private readonly ctx: Config
  private page: TabName = 'keys'
  private readonly scroll = new Map<string, number>()
  private listening?: Action
  private editor?: PadEditor
  private notice = ''
  private pending?: ArchivePlan
  private operation = 0
  constructor(ctx: Config, page: TabName = 'keys') {
    this.ctx = ctx
    this.page = availableTab(page, ctx.paused) ? page : 'phone'
    this.render()
  }

  private save() {
    const { apply, settings, store } = this.ctx
    apply()
    if (!saveSettings(settings, store)) this.notice = '当前浏览器只保留本次设置'
  }

  private render(focus?: string) {
    const { settings, ui } = this.ctx
    const args = [settings, this.page, this.listening, this.notice, !!this.pending?.changed] as const
    let body = ui.querySelector<HTMLElement>('.option-body')
    if (!body) {
      ui.innerHTML = optionsView(...args, this.ctx.paused)
      body = ui.querySelector<HTMLElement>('.option-body')
    } else {
      this.scroll.set(body.dataset.page!, body.scrollTop)
      for (const button of ui.querySelectorAll('.option-tabs button'))
        button.setAttribute('aria-pressed', String(button.getAttribute('data-action') === 'option-' + this.page))
      body.dataset.page = this.page
      body.innerHTML = optionBody(...args)
    }
    if (body) body.scrollTop = this.scroll.get(this.page) ?? 0
    const health = ui.querySelector<HTMLElement>('.frame-health')
    if (health) health.textContent = this.ctx.stats?.() || '进入关卡后记录帧率与卡顿'
    if (focus) {
      const button = ui.querySelector<HTMLButtonElement>('[data-action="' + focus + '"]')
      const target = button?.closest('.setting-picker')?.querySelector('button') ?? button
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    }
  }

  private togglePicker(name: string) {
    const { ui } = this.ctx
    const button = ui.querySelector<HTMLButtonElement>('[data-action="' + name + '"]')
    if (!button) return
    const open = button.getAttribute('aria-expanded') !== 'true'
    for (const row of ui.querySelectorAll<HTMLButtonElement>('.setting-picker > button')) {
      const expanded = open && row === button
      row.setAttribute('aria-expanded', String(expanded))
      const choices = row.nextElementSibling as HTMLElement
      choices.hidden = !expanded
    }
    button.focus({ preventScroll: true })
    button.parentElement?.scrollIntoView({ block: 'nearest' })
  }

  resize() {
    this.editor?.resize()
  }
  interrupt() {
    this.editor?.cancelDrag()
  }

  key(e: KeyboardEvent) {
    if (this.editor) {
      if (e.code === 'Escape' && !e.repeat) this.action('pad-cancel')
      else this.editor.key(e)
      return
    }
    if (e.repeat && this.listening) return
    if (this.listening) {
      e.preventDefault()
      if (e.code === 'Escape') {
        this.listening = undefined
        this.notice = ''
      } else if (remap(this.ctx.settings, this.listening, e.code)) {
        this.listening = undefined
        this.notice = ''
        this.save()
      } else this.notice = '可用 A–Z 和数字。M、P、R、T 为固定按键。'
      this.render()
      return
    }
    if (e.code === 'Escape') {
      const open = this.ctx.ui.querySelector<HTMLButtonElement>('.setting-picker [aria-expanded="true"]')
      if (open) this.togglePicker(open.dataset.action!)
      else this.action('home')
    } else if (e.code.startsWith('Arrow') && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      focusNeighbor(this.ctx.ui, e.code)
    }
  }

  slider(el: HTMLInputElement) {
    if (el.id !== 'music' && el.id !== 'effects') return
    this.ctx.settings[el.id] = el.valueAsNumber
    const out = el.nextElementSibling
    if (out) out.textContent = el.value + '%'
    this.save()
  }

  async load(file: File) {
    const token = ++this.operation
    this.pending = undefined
    this.notice = '正在核对进度与录像…'
    this.render()
    try {
      const db = this.ctx.store
      if (!db) throw new Error('请允许浏览器存储后再导入')
      if (file.size > MAX_ARCHIVE_BYTES) throw new Error('存档大小上限为 4 MiB')
      const data = await file.text()
      if (token !== this.operation) return
      const plan = planArchive(data, db)
      this.pending = plan
      this.notice = plan.changed ? plan.summary : '本机进度已包含这份存档'
    } catch (e) {
      this.notice = e instanceof Error ? e.message : '读取存档失败'
    }
    if (token === this.operation) this.render()
  }

  action(name: string) {
    const { store, settings, ui } = this.ctx
    this.operation++
    if (this.editor) {
      if (name === 'pad-reset') return this.editor.reset()
      if (name === 'pad-save') {
        this.editor.save()
        this.notice = settings.touch === 'off' ? '布局已保存，触屏按键当前隐藏' : '按键布局已保存'
        this.save()
      } else if (name !== 'pad-cancel' && name !== 'home') return
      this.editor.destroy()
      this.editor = undefined
      this.render('arrange-pad')
      return
    }
    if (name === 'home') return this.ctx.exit()
    this.notice = ''
    this.listening = undefined
    if (name !== 'merge') this.pending = undefined
    if (name.startsWith('option-')) {
      const item = name.slice(7)
      if (!availableTab(item, this.ctx.paused)) return
      this.page = item
    } else if (name.startsWith('choose-')) {
      return this.togglePicker(name)
    } else if (name === 'arrange-pad') {
      this.scroll.set(this.page, ui.querySelector('.option-body')?.scrollTop ?? 0)
      this.editor = new PadEditor(ui, settings, this.ctx.scheme)
      return
    } else if (name.startsWith('movement-')) {
      const move = name.slice(9)
      if (Object.hasOwn(movements, move)) {
        settings.movement = move as keyof typeof movements
        this.save()
      }
    } else if (Object.hasOwn(phoneSwitches, name)) {
      const key = name as PhoneSwitch
      settings[key] = !settings[key]
      if (key === 'haptics' && settings.haptics && !navigator.vibrate)
        this.notice = '当前浏览器不支持按键振动，偏好已保留'
      if (key === 'awake' && settings.awake && !navigator.wakeLock)
        this.notice = '当前浏览器不支持常亮，偏好已保留'
      this.save()
    } else if (name.startsWith('zoom-')) {
      const zoom = zoomLevels.find((x) => 'zoom-' + x === name)
      if (zoom !== undefined) {
        settings.zoom = zoom
        this.save()
      }
    } else if (name.startsWith('fps-')) {
      const fps = frameRates.find((x) => 'fps-' + x === name)
      if (fps !== undefined) {
        settings.fps = fps
        this.save()
      }
    } else if (name === 'large' || name === 'southpaw' || name === 'showFps' || name === 'largeType') {
      settings[name] = !settings[name]
      this.save()
    } else if (name === 'touch-auto' || name === 'touch-on' || name === 'touch-off') {
      settings.touch = name === 'touch-on' ? 'on' : name === 'touch-off' ? 'off' : 'auto'
      this.save()
    } else if (name.startsWith('install-')) {
      return installAction(name)
    } else if (name.startsWith('bind-')) {
      this.listening = actions.find((a) => a === name.slice(5))
    } else if (name === 'restore-keys') {
      settings.keys = { ...defaults }
      this.save()
    } else if (name.startsWith('scenery-')) {
      const choice = name.slice(8)
      if (isScenery(choice)) {
        settings.scenery = choice
        this.save()
      }
    } else if (name === 'shake') {
      settings.shake = !settings.shake
      this.save()
    } else if (name === 'load-file') {
      this.render()
      ui.querySelector<HTMLInputElement>('#progress-file')!.click()
      return
    } else if (name === 'save-file' || name === 'merge') {
      try {
        if (!store) throw new Error('浏览器存储不可用')
        if (name === 'save-file') {
          const data = exportArchive(store)
          const link = document.createElement('a')
          const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
          link.download = 'STARHOP-CREW-' + new Date().toISOString().slice(0, 10) + '.json'
          link.href = url
          link.click()
          setTimeout(() => URL.revokeObjectURL(url), 30000)
          this.notice = '已生成本机进度备份'
        } else if (this.pending?.changed) {
          this.pending.commit()
          this.ctx.restored()
          this.notice = '已合并进度，返回首页即可继续'
        }
      } catch (e) {
        this.notice = e instanceof Error ? e.message : '存档操作失败'
      }
      this.pending = undefined
    }
    this.render(this.listening ? undefined : name)
  }
}
