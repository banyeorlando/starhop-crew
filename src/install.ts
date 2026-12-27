import { portable } from './art/resources.ts'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}

const messages = {
  online: '联网游玩 · 当前环境未启用离线缓存',
  portable: '离线单文件 · 安装请打开网页版',
  saving: '正在准备离线资源，请保持联网',
  ready: '离线已就绪',
  update: '新版已下载，可在首页更新',
  failed: '离线缓存未完成，仍可联网游玩',
}
let status: keyof typeof messages = portable ? 'portable' : 'online'
let prompt: InstallPrompt | undefined
let installed = false
let registration: ServiceWorkerRegistration | undefined

export function installation() {
  const how = installed
    ? '<p>已添加到主屏幕</p>'
    : prompt
      ? '<button data-action="install-app">安装到桌面</button>'
      : '<p>iPhone 用 Safari 分享 → 添加到主屏幕。安卓用浏览器菜单 → 安装应用。</p>'
  const action =
    status === 'failed'
      ? '<button data-action="install-retry">重试离线缓存</button>'
      : status === 'update'
        ? '<button data-action="install-update">更新并刷新</button>'
        : ''
  return `<strong class="offline-${status}">${messages[status]}</strong>${action}${how}`
}

function refresh(next = status) {
  status = next
  const node = document.getElementById('installation')
  if (node) node.innerHTML = installation()
  document.documentElement.toggleAttribute('data-update', status === 'update')
}

function watch(reg: ServiceWorkerRegistration) {
  const worker = reg.installing ?? reg.waiting
  const inspect = () => {
    if (reg.waiting && navigator.serviceWorker.controller) refresh('update')
    else if (reg.active?.state === 'activated') refresh('ready')
    else if (worker?.state === 'redundant') refresh('failed')
    else refresh('saving')
  }
  inspect()
  worker?.addEventListener('statechange', inspect)
}

async function cacheGame() {
  refresh('saving')
  try {
    // The scope is the game directory, including when hosted on project Pages.
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    if (registration !== reg) {
      registration = reg
      reg.addEventListener('updatefound', () => watch(reg))
    }
    watch(reg)
  } catch {
    refresh('failed')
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
  window.addEventListener('online', () => {
    if (status === 'failed') void cacheGame()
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
  if (name === 'install-retry' && status === 'failed') void cacheGame()
  if (name === 'install-update' && registration?.waiting) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    registration.waiting.postMessage('activate')
  }
}
