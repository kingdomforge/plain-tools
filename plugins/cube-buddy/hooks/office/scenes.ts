// THE WORKSTATIONS. Every workstation is drawn here and nowhere else: the cube at
// its desk with what it works on. The office and the helpers' workstations show
// it on a wall with a sign (picture.ts), the big cube without them
// (../visuals/desks.ts). Measures: 288 by 172, the desk's feet at the bottom.
// Movements: m1 = the cube and what it does, m2 = the small things around it.
import type { Scene } from '../../types'
import type { Face, Kit } from '../cube'

export const ROOM = { width: 288, height: 172 } as const

export const line = (d: string, color: string, width: number, more = ''): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`
export const box = (x: number, y: number, w: number, h: number, r: number, fill: string, more = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${more}/>`
export const dot = (x: number, y: number, r: number, fill: string, more = ''): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${more}/>`
export const moving = (name: string, art: string): string => `<g class="${name}">${art}</g>`

export const desk = box(30, 146, 228, 10, 5, '#a16207') + line('M46 156V167M242 156V167', '#a16207', 8)
const screen = (inside: string): string =>
  box(150, 76, 92, 60, 7, '#475569') + box(155, 81, 82, 50, 4, '#0f172a') + '<path d="M188 136h16l5 10h-26z" fill="#64748b"/>' + inside
const sheet = box(160, 84, 66, 62, 4, '#fdf6e3')

// The cube behind the desk. `art` is in the cube's own measures.
const sit = (kit: Kit, move: string, face: Face, tilt = 0, art = ''): string =>
  `<g transform="translate(88 166) scale(.98)"><g transform="rotate(${tilt} 0 -20)"><g class="${move}">${kit.body(face)}${art}</g></g></g>`
// The working arm, drawn over the desk. It moves with the cube.
const hand = (kit: Kit, move: string, path: string, x: number, y: number): string => moving(move, kit.arm(path, x, y))

const zzz = line('M136 92h10l-10 11h10', '#c7d2fe', 3.5, ' class="m2 z1"') + line('M154 72h13l-13 14h13', '#c7d2fe', 3.5, ' class="m2 z2"') + line('M176 48h16l-16 17h16', '#c7d2fe', 3.5, ' class="m2 z3"')

export const SCENES: Record<Scene, (kit: Kit) => string> = {
  // Code on a screen, typed line by line.
  code: kit => sit(kit, 'm1 type', { look: [3, 1] }) + desk + screen(
    line('M163 91h30', '#34d399', 4, ' class="m2 typed t1"') + line('M169 101h44', '#38bdf8', 4, ' class="m2 typed t2"') +
    line('M169 111h28', '#f472b6', 4, ' class="m2 typed t3"') + line('M163 121h50', '#fbbf24', 4, ' class="m2 typed t4"')) +
    hand(kit, 'm1 type', 'M124 120Q140 126 142 140', 142, 141),
  // A text being written by hand.
  paper: kit => sit(kit, 'm1 lean', { look: [3, 3] }) + desk +
    `<g transform="rotate(-5 196 118)">${sheet}${line('M170 97h44M170 107h38M170 117h46', '#b9a98a', 3.5)}${line('M170 127h20', '#b9a98a', 3.5, ' class="m2 typed t4"')}</g>` +
    moving('m1 scribble', line('M170 134L148 112', '#fbbf24', 7) + '<path d="M174 138l-7 -2l4 -5z" fill="#1f2937"/>' + kit.arm('M116 118Q136 106 148 112', 149, 113)),
  // An open book, page by page, the eyes going along the lines.
  read: kit => sit(kit, 'm1 sway', { look: [2, 3], eyes: 'm2 scan' }) + desk +
    '<path d="M139 104Q165 96 189 108Q213 96 239 104V146Q213 138 189 148Q165 138 139 146Z" fill="#fdf6e3"/>' + line('M189 108V148', '#b9a98a', 2.5) +
    line('M149 112q16 -4 30 3M149 122q16 -4 30 3M149 132q16 -4 30 3M199 115q14 -7 30 -3M199 125q14 -7 30 -3M199 135q14 -7 30 -3', '#b9a98a', 3) +
    moving('m2 flip', '<path d="M189 108Q209 98 228 104V138Q208 134 189 148Z" fill="#fffaf0" stroke="#d6c7a8" stroke-width="1.5"/>') +
    hand(kit, 'm1 sway', 'M124 122Q134 132 141 130', 143, 129),
  // An existing text being changed: a red pen crosses a word out and writes above it.
  edit: kit => sit(kit, 'm1 lean', { look: [3, 3] }) + desk +
    box(154, 80, 82, 66, 4, '#fdf6e3') + line('M164 92h60M164 134h62M164 141h34M164 119h16M214 119h12', '#b9a98a', 3.5) +
    line('M186 119h22', '#8a7a5c', 3.5) + line('M183 120l28 -3', '#dc2626', 3.5, ' class="m2 strike"') +
    line('M186 108q3 -7 6 -1t6 0t6 0t6 -1', '#dc2626', 3, ' class="m2 typed t4"') +
    moving('m1 redpen', line('M184 122L156 98', '#ef4444', 7) + '<path d="M188 126l-8 -3l5 -5z" fill="#1f2937"/>' + kit.arm('M116 118Q136 92 158 99', 159, 100)),
  // Tests: a list whose lines get their ticks one after the other.
  test: kit => sit(kit, 'm1 peer', { look: [3, 2] }) + desk +
    box(156, 66, 84, 80, 6, '#b45309') + box(161, 73, 74, 69, 3, '#fdf6e3') + box(184, 61, 28, 11, 4, '#94a3b8') +
    [84, 99, 114, 129].map((y, at) => box(168, y - 5, 10, 10, 2, '#e2e8f0', ' stroke="#64748b" stroke-width="1.5"') + line(`M186 ${y}h${[40, 32, 42, 28][at]}`, '#b9a98a', 3.5) +
      line(`M169 ${y - 1}l4 5l8 -11`, '#16a34a', 3.5, ` class="m1 ticked k${at + 1}"`)).join('') +
    hand(kit, 'm1 peer', 'M124 120Q138 134 152 126', 154, 125),
  // A film or a picture being made: a film strip, one frame being chosen.
  film: kit => sit(kit, 'm1 sway', { look: [3, 2] }) + desk +
    box(140, 92, 112, 52, 4, '#1f2937') + [146, 159, 172, 185, 198, 211, 224, 237].map(x => box(x, 96, 7, 6, 1.5, '#e2e8f0') + box(x, 134, 7, 6, 1.5, '#e2e8f0')).join('') +
    [145, 181, 217].map((x, at) => box(x, 106, 31, 24, 2, '#7dd3fc') + `<path d="M${x} 130l${[10, 17, 8][at]} -14l8 9l5 -5l${[8, 1, 10][at]} 10z" fill="#15803d"/>` + dot(x + [23, 8, 22][at]!, 112, 3.5, '#fde047')).join('') +
    moving('m2 pick', '<rect x="178" y="103" width="37" height="30" rx="3" fill="none" stroke="#facc15" stroke-width="4"/>') +
    // The scissors that cut it, held over the strip.
    moving('m1 snip', line('M165 80L190 95M165 95L190 80', '#cbd5e1', 4) + '<circle cx="161" cy="77" r="6" fill="none" stroke="#f87171" stroke-width="3.5"/><circle cx="161" cy="98" r="6" fill="none" stroke="#f87171" stroke-width="3.5"/>' + kit.arm('M116 112Q132 92 154 90', 155, 90)),
  // The work being kept: a sheet going into a box.
  save: kit => sit(kit, 'm1 lean', { look: [3, 2] }) + desk +
    '<path d="M160 108l-12 -14h30l8 14zM240 108l12 -14h-30l-8 14z" fill="#d97706"/>' + box(160, 106, 80, 12, 0, '#78350f') +
    moving('m1 stow', `<g transform="rotate(6 200 96)">${box(182, 68, 38, 50, 3, '#fdf6e3')}${line('M189 78h24M189 87h18M189 96h24', '#b9a98a', 3)}</g>` + kit.arm('M110 110Q146 66 182 80', 183, 81)) +
    box(160, 112, 80, 34, 3, '#f59e0b') + box(186, 122, 28, 11, 2, '#fdf6e3') + line('M192 127.5h16', '#92400e', 2.5),
  // A magnifying glass going over a pile of files.
  search: kit => sit(kit, 'm1 peer', { look: [3, 2] }) + desk +
    box(160, 126, 84, 20, 3, '#d97706') + box(166, 108, 72, 18, 3, '#f59e0b') + box(162, 92, 76, 16, 3, '#fbbf24') +
    line('M174 100h30M178 117h34M172 136h40', '#78350f', 3) +
    moving('m1 sweep', dot(172, 104, 16, '#bae6fd', ' opacity=".4"') + '<circle cx="172" cy="104" r="16" fill="none" stroke="#e2e8f0" stroke-width="5"/>' +
      line('M161 116L148 130', '#e2e8f0', 6) + kit.arm('M110 124Q130 142 148 130', 148, 130)),
  // A web page with a turning globe.
  web: kit => sit(kit, 'm1 peer', { look: [3, 0] }) + desk + screen(
    box(161, 86, 70, 7, 3.5, '#334155') + '<circle cx="179" cy="112" r="12" fill="none" stroke="#38bdf8" stroke-width="3"/>' + line('M167 112h24', '#38bdf8', 2) +
    moving('m2 globe', line('M179 100q-9 12 0 24q9 -12 0 -24', '#38bdf8', 2)) + line('M200 105h28M200 113h22M200 121h26', '#94a3b8', 3.5)) +
    hand(kit, 'm1 peer', 'M124 122Q140 130 144 141', 144, 141),
  // A terminal: a prompt, a blinking cursor, a button being pressed.
  command: kit => sit(kit, 'm1 press', { look: [3, 1] }) + desk + screen(
    dot(161, 86, 1.8, '#f87171') + dot(167, 86, 1.8, '#fbbf24') + dot(173, 86, 1.8, '#4ade80') +
    line('M162 96l7 5l-7 5', '#4ade80', 3) + line('M176 106h34', '#e2e8f0', 3, ' class="m2 typed t1"') +
    line('M162 115h56', '#64748b', 3, ' class="m2 typed t3"') + line('M162 123l5 3l-5 3', '#4ade80', 2.5) + box(174, 124, 8, 4, 1, '#4ade80', ' class="m2 cursor"')) +
    box(130, 138, 18, 8, 3, '#ef4444') + hand(kit, 'm1 press', 'M124 116Q142 116 139 132', 139, 133),
  // Thought bubbles over a resting hand.
  thinking: kit => sit(kit, 'm1 ponder', { look: [-2, -3] }) + desk +
    moving('m2 puff p1', dot(140, 86, 5, '#e2e8f0')) + moving('m2 puff p2', dot(156, 75, 7, '#e2e8f0')) +
    // Low enough that it never reaches the sign, also at the top of its movement.
    moving('m2 puff p3', '<ellipse cx="201" cy="65" rx="32" ry="21" fill="#e2e8f0"/>' + dot(187, 65, 4, '#475569') + dot(201, 65, 4, '#475569') + dot(215, 65, 4, '#475569')) +
    hand(kit, 'm1 ponder', 'M124 124Q140 134 114 134', 112, 134),
  // Handing a note to a second, smaller cube.
  helpers: kit => sit(kit, 'm1 sway', { look: [3, 1] }) + desk +
    moving('m2 hop', box(196, 112, 36, 32, 9, '#e2e8f0') + dot(207, 125, 3, '#1f2937') + dot(221, 125, 3, '#1f2937') + line('M208 134q6 5 12 0', '#1f2937', 2)) +
    moving('m2 pass', box(150, 112, 22, 26, 3, '#fdf6e3') + line('M155 119h12M155 126h12M155 132h8', '#b9a98a', 2)) +
    hand(kit, 'm1 sway', 'M124 120Q138 128 148 126', 149, 126),
  // A book of saved instructions, sparkling.
  skill: kit => sit(kit, 'm1 sway', { look: [2, 2] }) + desk +
    '<path d="M144 114Q168 106 190 118Q212 106 236 114V146Q212 140 190 150Q168 140 144 146Z" fill="#c4b5fd"/>' + line('M190 118V148', '#6d28d9', 2.5) +
    line('M156 124h22M156 133h22M202 124h22M202 133h22', '#6d28d9', 3) +
    moving('m2 twinkle', line('M168 80v16M160 88h16', '#fde68a', 3.5)) + moving('m2 twinkle p2', line('M196 58v18M187 67h18', '#fde68a', 3.5)) + moving('m2 twinkle p3', line('M222 84v14M215 91h14', '#fde68a', 3.5)) +
    hand(kit, 'm1 sway', 'M124 122Q136 132 146 132', 147, 132),
  // A question for the person.
  asking: kit => sit(kit, 'm1 ponder', { look: [0, -2], mouth: 'M-4 -36Q0 -36 4 -36' }) + desk +
    moving('m2 puff p3', '<path d="M164 46h70q10 0 10 10v32q0 10 -10 10h-52l-22 14l6 -16q-12 -2 -12 -10v-30q0 -10 10 -10z" fill="#fde68a"/>' +
      line('M189 63q1 -9 11 -9q11 0 11 9q0 6 -7 9q-4 2 -4 8', '#713f12', 5) + dot(200, 89, 3.5, '#713f12')) +
    hand(kit, 'm1 ponder', 'M124 118Q146 112 148 96', 148, 95),
  // A tool the cube doesn't know: a closed box, and nothing that claims more.
  neutral: kit => sit(kit, 'm1 sway', { look: [2, 1] }) + desk +
    box(162, 108, 66, 38, 4, '#94a3b8') + box(158, 100, 74, 12, 4, '#cbd5e1') + box(188, 100, 14, 12, 2, '#64748b') +
    hand(kit, 'm1 sway', 'M124 124Q140 134 154 130', 156, 129),
  // A clock on the wall, and a cube that keeps looking at it.
  waiting: kit => sit(kit, 'm1 sway', { look: [3, -3], mouth: 'M-5 -36Q0 -36 5 -36' }) + desk +
    '<circle cx="200" cy="86" r="30" fill="#f8fafc" stroke="#64748b" stroke-width="5"/>' + line('M200 62v4M224 86h-4M200 110v-4M176 86h4', '#64748b', 3) +
    moving('m2 tick', line('M200 86V68', '#1f2937', 4)) + line('M200 86h13', '#1f2937', 5) + dot(200, 86, 3.5, '#ef4444') +
    hand(kit, 'm1 sway', 'M124 124Q142 132 140 142', 140, 142),
  // Eyes shut, head down, Zz.
  asleep: kit => sit(kit, 'm1 breathe', { isAsleep: true, mouth: 'M-4 -38Q0 -35 4 -38' }, 7) + desk + zzz +
    hand(kit, 'm1 breathe', 'M52 126Q46 146 66 146', 68, 146),
  // Both arms up, and a sheet with a tick.
  finished: kit => sit(kit, 'm1 cheer', { mouth: 'M-9 -41Q0 -24 9 -41Z' }, 0, kit.arm('M-38 -52Q-58 -62 -58 -82', -58, -84) + kit.arm('M38 -52Q58 -62 58 -82', 58, -84)) + desk +
    sheet + line('M175 116l12 12l25 -27', '#16a34a', 9) +
    moving('m2 twinkle', dot(148, 66, 4, '#fbbf24') + dot(236, 72, 4, '#38bdf8') + dot(216, 54, 3.5, '#f472b6')) + moving('m2 twinkle p2', dot(168, 50, 3.5, '#4ade80') + dot(246, 108, 3.5, '#fb923c')),
  // A stop sign. The cube stands still.
  stopped: kit => sit(kit, '', { mouth: 'M-5 -36Q0 -36 5 -36' }) + desk +
    line('M198 122V146', '#94a3b8', 6) + '<path d="M184 62h28l20 20v28l-20 20h-28l-20 -20V82z" fill="#dc2626" stroke="#fecaca" stroke-width="3"/>' + box(178, 90, 40, 12, 3, '#fff') +
    hand(kit, '', 'M124 124Q142 132 140 142', 140, 142),
  // A torn sheet, a warning, a slumped cube.
  failed: kit => sit(kit, 'm1 breathe', { look: [0, 3], mouth: 'M-7 -33Q0 -42 7 -33' }, -8) + desk +
    '<path d="M160 108l30 -5l-6 16l8 9l-7 18h-25z" fill="#fdf6e3"/><path d="M198 102l30 5l-1 39h-28l6 -17l-9 -10z" fill="#fdf6e3"/>' +
    '<path d="M194 48l25 42h-50z" fill="#f59e0b" stroke="#fde68a" stroke-width="3" stroke-linejoin="round"/>' + line('M194 64v11', '#422006', 5) + dot(194, 83, 3, '#422006') +
    moving('m2 smoke', dot(126, 76, 6, '#a8a29e')) + moving('m2 smoke p2', dot(137, 64, 8, '#a8a29e')) +
    hand(kit, 'm1 breathe', 'M122 128Q138 140 134 145', 134, 145),
}

export const CSS = `
.type{animation:type .5s ease-in-out infinite}@keyframes type{50%{transform:translateY(-3px)}}
.lean{animation:lean 1.2s ease-in-out infinite}@keyframes lean{50%{transform:translate(4px,2px)}}
.scribble{animation:scribble .6s ease-in-out infinite}@keyframes scribble{25%{transform:translate(5px,-2px)}50%{transform:translate(9px,1px)}75%{transform:translate(4px,2px)}}
.sway{animation:sway 2.2s ease-in-out infinite}@keyframes sway{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
.peer{animation:peer 2.4s ease-in-out infinite}@keyframes peer{50%{transform:translate(6px,-2px)}}
.sweep{animation:sweep 2.4s ease-in-out infinite}@keyframes sweep{33%{transform:translate(16px,4px)}66%{transform:translate(8px,14px)}}
.press{animation:press .9s ease-in-out infinite}@keyframes press{40%{transform:translateY(4px)}}
.ponder{animation:ponder 3s ease-in-out infinite}@keyframes ponder{50%{transform:translate(-3px,-4px)}}
.breathe{animation:breathe 4s ease-in-out infinite}@keyframes breathe{50%{transform:translateY(3px)}}
.cheer{animation:cheer 1.1s ease-in-out infinite}@keyframes cheer{50%{transform:translateY(-9px)}}
.typed{animation:typed 2.4s ease-in-out infinite}@keyframes typed{0%{opacity:0}25%,85%{opacity:1}100%{opacity:0}}
.t2{animation-delay:-1.8s}.t3{animation-delay:-1.2s}.t4{animation-delay:-.6s}
.scan{animation:scan 1.8s ease-in-out infinite}@keyframes scan{0%,100%{transform:translateX(-3px)}70%{transform:translateX(2px)}}
.flip{animation:flip 2.6s ease-in-out infinite;transform-origin:189px 128px}@keyframes flip{0%,45%{transform:scaleX(1);opacity:1}75%{transform:scaleX(-1);opacity:1}76%,100%{transform:scaleX(-1);opacity:0}}
.globe{animation:globe 2.5s ease-in-out infinite;transform-origin:179px 112px}@keyframes globe{50%{transform:scaleX(.15)}}
.cursor{animation:cursor 1s steps(1,end) infinite}@keyframes cursor{50%{opacity:0}}
.puff{animation:puff 2.4s ease-in-out infinite}@keyframes puff{50%{transform:translateY(-5px)}}
.p2{animation-delay:-.8s}.p3{animation-delay:-1.6s}
.hop{animation:hop 1.3s ease-in-out infinite}@keyframes hop{50%{transform:translateY(-6px)}}
.pass{animation:pass 2s ease-in-out infinite}@keyframes pass{0%,100%{transform:none}50%{transform:translate(20px,-8px)}}
.twinkle{animation:twinkle 1.4s ease-in-out infinite}@keyframes twinkle{50%{opacity:.15}}
.tick{animation:tick 6s linear infinite;transform-origin:200px 86px}@keyframes tick{to{transform:rotate(360deg)}}
.z1,.z2,.z3{animation:zz 3s ease-in-out infinite}.z2{animation-delay:-2s}.z3{animation-delay:-1s}@keyframes zz{0%{opacity:.25;transform:translateY(4px)}50%{opacity:1}100%{opacity:.25;transform:translateY(-5px)}}
.smoke{animation:smoke 2.2s ease-out infinite}@keyframes smoke{0%{opacity:.8;transform:none}100%{opacity:0;transform:translateY(-22px)}}
.lamp{animation:lamp 5s ease-in-out infinite}@keyframes lamp{50%{opacity:.45}}
.leaves{animation:leaves 4s ease-in-out infinite;transform-origin:244px 122px}@keyframes leaves{50%{transform:rotate(4deg)}}
.steam{animation:steam 2.6s ease-out infinite}@keyframes steam{0%{opacity:0;transform:translateY(4px)}40%{opacity:.8}100%{opacity:0;transform:translateY(-14px)}}
.strike{animation:strike 2.4s ease-in-out infinite;transform-origin:183px 120px}@keyframes strike{0%{transform:scaleX(0)}30%,100%{transform:scaleX(1)}}
.redpen{animation:redpen 1.2s ease-in-out infinite}@keyframes redpen{50%{transform:translate(18px,-3px)}}
.ticked{animation:ticked 4s steps(1,end) infinite}@keyframes ticked{0%{opacity:0}15%{opacity:1}}
.k2{animation-name:ticked2}@keyframes ticked2{0%{opacity:0}32%{opacity:1}}
.k3{animation-name:ticked3}@keyframes ticked3{0%{opacity:0}49%{opacity:1}}
.k4{animation-name:ticked4}@keyframes ticked4{0%{opacity:0}66%{opacity:1}}
.pick{animation:pick 3s steps(1,end) infinite}@keyframes pick{0%{transform:translateX(-36px)}33%{transform:none}66%{transform:translateX(36px)}}
.snip{animation:snip 1.4s ease-in-out infinite}@keyframes snip{50%{transform:translate(12px,4px)}}
.stow{animation:stow 2.6s ease-in-out infinite}@keyframes stow{0%{transform:translateY(-10px)}55%,75%{transform:translateY(16px)}}
`
