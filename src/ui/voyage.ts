import { asset } from '../art/resources.ts'
import { objects, type BayObject } from '../art/bay/frames.ts'
import { byId, rooms, type BayRoom, type BayWorld } from '../game/bay/index.ts'
import { traits } from '../game/crew.ts'
import { heroes, type Hero } from '../game/heroes.ts'
import type { Voyage } from '../game/voyage.ts'
import { icon } from './icons.ts'
import { button, heartRow, square, tools } from './screens.ts'
import { medalNames, type TrialBook } from '../game/duo.ts'
import { duoPanel, duoPause, type TrialPage } from './duo.ts'
import { clock } from '../game/profile.ts'
import { actionHint, readSettings, withKeys, sceneryNames, type Scenery, type Settings } from '../game/devices.ts'

export type Page =
  | 'depart'
  | 'arrange'
  | 'manual'
  | 'chart'
  | 'manifest'
  | 'sail'
  | 'pilot'
  | 'itinerary'
  | 'pause'
  | 'lost'
  | 'victory'
  | TrialPage
export interface PilotBar {
  index: number
  total: number
  speed: number
  paused: boolean
  done?: boolean
  hint?: string
}
const portrait = (id: Hero) =>
  `<i class="portrait" style="background-image:url('${asset('art/hero/' + id + '/idle.png')}')"></i>`
function prop(name: BayObject) {
  const i = objects.indexOf(name)
  return `<i class="bay-prop" aria-hidden="true" style="background-image:url('${asset('bay/objects.png')}');background-position:${((i % 8) * 100) / 7}% ${Math.floor(i / 8) * 25}%"></i>`
}
const mini = (action: string, label: string) =>
  `<button class="bay-mini" data-action="${action}">${label}</button>`
function modal(title: string, inside: string, kind: string, closable = true) {
  return `<div class="veil bay-veil"><section class="dialog ${kind}" role="dialog" aria-label="${title}">${closable ? square('back', '返回', 'close') : ''}<h2>${title}</h2>${inside}</section></div>`
}
function tally(w: BayWorld) {
  const s = w.stats
  return `<div class="bay-tally"><span>${icon('map')}地点 ${s.rooms}/${s.maxRooms}</span><span>${prop('navigator')}船员 ${s.crew}/${s.maxCrew}</span><span>${prop('chest')}珍藏 ${s.chests}/${s.maxChests}</span><span><i class="tiny-fruit" style="background-image:url('${asset('art/fruit/orange.png')}')"></i>水果 ${s.fruit}/${s.maxFruit}</span></div>`
}
function formation(v: Voyage, editing: boolean) {
  const w = v.world
  const action = editing ? '完成编队' : v.started ? '继续远征' : '出发'
  const roster = (Object.keys(heroes) as Hero[])
    .map((actor) => {
      const slot = v.team.indexOf(actor)
      const t = traits[actor]
      return `<button type="button" data-action="choose-${actor}" aria-pressed="${slot >= 0}" class="member ${slot === 0 ? 'leader' : ''}" style="--tag:${t.color}">
      ${portrait(actor)}<span><strong>${heroes[actor]}</strong> · ${t.name}<small>${t.detail}</small></span><em>${['队长', '搭档'][slot] ?? '＋'}</em>
    </button>`
    })
    .join('')
  return modal(
    '群岛远征 · 潮汐海湾',
    `
 <div class="exp-split">
   <div class="exp-story">
     <img class="exp-banner" src="${asset('bay/embark.png')}" alt="晨星港的灯塔与跃出水面的巨鲸"/>
     <p>${v.started ? `<b>${w.room.name}</b>　${w.objective}` : '风暴封住了航道。点亮灯塔、开启水闸、启动轮机，用钟声唤醒深海巨鲸。'}</p>
     ${v.started ? tally(w) : '<div class="exp-numbers">20 个地点　·　单人接力　·　时间回声</div>'}
   </div>
   <div class="exp-select"><div class="roster">${roster}</div><p>点选队长，前一位成为搭档</p></div>
 </div>
 <div class="exp-bottom navigation">${mini('manual', '航行手册')}${button('embark', action, 'anchor', 'primary')}${editing ? mini('manifest', '航海日志') : mini('duos', '搭档试炼')}</div>
 ${v.temporary ? '<p class="volatile">本次进度仅保存在当前页面</p>' : ''}
 `,
    'exp-depart',
  )
}

function chart(w: BayWorld, id: string) {
  const target = byId.get(id) ?? w.room
  const harbor = w.harbor
  const site = harbor?.save.sites.chart ?? 0
  const visible = (r: BayRoom) => w.save.visited.includes(r.id)
  const known = (r: BayRoom) =>
    site === 2 || visible(r) || w.route.includes(r.id) || r.doors.some((d) => w.save.visited.includes(d.to))
  const lines: string[] = []
  const buttons = rooms
    .map((r) => {
      for (const door of r.doors) {
        if (door.to < r.id) continue
        const b = byId.get(door.to)!
        const picked = w.route.some(
          (a, i) => (a === r.id && w.route[i + 1] === b.id) || (a === b.id && w.route[i + 1] === r.id),
        )
        const locked = w.locked(door) || b.doors.some((d) => d.to === r.id && w.locked(d))
        const kind = picked ? 'gold' : locked ? 'closed' : visible(r) && visible(b) ? 'linked' : ''
        lines.push(
          `<line class="${kind}" x1="${r.col * 60 + 30}" x2="${b.col * 60 + 30}" y1="${r.row * 36 + 18}" y2="${b.row * 36 + 18}"/>`,
        )
      }
      const here = w.room.id === r.id
      const label = known(r) ? r.name : '未探索'
      return `<button data-action="locate-${r.id}" aria-label="${label}${here ? ' · 当前位置' : ''}" aria-pressed="${target.id === r.id}"
     class="stop ${here ? 'here' : ''} ${visible(r) ? 'charted' : ''} ${w.route.includes(r.id) ? 'route' : ''}" style="grid-column:${r.col + 1};grid-row:${r.row + 1}">
     <i style="${known(r) ? "background-image:url('" + asset('bay/coast-' + r.id + '.png') + "')" : ''}"></i>
     <span>${known(r) ? label : '？'}</span>${here ? icon('jump') : harbor?.objective === r.id ? icon('flag') : ''}</button>`
    })
    .join('')
  const roomStatus =
    visible(target) || site === 2
      ? [
          '水果 ' + (w.save.fruits[target.id]?.length ?? 0) + '/' + target.level.fruitSpots.length,
          target.items.some((x) => x.kind === 'chest')
            ? w.save.chests.includes(target.id)
              ? '珍藏已取'
              : '有宝箱'
            : '',
          target.items.some((x) => x.kind === 'crew')
            ? w.save.crew.includes(target.id)
              ? '已救援'
              : '有船员'
            : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : known(target)
        ? target.tip
        : '靠近这里，揭开迷雾'
  return modal(
    '潮汐海图',
    `
   <div class="chart-line"><span>金线指引　<b>${w.objective}</b></span><span>已到访 ${w.stats.rooms}/${rooms.length}</span></div>
   <div class="bay-chart"><svg viewBox="0 0 360 144" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>${buttons}</div>
   <div class="chart-footer"><span><strong>${known(target) ? target.name : '未知海域'}${target === w.room ? ' · 当前位置' : ''}</strong><small>${roomStatus}</small></span>
    ${site ? mini('pin', harbor?.save.pin === id ? '取消标记' : '标记') : ''}
    ${w.canTravel(target.id) ? mini('travel', '快速前往') : site ? '' : mini('manifest', '航海日志')}${mini('back', '返回')}</div>
   <p class="chart-legend">选择已到访地点可快速前往　·　${w.route.length > 1 ? '目的地 ' + w.destination.name : '本地目标'}</p>`,
    'chart-dialog',
  )
}

const quests = [
  ['lamp', '日晷灯塔', '点亮灯塔', '通往穹顶鸟巢'],
  ['drained', '三色水闸', '开启水闸', '潮水退去，船腹开放'],
  ['engine', '余烬轮机舱', '启动轮机', '通往雷鸣礁盘'],
  ['lift', '星轨升降台', '修复升降台', '深渊增设弹簧'],
  ['bridge', '断桅码头', '升起吊桥', '平息深渊浪潮'],
  ['won', '鲸歌深渊', '唤醒巨鲸', '航道恢复平静'],
] as const
function manifest(w: BayWorld) {
  const log = quests
    .map(([flag, place, goal, benefit]) => {
      const done = w.save.flags[flag]
      return `<div class="mission ${done ? 'complete' : ''}">${prop(flag === 'won' ? 'bell' : flag)}<span>${goal}<small>${done ? benefit : place}</small></span>${done ? icon('star') : '<b>·</b>'}</div>`
    })
    .join('')
  const found = (kind: 'crew' | 'chest') => {
    const saved = kind === 'crew' ? w.save.crew : w.save.chests
    return rooms
      .filter((r) => r.items.some((i) => i.kind === kind))
      .map((r, index) => {
        const owned = saved.includes(r.id)
        const code =
          kind === 'chest' ? 'chest' : (['navigator', 'mechanic', 'watcher', 'bellMaker'] as const)[index]
        const graphic =
          owned && kind === 'chest'
            ? `<i class="treasure" style="background-image:url('${asset('bay/treasures.png')}');background-position:${(index * 100) / 7}% 0"></i>`
            : prop(owned ? code : 'lock')
        const caption = owned
          ? r.items.find((i) => i.kind === kind)!.label
          : w.save.visited.includes(r.id)
            ? r.name
            : '未发现'
        return `<span class="${owned ? 'found' : ''}">${graphic}${caption}</span>`
      })
      .join('')
  }
  return modal(
    '航海日志',
    `${tally(w)}
 <div class="log-list"><section>${log}</section>
 <section class="log-cargo"><h3>获救船员</h3><div>${found('crew')}</div><h3>海湾珍藏</h3><div>${found('chest')}</div></section></div>
 ${w.won ? '<p class="storm-medal">风暴重演 · ' + ['深渊右钟开启', '银章 · 挑战成功', '金章 · 无伤通关'][w.save.stormMedal] + '</p>' : ''}
 <div class="exp-bottom">${mini('back', '返回')}</div>`,
    'log-dialog',
  )
}

function manual() {
  return modal(
    '航行手册',
    `<div class="exp-manual">
 <div><kbd>← →</kbd><kbd>空格</kbd><span>左右移动，空中再跳一次</span></div>
 <div><kbd>↓</kbd><span>穿过脚下浮台</span></div>
 <div><kbd>E</kbd><span>站在门、船员、宝箱或机关旁互动</span></div>
 <div><kbd>Q</kbd><kbd>X</kbd><span>切换队员，使用当前队员的技能</span></div>
 <div><kbd>Tab</kbd><kbd>Esc</kbd><span>查看海图，暂停与换队</span></div>
 <h3>${icon('ghost')} 和过去的自己合作</h3>
 <p>在固定平台按 <kbd>C</kbd> 开始录制，走到蓝色踏板再按 <kbd>C</kbd>。队友回到起点，回声会重复这段动作并停在终点。</p>
 <p>让回声留在蓝板，自己踩黄板。最多录 6 秒，重新录制会替换旧回声。</p>
 <small>触屏可用同名按钮。换房后会清除回声，探索进度自动保存。</small>
 </div>${mini('back', '知道了')}`,
    'manual-dialog',
  )
}

function hud(v: Voyage, pilot?: PilotBar) {
  const { world: w, crew } = v
  const r = w.run
  const p = (id: string, symbol: string, title: string) =>
    `<button data-pad="${id}" aria-label="${title}">${symbol}</button>`
  const actions = pilot
    ? `<div class="watch pilot-controls">
   ${pilot.total === 1 ? mini('prev', '从头开始') : mini('itinerary', '地点') + mini('prev', '上段') + '<span id="step-indicator">' + (pilot.index + 1) + '/' + pilot.total + '</span>' + mini('next', '下段')}
   <span id="pilot-action"></span>${mini('speed', pilot.speed + '×')}${mini('hold', pilot.done ? '重播' : pilot.paused ? '播放' : '暂停')}${mini('back', '退出')}</div>`
    : `<div class="bay-keys"><span><kbd>Q</kbd>换人</span><span><kbd>X</kbd>技能</span><span><kbd>C</kbd>回声</span>${w.trial ? '<span><kbd>R</kbd>重试</span>' : '<span><kbd>E</kbd>互动</span><span><kbd>Tab</kbd>海图</span>'}</div>
 <div class="touch voyage-touch">
   <div class="movement">${p('left', icon('back'), '左移')}${p('right', icon('right'), '右移')}${p('drop', icon('jump'), '下穿')}</div>
   <div class="art-buttons">${p('echo', '回声', '回声')}${p('swap', icon('swap'), '换人')}${p('skill', '技能', '技能')}${w.trial ? '<button data-action="retry" aria-label="重试">' + icon('restart') + '</button>' : p('interact', '互动', '互动')}${p('jump', icon('jump'), '跳跃')}</div>
 </div>`
  return `<div class="hud bay-hud"><div class="lives" id="hearts">${heartRow(r.hearts, 3)}</div>
 <div class="count"><i style="background-image:url('${asset('art/fruit/' + r.level.fruit + '.png')}')"></i>
 <span id="fruit-count">${r.collected.size}</span><small> / ${r.level.fruitSpots.length}</small></div></div>
 <div class="stage-name bay-objective"><b>${pilot ? '领航 · ' : ''}${w.stormMode ? '风暴重演' : w.room.name}</b><span id="mission">${w.objective}</span>
 ${w.inBattle ? '<div class="track"><i id="whale-gauge"></i></div>' : ''}</div>
 <div class="bay-party hud" id="bay-party">${pair(crew.actor, crew.buddy)}</div>
 <div class="bay-echo hud" id="bay-echo"></div>
 ${w.trial ? '<div class="duo-clock" id="duo-time"></div>' : ''}
 <div class="tip bay-tip ${pilot ? 'pilot-tip' : ''}"></div>${actions}`
}

function pair(lead: Hero, buddy: Hero) {
  return `<div class="bay-lead" style="--tag:${traits[lead].color}">${portrait(lead)}<span>${traits[lead].name}<i id="ready-skill"></i></span></div><div class="bay-second">${portrait(buddy)}</div>`
}

function pausePanel(v: Voyage, page: 'lost' | 'pause', scenery: Scenery) {
  const w = v.world
  const lost = page === 'lost'
  const switcher = lost ? '' : mini('cycle-scenery', '背景 · ' + sceneryNames[scenery])
  if (w.trial) return duoPause(w, lost, switcher)
  return modal(
    lost ? '潮汐再起' : '远征暂停',
    `
 <div class="exp-actions">
 <p><b>${w.room.name}</b>　${w.objective}</p>
 <p>${w.hint}</p>
 ${button(lost ? 'retry' : 'back', lost ? '再试一次' : '继续远征', lost ? 'restart' : 'play', 'primary')}
 <div>${mini('chart', '潮汐海图')}${mini('arrange', '变更队伍')}${mini('manual', '航行手册')}${mini('manifest', '航海日志')}${mini('pilot', '领航示范')}${mini('home', '返回首页')}</div>
 <small>${v.temporary ? '进度仅在本页保留' : '已自动保存地点和收集品'}</small>
 <section class="dock-tools">${mini('harbor', '晨星港')}${switcher}${lost ? '' : mini('retry', '重新进入此地')}</section>
 </div>`,
    'bay-pause',
    !lost,
  )
}

export function voyagePanel(
  v: Voyage,
  page: Page,
  selected: string,
  fullscreen: boolean,
  muted = false,
  pilot?: PilotBar,
  book?: TrialBook,
  scenery: Scenery = 'soft',
): string {
  const w = v.world
  if (page === 'duos' || page === 'duo-brief' || page === 'duo-end') return duoPanel(page, selected, book!, w)
  if (page === 'sail' || page === 'pilot')
    return (
      `<div class="tools">${pilot || w.trial ? '' : square('chart', '潮汐海图', 'map')}${tools(muted, fullscreen, !pilot)}</div>` +
      hud(v, pilot)
    )
  if (page === 'depart' || page === 'arrange') return formation(v, page === 'arrange')
  if (page === 'chart') return chart(w, selected)
  if (page === 'manifest') return manifest(w)
  if (page === 'itinerary')
    return modal(
      '领航示范 · 选择地点',
      `<p>观看完整探索路线，示范不改变个人进度。</p><div class="exp-itinerary">${rooms.map((r) => mini('preview-' + r.id, r.name)).join('')}</div>`,
      'itinerary-dialog',
    )
  if (page === 'manual') return manual()
  if (page === 'lost' || page === 'pause') return pausePanel(v, page, scenery)
  return modal(
    '鲸歌重现',
    `
 <img class="exp-banner" src="${asset('bay/embark.png')}" alt="跃出海面的巨鲸">
 <p>${w.message || '巨鲸带着船队穿过风暴，晨星港的灯又亮了。'}<br>中央钟可再战，右钟开启无支援的风暴重演。</p>
 ${tally(w)}
 <div class="exp-bottom">${mini('home', '返回首页')}${button('back', '继续探索', 'anchor', 'primary')}${mini('manifest', '航海日志')}</div>`,
    'bay-win',
    false,
  )
}

// HUD updates only write values which changed. The room and touch controls
// themselves remain mounted while fingers are down.
export class BayHud {
  private readonly root: HTMLElement
  private readonly settings: Settings
  private actor = ''
  private hearts = -1
  private buddy = ''
  private previousTip = ''
  private gaugeWidth = ''
  constructor(root: HTMLElement, settings = readSettings(null)) {
    this.root = root
    this.settings = settings
  }

  update(v: Voyage, ready: boolean, pilot?: PilotBar) {
    const { crew: c, world: w } = v
    const r = w.run
    const node = (selector: string) => this.root.querySelector<HTMLElement>(selector)!
    const text = (key: string, value: string) => {
      const el = node(key)
      if (el.textContent !== value) el.textContent = value
    }
    if (this.actor !== c.actor || this.buddy !== c.buddy) {
      this.actor = c.actor
      this.buddy = c.buddy
      node('#bay-party').innerHTML = pair(c.actor, c.buddy)
      this.gaugeWidth = ''
    }
    if (this.hearts !== r.hearts) {
      this.hearts = r.hearts
      node('#hearts').innerHTML = heartRow(r.hearts, 3)
      node('#hearts').setAttribute('aria-label', '剩余生命 ' + r.hearts)
    }
    const width = Math.round(100 * (1 - c.waiting / traits[c.actor].wait)) + '%'
    if (width !== this.gaugeWidth) {
      node('#ready-skill').style.width = width
      this.gaugeWidth = width
    }
    text('#fruit-count', String(r.collected.size))
    text('#mission', w.objective)
    text(
      '#bay-echo',
      c.recording ? '录制 ' + c.remaining.toFixed(1) + 's' : c.parked ? '回声驻留' : c.echo ? '回声接力' : '',
    )
    if (w.whale && node('#whale-gauge')) node('#whale-gauge').style.width = ((6 - w.whale.hp) * 100) / 6 + '%'
    if (w.trial) text('#duo-time', clock(r.elapsed, true) + ' / ' + w.trial.gold + 's')
    if (pilot) {
      if (pilot.total > 1) text('#step-indicator', pilot.index + 1 + '/' + pilot.total)
      text('#pilot-action', pilot.done ? '完成' : actionHint(pilot.hint ?? '', this.settings))
    }
    const hint = voyageHint(v, ready, pilot?.done ?? false)
    if (this.previousTip !== hint) {
      this.previousTip = hint
      node('.bay-tip').innerHTML = withKeys(hint, this.settings)
    }
    if (!pilot) {
      if (!w.trial) node('[data-pad="interact"]').classList.toggle('usable', !!w.prompt)
      node('[data-pad="echo"]').classList.toggle('recording', c.recording)
    }
  }
}

export function voyageHint(v: Voyage, ready: boolean, complete: boolean) {
  const { crew: c, world: w } = v
  const r = w.run
  const press = (key: string, label: string) => '<kbd>' + key + '</kbd> ' + label
  if (complete && w.trial) return w.trial.name + ' · ' + medalNames[w.trialMedal] + '示范完成'
  if (complete && w.won) return w.message || '领航完成 · 鲸歌重现'
  if (ready && w.marker) return w.hint
  if (ready) return w.room.id === 'port' ? '向右进入鱼市，或跃上左侧苗圃平台' : w.hint
  if (r.status === 'hurt') return '受伤了 · 从入口再试'
  if (r.status === 'finished' && w.trial) return '试炼完成 · ' + medalNames[w.trialMedal]
  if (w.message) return w.message
  const echoRoom = w.trial
    ? w.trial.goals[w.trialCount]?.kind === 'echo'
    : w.room.items.some((i) => i.kind === 'echo') && !w.save.solved.includes(w.room.id)
  if (c.recording && echoRoom) return press('C', '站稳在蓝板上，结束录制')
  if (c.hint) return c.hint
  if (w.prompt) return press('E', w.prompt)
  if (echoRoom && !c.echo) return press('C', '录下走到蓝板的动作')
  const entering = r.elapsed < 3.3 && w.room.id !== 'port'
  if (w.trial || echoRoom || entering || w.inBattle || (w.room.id === 'gate' && !w.save.flags.drained))
    return w.hint
  return ''
}
