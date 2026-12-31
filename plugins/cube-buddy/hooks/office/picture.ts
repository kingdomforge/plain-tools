// THE OFFICE, part 3: the picture of a room. One small cube for each helper, in
// the person's own style, acting out what view.ts says. The desk and what the cube
// does at it are in scenes.ts. The same picture is a helper's workstation beside
// the chat and above the message box.
import type { Prefs, Room, Scene, Sign } from '../../types'
import { COLORS, CUBE_CSS, makeKit, type Kit, type LookName } from '../cube'
import { choice } from '../settings'
import { styleOf } from '../scene'
import { box, CSS, desk, dot, line, moving, ROOM, SCENES } from './scenes'

export { ROOM } from './scenes'

// Each helper has its own color, in this order.
export const TINTS = [COLORS['green']!, COLORS['pink']!, COLORS['blue']!, COLORS['purple']!, COLORS['gold']!, COLORS['orange']!, '#06b6d4', '#14b8a6']
export const tintOf = (tint: number): string => TINTS[tint % TINTS.length]!

const SIGN_COLORS: Record<Sign, string> = {
  Working: '#4ade80', 'Quiet for 5 minutes': '#fbbf24', Waiting: '#7dd3fc', Asleep: '#c4b5fd',
  Finished: '#bef264', Stopped: '#d6d3d1', Failed: '#fca5a5',
}
const BACK = '#262624'

// A wall: a dark shade of the helper's color.
const wallOf = (hex: string): string =>
  '#' + [1, 3, 5].map(at => Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.19 + parseInt(BACK.slice(at, at + 2), 16) * 0.81).toString(16).padStart(2, '0')).join('')

const kits = new Map<string, Kit>()
function kitFor(prefs: Prefs, hex: string): Kit {
  const look = choice(prefs, 'look') as LookName
  const name = `${look} ${hex}`
  const kit = kits.get(name) ?? makeKit(look, hex)
  kits.set(name, kit)

  return kit
}

// The person's movement and speed, as for the big cube. A workstation can have a
// movement of its own, chosen on the tab "Visuals".
const style = (prefs: Prefs, visual = ''): string => styleOf(prefs, CUBE_CSS + CSS, { mode: 'working', tool: '', step: '', word: '', visual, floor: 0 })

// A room fills its card, up to `most` times its own measure.
const picture = (inside: string, most = 2): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ROOM.width} ${ROOM.height}" width="${ROOM.width * most}" height="${ROOM.height * most}">${inside}</svg>`

// The sign in the corner. Its width is reckoned from the number of letters.
function chip(sign: Sign): string {
  const width = Math.round(sign.length * 7.3 + 20)

  return box(ROOM.width - 12 - width, 10, width, 24, 12, BACK, ' opacity=".92"') +
    `<text x="${ROOM.width - 12 - width / 2}" y="27" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="13.5" font-weight="600" fill="${SIGN_COLORS[sign]}">${sign}</text>`
}

export function roomPicture(prefs: Prefs, room: Pick<Room, 'scene' | 'sign' | 'tint'>): string {
  const hex = tintOf(room.tint)
  const kit = kitFor(prefs, hex)

  return picture(`${style(prefs, `${room.scene}-desk`)}${kit.defs}${box(0, 0, ROOM.width, ROOM.height, 10, wallOf(hex))}${SCENES[room.scene](kit)}${chip(room.sign)}`)
}

// Nobody is in: an empty desk, a lamp left on, a plant and a warm cup.
export function emptyPicture(prefs: Prefs): string {
  return picture(style(prefs) + box(0, 0, ROOM.width, ROOM.height, 10, '#2c2a33') +
    box(26, 22, 62, 52, 6, '#1e293b', ' stroke="#64748b" stroke-width="4"') + dot(68, 40, 9, '#fde68a') + line('M57 22v52M26 48h62', '#64748b', 3) +
    '<path class="m2 lamp" d="M162 80L120 146h94z" fill="#fde68a" opacity=".22"/>' + desk +
    line('M162 146V104L176 76', '#94a3b8', 5) + '<path d="M164 68l24 4l-4 20l-30 -12z" fill="#f59e0b"/>' +
    box(96, 98, 34, 36, 8, '#7c6f8f') + line('M113 134v12', '#7c6f8f', 6) +
    box(222, 122, 26, 24, 4, '#b45309') + moving('m1 leaves', line('M235 122q-4 -20 -18 -24M235 122q0 -28 6 -36M235 122q6 -16 20 -20', '#4ade80', 7)) +
    box(56, 128, 20, 18, 4, '#38bdf8') + line('M76 133q9 3 0 9', '#38bdf8', 3) +
    line('M62 122q-5 -6 0 -12', '#e2e8f0', 2.5, ' class="m2 steam"') + line('M70 122q5 -6 0 -12', '#e2e8f0', 2.5, ' class="m2 steam p2"'), 1)
}
