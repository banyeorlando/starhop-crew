import { portable } from './art/resources.ts'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}

const messages = {
  online: '联网游玩 · 当前环境未启用离线缓存',
  portable: '离线单文件 · 安装请打开网页版',
  saving: '正在准备离线资源，请保持联网',
  ready: '离线已就绪',
  checking: '正在检查更新',
  current: '已是最新版 · 可离线游玩',
  retry: '更新未完成，仍可玩当前版本',
  update: '新版已下载，可在首页更新',
  failed: '离线缓存未完成，仍可联网游玩',
}
let status: keyof typeof messages = portable ? 'portable' : 'online'
let prompt: InstallPrompt | undefined
let installed = false
let registration: ServiceWorkerRegistration | undefined
let progress = ''
let checking = false

export function installation() {
  const how = installed
    ? '<p>已添加到主屏幕</p>'
    : prompt
      ? '<button data-action="install-app">安装到桌面</button>'
      : '<p>iPhone 用 Safari 分享 → 添加到主屏幕。安卓用浏览器菜单 → 安装应用。</p>'
  const action =
    status === 'failed' || status === 'retry'
      ? '<button data-action="install-retry">重试</button>'
      : status === 'update'
        ? '<button data-action="install-update">更新并刷新</button>'
        : status === 'ready' || status === 'current'
          ? '<button data-action="install-check">检查更新</button>'
          : ''
  return `<div class="cache-row"><strong class="offline-${status}">${messages[status]}${status === 'saving' ? progress : ''}</strong>${action}</div>${how}`
}

function refresh(next = status) {
  status = next
  const node = document.getElementById('installation')
  if (node) node.innerHTML = installation()
  document.documentElement.toggleAttribute('data-update', status === 'update')
}

function watch(reg: ServiceWorkerRegistration, manual = false) {
  const worker = reg.installing ?? reg.waiting ?? reg.active
  const inspect = () => {
    if (reg.waiting && navigator.serviceWorker.controller) refresh('update')
    else if (worker?.state === 'redundant') refresh(reg.active ? 'retry' : 'failed')
    else if (reg.installing) refresh('saving')
    else if (reg.active?.state === 'activated') refresh(manual ? 'current' : 'ready')
    else refresh('saving')
  }
  inspect()
  worker?.addEventListener('statechange', inspect)
}

async function cacheGame(manual = false) {
  if (checking) {
    if (manual && status === 'ready') refresh('checking')
    return
  }
  checking = true
  progress = ''
  const service = navigator.serviceWorker
  try {
    // Read the existing registration first. A slow network update should not
    // hide a complete offline copy or block the main menu.
    const existing = await service.getRegistration('./')
    const own = existing?.scope === new URL('./', location.href).href && !!existing.active
    const reg = own ? existing : await service.register('./sw.js', { scope: './', updateViaCache: 'none' })
    if (registration !== reg) {
      registration = reg
      reg.addEventListener('updatefound', () => watch(reg))
    }
    watch(reg)
    if (own && !reg.waiting && !reg.installing && (manual || navigator.onLine)) {
      if (manual) refresh('checking')
      await reg.update()
      watch(reg, manual)
    }
  } catch {
    if (registration?.active) refresh(manual ? 'retry' : 'ready')
    else refresh('failed')
  } finally {
    checking = false
  }
}

export function prepareInstall() {
  if (portable || !import.meta.env.PROD) return
  installed =
    matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event as InstallPrompt
    refresh()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    prompt = undefined
    refresh()
  })
  if (!window.isSecureContext || !('serviceWorker' in navigator)) return
  // Let Phaser finish fetching its initial assets before filling the cache.
  refresh('saving')
  navigator.serviceWorker.addEventListener('message', (event) => {
    const m = event.data
    if (
      m?.type !== 'starhop-cache' ||
      !Number.isSafeInteger(m.done) ||
      !Number.isSafeInteger(m.total) ||
      m.total < 1 ||
      m.done < 0 ||
      m.done > m.total
    )
      return
    if (event.source !== registration?.installing) return
    progress = ' ' + m.done + '/' + m.total
    refresh('saving')
  })
  window.addEventListener('online', () => {
    if (status === 'failed' || status === 'retry') void cacheGame()
  })
  return () => void cacheGame()
}

export function installAction(name: string) {
  if (name === 'install-app' && prompt) {
    const event = prompt
    prompt = undefined
    void event.prompt().catch(() => refresh())
    refresh()
  }
  if (name === 'install-retry' || name === 'install-check') void cacheGame(true)
  if (name === 'install-update' && registration?.waiting) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    registration.waiting.postMessage('activate')
  }
}
