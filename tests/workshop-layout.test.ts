import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { shell } from '../src/workshop/ui.ts'

test('编辑器与画布区强制单列可收缩，导航画布的高分屏位图不能反向撑宽页面', () => {
  const css = readFileSync('src/workshop/style.css', 'utf8').replaceAll(/\s+/g, '')
  assert.match(shell(), /id="mini"/)
  for (const selector of ['#editor', '#stage']) {
    const rule = css.split(selector + '{')[1].split('}')[0]
    assert.ok(rule.includes('grid-template-columns:minmax(0,1fr)'), selector)
  }
  const mini = css
    .split('#mini{')
    .slice(1)
    .map((x) => x.split('}')[0])
    .join('')
  assert.ok(mini.includes('width:100%'))
  assert.ok(mini.includes('contain:size'))
})
