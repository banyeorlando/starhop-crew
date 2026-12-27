import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Small frames dominate the request count on a cold mobile connection. Share
// their data between both Vite entries. Keep larger artwork and MP3s separate.
export function siteAssets() {
  const images: Record<string, string> = {}
  const files = ['manifest.webmanifest', 'OFL.txt', 'credits.txt', 'PHASER-LICENSE.md']
  const standalone = /\/(?:title|emblem|apple-touch|star-(?:192|512|mask))\.png$/
  for (const name of readdirSync('public/assets', { recursive: true, encoding: 'utf8' }).sort()) {
    if (!/\.(png|mp3)$/.test(name)) continue
    const path = 'assets/' + name.replaceAll('\\', '/')
    const file = 'public/' + path
    if (name.endsWith('.png') && !standalone.test(path) && statSync(file).size <= 24576)
      images[path] = readFileSync(file).toString('base64')
    else files.push(path)
  }
  return { images, files }
}

export function publishSite(files: string[]) {
  for (const file of files) {
    mkdirSync(dirname('dist/' + file), { recursive: true })
    copyFileSync('public/' + file, 'dist/' + file)
  }
  // The update link stays reachable from versions that cache the home URL.
  copyFileSync('dist/index.html', 'dist/play.html')
  const app = readdirSync('dist/app')
    .filter((f) => /\.(js|css|woff2?)$/.test(f))
    .map((f) => 'app/' + f)
  const urls = ['index.html', 'workshop.html', ...files, ...app].sort()
  const worker = readFileSync('tools/worker.js', 'utf8')
  const hash = createHash('sha256').update(worker)
  const manifest: Record<string, string> = {}
  for (const url of urls) {
    const data = readFileSync('dist/' + url)
    hash.update(url).update(data)
    manifest[url] = createHash('sha256').update(data).digest('hex')
  }
  const version = hash.digest('hex').slice(0, 16)
  const source = worker.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(manifest))
  writeFileSync('dist/sw.js', source)
  console.log('Offline cache ' + version + ' · ' + urls.length + ' files')
}
