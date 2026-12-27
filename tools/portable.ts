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

const buildResult = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  build: {
    write: false,
    lib: { entry: 'src/main.ts', name: 'StarhopCrew', formats: ['iife'] },
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    minify: true,
  },
})
const result = Array.isArray(buildResult) ? buildResult[0] : buildResult
if (!('output' in result)) throw new Error('Expected an in-memory build')
const code = result.output.find((f) => f.type === 'chunk')
const css = result.output.find((f) => f.type === 'asset' && f.fileName.endsWith('.css'))
if (!code || !css || css.type !== 'asset') throw new Error('Missing JavaScript or CSS')

const html = readFileSync('index.html', 'utf8')
  .replaceAll(/"\.\/([^"]+\.png)"/g, (_, path) => '"data:image/png;base64,' + files[path] + '"')
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace(
    /<script type="module".*?<\/script>/,
    () =>
      '<script id="resources" type="application/json">' +
      JSON.stringify(files) +
      '</script>\n' +
      '<script>' +
      code.code.replaceAll(/<\/script/gi, '<\\/script') +
      '</script>',
  )
mkdirSync('dist', { recursive: true })
writeFileSync('dist/STARHOP-CREW.html', html)
console.log('dist/STARHOP-CREW.html (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB)')
