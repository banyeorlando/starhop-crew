import { trials, type BayTrial } from '../src/game/bay/index.ts'
import { tour, tourTicks } from '../src/game/bay/tour.ts'
import { heroes, type Hero } from '../src/game/heroes.ts'
import type { Team } from '../src/game/crew.ts'
import { Pilot } from '../src/game/pilot.ts'
import { STEP } from '../src/game/run.ts'

const args = process.argv.slice(2)
const invalid = args.find((a) => a !== '--json' && a !== '--help')
if (invalid || args.includes('--help')) {
  if (invalid) console.error('未知选项 ' + invalid)
  console.log('node tools/check-bay.ts [--json]\n复跑六组远征与六张搭档试炼，输出各航段用时、物资与金牌余量。')
  process.exit(invalid ? 2 : 0)
}

const seconds = (n: number) => Number((n * STEP).toFixed(3))
const teamName = (team: Team) => team.map((id) => heroes[id]).join(' + ')

// Use the same episode controller as the player-facing demonstration, without
// rendering or opening storage. Limit playback even when a door is broken.
function inspect(team: Team, trial?: BayTrial) {
  const pilot = new Pilot(team, trial)
  const { world, crew } = pilot.voyage
  const limit = trial ? trial.route.length * 8 : tourTicks
  const legs: { id: string; name: string; ticks: number; seconds: number; fruit: number; total: number }[] = []
  const activations: { goal: string; tick: number; seconds: number }[] = []
  const errors: string[] = []
  let ticks = 0,
    begin = 0
  while (!pilot.done && ticks < limit) {
    const index = pilot.index
    const room = world.room
    const run = world.run
    const before = world.trialCount
    const stage = trial ?? tour[index]
    const fail = (reason: string) => {
      const local = ticks - begin
      const key = stage.route[Math.min(Math.floor(Math.max(0, local - 1) / 8), stage.route.length - 1)]
      const pos = '(' + Math.round(run.x) + ', ' + Math.round(run.y) + ')'
      errors.push([room.name, seconds(local) + ' 秒', key, pos, reason].join(' · '))
    }
    if (room.id !== stage.id) {
      fail('进入了错误的房间，预期 ' + stage.id)
      break
    }
    ticks++
    try {
      pilot.advance()
    } catch (e) {
      fail(e instanceof Error ? e.message : '回放异常')
      break
    }
    if (run.hearts !== run.maxHearts || run.status === 'lost') {
      fail('领航受伤，请检查机关时序和路径')
      break
    }
    if (trial && world.trialCount !== before) {
      activations.push({ goal: trial.goals[before].label, tick: ticks, seconds: seconds(ticks) })
    }
    if (world.run !== run || pilot.done) {
      const length = ticks - begin
      legs.push({
        id: room.id,
        name: room.name,
        ticks: length,
        seconds: seconds(length),
        fruit: run.collected.size,
        total: run.level.fruitSpots.length,
      })
      if (!trial && world.run !== run && world.room.id !== tour[index].to) {
        fail('转场目标发生变化')
        break
      }
      begin = ticks
    }
    run.events.length = 0
    crew.effects.length = 0
  }
  if (!errors.length && !pilot.done) errors.push('演示超过物理帧上限')
  if (trial) {
    if (world.trialCount !== trial.goals.length) errors.push('未完成目标 · ' + world.objective)
    if (world.trialMedal !== 3) errors.push('未获金牌 · 检查水果、用时与终点')
  } else {
    const s = world.stats
    if (!world.won || !Object.values(world.save.flags).every(Boolean)) errors.push('主任务、捷径或首领未完成')
    if (s.rooms !== s.maxRooms || s.crew !== s.maxCrew || s.fruit !== s.maxFruit || s.chests !== s.maxChests)
      errors.push('地图探索或物资收集不完整')
    if (legs.length !== tour.length || ticks !== tourTicks) errors.push('实际航段或帧数与录制不符')
  }
  return {
    ok: errors.length === 0,
    team,
    ticks,
    seconds: seconds(ticks),
    errors,
    legs,
    activations,
    stats: trial ? undefined : world.stats,
    medal: trial ? world.trialMedal : undefined,
  }
}

const actors = Object.keys(heroes) as Hero[]
const voyages = actors.flatMap((a, i) => actors.slice(i + 1).map((b) => inspect([a, b])))
const tests = trials.map((t) => {
  const report = inspect(t.team, t)
  return { ...report, id: t.id, name: t.name, limit: t.gold, margin: Number((t.gold - report.seconds).toFixed(3)) }
})
const ok = voyages.every((v) => v.ok) && tests.every((t) => t.ok)
if (args.includes('--json')) {
  console.log(JSON.stringify({ ok, voyages, trials: tests }, null, 2))
} else {
  console.log('潮汐海湾 · 完整领航')
  for (const v of voyages) {
    const s = v.stats!
    console.log(
      (v.ok ? '✓ ' : '✗ ') +
        teamName(v.team) +
        ' · ' +
        v.seconds +
        ' 秒 · ' +
        s.rooms +
        ' 地点 · ' +
        s.crew +
        ' 船员 · ' +
        s.chests +
        ' 珍藏 · ' +
        s.fruit +
        ' 水果',
    )
    for (const error of v.errors) console.log('  ' + error)
  }
  console.log('\n逐段用时 · ' + teamName(voyages[0].team))
  for (const [i, l] of voyages[0].legs.entries()) {
    console.log(
      String(i + 1).padStart(2, '0') + '  ' + l.name + ' · ' + l.seconds + ' 秒 · 水果 ' + l.fruit + '/' + l.total,
    )
  }
  console.log('\n搭档试炼 · 金牌验证')
  for (const t of tests) {
    console.log(
      (t.ok ? '✓ ' : '✗ ') + t.name + ' · ' + t.seconds + '/' + t.limit + ' 秒 · 余量 ' + t.margin + ' 秒',
    )
    for (const error of t.errors) console.log('  ' + error)
  }
}
if (!ok) process.exitCode = 1
