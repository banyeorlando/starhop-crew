import type { Orders } from '../crew.ts'
import { playRoute } from '../replay.ts'

export interface Leg {
  id: string
  from?: string
  to?: string
  route: string
}

// Each key spans eight simulation steps. A door transfers control to the next
// room immediately on E, so only the first step of the final key is consumed.
export const tour: Leg[] = [
  {
    id: 'port',
    to: 'garden',
    route: 'rrrrR>rrrLlllllllllllrrrrrrrrrrrrrrrrrrrRrRrrrrrrrrErdrrlllllllllllL<lllllllLlLlllllllllE',
  },
  {
    id: 'garden',
    from: 'port',
    to: 'climb',
    route:
      'rrrrrrrrrrrrrriiiCllllllliiiiiiiiCiillrrRrrrrrrR>rrrrrrrrrrrrlllllllLllllllllllllllllLlLlllrllrrErrrrrrrrrrrrrrrRrrrrrrrrrrrrrrrrrrrE',
  },
  {
    id: 'climb',
    from: 'garden',
    to: 'wind',
    route: 'rrdrrrrrrLrRlllrriiirrrrrrL>rrrrrrrrrrrrrrrldilrrlEllllL>rL<llrlrlllLlRrlriilE',
  },
  { id: 'wind', from: 'climb', to: 'choir', route: 'rrrRrrrrrrrrRrRrlrlrrrrrdrrrrER>rRlrrrrrlE' },
  {
    id: 'choir',
    from: 'wind',
    to: 'lamp',
    route: 'CR>rrR<rllllriiiiiiiiiiCiirrrRrrrrrrrRrrrrrrrrrrrrdrrrrrrrRrRrrrlliilE',
  },
  {
    id: 'lamp',
    from: 'choir',
    to: 'nest',
    route: 'rRrLrrrrrrrrRrRrrrrrrEdrrrrLrrlrrrrrrlllLlR<rrrlirrLrRrrllirrlE',
  },
  {
    id: 'nest',
    from: 'lamp',
    to: 'eye',
    route: 'R>llR^irrrrrrRrrrrrrdrrrrrrrrL>rrrrrrlrrlLllrriiillL<llllllllElllllrdrrrrrrrrrrrrrrrrrrrrrrrlE',
  },
  {
    id: 'eye',
    from: 'nest',
    to: 'lift',
    route: 'llrrrrrdrrrlRrRrrrrrrErrrrrrrrrrrlrlldlrlllriIilllL<lllllllllllllllllllllllllE',
  },
  {
    id: 'lift',
    from: 'eye',
    to: 'mill',
    route: 'llllLlllllllllLlllllllllldllrllllELlrrrrrrrrrrRrrrrlrlLrrrrrrrllliI<llL<llllllllllllLlllllllllE',
  },
  { id: 'mill', from: 'lift', to: 'climb', route: 'llL<lrR>rrrlllllllrrrrlL<llllllllllllllllllLllllllllllllllE' },
  { id: 'climb', from: 'mill', to: 'wharf', route: 'lllrllllllLllllllllllllLlllrlllrrlE' },
  {
    id: 'wharf',
    from: 'climb',
    to: 'gate',
    route: 'llldllllrrrrrrdrrrrL<iR>lrlliillRrRrrrrrrrrrrrrrErdrrlllllllrrRrrrrrrrrE',
  },
  {
    id: 'gate',
    from: 'wharf',
    to: 'basin',
    route: 'RrRrrrrllirErrrrrrrrrrrrRrRrrrrrrrrrrrdrlLlllllllELlllllllllLlllrriERrR>rrrrrrrErdrrrrdrrrrrrlE',
  },
  {
    id: 'basin',
    from: 'gate',
    to: 'reef',
    route: 'rrR>rrrrrR>lrlllrirrrR>rrrrrrrrrrRrrrrrrllldllrrrrERrRlrrlllE',
  },
  {
    id: 'reef',
    from: 'basin',
    to: 'pier',
    route:
      'rRrRrrrlrrrrrrllllrldirrRrrrrrrrrrrrrrlrrlllllllllllrrliI<lR>rlrrrrlllllllllR>rR<llllllrrRrRrrrrrrErrrdrrrrrrrrrrrrE',
  },
  {
    id: 'pier',
    from: 'reef',
    to: 'eye',
    route:
      'rrrrRrrR<llrirlllRlLlrrrrrrrdrrrrrR>lrrrrrrrrrrRrrrrrrrlllllllldllllllEllL<lllllllL<llrrrrrlLlLlllrriilE',
  },
  { id: 'eye', from: 'pier', to: 'lift', route: 'LlLllllllrriiilLlLlllllllllllllllllE' },
  { id: 'lift', from: 'eye', to: 'basin', route: 'lldlllllE' },
  { id: 'basin', from: 'lift', to: 'gate', route: 'llllllllllllldllllE' },
  { id: 'gate', from: 'basin', to: 'wharf', route: 'llllLllllllllllllllllllL<llllllllrllllE' },
  { id: 'wharf', from: 'gate', to: 'grotto', route: 'lllllllllllllllE' },
  {
    id: 'grotto',
    from: 'wharf',
    to: 'prism',
    route: 'rrRrrrrlldirrrrRlllrrrrrrrrR>llL>lrrrrRrRrrrrrrrrdrrlllllErRrR>rrrrrrrrrrE',
  },
  {
    id: 'prism',
    from: 'grotto',
    to: 'wreck',
    route: 'CrrrrrrrriiiiiiiiCiirRrRrrrrrrrrRrRrrrrrrrrrrrrrrrrrdrlllllrrrrrrrlE',
  },
  {
    id: 'wreck',
    from: 'prism',
    to: 'engine',
    route: 'RrRrrrrrlllLlLlrrrrrErrrrdrrrRrrrrrrrrrrrdrrrrdrrrlliEI>rRlrrlllE',
  },
  {
    id: 'engine',
    from: 'wreck',
    to: 'reef',
    route: 'IirR<rllirlrrrrlliirrRrrrrrlrrrdilllllrrirlirrrrR>rrrrrrlrrrLlI<lllllllllllrErrrrrrRrrrrrrrrrrrlE',
  },
  { id: 'reef', from: 'engine', to: 'pier', route: 'RrRrrrrrlE' },
  { id: 'pier', from: 'reef', to: 'whale', route: 'rrrrrrrrrrrrrRrrrrrrR>rrrrrrrrdRrrrrrrlE' },
  {
    id: 'whale',
    from: 'pier',
    route:
      'llL<lllllLlllllllrllllllllllllllrdiLllrrrlirrErrrrrRrlrrlliiiiiiiiiiiiiiiilriiiiirrlrliirrErdrrrrrRlrrlrrrrliiiiiiiiiiirrlillllriiiiiiiiiiiillEllllllllllllllLlLllllllrriiiiidrlLlrlrriiiiiiiiiirrErRrrrrrrrrrrrrrrrrrrrrliiiiiidrrLlrrllirliiiiiiiiiiiiiillElLllllllrilrlriiiiiiiiiiiiiirliiirlllllrrliiilriiiiiiiiilE',
  },
]

export const tourTicks = tour.reduce((total, leg) => total + leg.route.length * 8 - (leg.to ? 7 : 0), 0)

export function runAction(key: string, tick: number) {
  const frame = tick % 8
  const orders: Orders = {
    echo: frame === 0 && key === 'C',
    interact: frame === 0 && key === 'E',
    swap: frame === 0 && key === 'Q',
    trigger: frame === 0 && 'XGB'.includes(key),
    skill: 'XxGgBb'.includes(key),
  }
  const input = playRoute(key, frame)
  if (key === 'G' || key === 'g') input.axis = 1
  if (key === 'B' || key === 'b') input.axis = -1
  return { input, orders }
}

// The encore begins at the centre bell, while the storm starts at the east
// bell and disables the bridge and springs. Travel happens before playback.
export const encores = {
  encore: {
    approach: 'iiiE',
    route:
      'lllllllllllllllllriiiiiiiiiiiiiiiiiiiiiiirrrrErrRrRrrrrrrrrrliiiiiirliiiiirrlillllriiiiirrErrrrrrrrrrrrrrliiiiiiiiiiiiiiiiiiillriiiiiiiiiiiillEllllllllllllllLlLlllllllriiirlrllllllrlriiiiiiirrrrErrRrrrrrrrrrrrrrrrlrrrlliiirliirrrdiiIirliiirrrrrllilllllElllllLlrllrriiiiiiiiiiiiiiiirliillllriiiirliiiiiiiiiiiiilE',
  },
  storm: {
    approach: 'iiiirrrrrrrrrrrrrriiiiiiiE',
    route:
      'lllLlllllllllllllllllllllrrlilllllrrrrliiiiiiErrrR>rrrlrrrrrlrrlllrrrlirlilllldIiiiiiirrliEdrrrrrRrRrrrlrrrrliiiiiirrllllllriilriilriiiiiiiiiiirlElllllllllllllllllllLlLllrrliilllllrriiiiiiiiiiirrrrErdrrrrrrrrrrrrrrrrRrRrrrllriiiiiiiiiirrliiiillllrirrrrlllEllllL>llllllrllllrriiiiilrirrrrliiiiiiiiiiiiiiiiiiiiiiiilE',
  },
}
