// PUTS A PICTURE TOGETHER: the cube's visual, its word and the small cubes.
import type { Now, Prefs, Task } from '../types'
import { COLORS, CUBE_CSS, makeKit, type Kit, type LookName } from './cube'
import { choice, motionOf } from './settings'
import { visualOf } from './visuals/index'
import { kindOf } from './work'

export const WIDTH = 360
const HEIGHT = 212
const PER_ROW = 12
const MOST = 24

// `isCalm`: something is not done, so the path has no cheer.
export type Shot = { prefs: Prefs; now: Now; tasks: readonly Task[]; step: string; own?: string; isCalm?: boolean }

const kits = new Map<string, Kit>()

// The color for each kind of work, when the person picks "Changes with the work".
const WORK_COLORS: Record<string, string> = {
  thinking: COLORS['purple']!, asking: COLORS['gold']!, reading: COLORS['blue']!, writing: COLORS['green']!,
  command: COLORS['orange']!, web: '#06b6d4', helpers: COLORS['pink']!, skill: '#d946ef', tool: '#14b8a6',
}
const MOMENT_COLORS: Record<string, string> = { waiting: COLORS['orange']!, asking: COLORS['gold']!, done: COLORS['green']!, resting: COLORS['blue']! }

export function hexOf(prefs: Prefs, now: Now): string {
  const color = choice(prefs, 'color')
  const orange = COLORS['orange']!

  if (color === 'own') {
    return prefs.choices['ownColor'] ?? orange
  }
  if (color === 'work') {
    return MOMENT_COLORS[now.mode] ?? WORK_COLORS[kindOf(now.tool).id] ?? orange
  }
  if (color === 'surprise') {
    const all = [...Object.values(COLORS), '#06b6d4', '#14b8a6', '#d946ef']
    const sum = [...now.word].reduce((total, letter) => total * 31 + letter.charCodeAt(0) >>> 0, 7)

    return all[sum % all.length] ?? orange
  }

  return COLORS[color] ?? orange
}

export function kitOf(prefs: Prefs, now: Now): Kit {
  const look = choice(prefs, 'look') as LookName
  const hex = hexOf(prefs, now)
  const name = `${look} ${hex}`
  const kit = kits.get(name) ?? makeKit(look, hex)
  kits.set(name, kit)

  return kit
}

// How much longer a movement takes than it does at normal speed.
export const paceOf = (prefs: Prefs): number => ({ slow: 1.7, normal: 1, fast: 0.65 })[choice(prefs, 'speed')] ?? 1

export function styleOf(prefs: Prefs, css: string, now: Now): string {
  const motion = motionOf(prefs, now.visual)
  const pace = paceOf(prefs)
  const timed = pace === 1 ? css : css.replace(/(-?\d*\.?\d+)s\b/g, (_, n: string) => `${Math.round(Number(n) * pace * 100) / 100}s`)
  const hold = motion === 'still' ? '.m1,.m2{animation:none!important}' : motion === 'mix' ? '.m2{animation:none!important}' : ''

  return `<style>${timed}${hold}
.word{font:700 25px system-ui,sans-serif;fill:${hexOf(prefs, now)}}.step{font:500 15px system-ui,sans-serif;fill:#8b8b8b}</style>`
}

const safe = (text: string): string => text.replaceAll("'", '’').replace(/[&<>"]/g, ' ')

// The small cubes: one for each background task or helper.
export function minis(kit: Kit, tasks: readonly Task[], how: string): { art: string; height: number } {
  if (how === 'off' || tasks.length === 0) {
    return { art: '', height: 0 }
  }
  if (how === 'count') {
    const running = tasks.filter(one => !one.isDone).length

    return { art: `<text class="step" x="180" y="18" text-anchor="middle">${running} running in the background</text>`, height: 26 }
  }
  const shown = tasks.slice(0, MOST)
  const rows = Math.ceil(shown.length / PER_ROW)
  const art = shown.map((one, at) => {
    const inRow = Math.min(PER_ROW, shown.length - Math.floor(at / PER_ROW) * PER_ROW)

    return kit.mini(180 + ((at % PER_ROW) - (inRow - 1) / 2) * 29, 20 + Math.floor(at / PER_ROW) * 34, one.name, one.isDone, at)
  }).join('')
  const more = tasks.length > MOST ? `<text class="step" x="180" y="${rows * 34 + 14}" text-anchor="middle">and ${tasks.length - MOST} more</text>` : ''

  return { art: art + more, height: rows * 34 + 6 + (more === '' ? 0 : 20) }
}

type Parts = { style: string; defs: string; art: string; height: number }

function partsOf(shot: Shot, hasWords: boolean, hasPicture = true): Parts {
  const { prefs, now, tasks, step, own } = shot
  const kit = kitOf(prefs, now)
  const visual = visualOf(now.visual)
  const small = minis(kit, tasks, choice(prefs, 'tasks'))
  const showsWord = hasWords && choice(prefs, 'word') === 'on' && now.word !== ''
  const showsStep = showsWord && step !== '' && step !== now.word
  let height = HEIGHT
  let art = hasPicture ? own ?? visual.draw(kit, now.floor) : ''

  if (showsWord) {
    height += 34
    art += `<text class="word" x="180" y="${height - 8}" text-anchor="middle">${safe(now.word)}</text>`
  }
  if (showsStep) {
    height += 22
    art += `<text class="step"${step.length > 38 ? ' style="font-size:13.5px"' : ''} x="180" y="${height - 6}" text-anchor="middle">${safe(step)}</text>`
  }
  art += `<g transform="translate(0 ${height})">${small.art}</g>`

  return { style: styleOf(prefs, CUBE_CSS + (own === undefined && hasPicture ? visual.css : ''), now), defs: kit.defs, art, height: height + small.height }
}

// What stands under the picture (word, step, small cubes) as a drawing of its
// own, if there is any. With it apart, a new word leaves the picture's drawing as
// it was, so its movement goes on.
export function underneath(shot: Shot): { source: string; ratio: number } | undefined {
  const { style, defs, art, height } = partsOf(shot, true, false)
  const tall = height - HEIGHT

  return tall === 0 ? undefined : {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${HEIGHT} ${WIDTH} ${tall}" width="${WIDTH}" height="${tall}">${style}${defs}${art}</svg>`,
    ratio: tall / WIDTH,
  }
}

const describe = (shot: Shot): string =>
  `${shot.now.word || visualOf(shot.now.visual).name}: ${visualOf(shot.now.visual).note}`

// A picture on its own: for the chat row, the strip and the settings panel.
export function card(shot: Shot, hasWords = true): { source: string; alt: string; ratio: number } {
  const { style, defs, art, height } = partsOf(shot, hasWords)

  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}">${style}${defs}${art}</svg>`,
    alt: describe(shot), ratio: height / WIDTH,
  }
}

const LIGHTS = [[4, 14, 5], [9, 34, 8], [6, 58, 6], [21, 9, 5], [12, 80, 7], [84, 12, 7], [91, 28, 5], [96, 46, 8], [87, 60, 5], [30, 90, 4]] as const

// The picture behind the chat. The cube stands in a lower corner, `width`
// points wide, or not at all when `width` is 0.
export function backdrop(shot: Shot, width: number): { source: string; alt: string } {
  const { prefs, now } = shot
  const color = hexOf(prefs, now)
  const lights = choice(prefs, 'lights') === 'off' ? '' : LIGHTS.map(([x, y, r], at) =>
    `<circle class="m1 light" style="animation-delay:-${at * 1.7}s" cx="${x}%" cy="${y}%" r="${r}" fill="${color}" opacity=".3"/>`).join('')
  const lightCss = '.light{animation:light 11s ease-in-out infinite alternate}@keyframes light{from{transform:translate(0px,0px);opacity:.34}to{transform:translate(34px,-44px);opacity:.1}}'
  let cube = ''
  let style = styleOf(prefs, lightCss, now)
  let defs = ''

  if (width > 0) {
    const parts = partsOf(shot, true)
    const scale = Math.round((width / WIDTH) * 1000) / 1000
    const isLeft = choice(prefs, 'side') === 'left'
    // The room under the cube is for the settings button.
    const lift = Math.round(parts.height * scale + 46)
    style = styleOf(prefs, CUBE_CSS + lightCss + (shot.own === undefined ? visualOf(shot.now.visual).css : ''), now)
    defs = parts.defs
    // This empty frame starts at the corner itself, so the cube is never cropped.
    cube = `<svg x="${isLeft ? '0' : '100%'}" y="100%" width="1" height="1" overflow="visible"><g transform="translate(${isLeft ? 14 : -(width + 14)} ${-lift}) scale(${scale})">${parts.art}</g></svg>`
  }

  return { source: `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${style}${defs}${lights}${cube}</svg>`, alt: width > 0 ? describe(shot) : 'Soft lights' }
}
