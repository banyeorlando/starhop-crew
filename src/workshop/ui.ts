import { touchControls } from '../ui/touch.ts'
import { icon, type Icon } from '../ui/icons.ts'
import { secondsText } from '../game/profile.ts'
import {
  byMode,
  chapters,
  onPage,
  info,
  levels,
  modes,
  modeNames,
  numberInMode,
  regions,
  type Mode,
} from '../game/levels.ts'
import { type EnemyKind } from '../game/enemies.ts'
import { asset, portable } from '../art/resources.ts'
import { allowed, type Issue } from './check.ts'
import { type Board, type Kind, type Piece, pieceNames, enemyNames, fruits, isPuzzle, isTravel } from './board.ts'
import { locked, mandatory, unique } from './edit.ts'
import { type Incident } from './overlay.ts'
import { type Proof, ranges } from './project.ts'

export const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const glyphs = {
  reticle:
    'M7 0h2v2h3v1h1v1h1v3h2v2h-2v3h-1v1h-1v1H9v2H7v-2H4v-1H3v-1H2V9H0V7h2V4h1V3h1V2h3ZM5 4v1H4v6h1v1h6v-1h1V5h-1V4ZM7 6h2v1h1v2H9v1H7V9H6V7h1Z',
  add: 'M7 1h2v6h6v2H9v6H7V9H1V7h6Z',
  minus: 'M1 7h14v2H1Z',
  load: 'M7 1h2v6h3v1h-1v1h-1v1H9v1H7v-1H6V9H5V8H4V7h3ZM1 11h2v2h10v-2h2v4H1Z',
  out: 'M7 1h2v1h1v1h1v1h1v1H9v6H7V5H4V4h1V3h1V2h1ZM1 11h2v2h10v-2h2v4H1Z',
  undo: 'M4 2h2v3h5v1h2v1h1v2h1v5h-3v-4h-1V9H6v3H4v-2H2V8H0V6h2V4h2Z',
  redo: 'M10 2h2v2h2v2h2v2h-2v2h-2v2h-2V9H5v1H4v4H1V9h1V7h1V6h2V5h5Z',
  pointer: 'M2 1h2v1h1v1h2v1h1v1h2v1h1v1h2v2H9v2h1v2h1v2H8v-2H7v-2H6v-1H5v1H4v1H2Z',
  erase: 'M9 1h2v2h2v2h2v2L9 13h6v2H5l-4-4V9ZM5 8l-2 2 3 3h2l1-1Z',
  hand: 'M5 1h2v6h1V0h2v7h1V2h2v6h1V4h2v8h-1v2h-2v2H6v-1H4v-2H3v-2H1V7h2v1h2Z',
  grid: 'M1 1h14v14H1ZM3 3v2h2V3ZM7 3v2h2V3ZM11 3v2h2V3ZM3 7v2h2V7ZM7 7v2h2V7ZM11 7v2h2V7ZM3 11v2h2v-2ZM7 11v2h2v-2ZM11 11v2h2v-2Z',
  trace: 'M1 2h4v4H1ZM11 10h4v4h-4ZM5 3h7v2H5ZM11 5h2v3h-2ZM3 7h8v2H3ZM2 8h2v4H2ZM3 11h6v2H3Z',
  check: 'M1 7h2v2h2v2h2V9h2V7h2V5h2V3h2v4h-2v2h-2v2H9v2H7v2H5v-2H3v-2H1Z',
  warn: 'M7 1h2v2h2v3h2v3h1v2h1v4H1v-4h1V9h1V6h2V3h2ZM7 6v4h2V6ZM7 12v2h2v-2Z',
  help: 'M4 1h8v1h2v5h-2v1h-2v2H7V7h2V6h2V4H5v2H2V3h2ZM7 12h3v3H7Z',
  stack:
    'M7 1h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7V8H5V7H3V6H1V4h2V3h2V2h2ZM1 8h2v1h2v1h2v1h2v-1h2V9h2V8h2v3h-2v1h-2v1H9v1H7v-1H5v-1H3v-1H1Z',
}
type Glyph = keyof typeof glyphs | Icon
export function mark(name: Glyph) {
  if (!Object.hasOwn(glyphs, name)) return icon(name as Icon)
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${glyphs[name as keyof typeof glyphs]}"/></svg>`
}

export function button(key: string, text: string, glyph?: Glyph, classes = '', label = text, disabled = false) {
  return `<button type="button" data-act="${key}" class="btn ${classes}" title="${label}" aria-label="${label}" ${disabled ? 'disabled' : ''}>
    ${glyph ? mark(glyph) : ''}${text ? `<span>${text}</span>` : ''}</button>`
}

export function previewControls(replay: boolean, paused: boolean) {
  return replay || paused ? '' : touchControls('classic')
}

export function shell(offline = portable) {
  const game = offline ? './STARHOP-CREW.html' : './'
  return `<header id="top">
    <a class="brand" href="${game}" aria-label="返回星跃小队" title="返回游戏">
      <i style="background-image:url('${asset('art/hero/frog/idle.png')}')"></i>
      <div><h1>关卡工坊</h1><b>STARHOP CREW</b></div></a>
    <div class="group files">
      ${button('blank', '新建', 'add', 'quiet')}
      ${button('catalog', '模板', 'levels', 'quiet')}
      ${button('import', '导入', 'load', 'quiet')}
      ${button('export', '导出', 'out', 'quiet', '导出关卡')}
      <input type="file" id="upload" accept=".json,application/json" hidden>
    </div>
    <div class="group play-actions">
      <span id="save" role="status">本机草稿</span>
      ${button('help', '', 'help', 'quiet', '工坊帮助与快捷键')}
      ${button('play', '试玩', 'play', 'primary', '试玩关卡 · Enter')}
    </div>
  </header>
  <main id="columns">
    <aside id="toolbox" class="panel" aria-label="素材库"></aside>
    <section id="stage" aria-label="关卡画布">
      <nav id="tools" aria-label="画布工具">
        <div class="group">
          ${button('undo', '', 'undo', 'quiet', '撤销 · Ctrl / ⌘ Z')}
          ${button('redo', '', 'redo', 'quiet', '重做 · Ctrl / ⌘ Shift Z')}
        </div>
        <div class="group cluster">
          ${button('move', '选择', 'pointer', 'quiet', '选择与移动 · V')}
          ${button('erase', '擦除', 'erase', 'quiet', '擦除 · E')}
          ${button('hand', '', 'hand', 'quiet', '平移 · H 或按住空格拖动')}
        </div>
        <div class="group cluster">
          ${button('grid', '', 'grid', 'quiet', '显示网格 · G')}
          <select id="step" aria-label="网格吸附" title="网格吸附">
            <option value="16">整格</option><option value="8">半格</option><option value="4">¼ 格</option><option value="1">1 px</option>
          </select>
        </div>
        <div class="group zoom">
          ${button('outward', '', 'minus', 'quiet', '缩小')}
          <button class="btn quiet" data-act="reset" aria-label="恢复标准缩放" title="标准缩放"><span id="zoom"></span></button>
          ${button('inward', '', 'add', 'quiet', '放大')}
          ${button('fit', '', 'full', 'quiet', '适应全图 · F')}
        </div>
      </nav>
      <div id="bench"><canvas id="scene" tabindex="0" aria-label="编辑地图，选择物件后点按放置，拖动调整位置"></canvas></div>
      <div id="overview">
        <span id="dimensions"></span>
        <canvas id="mini" aria-label="地图导航，拖动取景"></canvas>
        <span id="cursor">X –　Y –</span>
        ${button('sensors', '判定', 'reticle', 'quiet', '碰撞判定 · B')}
      </div>
      <div id="verify" aria-live="polite"></div>
    </section>
    <aside id="details" class="panel" aria-label="编辑属性"></aside>
  </main>
  <footer>
    <a href="${game}">${mark('home')}返回游戏</a>
    <span id="hint"></span>
    <button type="button" data-act="help"><kbd>?</kbd>快捷键</button>
  </footer>
  <div id="toast" role="status" hidden></div>
  <dialog id="sheet" aria-labelledby="dialog-heading"></dialog>
  <section id="test-zone" aria-label="关卡实战" hidden>
    <div id="play-field"></div>
    <div id="play-ui"></div>
  </section>`
}
export const hotkeys: Record<string, Kind> = {
  Digit1: 'ground',
  Digit2: 'island',
  Digit3: 'fruit',
  Digit4: 'enemy',
  Digit5: 'spring',
  Digit6: 'spikes',
  Digit7: 'start',
  Digit8: 'goal',
}
export function label(board: Board, kind: Kind) {
  if (kind === 'token' && board.mode === 'runes') return '符文'
  return pieceNames[kind]
}
export function options(names: Record<string, string>, active: string | number) {
  return Object.entries(names)
    .map(([id, text]) => `<option value="${id}" ${id === String(active) ? 'selected' : ''}>${text}</option>`)
    .join('')
}
export function palette(board: Board, enemy: EnemyKind) {
  const group = (name: string, keys: Kind[]) => {
    const brushes = keys
      .filter((kind) => allowed(board.mode, kind))
      .map((kind) => {
        const hot = Object.entries(hotkeys)
          .find(([, x]) => x === kind)?.[0]
          .slice(-1)
        const text = label(board, kind)
        const disabled = kind === 'enemy' && !!board.script
        return `<button type="button" data-brush="${kind}" ${disabled ? 'disabled' : 'draggable="true"'} aria-label="${text}" title="${disabled ? '请先解除编队锁定' : text + (hot ? ' · ' + hot : '')}">
        ${hot ? `<kbd>${hot}</kbd>` : ''}
        <canvas width="64" height="64" data-icon="${kind}" aria-hidden="true"></canvas><span>${text}</span></button>`
      })
      .join('')
    return `<section class="brush-group"><h3>${name}</h3><div class="brushes">${brushes}</div></section>`
  }
  return `<div class="panel-head"><h2>${mark('stack')}素材库</h2><span>16 px / 格</span></div>
    <div id="palette">
      ${group('地形', ['ground', 'island', 'lift', 'crumble', 'spring', 'flag'])}
      ${group('角色与目标', ['start', 'goal', 'fruit', 'enemy', 'token', 'pad'])}
      ${group('机关', ['spikes', 'saw', 'fire', 'wind', 'fence', 'gate', 'portal'])}
    </div>
    <label class="enemy-option">敌人类型<select id="enemy-kind" ${board.script ? 'disabled' : ''}>${options(enemyNames, enemy)}</select></label>`
}

function numberInput(prop: keyof typeof ranges, name: string, value: number, unit = 'px', disabled = false) {
  const [min, max, step] = ranges[prop]
  return `<label>${name}<div class="number"><input type="number" data-prop="${prop}" min="${min}" max="${max}" step="${step}" value="${value}" ${disabled ? 'disabled' : ''}>
    ${unit ? `<span>${unit}</span>` : ''}</div></label>`
}
function menu(id: string, text: string, values: Record<string, string>, active: string | number) {
  return `<label>${text}<select data-prop="${id}">${options(values, active)}</select></label>`
}
const lamps = ['无', '蓝色', '黄色', '蓝 + 黄', '粉色', '蓝 + 粉', '黄 + 粉', '全部三色']
const channels = { 0: '无', 1: '蓝色', 2: '黄色', 4: '粉色' }
function detach() {
  return `<div class="note">${mark('lock')}原版编队已锁定。解锁后将移除专属波次、首领招式与场地攻击。
    ${button('detach', '解除编队锁定', undefined, 'wide')}</div>`
}

function levelFields(b: Board) {
  const themes = regions
    .map(
      (
        t,
        index,
      ) => `<button type="button" aria-label="${t}" title="${t}" data-act="theme-${index}" aria-pressed="${b.theme === index}">
    <canvas data-theme="${index}" width="112" height="64" aria-hidden="true"></canvas></button>`,
    )
    .join('')
  return `<label>关卡名称<input type="text" data-prop="name" maxlength="28" value="${escape(b.name)}"></label>
    ${menu('mode', '玩法', Object.fromEntries(modes.map((m) => [m, info[m].name])), b.mode)}
    <div class="pair">
      <label>地图宽度<div class="number"><input data-prop="columns" type="number" min="24" max="${b.mode === 'trail' ? 384 : 48}" step="1" value="${b.width / 16}" ${b.script ? 'disabled' : ''}><span>格</span></div></label>
      ${menu('fruit', '收集物', fruits, b.fruit)}
    </div>
    <section class="theme-box"><h3>场景<span>${regions[b.theme]}</span></h3><div class="themes">${themes}</div></section>
    ${isTravel(b.mode) ? numberInput('storm', '追击速度 · 0 关闭', b.storm, 'px/s') : ''}
    ${b.mode === 'survive' ? numberInput('duration', '生存时间', b.duration, '秒') + `<label class="check"><input type="checkbox" data-prop="meteor" ${b.noMeteor ? '' : 'checked'}>坠落陨石</label>` : ''}
    ${
      isPuzzle(b.mode)
        ? menu('logic', '压板规则', { add: '累积能量', toggle: '切换能量', last: '只留最后一个' }, b.logic) +
          menu('exitMask', '出口需要', Object.fromEntries(lamps.entries()), b.exitMask) +
          numberInput('relaySeconds', '接力时间 · 0 关闭', b.relaySeconds, '秒') +
          `<label class="check"><input type="checkbox" data-prop="consume" ${b.consume ? 'checked' : ''}>解锁时消耗能量</label>`
        : ''
    }
    <label>开局提示<textarea data-prop="tip" maxlength="96" rows="2" placeholder="写给挑战者的提示">${escape(b.tip)}</textarea></label>
    ${b.script ? detach() : ''}`
}

function pieceFields(board: Board, p: Piece, i: number) {
  const isLocked = locked(board, p)
  const tokens = board.pieces.filter((q) => q.type === 'token')
  const order = tokens.indexOf(p)
  return `<div class="object-title"><canvas data-icon="${p.type}" data-selected="true" width="72" height="72" aria-hidden="true"></canvas>
    <div><h2>${label(board, p.type)}${p.type === 'token' ? ' ' + (order + 1) : ''}</h2><p>${'width' in p || p.type === 'lift' || p.type === 'crumble' ? '平台左端' : p.type === 'fruit' || p.type === 'token' || p.type === 'saw' ? '物件中心' : '底部中心'}</p></div></div>
    <div class="pair">${numberInput('x', 'X 坐标', p.x, 'px', isLocked)}${numberInput('y', 'Y 坐标', p.y, 'px', isLocked || p.type === 'gate')}</div>
    ${
      isLocked
        ? detach()
        : [
            'width' in p ? numberInput('width', '宽度', p.width) : '',
            'height' in p ? numberInput('height', '高度', p.height) : '',
            'travel' in p ? numberInput('travel', p.type === 'lift' ? '向右行程' : '左右振幅', p.travel) : '',
            p.type === 'enemy'
              ? menu('enemy', '种类', enemyNames, p.enemy) + numberInput('range', '巡逻半径', p.range)
              : '',
            'phase' in p ? numberInput('phase', '初始偏移', p.phase, '秒') : '',
            p.type === 'token' && isPuzzle(board.mode) ? menu('mask', '需要能量', channels, p.mask) : '',
            p.type === 'gate' ? menu('mask', '打开方式', { ...channels, 0: '永久隔断' }, p.mask) : '',
            p.type === 'pad'
              ? menu('mask', '压板颜色', Object.fromEntries([...lamps.entries()].slice(1)), p.mask) +
                numberInput('seconds', '有效时间 · 0 常驻', p.seconds, '秒')
              : '',
            p.type === 'portal'
              ? numberInput('pair', '配对编号', p.pair, '') + '<p>两个相同编号的传送环互相连通。</p>'
              : '',
            p.type === 'token' && board.mode === 'runes'
              ? `<div class="pair">${button('earlier', '顺序提前', undefined, '', order === 0 ? '已是第一枚符文' : '顺序提前', order === 0)}
       ${button('later', '顺序推后', undefined, '', '顺序推后', order === tokens.length - 1)}</div>`
              : '',
            p.type === 'start' || p.type === 'goal' || p.type === 'flag'
              ? '<p>脚底需要落在稳定地面或浮台表面。</p>'
              : '',
          ].join('')
    }
    <div class="pair actions">
      ${button('copy', '复制', undefined, '', '复制物件 · D', isLocked || unique(p))}
      ${button('delete', '删除', undefined, 'danger', '删除物件 · Delete', isLocked || mandatory(p))}
    </div>
    ${button('goto-' + i, '定位到物件', 'full', 'wide')}`
}

export function inspector(board: Board, index: number) {
  const p = board.pieces[index]
  const objects = board.pieces
    .map(
      (e, i) =>
        `<option value="${i}" ${i === index ? 'selected' : ''}>${String(i + 1).padStart(2, '0')}  ${label(board, e.type)}  ·  ${Math.round(e.x)}, ${Math.round(e.y)}</option>`,
    )
    .join('')
  return `<div class="panel-head"><h2>${p ? '物件属性' : '关卡设置'}</h2>${p ? button('deselect', '返回设置', 'back', 'quiet') : '<span>' + board.pieces.length + ' 个物件</span>'}</div>
    <div class="fields"><select id="object" aria-label="选择地图中的物件"><option value="-1">定位物件 · ${board.pieces.length}</option>${objects}</select>
      ${p ? pieceFields(board, p, index) : levelFields(board)}
    </div>`
}

export function verification(issues: Issue[], result?: Proof, incidents: Incident[] = []) {
  const errors = issues.filter((i) => i.severity === 'error').length
  const kind = errors ? 'invalid' : result ? 'verified' : 'unknown'
  const title = errors ? errors + ' 项待修复' : result ? '已验证通关' : '静态检查通过 · 通关未验证'
  const summary = result
    ? '★'.repeat(result.stars) + '　' + secondsText(result.seconds) + ' 秒'
    : errors
      ? '点击检查，定位问题'
      : '完成试玩后会保存通关录像'
  return `<div class="report ${kind}">${mark(errors ? 'warn' : result ? 'check' : 'clock')}
    <div><strong>${title}</strong><p>${summary}</p></div></div>
    <div class="group">
      ${button('check', issues.length ? '检查 ' + issues.length : incidents.length ? '受伤 ' + incidents.length : '检查', issues.length || incidents.length ? 'warn' : 'check', issues.length || incidents.length ? 'amber' : 'quiet')}
      ${button('trace', '轨迹', 'trace', 'quiet', '通关轨迹 · T', !result)}
      ${button('watch', '回放', 'play', '', '回放通关录像', !result)}
    </div>`
}
export function diagnostics(issues: Issue[], incidents: Incident[] = []) {
  const hits = incidents
    .map(
      ({ time, x, y }, i) => `<button class="issue error" data-act="incident-${i}">
    <strong>${secondsText(time)} 秒</strong><span>${y > 270 ? '跌落' : '受伤'} · X ${Math.round(x)} · Y ${Math.round(y)}</span>${mark('right')}</button>`,
    )
    .join('')
  const rows = issues
    .map(
      (
        i,
      ) => `<button class="issue ${i.severity}" data-act="${i.index !== undefined ? 'goto-' + i.index : 'deselect'}">
    <strong>${i.severity === 'error' ? '修复' : '提示'}</strong><span>${escape(i.text)}</span>${mark('right')}</button>`,
    )
    .join('')
  return `<p>检查起终点承托、出生危险、越界和机关配对。跳跃距离只做估算，完整通关录像会逐帧复跑。</p>
    ${rows || '<div class="good">结构检查通过</div>'}
    ${hits ? '<h3>上次试玩的受伤点</h3>' + hits : ''}`
}

export function catalog(mode: Mode, page = 0) {
  const tabs = modes
    .map(
      (m) =>
        `<button class="btn quiet" aria-pressed="${mode === m}" data-act="filter-${m}">${modeNames[m]}</button>`,
    )
    .join('')
  const start = byMode[mode][0]
  const sections = chapters
    .map((chapter, n) => {
      const group = onPage(start, n)
      return `<button class="btn quiet" aria-pressed="${page === n}" data-act="section-${n}">${chapter} ${numberInMode(group[0])}–${numberInMode(group.at(-1)!)}</button>`
    })
    .join('')
  const cards = onPage(start, page)
    .map(
      (i) => `<button type="button" class="sample" data-act="load-${i}">
    <canvas data-preview="${i}" width="240" height="118" aria-hidden="true"></canvas>
    <span><b>${numberInMode(i)}</b>${levels[i].name}</span></button>`,
    )
    .join('')
  return `<p>打开副本进行编辑，保留原版通关录像。修改玩法或布局后需要重新试玩验证。</p><div class="sample-nav"><nav class="samples" aria-label="模板玩法">${tabs}</nav><nav class="sections" aria-label="模板篇章">${sections}</nav></div><div class="samples-list">${cards}</div>`
}
export function help() {
  return `<p>点选素材，在地图中点击放置。按住拖动可以画长平台、连续放水果。选择物件后可以拖动，拉右边缘可以改变宽度。物件重叠时按住 Alt 重复点击。</p>
    <div class="keymap">${[
      ['V / E / H', '选择、擦除、平移'],
      ['1 – 8', '切换画笔'],
      ['空格拖动', '移动画布'],
      ['滚轮', '放大或缩小'],
      ['G / F', '网格、适应全图'],
      ['方向键', '移动一格'],
      ['Shift + 方向键', '微调 1 px'],
      ['D / Delete', '复制、删除'],
      ['Ctrl / ⌘ Z', '撤销'],
      ['Ctrl / ⌘ Shift Z', '重做'],
      ['Enter / Esc', '试玩、返回编辑'],
      ['T', '显示通关轨迹'],
      ['B', '碰撞判定辅助'],
    ]
      .map(([key, desc]) => `<div><kbd>${key}</kbd><span>${desc}</span></div>`)
      .join('')}</div>
    <p>判定辅助以角色脚底为准。青线是可站立面，黄线是终点有效区，红色标记代表基础危险和最近试玩的受伤点。专属招式、移动时机与机关条件请在试玩中验证。</p>
    <p>试玩沿用经典操作。方向键或 A、D 移动，空格可二段跳，S 下穿浮台。R 重试，P 暂停。草稿保存在当前浏览器，可通过导出 JSON 备份。</p>`
}
