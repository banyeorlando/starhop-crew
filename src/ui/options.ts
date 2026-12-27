import { padSummary } from '../game/pad-profiles.ts'
import {
  frameRates,
  movements,
  zoomLevels,
  type PhoneSwitch,
  actions,
  keyName,
  names,
  sceneryNames,
  type Settings,
  type Action,
} from '../game/devices.ts'
import { modal } from './dialog.ts'
import { icon, type Icon } from './icons.ts'
import { asset } from '../art/resources.ts'
import { installation } from '../install.ts'

export const tabs = {
  phone: '触控',
  camera: '画面',
  mix: '声音',
  keys: '键位',
  comfort: '辅助',
  backup: '存档',
  offline: '离线',
}
export type TabName = keyof typeof tabs
const symbols: Record<TabName, Icon> = {
  phone: 'phone',
  camera: 'full',
  mix: 'sound',
  keys: 'gamepad',
  comfort: 'heart',
  backup: 'replay',
  offline: 'anchor',
}

export function availableTab(name: string, paused = false): name is TabName {
  return Object.hasOwn(tabs, name) && !(paused && (name === 'backup' || name === 'offline'))
}

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function help(settings: Settings, editing?: Action) {
  return `<div class="option-actions">${actions.map((k) => `<button data-action="bind-${k}" aria-pressed="${editing === k}">${names[k]}<kbd>${editing === k ? '…' : keyName(settings, k)}</kbd></button>`).join('')}</div>
 <p class="key-note">${editing ? '请按字母或数字键，Esc 取消。重复键将互换。' : '点选动作可改键。方向键、空格、Shift 仍可使用。'}</p>
 <div class="pad-note"><b>${icon('gamepad')} 标准手柄</b>
 <p>左摇杆或十字键移动，A 跳跃，B 互动，X 技能，Y 换人。</p>
 <p>LB 回声，RB 海图，Start 暂停。菜单按 A 确认，B 返回。</p>
 </div>
 <button data-action="restore-keys" class="bay-mini">恢复默认按键</button>`
}
export const moveHelp = {
  buttons: '按住方向键，左右滑动换向',
  slide: '点方向区的左半边或右半边移动，横滑换向',
  stick: '在方向区按住后左右拖动，回到中心停下',
}
export type LessonStep = 'move' | 'jump' | 'again'
export function firstSteps(step: LessonStep, p: Settings) {
  if (step === 'move') return moveHelp[p.movement]
  if (step === 'jump') return '点 ↑ 短跳，按住跳得更高'
  return '在空中再点 ↑，完成二段跳'
}
// Choices use the same actions as the controller and D-pad. Only the
// current value occupies space until the player opens the row.
function picker(
  key: string,
  title: string,
  current: string | number,
  choices: [string | number, string][],
  hint = '',
) {
  const value = choices.find(([id]) => id === current)![1]
  return `<div class="setting-picker">
    <button class="setting-row" data-action="choose-${key}" aria-expanded="false" aria-controls="choices-${key}">
      ${title}<span>${value}${icon('right')}</span>
    </button>
    <div class="setting-choices" id="choices-${key}" role="group" aria-label="${title}" hidden>
      ${choices.map(([id, name]) => `<button data-action="${key}-${id}" aria-pressed="${id === current}">${name}</button>`).join('')}
    </div>
    ${hint ? `<p>${hint}</p>` : ''}
  </div>`
}

type Switch = PhoneSwitch | 'largeType' | 'showFps' | 'shake'
function toggle(p: Settings, key: Switch, label: string, hint = '') {
  return `<button class="setting-row" data-action="${key}" role="switch" aria-checked="${p[key]}">
    <span>${label}${hint ? `<small>${hint}</small>` : ''}</span><i aria-hidden="true"></i>
  </button>`
}

function phone(p: Settings) {
  const mode = { auto: '自动', on: '显示', off: '隐藏' }
  return `${picker('movement', '移动方式', p.movement, Object.entries(movements))}
    ${picker('touch', '触屏按键', p.touch, Object.entries(mode))}
    <button class="setting-row" data-action="large">按键大小<span>${p.large ? '大' : '标准'}${icon('swap')}</span></button>
    <button class="setting-row" data-action="southpaw">方向键位置<span>${p.southpaw ? '右侧' : '左侧'}${icon('swap')}</span></button>
    <button class="setting-row arrange" data-action="arrange-pad">自定义按键<span>${padSummary(p.pads)}${icon('right')}</span></button>
    <p>${p.touch === 'off' ? '按键已隐藏，请连接键盘或手柄。' : '建议横屏。' + moveHelp[p.movement] + '，点 ↑ 跳跃。'}</p>`
}

function camera(p: Settings) {
  const scenery = {
    soft: '淡化远处的建筑和机械，突出落脚点。',
    simple: '隐藏远征装饰，减少飘落特效。',
    full: '保留完整的建筑、机械和环境动效。',
  }
  const fps =
    p.fps === 'auto'
      ? '持续掉帧时先减少特效，再降低帧率。流畅后自动恢复。'
      : p.fps === 30
        ? '省电模式减少装饰和背景动效。'
        : p.fps === 60
          ? '保持 60 帧上限，减少耗电。'
          : '跟随屏幕刷新，实际帧率取决于设备和浏览器。'
  return `${picker(
    'zoom',
    '关卡放大',
    p.zoom,
    zoomLevels.map((n) => [n, n === 'auto' ? '自动' : n + '%']),
    p.zoom === 100 ? '显示原始视野。' : '放大后，点关卡名可切换全景。',
  )}
    ${picker(
      'fps',
      '帧率上限',
      p.fps,
      frameRates.map((n) => [n, n === 'auto' ? '智能' : n ? n + ' 帧' : '高刷']),
      fps,
    )}
    ${picker('scenery', '关卡背景', p.scenery, Object.entries(sceneryNames), scenery[p.scenery])}
    ${toggle(p, 'shake', '镜头震动')}
    ${toggle(p, 'showFps', '显示帧率')}
    ${p.showFps ? '<p class="frame-health" aria-label="上一段游玩表现"></p>' : ''}
    <h3>界面显示</h3>
    ${toggle(p, 'largeType', '界面放大')}
    ${toggle(p, 'compactHud', '精简界面')}
    ${toggle(p, 'largeLife', '血量放大')}
    ${toggle(p, 'largeFruit', '水果放大')}
    ${toggle(p, 'largeMission', '目标放大')}`
}

function sound(p: Settings) {
  return (['music', 'effects'] as const)
    .map(
      (id) =>
        `<label class="volume">${id === 'music' ? '背景音乐' : '动作音效'}
      <input type="range" id="${id}" min="0" max="100" step="5" value="${p[id]}"><output for="${id}">${p[id]}%</output>
    </label>`,
    )
    .join('')
}

function comfort(p: Settings) {
  return `${toggle(p, 'countdown', '中断倒数', '回到游戏后倒数 3 秒')}
    ${toggle(p, 'autoNext', '经典连闯', '通关后自动进入下一关')}
    ${toggle(p, 'touchAssist', '触控辅助', '扩大按键触控区，支持从技能滑向跳跃')}
    ${toggle(p, 'haptics', '按键触感')}
    ${toggle(p, 'awake', '屏幕常亮')}
    ${toggle(p, 'touchDebug', '触控诊断')}
    <p>触感和常亮需要设备与浏览器支持。</p>`
}

function offline() {
  return `<div id="installation" role="status">${installation()}</div>
    <p>进度保存在本机。换设备时可在「存档」导出和导入存档与录像。</p>
    <div class="phone-qr"><img src="${asset('objects/scan.png')}" alt="星跃小队网页版二维码">手机扫码开玩</div>`
}

function backup(preview: boolean) {
  return `<p>把进度带到另一台设备，包括经典成绩和最佳录像、海湾探索、试炼勋章、港口建设与无限冒险。工坊草稿从工坊单独导出。</p>
 <div class="save-actions"><button class="bay-mini" data-action="save-file">${icon('flag')}导出存档</button>
 <button class="bay-mini" data-action="load-file">${icon('replay')}导入存档</button>
 <input type="file" accept=".json,application/json" id="progress-file" hidden></div>
 ${preview ? '<div class="save-actions"><button data-action="merge" class="bay-mini">确认合并</button><button class="bay-mini" data-action="cancel-merge">取消</button></div>' : '<p class="key-note">只在当前设备处理。导入前会预览变化，合并保留较好的成绩。</p>'}`
}
export function optionBody(settings: Settings, tab: TabName, editing?: Action, notice = '', preview = false) {
  const page = {
    phone: () => phone(settings),
    keys: () => help(settings, editing),
    mix: () => sound(settings),
    camera: () => camera(settings),
    comfort: () => comfort(settings),
    backup: () => backup(preview),
    offline,
  }
  return `${page[tab]()}<p class="option-notice" role="status">${escape(notice)}</p>`
}

export function optionsView(
  settings: Settings,
  tab: TabName,
  editing?: Action,
  notice = '',
  preview = false,
  paused = false,
) {
  const selected = availableTab(tab, paused) ? tab : 'phone'
  const available = (Object.keys(tabs) as TabName[]).filter((k) => availableTab(k, paused))
  return modal(
    '游戏设置',
    `<nav class="option-tabs" aria-label="设置分类">${available
      .map(
        (k) =>
          `<button data-action="option-${k}" aria-pressed="${k === selected}">${icon(symbols[k])}${tabs[k]}</button>`,
      )
      .join('')}</nav>
    <div class="option-body" data-page="${selected}">${optionBody(settings, selected, editing, notice, preview)}</div>`,
    'home',
    'preferences',
  )
}

// Spatial navigation keeps uneven card grids, bottom bars and chart nodes
// usable from a D-pad. Tab navigation continues to use native document order.
export function focusNeighbor(root: HTMLElement, key: string) {
  const nodes = Array.from(
    root.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input[type="range"]'),
  ).filter((n) => n.offsetWidth && n.offsetHeight)
  if (!nodes.length) return
  const focused = nodes.find((n) => n === document.activeElement)
  if (!focused) {
    const first = nodes.find((n) =>
      n.matches(
        '.primary,.current,.here,.levelbar button[aria-pressed=true],.leader,.duo-card,.mode-card,.transport button,.exp-itinerary button,.option-tabs button[aria-pressed=true]',
      ),
    )
    ;(first ?? nodes[0]).focus()
    return
  }
  const center = (n: HTMLElement) => {
    const rect = n.getBoundingClientRect()
    return [(rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2]
  }
  const [x, y] = center(focused)
  const horizontal = key === 'ArrowRight' || key === 'ArrowLeft'
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1
  let least = Infinity
  let best: HTMLElement | undefined
  for (const n of nodes) {
    if (n === focused) continue
    const [nx, ny] = center(n)
    const length = sign * (horizontal ? nx - x : ny - y)
    if (length <= 2) continue
    const side = Math.abs(horizontal ? ny - y : nx - x)
    const score = length + side * 2.2 + (side > length * 1.5 ? 100 : 0)
    if (score < least) {
      best = n
      least = score
    }
  }
  best?.focus()
}
