import type { Prefs } from '../types'
import { PARTS, partKey } from './report/parts'
import { TIPS, tipKey } from './tokens/tips'

// THE SETTINGS LIST. To add a setting, add one line here: the settings panel
// draws itself from this list. The first option is what a new user starts with.
export type Setting = {
  key: string
  tab: 'Look' | 'Place' | 'Behavior' | 'Report' | 'Tokens' | 'Office'
  label: string
  options: readonly { value: string; label: string }[]
}

const list = (...pairs: string[]): { value: string; label: string }[] =>
  pairs.map(pair => {
    const [value = '', label = ''] = pair.split('=')

    return { value, label }
  })

export const SETTINGS: readonly Setting[] = [
  { key: 'look', tab: 'Look', label: 'Style', options: list('glow=Glow', 'pixel=Pixel', 'card=Cardboard') },
  { key: 'color', tab: 'Look', label: 'Color', options: list('orange=Orange', 'blue=Blue', 'green=Green', 'pink=Pink', 'purple=Purple', 'gold=Gold', 'brown=Brown', 'work=Changes with the work', 'surprise=New color with every word', 'own=My own color') },
  { key: 'motion', tab: 'Look', label: 'Movement', options: list('mix=Mix', 'still=Still', 'all=Fully animated') },
  { key: 'speed', tab: 'Look', label: 'Speed', options: list('normal=Normal', 'slow=Slow', 'fast=Fast') },
  { key: 'size', tab: 'Look', label: 'Size', options: list('medium=Medium', 'small=Small', 'large=Large') },

  { key: 'place', tab: 'Place', label: 'Cube', options: list('auto=Beside the chat, moves if narrow', 'beside=Always beside the chat', 'above=Always above the message box', 'off=Hidden') },
  { key: 'side', tab: 'Place', label: 'Side', options: list('right=Right', 'left=Left') },
  { key: 'word', tab: 'Place', label: 'Word under the cube', options: list('on=Show', 'off=Hide') },
  { key: 'line', tab: 'Place', label: 'Word in the working line', options: list('on=Show with the real step', 'off=Leave as it is') },
  { key: 'lights', tab: 'Place', label: 'Soft lights in the background', options: list('off=Hide', 'on=Show') },
  { key: 'phone', tab: 'Place', label: 'On the phone', options: list('chat=In the chat, under my message', 'above=Above the message box', 'off=Hidden') },

  { key: 'meaning', tab: 'Behavior', label: 'The cube acts out', options: list('real=The real work', 'both=The real work, loosely, in fun pictures', 'fun=Anything, just for fun', 'one=Always my favorite') },
  { key: 'job', tab: 'Behavior', label: 'Words for my kind of work', options: list('general=Everyone', 'creator=Content creator', 'coder=Coder', 'student=Student or teacher', 'business=Business', 'home=Home and crafts', 'made=Made for me by Claude') },
  { key: 'step', tab: 'Behavior', label: 'Line under the word', options: list('real=The real step, with file names', 'kind=Only the kind of step', 'off=Nothing') },
  { key: 'path', tab: 'Behavior', label: 'Claude’s step list', options: list('walk=The cube walks along the steps', 'off=Leave it to the app') },
  { key: 'favorite', tab: 'Behavior', label: 'My favorite', options: [] },
  { key: 'pace', tab: 'Behavior', label: 'New word every', options: list('30=30 seconds', '15=15 seconds', '60=1 minute', '180=3 minutes', '0=Only when the work changes') },
  { key: 'desks', tab: 'Behavior', label: 'Helpers (agents)', options: list('desks=A workstation each', 'faces=One small cube each') },
  { key: 'tasks', tab: 'Behavior', label: 'Background tasks', options: list('cubes=One small cube each', 'count=Just a number', 'off=Hide') },
  { key: 'house', tab: 'Behavior', label: 'While waiting', options: list('grow=Build a house, bit by bit', 'nap=Take a nap') },

  { key: 'report', tab: 'Report', label: 'Work report', options: list('button=A button when Claude finishes', 'open=Opens by itself', 'off=Off') },
  { key: 'reportFrom', tab: 'Report', label: 'Show it after', options: list('any=Any work', 'three=3 steps or more', 'changed=Something may have changed') },
  ...PARTS.map((part): Setting => ({ key: partKey(part.id), tab: 'Report', label: part.title, options: list('on=Show', 'off=Hide') })),
  { key: 'reportNotes', tab: 'Report', label: 'Explain each kind of step', options: list('off=Hide', 'on=Show') },

  { key: 'office', tab: 'Office', label: 'Office under the other tabs', options: list('on=Show', 'off=Hide') },

  { key: 'numbers', tab: 'Tokens', label: 'All the numbers', options: list('button=Behind a button', 'open=Always open') },
  { key: 'nudge', tab: 'Tokens', label: 'One tip by itself in a chat', options: list('on=On', 'off=Off') },
  { key: 'safe', tab: 'Tokens', label: 'Say when a chat is safe to clear', options: list('on=On', 'off=Off') },
  { key: 'remember', tab: 'Tokens', label: 'Learn from all my chats', options: list('on=On', 'off=Off') },
  ...TIPS.map((tip): Setting => ({ key: tipKey(tip.id), tab: 'Tokens', label: `Tip: ${tip.name}`, options: list('on=On', 'off=Off') })),
]

// Movement can differ for each visual; without its own choice it follows the rest.
export const MOTIONS = list('=Moves like the rest', 'mix=Mix', 'still=Still', 'all=Fully animated')
export const motionKey = (visual: string): string => `motion:${visual}`
export const motionOf = (prefs: Prefs, visual: string): string =>
  prefs.choices[motionKey(visual)] || choice(prefs, 'motion')

export const START: Prefs = { choices: {}, off: [], words: [] }

// A choice the person made, or the first option.
export function choice(prefs: Prefs, key: string): string {
  const setting = SETTINGS.find(one => one.key === key)
  const saved = prefs.choices[key]
  const isKnown = saved !== undefined && (!setting?.options.length || setting.options.some(one => one.value === saved))

  return isKnown ? saved : (setting?.options[0]?.value ?? '')
}
