// THE SMALL PICTURES in the settings: what each choice looks like. They use the
// person's own cube, so its style and color always match.
import type { Now, Prefs, Task } from '../../types'
import { CUBE_CSS } from '../cube'
import { roomPicture } from '../office/picture'
import { pathPicture } from '../path/picture'
import { card, hexOf, kitOf, minis, styleOf } from '../scene'

export const SAMPLE = { width: 136, height: 98 } as const

type Box = readonly [number, number, number, number]
const CUBE: Box = [50, 18, 260, 194]
const WHOLE: Box = [0, 6, 360, 206]
const GREY = '#8b8b8b'

const nowOf = (visual: string): Now => ({ mode: 'working', tool: 'Bash', step: '', word: '', visual, floor: 3 })

const framed = (inside: string, [x, y, width, height]: Box): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}">${inside}</svg>`

// Cuts a finished picture to the part that matters.
const cut = (source: string, box: Box): string => framed(source.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''), box)

const cube = (prefs: Prefs, visual: string, box: Box = CUBE): string =>
  cut(card({ prefs, now: nowOf(visual), tasks: [], step: '' }, false).source, box)

const three: Task[] = ['1', '2', '3'].map(id => ({ id, name: `Task ${id}`, isDone: id === '3' }))

function smallCubes(prefs: Prefs): string {
  const kit = kitOf(prefs, nowOf('working'))

  return framed(`${styleOf(prefs, CUBE_CSS, nowOf('working'))}${kit.defs}${minis(kit, three, 'cubes').art}`, [128, -19, 104, 75])
}

// Words as they stand under the cube: the big one, and the line below it.
function written(prefs: Prefs, big: string, below: string, size = 25): string {
  const line = below === '' ? '' : `<text x="118" y="112" text-anchor="middle" font-size="16" fill="${GREY}">${below}</text>`

  return framed(`<g font-family="system-ui,sans-serif"><text x="118" y="${below === '' ? 93 : 84}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${hexOf(prefs, nowOf('computer'))}">${big}</text>${line}</g>`, [0, 0, 236, 170])
}

function walk(prefs: Prefs): string {
  const steps = (['done', 'now', 'todo'] as const).map(state => ({ name: '', state }))
  const { source } = pathPicture({ prefs, now: nowOf('computer'), tasks: [], step: '' }, { steps, isOn: true, from: 0, movedAt: 0 }, 300, 60_000)

  return cut(source, [18, -8, 196, 141])
}

const appList = framed([0, 1, 2].map(at => {
  const y = 45 + at * 40
  const mark = at === 0 ? `<path d="M54 ${y}l5 5 9-10" fill="none" stroke="${GREY}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''

  return `<circle cx="61" cy="${y}" r="13" fill="none" stroke="${GREY}" stroke-width="2.5" opacity=".7"/>${mark}<rect x="88" y="${y - 5}" width="${[104, 78, 92][at]}" height="10" rx="5" fill="${GREY}" opacity="${at === 0 ? '.35' : '.6'}"/>`
}).join(''), [0, 0, 236, 170])

// One picture for each choice, by the setting's key and the choice's value.
const PICTURES: Record<string, (prefs: Prefs) => string> = {
  'meaning:real': prefs => cube(prefs, 'code-desk'),
  'meaning:both': prefs => cube(prefs, 'computer'),
  'meaning:fun': prefs => cube(prefs, 'dancing'),
  'meaning:one': prefs => cube(prefs, prefs.choices['favorite'] || 'cooking'),
  'desks:desks': prefs => cut(roomPicture(prefs, { scene: 'code', sign: 'Working', tint: 0 }), [0, 0, 288, 172]),
  'desks:faces': smallCubes,
  'house:grow': prefs => cube(prefs, 'house', WHOLE),
  'house:nap': prefs => cube(prefs, 'napping', WHOLE),
  'path:walk': walk,
  'path:off': () => appList,
  'tasks:cubes': smallCubes,
  'tasks:count': prefs => written(prefs, '3', 'running', 48),
  'tasks:off': prefs => cube(prefs, 'resting'),
  'step:real': prefs => written(prefs, 'Compiling…', 'Reading LESSONS.md'),
  'step:kind': prefs => written(prefs, 'Compiling…', 'Reading'),
  'step:off': prefs => written(prefs, 'Compiling…', ''),
}

// A choice that is not picked looks paler.
export function sample(prefs: Prefs, key: string, value: string, isPicked: boolean): string {
  const source = PICTURES[`${key}:${value}`]?.(prefs) ?? framed('', CUBE)

  return isPicked ? source : source.replace('<svg ', '<svg style="opacity:.62" ')
}

// THE SWITCH: a small cube on a rail. Awake is on, asleep is off.
export const SWITCH = { width: 52, height: 28 } as const
export function switchPicture(color: string, isOn: boolean): string {
  const face = isOn
    ? '<circle cx="34" cy="13" r="2.1" fill="#1a1a1a"/><circle cx="42" cy="13" r="2.1" fill="#1a1a1a"/><path d="M35.5 18q2.5 2.2 5 0" fill="none" stroke="#1a1a1a" stroke-width="1.6" stroke-linecap="round"/>'
    : '<path d="M7.5 13.5q2.5 2 5 0M15.5 13.5q2.5 2 5 0" fill="none" stroke="#1a1a1a" stroke-width="1.8" stroke-linecap="round"/>'
  const paint = isOn ? color : GREY

  return framed(`<rect x="1" y="4" width="50" height="20" rx="10" fill="${paint}" fill-opacity="${isOn ? '.28' : '.16'}" stroke="${paint}" stroke-opacity="${isOn ? '1' : '.6'}"/><rect x="${isOn ? 26 : 2}" y="2" width="24" height="24" rx="6.5" fill="${paint}"/>${face}`, [0, 0, 52, 28])
}

// A small sign for each tip and each kind of token. One without its own gets a light bulb.
const SIGNS: Record<string, string> = {
  break: 'M20 13v7l5 3M20 9a11 11 0 1 0 .1 0',
  long: 'M12 12h16M12 18h16M12 24h16M12 30h9',
  limit: 'M9 26a11 11 0 0 1 22 0M20 26l6-8',
  small: 'M10 10h14v14H10zM27 27h5v5h-5z',
  search: 'M18 10a8 8 0 1 0 .1 0M24 24l7 7',
  fresh: 'M22 10h8v20h-8M9 20h14M18 15l5 5-5 5',
  written: 'M11 29l2-7 13-13 5 5-13 13zM23 12l5 5',
  saved: 'M10 22v8h20v-8M20 9v14M15 18l5 5 5-5',
  reread: 'M28 14a10 10 0 1 0 2 7M29 8v7h-7',
  setup: 'M11 13h18M11 20h18M11 27h18M16 10v6M24 17v6M14 24v6',
}
const BULB = 'M16 27h8M17 31h6M16 24c-7-5-4-14 4-14s11 9 4 14z'

export function signPicture(color: string, tip: string, isOn: boolean): string {
  const paint = isOn ? color : GREY

  return framed(`<rect x="1" y="1" width="38" height="38" rx="10" fill="${paint}" fill-opacity=".14" stroke="${paint}" stroke-opacity=".5"/><path d="${SIGNS[tip] ?? BULB}" fill="none" stroke="${paint}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`, [0, 0, 40, 40])
}
