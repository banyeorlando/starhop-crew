import { asset } from '../art/resources.ts'
import { button, square } from './screens.ts'
import { icon, type Icon } from './icons.ts'
import { itemIds, type Relic } from '../game/infinite/relics.ts'

export const picture = (id: string) => asset('fleet/' + id + '.png')
export const small = (action: string, text: string, symbol?: Icon, disabled = false) =>
  `<button class="bay-mini" data-action="${action}"${disabled ? ' disabled' : ''}>${symbol ? icon(symbol) : ''}${text}</button>`
export const primary = (action: string, text: string, symbol: Icon = 'right') =>
  button(action, text, symbol, 'primary')
export function panel(title: string, css: string, body: string, summary = '', message = '') {
  return `<div class="veil fleet-veil"><section class="dialog fleet-panel ${css}" role="dialog" aria-label="${title}">
 <header class="fleet-head">${square('back', '返回', 'back')}<h2>${title}</h2><span>${summary}</span></header>
 ${body}
 ${message ? `<output role="status" class="fleet-toast">${message}</output>` : ''}</section></div>`
}
export const gem = (id: Relic) =>
  `<i aria-hidden="true" class="relic-art" style="background-image:url('${picture('items')}');background-position:${(itemIds.indexOf(id) * 100) / (itemIds.length - 1)}% 0"></i>`
