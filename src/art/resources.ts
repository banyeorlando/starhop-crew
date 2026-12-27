import { originals } from './catalog.ts'

export function fileFor(name: string) {
  if (name === 'credits.txt') return name
  if (name.startsWith('art/')) {
    const source = originals[name.slice(4, -4)]
    if (!source) throw new Error('Missing source for ' + name)
    return 'assets/pixel-adventure-1/' + source
  }
  if (name.startsWith('Enemies/')) return 'assets/pixel-adventure-2/' + name
  return 'assets/original/' + name
}

// In a portable build the same asset paths resolve to in-memory URLs.
const element = typeof document === 'undefined' ? null : document.getElementById('resources')
const embedded: Record<string, string> | null = element ? JSON.parse(element.textContent ?? '{}') : null
export const portable = !!embedded
declare const __STARHOP_IMAGES__: Record<string, string>
const packed = embedded ?? (typeof __STARHOP_IMAGES__ === 'undefined' ? {} : __STARHOP_IMAGES__)
const urls = new Map<string, string>()

export function asset(name: string): string {
  const path = fileFor(name)
  if (!packed[path]) return './' + path
  const cached = urls.get(path)
  if (cached) return cached
  const type = path.endsWith('.png')
    ? 'image/png'
    : path.endsWith('.mp3')
      ? 'audio/mpeg'
      : 'text/plain;charset=utf-8'
  const bytes = Uint8Array.from(atob(packed[path]), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  urls.set(path, url)
  return url
}
