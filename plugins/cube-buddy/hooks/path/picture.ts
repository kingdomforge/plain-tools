// THE PATH'S PICTURE. The cube walks past one lantern for each step of Claude's
// list. A finished step's lantern burns, and the path ends at the cube's house.
import type { Path } from '../../types'
import { CUBE_CSS } from '../cube'
import { hexOf, kitOf, minis, paceOf, styleOf, type Shot } from '../scene'
import { choice } from '../settings'
import { kindOf, type WorkId } from '../work'
import { placeIn } from './steps'

export const WIDEST = 760
const GROUND = 104
const GREY = '#8b8b8b'
// Seconds the walk takes, and the moment the bubble comes up after it.
const WALK = 1.5
const BUBBLE = 1.9

// The small drawing in the bubble, for each kind of real work.
const ICONS: Record<WorkId, string> = {
  thinking: 'M-6 0h.1M0 0h.1M6 0h.1',
  asking: 'M-4 -4q0 -4 4 -4t4 4q0 3 -4 4.500v2M0 7.500h.1',
  reading: 'M-2 -7a5.500 5.500 0 1 0 .1 0M2 3l5 5',
  writing: 'M-7 7l2 -5l9 -9l3 3l-9 9Z',
  command: 'M-7 -5l5 5l-5 5M1 5h7',
  web: 'M-7.500 0a7.500 7.500 0 1 0 15 0a7.500 7.500 0 1 0 -15 0M-7 0H7M0 -7.500q-5 7.500 0 15M0 -7.500q5 7.500 0 15',
  helpers: 'M-8 -3h7v7h-7ZM2 -5h6v6h-6Z',
  skill: 'M0 -8q1 7 8 8q-7 1 -8 8q-1 -7 -8 -8q7 -1 8 -8Z',
  tool: 'M0 -3.500a3.500 3.500 0 1 0 .1 0M0 -8v2M0 6v2M-8 0h2M6 0h2M-5.500 -5.500l1.500 1.500M4 4l1.500 1.500M5.500 -5.500l-1.500 1.500M-4 4l-1.500 1.500',
}
const BITS = ['#f472b6', '#38bdf8', '#fde047', '#4ade80']

const plain = (text: string): string =>
  text.replace(/[\u0000-\u001f]/g, ' ').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const round = (value: number): number => Math.round(value * 10) / 10

// Breaks a name into lines. What doesn't fit ends in "…"; hovering shows it all.
export function linesOf(name: string, letters: number, most: number): string[] {
  const lines: string[] = ['']

  for (const word of name.split(' ').map(one => (one.length > letters ? `${one.slice(0, letters - 1)}…` : one))) {
    const last = lines[lines.length - 1] ?? ''
    const longer = last === '' ? word : `${last} ${word}`

    if (last !== '' && longer.length > letters) {
      lines.push(word)
    } else {
      lines[lines.length - 1] = longer
    }
  }
  if (lines.length <= most) {
    return lines
  }
  const end = lines[most - 1] ?? ''

  return [...lines.slice(0, most - 1), end.endsWith('…') ? end : `${end.slice(0, letters - 1)}…`]
}

export const PATH_CSS = `
.name{font:500 12.5px system-ui,"Segoe UI",sans-serif;fill:${GREY}}.now{font-weight:700;font-size:13.5px}.alone{font-size:15px}
.walk{animation:walk ${WALK}s cubic-bezier(.45,.05,.4,1) both}@keyframes walk{from{transform:translateX(var(--from))}to{transform:translateX(0px)}}
.track{animation:track ${WALK}s cubic-bezier(.45,.05,.4,1) both}@keyframes track{from{stroke-dashoffset:var(--left)}to{stroke-dashoffset:0}}
.m1.stands .legA,.m1.stands .legB{animation:none}.m1.walk .legA,.m1.walk .legB{animation:step .3s ease-in-out 5}.m1.walk .legB{animation-delay:-.15s}
.lights{animation:lights .8s ease-out both;transform-box:fill-box;transform-origin:center}@keyframes lights{0%{transform:scale(0)}60%{transform:scale(1.5)}100%{transform:scale(1)}}
.glows{animation:glows 1.1s ease-in-out infinite}@keyframes glows{50%{opacity:.55}}
.bubble{animation:bubble ${BUBBLE}s linear both}@keyframes bubble{0%,78%{opacity:0}100%{opacity:1}}
.hops{animation:hops .8s ease-in-out infinite}@keyframes hops{50%{transform:translateY(-20px)}}
.bit{animation:bit 2.6s linear infinite;transform-box:fill-box;transform-origin:center}@keyframes bit{from{transform:translateY(-12px) rotate(0deg)}to{transform:translateY(82px) rotate(25deg);opacity:0}}`

// `width` is the room in points, `at` the time now. Both make the picture fit:
// drawn again in the middle of the walk, the cube goes on from where it was.
export function pathPicture(shot: Shot, path: Path, width: number, at: number): { source: string; alt: string; width: number; height: number } {
  const { prefs, tasks } = shot
  const now = { ...shot.now, visual: 'path' }
  const kit = kitOf(prefs, now)
  const color = hexOf(prefs, now)
  const { steps } = path
  const place = placeIn(steps)
  const isHome = place === steps.length

  const wide = Math.max(300, Math.min(WIDEST, width))
  const hasNames = wide >= 560
  const size = Math.min(wide >= 640 ? 4 : 3, steps.length)
  const first = Math.max(0, Math.min(place - 1, steps.length - size))
  const later = steps.length - first - size
  const left = first > 0 ? 46 : 6
  const home = hasNames ? 124 : 106
  const gap = (wide - left - home) / size
  const house = wide - (hasNames ? 40 : 30)

  // How many lines the names need. All steps count, so the height stays the same
  // while the cube walks and the chat above it never jumps.
  const least = (wide - (steps.length > size ? 46 : 6) - home) / size
  const linesFor = (name: string, room: number, isHere: boolean): string[] =>
    hasNames ? linesOf(name, Math.floor((room - 6) / (isHere ? 6.9 : 6.5)), 3) : linesOf(name, Math.floor((wide - 10) / 7.9), 2)
  const rows = Math.max(1, ...steps.map(one => linesFor(one.name, least, true).length))
  const foot = hasNames ? 125 + rows * 17 : 131 + rows * 19

  const lampAt = (step: number): number => left + gap * (step - first + 0.5)
  const cubeAt = (step: number): number =>
    step >= steps.length ? house - (hasNames ? 58 : 44) : step < first ? 0 : lampAt(step) - 27
  const groundAt = (x: number): number => GROUND + Math.sin((x / wide) * Math.PI * 3) * 5
  const way = (end: number): string =>
    Array.from({ length: 25 }, (_, i) => (end * i) / 24).map((x, i) => `${i === 0 ? 'M' : 'L'}${round(x)} ${round(groundAt(x) + 4)}`).join('')

  const here = cubeAt(place)
  const before = path.from < 0 ? here - 26 : cubeAt(Math.min(path.from, steps.length))
  const past = Math.max(0, (at - path.movedAt) / 1000)
  const walks = past < BUBBLE * paceOf(prefs)
  const since = walks ? ` style="animation-delay:-${round(past)}s"` : ''

  let art = `<path d="${way(wide - 6)}" fill="none" stroke="${GREY}" stroke-opacity=".35" stroke-width="7" stroke-linecap="round"/>`
  art += `<path class="${walks ? 'm1 track' : ''}" pathLength="100" stroke-dasharray="100 200" style="--left:${round(Math.max(0, 100 - (before / here) * 100))}${walks ? `;animation-delay:-${round(past)}s` : ''}" d="${way(here)}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`

  steps.slice(first, first + size).forEach((one, i) => {
    const step = first + i
    const x = lampAt(step)
    const isLit = one.state === 'done'
    const isHere = step === place
    const isFresh = walks && isLit && step === path.from
    const tick = isLit && shot.isCalm !== true ? '<path d="M-4.500 -37l3.500 3.500l6 -7" fill="none" stroke="#5b2a04" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>' : ''
    const light = isLit ? `<circle${isFresh ? ` class="m1 lights"${since}` : ''} cy="-37" r="27" fill="${color}" opacity=".2"/>` : ''
    const lamp = isLit ? `fill="#fbbf24" stroke="${color}"` : isHere ? `class="m1 glows" fill="#b45309" stroke="${color}"` : `fill="${GREY}" fill-opacity=".27" stroke="${GREY}"`
    art += `<g transform="translate(${round(x + 9)} ${round(groundAt(x) + 2)})"><title>${plain(one.name)}${isLit ? ' (done)' : ''}</title>${light}<path d="M0 0V-26M-7 0H7" stroke="${GREY}" stroke-width="3.500" stroke-linecap="round"/><path d="M-6 -48Q0 -56 6 -48" fill="none" stroke="${GREY}" stroke-width="2.500"/><rect x="-9" y="-48" width="18" height="22" rx="5" stroke-width="2" ${lamp}/>${tick}</g>`

    if (hasNames) {
      art += linesFor(one.name, gap, isHere).map((line, row) => `<text class="name${isHere ? ' now' : ''}"${isHere ? ` style="fill:${color}"` : ''} x="${round(x)}" y="${132 + row * 17}" text-anchor="middle">${plain(line)}</text>`).join('')
    }
  })
  const open = steps[place]

  if (!hasNames && open !== undefined) {
    // Little room: only the open step has its name, on lines of its own.
    art += linesFor(open.name, wide, true)
      .map((line, row) => `<text class="name now alone" style="fill:${color}" x="${wide / 2}" y="${140 + row * 19}" text-anchor="middle">${plain(line)}</text>`).join('')
  }
  if (first > 0) {
    art += `<text class="name" x="2" y="92">${first} done</text>`
  }
  if (later > 0) {
    art += `<text class="name" x="${house}" y="${hasNames ? 132 : 46}" text-anchor="middle">+${later} more</text>`
  }
  const wall = isHome ? '#fed7aa' : GREY
  const hole = isHome ? '#9a3412' : '#00000055'
  art += `<g transform="translate(${house} ${round(groundAt(house) + 2)}) scale(${hasNames ? 1 : 0.8})"><path d="M-25 0V-29H25V0Z" fill="${wall}"${isHome ? '' : ' fill-opacity=".45"'}/><path d="M-32 -27L0 -54L32 -27Z" fill="${isHome ? color : GREY}"/><rect x="-17" y="-22" width="12" height="11" rx="2" fill="${isHome ? '#fbbf24' : hole}"/><path d="M5 0V-19H17V0Z" fill="${hole}"/></g>`

  // Something is not done: at the house the cube stands, with no cheer.
  const isCheering = isHome && shot.isCalm !== true
  const cube = isHome && !isCheering
    ? `<g class="m2 bob">${kit.legs('m1')}${kit.body({ look: [4, -1], mouth: 'M-6 -35H6' })}${kit.arm('M-38 -48Q-58 -38 -46 -24', -45, -23)}${kit.arm('M38 -48Q58 -38 46 -24', 45, -23)}</g>`
    : isHome
    ? `<g class="m1 hops">${kit.legs('m1')}${kit.body({ mouth: 'M-9 -41Q0 -28 10 -41' })}${kit.arm('M-38 -50Q-66 -60 -58 -90', -58, -92)}${kit.arm('M38 -50Q66 -60 58 -90', 58, -92)}</g>`
    : `<g class="m2 bob">${kit.legs('m1')}${kit.body({ look: [2.5, 0] })}${kit.arm('M-38 -48Q-58 -38 -46 -24', -45, -23)}${kit.arm('M38 -50Q56 -52 64 -64', 65, -65)}</g>`
  const kind = now.mode === 'asking' ? 'asking' : kindOf(now.tool).id
  const bubble = isHome ? '' : `<g${walks ? ` class="m1 bubble"${since}` : ''}><g transform="translate(${round(Math.max(-26, 17 - here))} 22)"><circle r="15" fill="#fff" stroke="${GREY}" stroke-opacity=".35"/><circle cx="12" cy="17" r="3.500" fill="#fff"/><path d="${ICONS[kind]}" fill="none" stroke="#7c2d12" stroke-width="${kind === 'thinking' ? 3.6 : 2.4}" stroke-linecap="round" stroke-linejoin="round"/></g></g>`
  art += `<g transform="translate(${round(here)} 0)"><g class="m1 ${walks ? 'walk' : 'stands'}" style="--from:${round(before - here)}px${walks ? `;animation-delay:-${round(past)}s` : ''}"><g transform="translate(0 ${round(groundAt(here) + 3)}) scale(.56)">${cube}</g>${bubble}</g></g>`

  if (isCheering) {
    art += Array.from({ length: 12 }, (_, i) => `<rect class="m1 bit" style="animation-delay:-${round(i * 0.23)}s" x="${round(wide * (0.06 + i * 0.078))}" y="6" width="5" height="9" rx="1.500" fill="${BITS[i % 4]}"/>`).join('')
  }
  // The small cubes of the background tasks wait under the path.
  const small = minis(kit, tasks, choice(prefs, 'tasks'))
  const height = foot + small.height
  art += `<g transform="translate(${wide / 2 - 180} ${foot})">${small.art}</g>`

  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${height}" width="${wide}" height="${height}">${styleOf(prefs, CUBE_CSS + PATH_CSS, now)}${kit.defs}${art}</svg>`,
    alt: open === undefined ? (steps.length === 1 ? 'The step is done' : `All ${steps.length} steps are done`) : `Step ${place + 1} of ${steps.length}: ${open.name}`,
    width: wide, height,
  }
}
