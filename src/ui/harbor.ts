import { asset } from '../art/resources.ts'
import { objects, treasures } from '../art/bay/frames.ts'
import type { Scenery } from '../game/devices.ts'
import type { Fleet } from '../game/fleet.ts'
import { buildings, climates, cost, sites, requests, sailors, upgradeQuest, type Site } from '../game/harbor.ts'
import { byId } from '../game/bay/rooms.ts'
import { icon } from './icons.ts'
import { panel, picture, primary, small } from './frontier.ts'

export interface PortPage {
  page: 'port' | 'jobs' | 'log'
  scenery?: Scenery
  site: Site
  task: number
  message?: string
}
function town(f: Fleet, selected: Site, scenery: Scenery = 'soft') {
  const stations = sites
    .map((k, i) => {
      const level = f.save.sites[k]
      const name = buildings[k].name
      const pos = ((3 * i + level) * 100) / 11
      return `<button class="property" data-action="site-${k}" aria-label="${name} ${level ? '等级 ' + level : '待建'}" aria-pressed="${selected === k}">
    <i style="background-image:url('${picture('sites')}');background-position:${pos}% 0"></i>
    <span>${name}<em>${level ? '★'.repeat(level) : '＋'}</em></span></button>`
    })
    .join('')
  const station = buildings[selected],
    level = f.save.sites[selected]
  const job = upgradeQuest(selected)
  const needs = level === 1 && !f.save.claimed.includes(job.id)
  const missing = cost[level] - f.wood
  const action =
    level === 2
      ? small('jobs', '查看委托', 'flag')
      : needs
        ? small('view-job-' + job.id, '查看委托', 'flag')
        : missing > 0
          ? small('log', '还需 ' + missing + ' 木料', 'workshop')
          : primary('build', (level ? '升级' : '建造') + ' · ' + cost[level] + ' 木料', 'workshop')
  const benefit =
    level === 1
      ? station.benefits[0] +
        ' · 升级后' +
        ({ chart: '揭开迷雾', dock: '补给 16 星砂', weather: '开启顺风', bell: '抵挡一次碰撞' } as const)[selected]
      : station.benefits[level ? 1 : 0]
  const note =
    level === 2
      ? '设施已完工'
      : needs
        ? f.ready(job)
          ? '先完成委托「' + job.name + '」'
          : '在' + byId.get(station.owner)!.name + '救出' + sailors[station.owner] + '，完成「' + job.name + '」'
        : level === 1
          ? '已建成 · 升级需要 6 木料'
          : '选择一处工地，花费 3 木料开工'
  const climate =
    selected === 'weather' && level
      ? `<div class="climates">${Object.entries(climates)
          .map(
            ([key, label]) =>
              `<button data-action="climate-${key}" aria-pressed="${f.save.weather === key}"${key === 'wind' && level !== 2 ? ' disabled' : ''}>${key === 'wind' && level !== 2 ? icon('lock') : ''}${label}</button>`,
          )
          .join('')}</div>`
      : ''
  return `<div class="quay scenery-${scenery} weather-${f.save.weather}" style="background-image:url('${picture(scenery === 'full' ? 'haven' : 'quay')}')">
 ${f.save.sites.dock === 2 ? `<img class="sea-swift" src="${picture('boat')}" alt="海燕号">` : ''}
 <div class="quay-sites">${stations}</div></div>
 <div class="property-detail">
 <div><strong>${station.name}　<small>${level === 0 ? '待建' : level + ' 级'}</small></strong>
 <p>${benefit}</p>
 <small>${note}</small>${climate}</div>
 <div class="property-act">${action}</div></div>`
}
function jobs(f: Fleet, task: number) {
  const q = requests[task]
  const pins = requests
    .map((item, i) => {
      const { paid, done, ready } = f.progress(item)
      const symbol = paid ? 'star' : !ready ? 'lock' : done ? 'crown' : f.tracked === item ? 'flag' : 'right'
      return `<button aria-pressed="${i === task}" class="request ${paid ? 'paid' : done && ready ? 'claimable' : ''}" data-action="job-${i}">${icon(symbol)}<span>${item.name}</span></button>`
    })
    .join('')
  const { paid, done, ready, need, current } = f.progress(q)
  const who = q.owner ? sailors[q.owner] : '晨星港公会'
  const person = q.owner
    ? objects.indexOf(
        ({ wharf: 'navigator', basin: 'mechanic', wind: 'watcher', wreck: 'bellMaker' } as const)[q.owner],
      )
    : objects.indexOf('gull')
  const stamp = `<i class="bay-prop" style="background-image:url('${asset('bay/objects.png')}');background-position:${((person % 8) * 100) / 7}% ${Math.floor(person / 8) * 25}%"></i>`
  const active = f.tracked === q
  const route =
    q.stops
      ?.map(
        (s, i) =>
          `<li class="${i < current ? 'complete' : i === current ? 'due' : ''}">${i < current ? icon('star') : i + 1} <span>${byId.get(s.room)!.name} · ${s.action}</span></li>`,
      )
      .join('') ?? ''
  const buttons = paid
    ? '<b>木料已入库</b>'
    : !ready
      ? small('rescue', '去' + byId.get(q.owner!)!.name, 'anchor')
      : done
        ? primary('claim', '领取 ' + q.wood + ' 木料', 'star')
        : (active ? small('untrack', '取消追踪') : small('track', q.stops ? '接取委托' : '追踪', 'flag')) +
          (active || !q.stops ? primary('go-job', '前往', 'right') : '')
  return `<div class="request-board"><div class="request-list">${pins}</div>
 <div class="job-sheet"><div class="quest-author">${stamp}<span>${who}</span><b>＋${q.wood} 木料</b></div>
 <h3>${q.name}　${current}/${need}</h3>
 <p>${q.story}</p>
 ${!ready ? `<small>需先救出${who}</small>` : route ? `<ol>${route}</ol>` : '<div class="meter"><i style="width:' + (100 * current) / need + '%"></i></div>'}
 <div class="job-buttons">${buttons}</div></div></div>`
}
function log(f: Fleet) {
  const s = f.sources
  const rows = [
    ['启航物资', '首次入港', 3],
    ['经典模式', '每 3 颗星获得 1 木料', s.classic],
    ['群岛远征', '新地点和珍藏各 1，救援 2', s.voyage],
    ['无限冒险', '每条航线最高进度，至多 12', s.infinite],
    ['船员委托', '完成后在委托栏领取', s.requests],
    ...(s.grant ? [['共建补贴', '合并建筑的木料差额', s.grant]] : []),
    ['建设消耗', '建造 3，升级 6', -s.spent],
  ]
  return `<div class="port-ledger"><div>${rows.map(([name, rule, n]) => `<div><b>${name}</b><span>${rule}</span><em>${Number(n) > 0 ? '＋' : ''}${n}</em></div>`).join('')}</div>
 <aside><h3>船舱珍藏　${f.bay.chests.length}/8</h3><div class="chest-grid">${treasures
   .map((id, i) => {
     const name = byId.get(id)!.items.find((item) => item.kind === 'chest')!.label
     const owned = f.bay.chests.includes(id)
     return `<span title="${owned ? name : byId.get(id)!.name}">${owned ? `<i style="background-image:url('${asset('bay/treasures.png')}');background-position:${(i * 100) / 7}% 0"></i>` : icon('lock')}<small>${owned ? name : byId.get(id)!.name}</small></span>`
   })
   .join('')}</div></aside></div>
 <p class="fleet-note">已有成绩自动折算木料。建筑长期保留，重玩同一站只计算新增进度。</p>`
}

export function portView(f: Fleet, view: PortPage) {
  const { page, site, task } = view
  const available = requests.filter((q) => {
    const p = f.progress(q)
    return p.done && !p.paid && p.ready
  }).length
  const links = [
    ['port', '家园建设'],
    ['jobs', '船员委托' + (available ? '　' + available : '')],
    ['log', '港口账本'],
  ]
  const inside = page === 'port' ? town(f, site, view.scenery) : page === 'jobs' ? jobs(f, task) : log(f)
  return panel(
    '晨星港',
    'haven-panel ' + page,
    `<nav class="fleet-tabs">${links.map(([id, text]) => `<button aria-pressed="${page === id}" data-action="${id}">${text}</button>`).join('')}</nav>
  ${inside}
  <footer class="port-footer">${small('go-bay', '群岛远征', 'anchor')}<small>${f.temporary ? '进度仅在本页保留' : '委托 ' + f.save.claimed.length + ' / ' + requests.length}</small>${small('lobby', '无限冒险', 'infinity')}</footer>`,
    `<i>建设 ${f.rank}/8</i> ${icon('workshop')}木料 ${f.wood}`,
    view.message,
  )
}
