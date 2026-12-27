import { icon, type Icon } from './icons.ts'

export const button = (action: string, label: string, symbol: Icon, style = '') =>
  `<button class="button ${style}" data-action="${action}">${icon(symbol)}<span>${label}</span></button>`

export const square = (action: string, label: string, symbol: Icon) =>
  `<button class="button square" data-action="${action}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`

// Closing a layer and navigating between screens are distinct operations.
// Keep the destination local to the caller, and the close affordance shared.
export function closeButton(action: string, editor = false) {
  const attrs = editor
    ? 'class="btn quiet dialog-close" data-act'
    : 'class="button square dialog-close" data-action'
  return `<button type="button" ${attrs}="${action}" aria-label="关闭" title="关闭">${icon('close')}</button>`
}

export const pauseSettings = () =>
  `<button class="button square pause-phone" data-action="phone" aria-label="手机畅玩" title="手机畅玩">${icon('phone')}</button>`

export function modal(
  title: string,
  content: string,
  close = '',
  style = '',
  theme: 'bay' | 'fleet' | '' = '',
  summary = '',
) {
  const heading = `<h2>${title}</h2>`
  const header =
    theme === 'fleet' ? `<header class="fleet-head">${heading}<span>${summary}</span></header>` : heading
  const veil = theme ? ' ' + theme + '-veil' : ''
  return `<div class="veil${veil}"><section class="dialog ${style}" role="dialog" aria-modal="true" aria-label="${title}">
    ${close ? closeButton(close) : ''}${header}${content}</section></div>`
}
