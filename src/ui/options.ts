import { actions, keyName, names, sceneryNames, type Settings, type Action } from '../game/devices.ts'
import { modal } from './dialog.ts'
import { icon } from './icons.ts'
import { asset } from '../art/resources.ts'
import { installation } from '../install.ts'

export const tabs = { keys: '操作', phone: '手机畅玩', mix: '声音与画面', backup: '存档与录像' }
export type TabName = keyof typeof tabs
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
function performance(p: Settings) {
  return `<div class="performance-settings">
  <div class="touch-picker" role="group" aria-label="帧率上限">帧率
  ${([0, 60, 30] as const).map((n) => `<button data-action="fps-${n}" aria-pressed="${p.fps === n}">${n ? n + ' 帧' : '高刷'}</button>`).join('')}</div>
  <button class="fps-toggle" data-action="showFps" aria-pressed="${p.showFps}">显示帧率 <span>${p.showFps ? '开' : '关'}</span></button>
  <p>${p.fps ? '限制渲染帧率，降低耗电。' : '高刷跟随屏幕刷新，实际帧率取决于设备和浏览器。'}</p>
  </div>`
}
function mixer(p: Settings) {
  return `<div class="mixers">${(['music', 'effects'] as const)
    .map(
      (id) => `<label>${id === 'music' ? '背景音乐' : '动作音效'}
 <input type="range" id="${id}" min="0" max="100" step="5" value="${p[id]}"><output for="${id}">${p[id]}%</output></label>`,
    )
    .join('')}
 <button data-action="shake" aria-pressed="${p.shake}">镜头震动<span>${p.shake ? '开' : '关'}</span></button>
 <div class="scenery-picker" role="group" aria-label="关卡背景">关卡背景
 ${Object.entries(sceneryNames)
   .map(
     ([id, title]) => `<button data-action="scenery-${id}" aria-pressed="${p.scenery === id}">${title}</button>`,
   )
   .join('')}</div>${performance(p)}</div>
 <p>${p.scenery === 'soft' ? '淡化远处建筑和机械，突出角色、机关与落脚点。' : p.scenery === 'simple' ? '隐藏远征中的装饰建筑和机械，减少飘落特效。' : '保留完整的建筑、机械和环境动效。'}</p>`
}
function phone(p: Settings, paused: boolean) {
  const mode = { auto: '自动', on: '显示', off: '隐藏' }
  return `<div class="phone-grid">
    <div class="phone-qr">
      <img src="${asset('objects/scan.png')}" alt="星跃小队网页版二维码">
      <b>手机扫码开玩</b>
    </div>
    <div class="phone-controls">
      <div class="touch-picker" role="group" aria-label="触屏按键">触屏按键
      ${Object.entries(mode)
        .map(
          ([id, label]) => `<button data-action="touch-${id}" aria-pressed="${id === p.touch}">${label}</button>`,
        )
        .join('')}</div>
      <div class="phone-switches">
        <button data-action="large" aria-pressed="${p.large}">按键大小 <span>${p.large ? '大' : '标准'}</span></button>
        <button data-action="southpaw" aria-pressed="${p.southpaw}">方向键 <span>${p.southpaw ? '右侧' : '左侧'}</span></button>
      </div>
      <div class="touch-picker" role="group" aria-label="关卡放大">关卡放大
        ${([100, 125, 150] as const).map((n) => `<button data-action="zoom-${n}" aria-pressed="${p.zoom === n}">${n}%</button>`).join('')}</div>
      <div class="phone-switches">
        <button data-action="largeType" aria-pressed="${p.largeType}">界面放大 <span>${p.largeType ? '开' : '关'}</span></button>
        <button class="arrange" data-action="arrange-pad">${icon('gamepad')}自定义按键</button>
      </div>
      <p>${p.touch === 'off' ? '按键已隐藏，请连接键盘或手柄。' : p.zoom > 100 ? '镜头跟随角色，点关卡名可切换全景。' : '建议横屏。按住方向键滑动换向，点 ↑ 跳跃。'}</p>
      ${paused ? '' : '<div id="installation" role="status">' + installation() + '</div>'}
    </div>
  </div>
  <p class="phone-note">${paused ? '关闭设置后回到暂停画面，继续原来的关卡。' : '进度保存在本机。换设备时可在「存档与录像」导出和导入。'}</p>`
}
function backup(preview: boolean) {
  return `<p>把进度带到另一台设备，包括经典成绩和最佳录像、海湾探索、试炼勋章、港口建设与无限冒险。工坊草稿从工坊单独导出。</p>
 <div class="save-actions"><button class="bay-mini" data-action="save-file">${icon('flag')}导出存档</button>
 <button class="bay-mini" data-action="load-file">${icon('replay')}导入存档</button>
 <input type="file" accept=".json,application/json" id="progress-file" hidden></div>
 ${preview ? '<div class="save-actions"><button data-action="merge" class="bay-mini">确认合并</button><button class="bay-mini" data-action="cancel-merge">取消</button></div>' : '<p class="key-note">只在当前设备处理。导入前会预览变化，合并保留较好的成绩。</p>'}`
}
export function optionsView(
  settings: Settings,
  tab: TabName,
  editing?: Action,
  notice = '',
  preview = false,
  paused = false,
) {
  const available = (Object.keys(tabs) as TabName[]).filter((k) => !paused || k !== 'backup')
  return modal(
    '游戏设置',
    `<div class="trial-toggle option-tabs${paused ? ' in-game' : ''}">${available.map((k) => `<button data-action="option-${k}" aria-pressed="${k === tab}">${tabs[k]}</button>`).join('')}</div>
   <div class="option-body">${tab === 'keys' ? help(settings, editing) : tab === 'phone' ? phone(settings, paused) : tab === 'mix' ? mixer(settings) : backup(preview)}
   <p class="option-notice" role="status">${escape(notice)}</p>
   </div>`,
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
