import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

// Package separately so normal Vite deployments can still cache resources by URL.
const files: Record<string, string> = {}
for (const path of readdirSync('public', { recursive: true, encoding: 'utf8' })) {
  if (/\.(mp3|png)$/.test(path))
    files[path.replaceAll('\\', '/')] = readFileSync('public/' + path).toString('base64')
}
const credits = ['credits.txt', 'PHASER-LICENSE.md', 'OFL.txt'].map((f) => readFileSync('public/' + f, 'utf8'))
files['credits.txt'] = Buffer.from(credits.join('\n\n')).toString('base64')

async function publish(
  entry: string,
  template: string,
  name: string,
  output: string,
  resources: Record<string, string>,
) {
  const buildResult = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    build: {
      write: false,
      lib: { entry, name, formats: ['iife'] },
      rolldownOptions: { output: { codeSplitting: false } },
      cssCodeSplit: false,
      assetsInlineLimit: Infinity,
      minify: true,
    },
  })
  const result = Array.isArray(buildResult) ? buildResult[0] : buildResult
  if (!('output' in result)) throw new Error('Expected an in-memory build')
  if (result.output.filter((f) => f.type === 'chunk').length !== 1)
    throw new Error('Missing inline gameplay module')
  const code = result.output.find((f) => f.type === 'chunk')
  const css = result.output.find((f) => f.type === 'asset' && f.fileName.endsWith('.css'))
  if (!code || !css || css.type !== 'asset') throw new Error('Missing JavaScript or CSS')

  const html = readFileSync(template, 'utf8')
    .replace(/\s*<link rel="manifest"[^>]*>/, '')
    .replaceAll(/"\.\/([^"]+\.png)"/g, (_, path) => '"data:image/png;base64,' + files[path] + '"')
    .replace('</head>', () => '<style>' + css.source + '</style></head>')
    .replace(
      /<script type="module".*?<\/script>/,
      () =>
        '<script id="resources" type="application/json">' +
        JSON.stringify(resources) +
        '</script>\n' +
        '<script>' +
        code.code.replaceAll(/<\/script/gi, '<\\/script') +
        '</script>',
    )
  mkdirSync('dist', { recursive: true })
  writeFileSync('dist/' + output, html)
  console.log('dist/' + output + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB)')
}
await publish('src/main.ts', 'index.html', 'StarhopCrew', 'STARHOP-CREW.html', files)
const editorFiles = Object.fromEntries(
  Object.entries(files).filter(
    ([path]) =>
      !path.includes('/fleet/') &&
      !path.includes('/bay/') &&
      !path.endsWith('/abyss.mp3') &&
      !path.endsWith('/duet.mp3'),
  ),
)
await publish('src/workshop/main.ts', 'workshop.html', 'StarhopWorkshop', 'STARHOP-WORKSHOP.html', editorFiles)
