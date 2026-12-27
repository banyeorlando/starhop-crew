import { asset } from '../art/resources.ts'
import { info, levels, modes, modeNames, numberInMode } from '../game/levels.ts'
import type { Guide } from '../game/guide.ts'
import type { Fleet } from '../game/fleet.ts'
import {
  kindLabel,
  fixed,
  kinds,
  styleOf,
  period,
  itinerary,
  totalFloors,
  type Kind,
  type Trip,
} from '../game/infinite/route.ts'
import {
  activeCombos,
  bonuses,
  combos,
  draft,
  isRelic,
  itemIds,
  price,
  relics,
  REPAIR_COST,
  ROLL_COST,
  supplies,
  type Relic,
  type Choice,
} from '../game/infinite/relics.ts'
import { offerAt, priceOf } from '../game/infinite/encounter.ts'
import { bountyLabel, roomFor, type Fight } from '../game/infinite/fight.ts'
import { clock } from '../game/profile.ts'
import { icon } from './icons.ts'
import { gem, picture, panel, primary, small } from './frontier.ts'
import { heartRow, mission, tools } from './screens.ts'

export interface SeaPage {
  page:
    'lobby' | 'draft' | 'route' | 'gear' | 'catalog' | 'resume' | 'result' | 'reset' | 'instructions' | 'encounter'
  kind: Kind
  now: number
  trip?: Trip
  roomHearts?: number
  selected?: Relic
  message?: string
}
function best(f: Fleet, k: Kind, now: number) {
  const r = f.best(k, now)
  const tally = r ? '最高 ' + r.cleared + kindLabel(k) + ' · ' + r.score + ' 分' : '暂未挑战'
  const date = period(k, now)
  return (date ? date.slice(5) + (k === 'weekly' ? ' 起' : '') + '　' : '') + tally
}
function lobby(f: Fleet, { kind, now, message }: SeaPage) {
  const t = f.pending(kind, now)
  const style = styleOf(kind)
  const rows = kinds
    .map((k) => {
      const s = styleOf(k)
      const pending = f.pending(k, now)
      const detail = pending
        ? '续 · ' + (pending.cleared + 1)
        : k === 'tower'
          ? '∞'
          : s.floors + ' ' + kindLabel(k)
      return `<button class="lane" style="--accent:${s.tint}" data-action="kind-${k}" aria-pressed="${kind === k}"><i style="background-image:url('${picture(k)}')"></i>
   <strong>${s.name}</strong><span>${detail}</span>${icon('right')}</button>`
    })
    .join('')
  const label = fixed(kind)
    ? (kind === 'daily' ? '每日' : '每周一') + '北京时间零点更新 · 固定起点'
    : kind === 'tower'
      ? '生命耗尽时结算，可随时存下进度'
      : f.save.sites.dock
        ? '修船坞补给 · ' + f.save.sites.dock * 8 + ' 星砂'
        : '收集水果换星砂，途中强化宝物'
  return panel(
    '无限冒险',
    'infinite-lobby',
    `<div class="voyage-picker">
 <div class="voyage-cover" style="--accent:${style.tint}">
   <img src="${picture(kind)}" alt="${style.name}"/>
   <div><h3>${style.name}</h3><p>${style.desc}</p><small>${best(f, kind, now)}</small></div>
 </div><div class="lane-list">${rows}</div>
 </div>
 <p class="fleet-note">${f.temporary ? '临时存档，仅当前页面可继续' : label}</p>
 <div class="fleet-actions">
 ${small('catalog', '宝物图鉴', 'star')}
 ${t ? small('reset', '重开', 'restart') : ''}
 ${primary('begin', t ? '继续 · 第 ' + (t.cleared + 1) + ' ' + kindLabel(kind) : '开始冒险', 'play')}
 ${small('instructions', '玩法', 'gamepad')}</div>`,
    `<button data-action="port">${icon('harbor')}晨星港</button>`,
    message,
  )
}

function summary(t: Trip, hearts = t.hearts) {
  return `<i>${icon('heart')}${hearts}/${bonuses(t).capacity}</i><b>${icon('star')}${t.sand} 星砂</b>`
}
function heading(t: Trip) {
  const total = totalFloors(t.kind)
  return (
    styleOf(t.kind).name +
    ' · ' +
    (t.cleared + 1) +
    (Number.isFinite(total) ? '/' + total : '') +
    ' ' +
    kindLabel(t.kind)
  )
}
function links(t: Trip) {
  const pairs = activeCombos(t.bag)
  if (!pairs.length) return Object.keys(t.bag).length + ' 件宝物 · 暂无组合'
  return '组合 · ' + pairs.map((c) => c.name).join('　')
}
const pile = (t: Trip) =>
  `<div class="haul">${itemIds
    .filter((id) => t.bag[id])
    .map((id) => `<span title="${relics[id].name}">${gem(id)}<em>${t.bag[id]}</em></span>`)
    .join('')}</div>`

function offer(t: Trip, id: Choice) {
  const item = isRelic(id)
  const n = item ? (t.bag[id] ?? 0) : 0
  const name = item ? relics[id].name : supplies[id].name
  const description = item ? relics[id].effect(n + 1) : supplies[id].desc
  const pair = combos.find((c) => c.pair.some((k) => k === id))
  const match = pair?.pair.find((k) => k !== id)
  const link = match && t.bag[match]
  const tag = item ? (n ? '强化至 ' + (n + 1) + ' 级' : '新宝物') : '补给'
  return `<button class="boon" style="--accent:${item ? relics[id].color : supplies[id].color}" data-action="take-${id}">
  <small>${tag}</small>${gem(item ? id : supplies[id].icon)}<strong>${name}</strong><span>${description}</span>
  <em>${match ? (link ? '组合 · ' + pair!.name : '配 ' + relics[match].name) : '立即获得'}</em></button>`
}
function prizes(t: Trip, notice?: string) {
  const r = t.last
  return panel(
    r ? '挑选奖励' : '挑选初始宝物',
    'draft-panel',
    `<p class="fleet-note">${r ? roomFor(t, r.index, t.cleared - 1).level.name + '　+' + r.score + ' 分 · +' + r.sand + ' 星砂' + (r.bonus ? ' · ' + priceOf(r.bonus).title + '已兑现' : '') : '三选一 · 同名宝物可强化，搭配激活额外能力'}</p>
   <div class="boons">${draft(t)
     .map((id) => offer(t, id))
     .join('')}</div>
   <div class="fleet-actions">${small('catalog', '图鉴', 'star')}${small('reroll', '重抽 · ' + ROLL_COST + ' 星砂', 'restart', t.sand < ROLL_COST || !draft(t).some(isRelic))}${small('lobby', '保存离开')}</div>`,
    summary(t),
    notice,
  )
}
function visitor(t: Trip) {
  const o = offerAt(t)!
  const fee = o.heart ? '1 颗心' : o.sand ? o.sand + ' 星砂' : '下一站收起星盾'
  const unavailable = t.hearts <= o.heart || t.sand < o.sand
  return panel(
    '航途奇遇',
    'encounter-panel',
    `<div class="visitor"><img src="${asset('bay/coast-' + o.place + '.png')}" alt=""/>
    <div><h3>${o.name}</h3><p>${o.story}</p></div></div>
   <div class="contracts">
    <button data-action="safe"><strong>带走补给</strong><span>获得 8 星砂</span><small>无需花费</small></button>
    <button data-action="pact"${unavailable ? ' disabled' : ''}><strong>${o.title}</strong><span>${o.effect}</span><small>${unavailable ? '需要保留一心及足够星砂' : o.heart || o.sand ? '花费 ' + fee : fee}</small></button>
   </div><p class="fleet-note">二选一 · 契约只在下一站生效</p>`,
    summary(t),
  )
}
function route(t: Trip, notice?: string) {
  const legs = itinerary(t)
  const cards = legs[0]
    .map(({ index, bounty }, i) => {
      const { level: l, par } = roomFor(t, index),
        n = modes.indexOf(l.mode)
      return `<button class="course-card" style="--accent:${info[l.mode].color}" data-action="sail-${i}">
    <i style="background-image:url('${asset('scenery/modes.png')}');background-position:50% ${(n * 100) / 7}%"></i>
    <small>${index === 'skyline' ? '随机生成 · 第 ' + (t.cleared + 1) + ' 层' : info[l.mode].name + ' · ' + numberInMode(index)}</small>
    <strong>${l.name} ${icon('play')}</strong><em>${bountyLabel(bounty, par)}</em></button>`
    })
    .join('')
  const chart = legs
    .map((options, i) => {
      const labels = options.map((p) => (p.index === 'skyline' ? '随机' : modeNames[levels[p.index].mode]))
      return `<span class="${i === 0 ? 'now' : ''} ${labels[0] === '首领' ? 'rival' : ''}"><i>${t.cleared + i + 1}</i>${labels.join(' / ')}</span>`
    })
    .join('')
  return panel(
    heading(t),
    'route-panel',
    `<div class="sea-chart">${chart}</div>
 <p class="fleet-note">${notice ? '<b role="status">' + notice + '</b>' : legs[0].length > 1 ? '选择下一站' : '点击关卡出发'}　·　${t.pact ? priceOf(t.pact).title + ' · ' + priceOf(t.pact).effect : links(t)}</p>
 <div class="passages">${cards}</div>
 <div class="fleet-actions">${small('gear', '整备强化', 'gear')}${small('lobby', '保存离开', 'harbor')}</div>`,
    summary(t),
  )
}

function gear(f: Fleet, view: SeaPage) {
  const { trip: t, page } = view
  const shelf = page === 'catalog'
  const owned = itemIds.filter((k) => t?.bag[k])
  const ids = shelf ? itemIds : owned
  const selected = view.selected && ids.includes(view.selected) ? view.selected : ids[0]
  const tabs = ids
    .map(
      (
        k,
      ) => `<button data-action="inspect-${k}" aria-pressed="${selected === k}" class="artifact ${f.save.found.includes(k) ? 'owned' : ''}">
    ${gem(k)}<span>${relics[k].name}</span><b>${t?.bag[k] || ''}</b></button>`,
    )
    .join('')
  const pairs = combos
    .map(
      (c) => `<div class="pairing ${c.pair.every((k) => t?.bag[k]) ? 'active' : ''}">
 <span>${gem(c.pair[0])}${gem(c.pair[1])}</span><div><b>${c.name}</b><small>${c.effect}</small></div></div>`,
    )
    .join('')
  const level = t?.bag[selected] ?? 0
  const item = relics[selected]
  const duo = combos.find((c) => c.pair.some((k) => k === selected))!
  const shop = !shelf && t?.phase === 'route'
  const current = item.effect(Math.max(level, 1))
  const detail =
    shop && level < item.max
      ? current + '　→　' + item.effect(level + 1)
      : current + ' · 配 ' + relics[duo.pair.find((k) => k !== selected)!].name
  const actions = shop
    ? small('heal', '回一心 · ' + REPAIR_COST, 'heart', t.sand < REPAIR_COST || t.hearts >= bonuses(t).capacity) +
      small(
        'upgrade',
        level < item.max ? '强化 · ' + price(t, selected) : '已满级',
        'gear',
        t.sand < price(t, selected),
      )
    : ''
  return panel(
    shelf ? '宝物图鉴' : shop ? '航前整备' : '本局宝物',
    'gear-panel',
    `<div class="hold-grid"><div class="artifacts">${tabs}</div><div class="pairings">${pairs}</div></div>
  <div class="gear-preview">${gem(selected)}<div><h3>${item.name}　${level ? '等级 ' + level : f.save.found.includes(selected) ? '已收藏' : '待发现'}${view.message ? '<b role="status">　' + view.message + '</b>' : ''}</h3><small>${detail}</small></div></div>
  <div class="fleet-actions">${actions}${small('back', shop ? '返回航线' : '知道了', 'back')}</div>`,
    !shelf && t ? summary(t, view.roomHearts) : '收集 ' + f.save.found.length + ' / ' + itemIds.length,
  )
}

function finish(f: Fleet, t: Trip) {
  const won = t.phase === 'won'
  const title = won ? '航程完成！' : t.kind === 'tower' ? '登塔纪录' : '冒险结束'
  return panel(
    title,
    'sea-result',
    `<div class="voyage-outcome">
  <img src="${picture(t.kind)}" alt=""/>
  <div><h3>${styleOf(t.kind).name}</h3><strong>${t.score} 分</strong><p>完成 ${t.cleared} ${kindLabel(t.kind)}　击败首领 ${t.bosses}</p>
  <p>水果 ${t.fruit}　受伤 ${t.hits}　用时 ${clock(t.ticks / 120, true)}</p></div>
 </div>
 ${pile(t)}
 <p class="fleet-note">${links(t)}</p>
 <p>本航线最高 ${f.save.records[t.kind]?.cleared ?? 0} ${kindLabel(t.kind)}　港口木料 ${f.wood}</p>
 <div class="fleet-actions">${small('port', '晨星港', 'harbor')}${primary('again', '再来一次', 'restart')}${small('lobby', '换航线')}</div>`,
  )
}

export function infiniteView(f: Fleet, view: SeaPage) {
  const { page, kind, trip: t, message } = view
  switch (page) {
    case 'lobby':
      return lobby(f, view)
    case 'draft':
      return prizes(t!, message)
    case 'encounter':
      return visitor(t!)
    case 'route':
      return route(t!, message)
    case 'catalog':
    case 'gear':
      return gear(f, view)
    case 'result':
      return finish(f, t!)
    case 'resume':
      return panel(
        '冒险暂停',
        'adventure-pause',
        `<h3>${heading(t!)}</h3>
     <p>${roomFor(t!, itinerary(t!)[0][t!.fork].index).level.tip}</p>
     ${pile(t!)}
     <p class="fleet-note">保存离开后，从本站入口和入场生命继续。</p>
     ${primary('resume', '继续冒险', 'play')}
     <div class="fleet-actions">${small('gear', '宝物', 'star')}${small('show-guide', '通关示范', 'replay')}${small('lobby', '保存离开', 'harbor')}</div>`,
        summary(t!, view.roomHearts),
      )
    case 'reset':
      return panel(
        '重新出发？',
        'adventure-pause',
        `<h3>${styleOf(kind).name}</h3>
      <p>将结束本次冒险，清空这条航线的临时宝物和星砂。最高纪录和港口建设保留。</p>
      <div class="fleet-actions">${primary('back', '继续保留', 'back')}${small('again', '重新出发', 'restart')}</div>`,
      )
    case 'instructions':
      return panel(
        '冒险指南',
        'manual-fleet',
        `<div>
       <h3>选路与战斗</h3>
       <p>选择初始宝物，点击关卡出发。移动、跳跃和下穿与经典相同。按 <kbd>X</kbd> 展开星盾，短暂免疫碰撞。掉入深渊仍会受伤。</p>
       <h3>宝物与星砂</h3>
       <p>生命沿途保留。过关可三选一，拿到同名宝物会强化。收集水果赚星砂，在整备中回血、强化。生命耗尽后本次冒险结束。</p>
       <h3>纪录与存档</h3>
       <p>按完成站数、积分和用时比较纪录。全果、无伤和快速过关有加分。五条航线各自续玩。每日和每周成绩保存在本机，按北京时间换期。</p>
       </div>${primary('back', '知道了', 'back')}`,
      )
  }
}

export function battleView(fight: Fight, muted: boolean, fullscreen: boolean, guide?: Guide) {
  const { trip: t } = fight
  const r = guide?.run ?? fight.run
  return (
    `<div class="tools">${tools(muted, fullscreen, !guide)}</div>
 <div class="hud sea-hud"><div id="sea-life" class="lives">${heartRow(r.hearts, r.maxHearts)}</div>
 <div class="count"><i style="background-image:url('${asset('art/fruit/' + r.level.fruit + '.png')}')"></i><span id="sea-fruit"></span><small> / ${r.level.fruitSpots.length}</small></div></div>
 <div class="stage-name"><b>第 ${t.cleared + 1} ${kindLabel(t.kind)}</b>${r.level.name}<span id="mission">${mission(r)[0]}</span><div class="track"><i></i></div></div>
 <div class="time" id="sea-clock"></div>` +
    (guide
      ? `<div class="watch pilot-controls"><strong>通关示范</strong><span id="guide-act"></span>${small('speed', guide.speed + '×')}${small('hold', guide.paused ? '播放' : '暂停')}${small('back', '返回')}</div>`
      : `
 <div class="trial-chip sea-charge"><kbd>X</kbd> 星盾 <span id="energy"></span></div>
 <div class="touch fight-touch">${(['left', 'right', 'drop', 'skill', 'jump'] as const).map((k, i) => `<button data-pad="${k}" aria-label="${['左移', '右移', '下穿', '星盾', '跳跃'][i]}">${k === 'skill' ? '星盾' : icon(k === 'left' ? 'back' : k === 'right' ? 'right' : 'jump')}</button>`).join('')}</div>
 <output class="tip"></output>`)
  )
}
