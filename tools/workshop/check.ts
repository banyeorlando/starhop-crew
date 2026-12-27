import { readFileSync, statSync } from 'node:fs'
import { verifiedRoute } from '../../src/workshop/route.ts'
import { levels, stageIds } from '../../src/game/levels.ts'
import { secondsText } from '../../src/game/profile.ts'
import { diagnose } from '../../src/workshop/check.ts'
import { classicProject, MAX_SIZE, proof, readProject, writeProject } from '../../src/workshop/project.ts'

const args = process.argv.slice(2)
const help =
  'npm run workshop:check -- [--require-proof] [--three-stars] [--require-route] [--json] [文件.json ... | -]'
const options = ['--require-proof', '--three-stars', '--require-route', '--json', '--help']
const invalid = args.find((a) => a.startsWith('-') && a !== '-' && !options.includes(a))
if (invalid || args.includes('--help')) {
  if (invalid) console.error('未知选项 ' + invalid)
  console.log(help)
  process.exit(invalid ? 2 : 0)
}
const files = args.filter((a) => !options.includes(a))
const needRoute = args.includes('--require-route')
const perfect = needRoute || args.includes('--three-stars')
const strict = perfect || args.includes('--require-proof') || !files.length
function inspect(source: string, classic?: number) {
  try {
    if (classic === undefined && source !== '-' && statSync(source).size > MAX_SIZE) throw new Error('文件过大')
    const content =
      classic === undefined
        ? readFileSync(source === '-' ? 0 : source, 'utf8')
        : writeProject(classicProject(classic))
    const data = readProject(content)
    const issues = diagnose(data.board)
    const warnings = issues.filter((i) => i.severity === 'warning').map((i) => i.text)
    const errors = issues.filter((i) => i.severity === 'error').map((i) => i.text)
    const result = errors.length ? undefined : proof(data)
    if (!errors.length && data.tape && !result) errors.push('录像未能在当前地图完成通关')
    if (strict && !data.tape) errors.push('缺少通关录像')
    if (perfect && result && result.stars < 3) errors.push('未达到三星')
    const route = needRoute && !errors.length ? verifiedRoute(data) : undefined
    if (needRoute && !errors.length && !route) errors.push('无法在 15 Hz 下复现三星路线')
    return {
      source,
      name: data.board.name,
      route: route?.length,
      ok: errors.length === 0,
      stars: result?.stars ?? 0,
      seconds: result?.seconds ?? 0,
      warnings,
      errors,
    }
  } catch (e) {
    return {
      source,
      name: source,
      ok: false,
      stars: 0,
      seconds: 0,
      warnings: [],
      errors: [e instanceof Error ? e.message : '无法读取'],
    }
  }
}

const reports = files.length ? files.map((file) => inspect(file)) : levels.map((_, i) => inspect(stageIds[i], i))
const passed = reports.filter((r) => r.ok).length
if (args.includes('--json')) console.log(JSON.stringify(reports, null, 2))
else {
  for (const r of reports) {
    const status = r.stars ? r.stars + ' 星 · ' + secondsText(r.seconds) + ' 秒' : '未验证通关'
    console.log((r.ok ? '✓ ' : '✗ ') + r.name + ' · ' + status + (r.route ? ' · 示范复现 ' + r.route + ' 帧' : ''))
    for (const message of r.errors) console.log('  错误 · ' + message)
    for (const message of r.warnings) console.log('  提示 · ' + message)
  }
  console.log(
    '检查通过 ' + passed + ' / ' + reports.length + '，实战复跑通过 ' + reports.filter((r) => r.stars > 0).length,
  )
}
if (passed !== reports.length) process.exitCode = 1
