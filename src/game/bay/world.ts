import type { Fleet } from '../fleet.ts'
import { updrafts } from '../harbor.ts'
import { Run, STEP, type Controls, type Surface } from '../run.ts'
import { spots, type Point } from '../schema.ts'
import { byId } from './rooms.ts'
import { bayStats, lockReason, plotCourse, readBay, port, remaining } from './state.ts'
import { inStorm, newWhale, soundBell, tickStorm } from './storm.ts'
import { TrialProgress } from './trialRules.ts'
import { advice, homecoming, shipmates } from './harbor.ts'
import type { BayDoor, BayFrame, BayItem, BayRoom, BaySave, BayThreat, BayTrial, Whale } from './types.ts'

type Fixture = BayDoor | BayItem
type Encore = 'encore' | 'storm'
function standing(player: (Point & { grounded: boolean }) | undefined, target: Point, radius = 18) {
  return !!player?.grounded && player.y === target.y && Math.abs(player.x - target.x) <= radius
}

const goals: Record<string, string> = {
  choir: '合鸣双板',
  lamp: '点亮灯塔',
  gate: '开闸退潮',
  prism: '镜潮双板',
  engine: '启动轮机',
  whale: '唤醒巨鲸',
}

export class BayWorld {
  readonly save: BaySave
  readonly threats: BayThreat[] = []
  run!: Run
  room!: BayRoom
  whale?: Whale
  anchors: Point[] = []
  revision = 0
  message = ''
  waterY = 218
  private until = 0
  private frame: BayFrame = {}
  private previousX = 0
  private barrier?: Surface
  private fixtures: Fixture[] = []
  private harborCrew: ReturnType<typeof shipmates> = []
  private from?: string
  private course?: string[]
  harbor?: Fleet
  private request?: string
  takeRequest() {
    const job = this.request
    this.request = undefined
    return job
  }
  private clearRoom = false
  private echoRoom = false
  private passage = false
  private challenge?: Encore
  guideDoor?: string
  private attempt?: TrialProgress
  readonly trial?: BayTrial

  constructor(save = readBay(null), trial?: BayTrial) {
    this.trial = trial
    this.save = trial ? readBay(null) : save
    this.enter(trial?.room ?? byId.get(save.room) ?? port)
  }

  connect(harbor: Fleet) {
    if (this.trial) return
    this.harbor = harbor
    this.course = undefined
    if (!this.run.elapsed && harbor.save.sites.bell && !this.run.aids && !this.whale) this.retry()
  }

  get weather() {
    const climate = this.harbor?.save.weather
    return !climate ||
      climate === 'local' ||
      this.whale ||
      this.room.biome === 'cave' ||
      this.room.biome === 'wreck'
      ? this.room.weather
      : climate
  }
  get updraft() {
    return this.harbor?.save.weather === 'wind' ? updrafts[this.room.id] : undefined
  }
  get marker() {
    const mark = this.harbor?.marker
    return mark?.room === this.room.id ? mark : undefined
  }

  get trialCount() {
    return this.attempt?.count ?? 0
  }
  get trialReady() {
    return !!this.attempt?.ready
  }
  get trialMedal() {
    return this.attempt?.medal(this.run) ?? 0
  }
  get won() {
    return this.save.flags.won
  }
  get inBattle() {
    return !!this.whale?.hp
  }
  get rematch() {
    return !!this.challenge && this.inBattle
  }
  get stormMode() {
    return this.challenge === 'storm' && this.inBattle
  }
  get stats() {
    return bayStats(this.save)
  }
  private get guideTarget() {
    return this.guideDoor && !this.trial ? this.room.doors.find((d) => d.to === this.guideDoor) : undefined
  }
  get route() {
    const next = this.guideTarget
    if (next) return [this.room.id, next.to]
    return (this.course ??=
      this.inBattle || this.trial ? [this.room.id] : plotCourse(this.save, this.harbor?.objective))
  }
  get destination() {
    return this.trial?.room ?? byId.get(this.route.at(-1)!)!
  }
  get objective() {
    if (this.attempt)
      return (
        this.trialCount + '/' + this.attempt.spec.goals.length + ' · ' + (this.attempt.target?.label ?? '抵达星门')
      )
    if (this.inBattle) return (this.whale!.open ? '敲响' : '准备') + ' ' + this.whale!.bell + ' 号钟'
    const guide = this.guideTarget
    if (guide) {
      if (this.locked(guide)) return goals[this.room.id] ?? lockReason(this.save, guide)
      return '前往 ' + byId.get(guide.to)!.name
    }
    const target = this.harbor?.objective
    if (target && this.destination.id === target) {
      if (target !== this.room.id) return '前往 ' + byId.get(this.route[1])!.name
      if (this.harbor?.save.rescue === this.room.id)
        return '救出' + this.room.items.find((i) => i.kind === 'crew')!.label
      if (this.marker) return this.marker.action
      return '已到达标记点'
    }
    if (this.room.id === 'reef' && this.route.length === 1 && !this.solved) return '清除礁盘守卫'
    if (this.won) {
      const target = this.destination
      const task = remaining(this.save, target)
      if (!task) return this.room === port ? '海湾全收集' : '返回晨星港'
      return task + ' · ' + target.name
    }
    const next = this.route[1]
    return next ? '前往 ' + byId.get(next)!.name : (goals[this.room.id] ?? this.room.name)
  }

  get hint() {
    if (this.marker) return '找到发光包裹，站稳后互动 · ' + this.marker.action
    if (this.attempt && (this.attempt.target?.kind !== 'echo' || !this.frame.echo))
      return this.attempt.target?.hint ?? '机关已全部点亮，站上终点门台'
    if (this.whale) {
      if (!this.inBattle) return '中央钟再听鲸歌，右钟挑战风暴重演'
      if (this.stormMode) return '风暴重演 · 无支援，接连闪避雷光和浪潮'
      return this.room.tip
    }
    if (this.echoRoom && !this.solved && this.frame.echo) {
      const left = this.room.items.find((i) => i.kind === 'echo')!
      return standing(this.frame.echo, left, 14)
        ? '回声已就位，你去踩另一块踏板'
        : '结束录制时，要让回声站稳在蓝板上'
    }
    if (this.clearRoom && !this.solved)
      return this.room.tip + ' · 剩余 ' + this.run.enemies.filter((e) => e.hp > 0).length + ' 只'
    if (this.room.id === 'gate' && !this.save.flags.drained) {
      return this.solved
        ? '扳动最高处的水闸'
        : '按顺序互动 · 下一个是 ' + ((this.run.custom.order || 0) + 1) + ' 号按钮'
    }
    return this.room.tip
  }

  get prompt() {
    if (this.trial) return ''
    if (this.run.status === 'playing' && this.marker && standing(this.run, this.marker, 15))
      return this.marker.action
    const focus = this.focus
    if (!focus) {
      const mate = this.speaker
      if (mate && this.harbor?.jobFor(mate.id)) return mate.name + ' · 查看委托'
      return mate ? '与' + mate.name + '交谈' : ''
    }
    if ('to' in focus) {
      const reason = lockReason(this.save, focus)
      return byId.get(focus.to)!.name + (reason ? ' · 需' + reason : '')
    }
    if (focus.kind === 'bell') {
      if (!this.inBattle) return focus.order === 2 ? '再听鲸歌' : focus.order === 3 ? '风暴重演' : ''
      if (focus.order !== this.whale?.bell) return '目标是 ' + this.whale?.bell + ' 号钟'
      return this.whale?.open ? '敲响 ' + focus.order + ' 号钟' : '等待钟声共鸣'
    }
    const blocked = lockReason(this.save, focus)
    if (blocked) return '需' + blocked
    if (this.active(focus)) return ''
    if (focus.kind === 'crew') return '救出' + focus.label
    if (focus.kind === 'chest') return '打开宝箱'
    if (focus.kind === 'switch') return '按下 ' + focus.order + ' 号按钮'
    if (focus.kind === 'note' && homecoming(this.save)) return '读船员们的信'
    return focus.label
  }

  private get speaker() {
    return this.run.status === 'playing' && this.harborCrew.length
      ? this.harborCrew.find((mate) => standing(this.run, mate, 15))
      : undefined
  }

  private get focus(): Fixture | undefined {
    if (this.run.status !== 'playing') return
    return this.fixtures.find((f) => standing(this.run, f, 'to' in f && (f.x <= 32 || f.x >= 416) ? 21 : 18))
  }
  private get solved() {
    return this.save.solved.includes(this.room.id)
  }

  private changed() {
    this.revision++
    this.course = undefined
  }

  private enter(room: BayRoom, from?: string, challenge?: Encore) {
    this.guideDoor = undefined
    this.request = undefined
    if (this.trial) {
      Object.assign(this.save, readBay(null))
      this.attempt = new TrialProgress(this.trial)
    }
    this.room = room
    this.harborCrew = room === port ? shipmates(this.save) : []
    this.from = from
    this.save.room = room.id
    if (!this.save.visited.includes(room.id)) this.save.visited.push(room.id)
    this.fixtures = [
      ...room.doors,
      ...room.items.filter((it) => !['pad', 'echo', 'rock', 'electric', 'anchor'].includes(it.kind)),
    ]
    this.anchors = room.items.filter((it) => it.kind === 'anchor')
    this.clearRoom = this.fixtures.some((f) => f.lock === 'clear')
    this.echoRoom = room.items.some((i) => i.kind === 'echo')
    this.challenge = challenge
    this.whale = room.id === 'whale' ? newWhale(this.won && !challenge) : undefined
    this.frame = {}
    this.threats.length = 0
    this.message = ''
    this.passage = false
    this.barrier = undefined
    this.waterY = this.waterTarget
    const spawn = challenge
      ? room.items.find((i) => i.kind === 'bell' && i.order === (challenge === 'storm' ? 3 : 2))!
      : (room.doors.find((d) => d.to === from) ?? room.level.start)
    const level = {
      ...room.level,
      start: { x: spawn.x, y: spawn.y },
      enemies: this.solved && this.clearRoom ? [] : room.level.enemies,
      springs:
        this.whale && this.save.flags.lift && !this.stormMode ? spots([9, 14], [19, 14]) : room.level.springs,
      rules: {
        exitOpen: () => this.trialReady,
        beforeMove: (r: Run) => {
          const spot = this.updraft
          if (spot && !r.grounded && Math.abs(r.x - spot.x) < 18 && r.y < spot.y && r.y > spot.y - 136)
            r.vy = Math.min(r.vy, -210)
        },
        contact: (r: Run, feet: number) => this.contact(r, feet),
      },
    }
    const bell = this.stormMode || this.trial ? 0 : this.harbor?.save.sites.bell
    this.run = new Run(
      level,
      0,
      bell ? { capacity: 3, hearts: 3, guards: bell - 1, jumps: 0, magnet: 0, ropes: 0 } : undefined,
    )
    if (bell) this.run.invincible = 3
    this.run.direction = spawn.x > level.width / 2 ? -1 : 1
    for (const n of this.save.fruits[room.id] ?? []) this.run.collected.add(n)
    const rock = room.items.find((i) => i.kind === 'rock')
    if (rock && !this.active(rock)) {
      const x = rock.x - 16,
        y = rock.y - rock.height!
      this.barrier = { kind: 'island', x, y, homeX: x, homeY: y, width: 32, age: 0 }
      this.run.platforms.push(this.barrier)
    }
    this.changed()
  }

  private get waterTarget() {
    return this.room.biome === 'cliff' ? 258 : this.save.flags.drained ? 251 : 210
  }

  canTravel(id: string) {
    if (this.trial) return false
    if (!byId.has(id) || id === this.room.id || !this.save.visited.includes(id)) return false
    return id !== 'whale' || (this.save.flags.lamp && this.save.flags.drained && this.save.flags.engine)
  }
  travel(id: string) {
    if (!this.canTravel(id)) return false
    this.enter(byId.get(id)!)
    return true
  }
  retry() {
    this.enter(this.room, this.from, this.rematch ? this.challenge : undefined)
  }

  locked(fixture: Fixture) {
    if ('to' in fixture && fixture.to === 'finish') return !this.trialReady
    if ('kind' in fixture && fixture.kind === 'bell')
      return this.inBattle ? !this.active(fixture) : fixture.order === 1
    return !!lockReason(this.save, fixture)
  }

  active(item: BayItem) {
    const { id } = this.room
    switch (item.kind) {
      case 'lamp':
      case 'drained':
      case 'engine':
      case 'lift':
      case 'bridge':
        return this.save.flags[item.kind]
      case 'switch':
        return this.solved || (this.run.custom.order || 0) >= item.order!
      case 'crew':
        return this.save.crew.includes(id)
      case 'chest':
        return this.save.chests.includes(id)
      case 'rock':
        return this.save.broken.includes(id)
      case 'electric':
        return this.passage
      case 'pad':
        return this.solved || standing(this.run, item, 14)
      case 'echo':
        return this.solved || standing(this.frame.echo, item, 14)
      case 'bell':
        return !!this.whale?.open && this.whale.bell === item.order
      default:
        return false
    }
  }

  private tell(text: string, seconds = 2.7) {
    this.message = text
    this.until = this.run.elapsed + seconds
  }
  private solve(text: string) {
    this.save.solved.push(this.room.id)
    this.changed()
    this.tell(text)
    if (!this.trial) this.run.events.push({ type: 'open', x: this.run.x, y: this.run.y })
  }

  private use(item: BayItem) {
    if (item.kind === 'bell') {
      if (!this.inBattle) {
        if (item.order !== 1) this.enter(this.room, undefined, item.order === 3 ? 'storm' : 'encore')
        return
      }
      if (!this.active(item)) return
      const whale = this.whale!
      const encore = this.rematch
      const storm = this.stormMode
      soundBell(this.run, whale)
      this.threats.length = 0
      if (!whale.hp) {
        this.save.flags.won = true
        if (storm && this.save.stormMedal !== 2)
          this.save.stormMedal = this.run.hearts === this.run.maxHearts ? 2 : 1
        this.changed()
        this.tell(
          storm
            ? this.run.hearts === this.run.maxHearts
              ? '风暴无伤 · 金章'
              : '风暴平息 · 银章'
            : encore
              ? '重演完成 · 鲸歌重现'
              : '诅咒消散 · 鲸歌重现',
        )
      } else this.tell('鲸歌回应 · 下一座是 ' + whale.bell + ' 号钟')
      this.run.events.push({ type: whale.hp ? 'stomp' : 'finish', x: item.x, y: item.y })
      return
    }
    if (this.active(item)) return
    if (this.locked(item)) return this.tell('还需' + lockReason(this.save, item))
    const { id } = this.room
    switch (item.kind) {
      case 'note':
        if (homecoming(this.save)) {
          if (!this.run.custom.fireworks) {
            this.run.custom.fireworks = 1
            this.run.events.push({ type: 'finish', x: item.x, y: item.y - 15 })
          }
          return this.tell('致星跃小队 · 无论你们驶向哪里，晨星港总会为你们留灯。', 4)
        }
        if (this.won) return this.tell('风暴散了！带回全部珍藏、水果和船员，再来这里看看。', 3.8)
        return this.tell('北上点灯，向东开闸，南下启动轮机')
      case 'switch': {
        const n = (this.run.custom.order || 0) + 1
        if (item.order !== n) {
          this.run.custom.order = 0
          return this.tell('顺序有误 · 从 1 号按钮重新开始')
        }
        this.run.custom.order = n
        if (n === this.room.items.filter((i) => i.kind === 'switch').length)
          return this.solve('三色接通 · 扳动最高处的水闸')
        this.tell('已接通 ' + n + ' 号 · 下一个是 ' + (n + 1) + ' 号')
        break
      }
      case 'crew':
        this.save.crew.push(id)
        this.harbor?.arrived()
        this.tell('救出' + item.label + ' · 已送回晨星港')
        break
      case 'chest':
        this.save.chests.push(id)
        this.tell('获得珍藏 · ' + item.label)
        break
      case 'drained':
      case 'lamp':
      case 'engine':
      case 'lift':
      case 'bridge': {
        this.save.flags[item.kind] = true
        this.tell(
          {
            drained: '潮水退去 · 海燕号船腹与泻湖开放',
            lamp: '灯塔点亮 · 升降台与鸟巢开放',
            engine: '轮机启动 · 东侧雷鸣礁盘开放',
            bridge: '吊桥已升起 · 巨鲸的浪潮已平息',
            lift: '升降台已修复 · 深渊获得弹簧支援',
          }[item.kind],
        )
        break
      }
      default:
        return
    }
    this.changed()
    this.run.events.push({ type: 'key', x: item.x, y: item.y - 12 })
  }

  private contact(run: Run, feet: number) {
    for (const it of this.room.items) {
      if (it.kind !== 'electric' && it.kind !== 'rock') continue
      const electric = it.kind === 'electric'
      if (!electric && !this.barrier) continue
      const top = it.y - it.height!
      const edge = electric ? 15 : 23
      if (Math.abs(run.x - it.x) >= edge || run.y < top || run.y - 20 >= it.y) {
        if (electric) this.passage = false
        continue
      }
      if (electric && (this.frame.dash || this.passage)) {
        this.passage = true
        continue
      }
      if (
        !electric &&
        this.frame.slam &&
        feet <= top + 1 &&
        run.y >= top &&
        (!this.attempt || this.attempt.target?.kind === 'smash')
      ) {
        const i = run.platforms.indexOf(this.barrier!)
        if (i >= 0) run.platforms.splice(i, 1)
        this.barrier = undefined
        this.save.broken.push(this.room.id)
        this.changed()
        run.launch(350)
        run.events.push({ type: 'stomp', x: it.x, y: top })
        this.tell('碎岩已清除 · 近道开启')
        continue
      }
      if (run.y === top) continue
      run.x = it.x + (this.previousX < it.x ? -edge : edge)
      run.vx = 0
    }
    return inStorm(run, this.threats)
  }

  tick(input: Controls, frame: BayFrame = {}) {
    const run = this.run
    if (run.status === 'lost' || run.status === 'finished') return
    const couldInteract = run.status === 'playing'
    this.frame = frame
    this.previousX = run.x
    const warned = this.threats.some((t) => t.warning)
    const bellReady = this.whale?.open
    tickStorm(run, this.save, this.threats, this.whale, this.stormMode)
    if (!warned) {
      const threat = this.threats.find((t) => t.warning)
      if (threat) run.events.push({ type: 'warning', x: threat.x + threat.width / 2, y: threat.y })
    }
    if (!bellReady && this.whale?.open) {
      const bell = this.room.items.find((i) => i.kind === 'bell' && this.active(i))!
      run.events.push({ type: 'key', x: bell.x, y: bell.y - 24 })
    }
    const size = run.collected.size
    if (frame.move) frame.move(run, input)
    else run.tick(input)
    this.waterY += Math.min(1, STEP * 2.7) * (this.waterTarget - this.waterY)
    if (run.elapsed >= this.until) this.message = ''
    if (size !== run.collected.size) {
      this.save.fruits[this.room.id] = [...run.collected]
      this.changed()
    }
    if (run.status === 'playing' && !this.solved && (!this.attempt || this.attempt.target?.kind === 'echo')) {
      if (
        this.echoRoom &&
        this.room.items.every((i) => (i.kind !== 'echo' && i.kind !== 'pad') || this.active(i))
      ) {
        this.solve(this.room.id === 'garden' ? '双板共鸣 · 取回珊瑚盆景' : '双板共鸣 · 门锁已解开')
      }
      if (this.clearRoom && run.enemies.every((e) => !e.hp)) this.solve('守卫已清空 · 封印解除')
    }
    if (this.attempt) {
      if (this.attempt.advance(run, frame, this.previousX, this.solved, this.save.broken.includes(this.room.id))) {
        const point = this.trialReady ? run.level.goal : run
        run.events.push({ type: this.trialReady ? 'open' : 'key', x: point.x, y: point.y })
        this.message = ''
      }
      return
    }
    if (!couldInteract || !frame.interact || run.status !== 'playing') return
    const mark = this.marker
    if (mark && this.harbor?.visit(this.room.id, run.x, run.y, run.grounded)) {
      const next = this.harbor.marker
      this.course = undefined
      this.tell(next ? mark.action + ' · 去' + byId.get(next.room)!.name : '委托完成 · 去晨星港领取木料', 3.5)
      run.events.push({ type: 'key', x: mark.x, y: mark.y - 16 })
      return
    }
    const target = this.focus
    if (!target) {
      const mate = this.speaker
      if (mate) {
        this.request = this.harbor?.jobFor(mate.id)?.id
        this.tell(advice(mate.id, this.save), 3.8)
        run.events.push({ type: 'key', x: mate.x, y: mate.y - 26 })
      }
      return
    }
    if ('to' in target) {
      if (this.locked(target)) return this.tell('还需' + lockReason(this.save, target))
      this.enter(byId.get(target.to)!, this.room.id)
    } else this.use(target)
  }
}
