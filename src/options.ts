import { exportArchive, MAX_ARCHIVE_BYTES, planArchive, type ArchivePlan } from './game/archive.ts'
import { actions, defaults, isScenery, saveSettings, remap, type Action, type Settings } from './game/devices.ts'
import { focusNeighbor, optionsView, tabs, type TabName } from './ui/options.ts'
import { installAction } from './install.ts'

interface Config {
  ui: HTMLElement
  settings: Settings
  store?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  apply: () => void
  restored: () => void
  exit: () => void
}

export class OptionsMenu {
  private readonly ctx: Config
  private page: TabName = 'keys'
  private listening?: Action
  private notice = ''
  private pending?: ArchivePlan
  private operation = 0
  constructor(ctx: Config, page: TabName = 'keys') {
    this.ctx = ctx
    this.page = page
    this.render()
  }

  private save() {
    const { apply, settings, store } = this.ctx
    apply()
    if (!saveSettings(settings, store)) this.notice = '当前浏览器只保留本次设置'
  }

  private render(focus?: string) {
    const { settings, ui } = this.ctx
    ui.innerHTML = optionsView(settings, this.page, this.listening, this.notice, !!this.pending?.changed)
    if (focus) ui.querySelector<HTMLButtonElement>('[data-action="' + focus + '"]')?.focus()
  }

  key(e: KeyboardEvent) {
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
    if (e.code === 'Escape') this.action('home')
    else if (e.code.startsWith('Arrow') && !(e.target instanceof HTMLInputElement)) {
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
    if (name === 'home') return this.ctx.exit()
    this.notice = ''
    this.listening = undefined
    if (name !== 'merge') this.pending = undefined
    if (name.startsWith('option-')) {
      const item = name.slice(7)
      if (Object.hasOwn(tabs, item)) this.page = item as TabName
    } else if (name === 'large' || name === 'southpaw') {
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
