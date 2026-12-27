import { asset } from '../art/resources.ts'
import { button, modal } from './dialog.ts'
import { icon, type Icon } from './icons.ts'
import { itemIds, type Relic } from '../game/infinite/relics.ts'

export const picture = (id: string) => asset('fleet/' + id + '.png')
export const small = (action: string, text: string, symbol?: Icon, disabled = false) =>
  `<button class="bay-mini" data-action="${action}"${disabled ? ' disabled' : ''}>${symbol ? icon(symbol) : ''}${text}</button>`
export const primary = (action: string, text: string, symbol: Icon = 'right') =>
  button(action, text, symbol, 'primary')
export function panel(title: string, css: string, body: string, summary = '', message = '') {
  const notice = message ? `<output role="status" class="fleet-toast">${message}</output>` : ''
  return modal(title, body + notice, 'back', 'fleet-panel ' + css, 'fleet', summary)
}
export const gem = (id: Relic) =>
  `<i aria-hidden="true" class="relic-art" style="background-image:url('${picture('items')}');background-position:${(itemIds.indexOf(id) * 100) / (itemIds.length - 1)}% 0"></i>`
