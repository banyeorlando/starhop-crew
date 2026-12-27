import { closeButton } from '../ui/dialog.ts'
import { type EnemyKind } from '../game/enemies.ts'
import { isMode, levels, chapter, chapters, type Mode } from '../game/levels.ts'
import { blank, type Kind, type Board } from './board.ts'
import { type Project, MAX_SIZE, classicProject, proof, readProject, writeProject, typeScript } from './project.ts'
import { verifiedRoute } from './route.ts'
import { History, starter, remove, duplicate, reorder, shift, mandatory, switchMode } from './edit.ts'
import { allowed, diagnose } from './check.ts'
import { Drafts, updateField } from './actions.ts'
import { CanvasDesk, type Tool } from './canvas.ts'
import {
  button,
  catalog,
  diagnostics,
  help,
  hotkeys,
  inspector,
  label,
  palette,
  shell,
  verification,
} from './ui.ts'
import './style.css'

const el = (id: string) => document.getElementById(id)!
const editor = el('editor')
editor.innerHTML = shell()
const sheet = el('sheet') as HTMLDialogElement
sheet.addEventListener('close', () => {
  if (!sheet.open) sheet.replaceChildren()
})
const upload = el('upload') as HTMLInputElement
const drafts = new Drafts()
const history = new History(drafts.read() ?? starter())
const board = () => history.current.board
let notice = 0
function message(text: string) {
  const node = el('toast')
  node.textContent = text
  node.hidden = false
  clearTimeout(notice)
  notice = window.setTimeout(() => (node.hidden = true), 3000)
}

let loading = false
const desk = new CanvasDesk({
  current: board,
  message,
  commit(next, selected) {
    const changed = history.commit(next)
    if (changed && selected >= 0 && mandatory(next.pieces[selected])) desk.tool = 'move'
    desk.selected = selected
    refresh(changed)
  },
})

function renderTools() {
  for (const btn of editor.querySelectorAll<HTMLButtonElement>('[data-brush]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.brush === desk.tool))
  }
  const states: Record<string, boolean> = {
    move: desk.tool === 'move',
    hand: desk.tool === 'hand' || desk.hand,
    erase: desk.tool === 'erase',
    grid: desk.grid,
    trace: desk.trace,
    sensors: desk.sensors,
  }
  for (const [key, value] of Object.entries(states))
    editor.querySelector('[data-act="' + key + '"]')?.setAttribute('aria-pressed', String(value))
  editor.querySelector<HTMLButtonElement>('[data-act="undo"]')!.disabled = !history.canUndo
  editor.querySelector<HTMLButtonElement>('[data-act="redo"]')!.disabled = !history.canRedo
  const kind = desk.tool
  el('hint').textContent =
    kind === 'move'
      ? '拖动物件移动 · 拖右边缘拉伸 · 空格拖动画布'
      : kind === 'erase'
        ? '点击或拖动擦除 · 起点和终点可移动'
        : kind === 'hand'
          ? '拖动画布 · 滚轮缩放 · F 查看全图'
          : label(board(), kind) + ' · 点击放置，拖动绘制 · 右键擦除 · Esc 退出画笔'
  desk.draw()
}

function renderDetails() {
  const panel = el('details')
  const old = panel.dataset.panel === String(desk.selected) ? panel.scrollTop : 0
  panel.dataset.panel = String(desk.selected)
  panel.innerHTML = inspector(board(), desk.selected)
  panel.scrollTop = old
  desk.icons()
}

function refresh(changed: boolean, reset = false, backup = false, retainForm = false) {
  if (changed) {
    desk.issues = diagnose(board())
    desk.incidents = []
    desk.result = desk.issues.some((i) => i.severity === 'error') ? undefined : proof(history.current)
    if (!desk.result) {
      desk.trace = false
      if (history.current.tape) {
        delete history.current.tape
        message('旧录像无法复现，布局已保留。请重新试玩。')
      }
    }
    const saved = drafts.write(history.current, backup)
    el('save').textContent = saved ? '已存入本机' : '仅本次有效'
    el('save').classList.toggle('warn', !saved)
    el('verify').innerHTML = verification(desk.issues, desk.result)
    el('toolbox').innerHTML = palette(board(), desk.enemy)
    document.title = board().name + ' · 关卡工坊 · STARHOP CREW'
  }
  if (!retainForm) renderDetails()
  if (reset) desk.reset()
  renderTools()
  desk.icons()
}

function choose(tool: Tool) {
  if (
    tool !== 'move' &&
    tool !== 'erase' &&
    tool !== 'hand' &&
    (!allowed(board().mode, tool) || (tool === 'enemy' && board().script))
  ) {
    message('当前模式中不可用')
    return
  }
  desk.cancel()
  desk.tool = tool
  renderTools()
}

function select(index: number, go = false) {
  choose('move')
  desk.selected = index
  renderDetails()
  if (go && board().pieces[index]) desk.center(board().pieces[index])
}

function replace(p: Project) {
  history.replace(p)
  desk.trace = false
  desk.selected = -1
  choose('move')
  const containedTape = !!p.tape
  refresh(true, true, true)
  if (!containedTape || p.tape) message('已打开 ' + board().name + ' · 可撤销返回')
}

function edit(fn: (b: Board) => void) {
  if (history.change(fn)) refresh(true)
}

function open(title: string, content: string, wide = false) {
  sheet.innerHTML = `<div class="modal-title"><h2 id="dialog-heading">${title}</h2>${closeButton('close', true)}</div>
   <div class="modal-body">${content}</div>`
  sheet.classList.toggle('catalog', wide)
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}

let shelf: { mode: Mode; page: number }
function templates(mode: Mode, page: number, focus?: string) {
  shelf = { mode, page }
  open(`经典关卡 · ${levels.length} 份模板`, catalog(mode, page), true)
  desk.icons()
  if (focus) sheet.querySelector<HTMLButtonElement>('[data-act="' + focus + '"]')?.focus({ preventScroll: true })
}
function newBoard() {
  const backup = drafts.read(true)
  open(
    '新建关卡',
    `<p>当前草稿会保留一份本机备份，也可以撤销返回。</p>
    <div class="choices">${button('new', '空白地面', 'add')}${button('starter', '青柠海角示例', 'star')}
      ${backup ? button('recover', '恢复上次替换前的草稿', 'undo') : ''}</div>`,
  )
}
function exports() {
  const passed = !desk.issues.some((i) => i.severity === 'error')
  const guide = desk.result?.stars === 3 && verifiedRoute(history.current)
  open(
    '导出关卡',
    `<p>JSON 可重新导入工坊。${desk.result ? '本次包含通过校验的实战录像。' : '草稿尚未验证通关。'}</p>
    <div class="choices">${button('json', '下载 JSON', 'load', 'primary')}
      ${button('clipboard', '复制 JSON', 'stack')}
      ${button('typescript', '下载 TypeScript', 'out', '', '下载 TypeScript', !passed)}</div>
    <p>${guide ? '原生三星示范已复现，导出时会附带 route。' : '15 Hz 示范需要真实三星录像，且压缩后仍能通关。'}</p>
    <p>${passed ? 'TypeScript 供开发时放入 src/game/，与当前版本的关卡模块一起使用。' : '请先修复检查项，再导出 TypeScript。'}</p>`,
  )
}
function download(suffix: 'ts' | 'json') {
  const data = suffix === 'ts' ? typeScript(history.current) : writeProject(history.current)
  const url = URL.createObjectURL(new Blob([data], { type: suffix === 'ts' ? 'text/plain' : 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = board().name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-') + '.' + suffix
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
}
async function importFile(file: File) {
  try {
    if (file.size > MAX_SIZE) throw new Error('文件不能超过 512 KB')
    replace(readProject(await file.text()))
  } catch (e) {
    message(e instanceof Error ? e.message : '草稿读取失败')
  }
}

async function start(replay: boolean) {
  if (desk.issues.some((i) => i.severity === 'error')) {
    open('需要修复', diagnostics(desk.issues))
    return
  }
  loading = true
  desk.cancel()
  editor.setAttribute('aria-busy', 'true')
  try {
    const { preview } = await import('./play.ts')
    preview(
      history.current,
      replay,
      (p) => {
        history.current = p
        refresh(true)
      },
      desk.sensors,
      (incidents, sensors) => {
        desk.sensors = sensors
        if (!replay) {
          desk.incidents = incidents
          el('verify').innerHTML = verification(desk.issues, desk.result, incidents)
          if (incidents.length) message('红叉为本局受伤点，在“受伤”或“检查”里逐个定位。')
        }
        renderTools()
      },
    )
  } catch (error) {
    message(error instanceof Error ? error.message : '场景加载失败')
  } finally {
    loading = false
    editor.removeAttribute('aria-busy')
  }
}

async function action(key: string) {
  if (loading || desk.busy) return
  if (key.startsWith('filter-')) {
    const mode = key.slice(7)
    if (isMode(mode)) templates(mode, shelf.page, key)
    return
  }
  if (key.startsWith('section-')) {
    const page = Number(key.slice(8))
    if (chapters[page]) templates(shelf.mode, page, key)
    return
  }
  if (key === 'clipboard') {
    const data = writeProject(history.current)
    try {
      await navigator.clipboard.writeText(data)
      sheet.close()
      message('已复制 JSON')
    } catch {
      open('手动复制 JSON', '<textarea id="json-copy" aria-label="复制 JSON" rows="8" readonly></textarea>')
      const field = el('json-copy') as HTMLTextAreaElement
      field.value = data
      field.select()
    }
    return
  }
  if (sheet.open) sheet.close()
  if (key.startsWith('incident-')) {
    const point = desk.incidents[Number(key.slice(9))]
    if (point) {
      select(-1)
      desk.jumpTo({ x: point.x, y: Math.min(240, point.y) })
    }
    return
  }
  if (key.startsWith('load-')) return replace(classicProject(Number(key.slice(5))))
  if (key.startsWith('theme-'))
    return edit((b) => {
      b.theme = Number(key.slice(6))
    })
  if (key.startsWith('goto-')) return select(Number(key.slice(5)), true)
  const i = desk.selected
  switch (key) {
    case 'move':
    case 'erase':
    case 'hand':
      choose(key)
      break
    case 'blank':
      newBoard()
      break
    case 'new':
      replace({ board: blank() })
      break
    case 'starter':
      replace(starter())
      break
    case 'recover': {
      const saved = drafts.read(true)
      if (saved) replace(saved)
      break
    }
    case 'catalog': {
      const selected = levels.findIndex((l) => l.mode === board().mode && l.name === board().name)
      templates(board().mode, selected < 0 ? 0 : chapter(selected))
      break
    }
    case 'help':
      open('工坊操作', help())
      break
    case 'import':
      upload.click()
      break
    case 'export':
      exports()
      break
    case 'json':
      download('json')
      break
    case 'typescript':
      download('ts')
      break
    case 'play':
      await start(false)
      break
    case 'watch':
      if (desk.result) await start(true)
      break
    case 'check':
      open('关卡检查', diagnostics(desk.issues, desk.incidents))
      break
    case 'undo':
    case 'redo': {
      const old = board()
      if (history[key]()) {
        desk.selected = -1
        choose('move')
        refresh(true, old.mode !== board().mode || old.width !== board().width)
      }
      break
    }
    case 'inward':
      desk.zoom(1.25)
      break
    case 'outward':
      desk.zoom(0.8)
      break
    case 'fit':
    case 'reset':
      desk.reset(key === 'fit')
      break
    case 'sensors':
      desk.sensors = !desk.sensors
      if (desk.sensors) message('按脚底判断 · 青线为平台，黄线为终点，红色为危险区')
      renderTools()
      break
    case 'grid':
      desk.grid = !desk.grid
      renderTools()
      break
    case 'trace':
      if (desk.result) {
        desk.trace = !desk.trace
        renderTools()
      }
      break
    case 'deselect':
      select(-1)
      break
    case 'detach':
      edit((b) => {
        b.script = ''
      })
      break
    case 'delete':
      edit((b) => {
        if (remove(b, i)) desk.selected = -1
      })
      break
    case 'copy':
      edit((b) => {
        const copy = duplicate(b, i)
        if (copy !== -1) desk.selected = copy
      })
      break
    case 'earlier':
    case 'later':
      edit((b) => {
        desk.selected = reorder(b, i, key === 'earlier' ? -1 : 1)
      })
      break
    default:
      if (key.startsWith('switch-')) {
        const mode = key.slice(7)
        if (!isMode(mode)) return
        const next = structuredClone(board())
        switchMode(next, mode)
        choose('move')
        refresh(history.commit(next), true)
      }
  }
}

editor.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest('button')
  if (!btn || btn.disabled || btn.closest('#test-zone')) return
  const brush = btn.dataset.brush
  const key = btn.dataset.act
  btn.blur()
  if (brush) choose(brush as Kind)
  else if (key) void action(key)
})

editor.addEventListener('change', (e) => {
  const node = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  if (node === upload) {
    if (upload.files?.[0]) void importFile(upload.files[0])
    upload.value = ''
    return
  }
  const key = node.dataset.prop
  const value = node instanceof HTMLInputElement && node.type === 'checkbox' ? String(node.checked) : node.value
  if (node.id === 'enemy-kind') {
    desk.enemy = value as EnemyKind
    choose('enemy')
    desk.icons()
  } else if (node.id === 'step') desk.step = Number(value)
  else if (node.id === 'object') select(Number(value), true)
  else if (key === 'mode' && board().script && isMode(value)) {
    node.value = board().mode
    open(
      '切换玩法',
      `<p>切换玩法将解除原版编队锁定，保留当前地图和普通敌人。</p>
       <div class="group">${button('close', '取消')}${button('switch-' + value, '确认切换', undefined, 'primary')}</div>`,
    )
  } else if (key) {
    const reset = key === 'mode' || key === 'columns'
    if (reset) choose('move')
    const changed = history.change((b) => updateField(b, desk.selected, key, value))
    const keep = changed && node.type !== 'select-one' && node.type !== 'number' && node.value.trim().length > 0
    refresh(changed, reset, false, keep)
  }
  if (node instanceof HTMLSelectElement) {
    node.blur()
    desk.draw()
  }
})
const keys: Record<string, string> = {
  KeyV: 'move',
  KeyE: 'erase',
  KeyH: 'hand',
  KeyF: 'fit',
  KeyG: 'grid',
  KeyT: 'trace',
  KeyD: 'copy',
  KeyB: 'sensors',
  KeyP: 'play',
  Enter: 'play',
  Delete: 'delete',
  Backspace: 'delete',
  Minus: 'outward',
  Equal: 'inward',
  Slash: 'help',
}
window.addEventListener('keydown', (e) => {
  if (!el('test-zone').hidden || sheet.open || loading || e.isComposing) return
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
    e.preventDefault()
    if (e.target instanceof HTMLElement) e.target.blur()
    if (!e.repeat) void action('json')
    return
  }
  if ((e.target as Element).closest?.('input,textarea,select')) {
    if (e.code === 'Enter' && e.target instanceof HTMLInputElement) e.target.blur()
    return
  }
  const key = e.code
  if (key === 'Escape') {
    desk.cancel()
    select(-1)
    return
  }
  if (desk.busy) return
  if (e.ctrlKey || e.metaKey) {
    const command = key === 'KeyZ' ? (e.shiftKey ? 'redo' : 'undo') : key === 'KeyY' ? 'redo' : ''
    if (command) {
      e.preventDefault()
      void action(command)
    }
    return
  }
  if (e.altKey) return
  if ((key === 'Space' || key === 'Enter') && e.target instanceof HTMLButtonElement) return
  if (key === 'Space') {
    e.preventDefault()
    desk.hand = true
    renderTools()
    return
  }
  if (key.startsWith('Arrow') && desk.selected >= 0) {
    e.preventDefault()
    const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft')
    const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp')
    const n = e.shiftKey ? 1 : desk.step
    edit((b) => shift(b, desk.selected, n * dx, n * dy, n))
    return
  }
  if (hotkeys[key]) choose(hotkeys[key])
  else if (keys[key]) {
    e.preventDefault()
    if (!e.repeat) void action(keys[key])
  }
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && desk.hand) {
    desk.hand = false
    renderTools()
  }
})
window.addEventListener('blur', () => {
  desk.cancel()
  renderTools()
})
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
})
window.addEventListener('drop', (e) => {
  if (!e.dataTransfer?.files.length) return
  e.preventDefault()
  if (!el('test-zone').hidden || sheet.open || loading) return
  void importFile(e.dataTransfer.files[0])
})
refresh(true)
