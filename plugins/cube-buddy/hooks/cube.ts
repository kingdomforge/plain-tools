// THE CHARACTER. Everything that draws the cube itself is in this file.
// Its feet stand at 0,0. Classes: m1 = main movement, m2 = extra movement.
export type LookName = 'glow' | 'pixel' | 'card'
export type Point = readonly [number, number]
// `eyes` is the movement of the pupils, as a class of the visual's own.
export type Face = { look?: Point; mouth?: string; isAsleep?: boolean; eyes?: string }
export type Kit = {
  look: LookName
  ground: string
  arm: (path: string, x: number, y: number) => string
  legs: (cls?: string) => string
  body: (face?: Face) => string
  // The usual cube standing at x: body, legs and a resting left arm.
  // `move` is its movement; '' when the visual moves the whole cube itself.
  stand: (x: number, face?: Face, legs?: string, move?: string) => string
  mini: (x: number, y: number, name: string, isDone: boolean, index: number) => string
  defs: string
}

export const COLORS: Record<string, string> = {
  orange: '#f97316', blue: '#3b82f6', green: '#22c55e', pink: '#ec4899', purple: '#8b5cf6', gold: '#eab308', brown: '#b9783f',
}

const mix = (from: string, to: string, share: number): string =>
  '#' + [1, 3, 5].map(at => {
    const a = parseInt(from.slice(at, at + 2), 16)
    const b = parseInt(to.slice(at, at + 2), 16)

    return Math.round(a + (b - a) * share).toString(16).padStart(2, '0')
  }).join('')

type Tones = Record<'hot' | 'light' | 'main' | 'dark' | 'edge' | 'shine' | 'ink' | 'soft', string>

const ORANGE: Tones = {
  hot: '#fff3b0', light: '#fdba3b', main: '#f97316', dark: '#c2410c', edge: '#ea580c', shine: '#ffd08a', ink: '#4a1503', soft: '#fb923c',
}

const tones = (hex: string): Tones => hex === COLORS['orange'] ? ORANGE : {
  hot: mix(hex, '#ffffff', 0.82), light: mix(hex, '#ffffff', 0.4), main: hex, dark: mix(hex, '#000000', 0.32),
  edge: mix(hex, '#000000', 0.14), shine: mix(hex, '#ffffff', 0.6), ink: mix(hex, '#000000', 0.78), soft: mix(hex, '#ffffff', 0.22),
}

const escape = (text: string): string =>
  text.replace(/[^\x20-\x7e]/g, ' ').replace(/[&<>"']/g, ' ').slice(0, 80)

const GRID = 6
const snap = (v: number): number => Math.round(v / GRID) * GRID
const block = (x: number, y: number, w: number, h: number, c: string): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`

// The dots along a curved arm, for the pixel look.
function pixels(path: string, size: number, color: string): string {
  const [x0 = 0, y0 = 0, ...rest] = (path.match(/-?[\d.]+/g) ?? []).map(Number)
  const seen = new Set<string>()
  let x = x0
  let y = y0

  for (let k = 0; k + 3 < rest.length; k += 4) {
    const [cx = 0, cy = 0, ex = 0, ey = 0] = rest.slice(k, k + 4)

    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const u = 1 - t
      seen.add(`${snap(u * u * x + 2 * u * t * cx + t * t * ex - size / 2)},${snap(u * u * y + 2 * u * t * cy + t * t * ey - size / 2)}`)
    }
    x = ex
    y = ey
  }

  return [...seen].map(spot => {
    const [px = 0, py = 0] = spot.split(',').map(Number)

    return block(px, py, size, size, color)
  }).join('')
}

const AHEAD: Point = [0, 0]
const SMILE = 'M-6 -38Q0 -33 6 -38'

export function makeKit(look: LookName, hex: string): Kit {
  const c = tones(hex)
  const isBrown = hex === COLORS['brown']
  const card = isBrown
    ? { box: '#d9a066', side: '#b9803f', light: '#e7b980', tape: '#f4dcb4', ink: '#2b1d12', boot: '#5b4636' }
    : { box: mix(hex, '#ffffff', 0.1), side: mix(hex, '#000000', 0.18), light: mix(hex, '#ffffff', 0.4), tape: mix(hex, '#ffffff', 0.72), ink: '#1f1712', boot: mix(hex, '#000000', 0.5) }

  const eyesOf = ([dx, dy]: Point, move: string, ink: string): string =>
    `<g class="m1 blink"><circle cx="-14" cy="-56" r="7" fill="#fff"/><circle cx="14" cy="-56" r="7" fill="#fff"/><g class="${move}" fill="${ink}"><circle cx="${-14 + dx}" cy="${-56 + dy}" r="3.4"/><circle cx="${14 + dx}" cy="${-56 + dy}" r="3.4"/></g></g>`

  const arm: Kit['arm'] = (d, x, y) => {
    if (look === 'card') {
      return `<path d="${d}" fill="none" stroke="${card.side}" stroke-width="8" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="6.5" fill="${card.light}"/>`
    }
    if (look === 'pixel') {
      return pixels(d, 11, c.dark) + block(snap(x - 6), snap(y - 6), 12, 12, c.shine)
    }

    return `<path d="${d}" fill="none" stroke="${c.edge}" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c.soft}" stroke-width="6" stroke-linecap="round"/><path d="${d}" transform="translate(-1.5 -2.5)" fill="none" stroke="#fff3df" stroke-width="2" stroke-linecap="round" opacity=".75"/><circle cx="${x}" cy="${y}" r="8" fill="url(#hand)"/><circle cx="${x - 2.5}" cy="${y - 3}" r="2" fill="#fff" opacity=".85"/>`
  }

  const leg = (x: number, cls: string): string => {
    const shape = look === 'card'
      ? `<path d="M${x} -22V-6" stroke="${card.side}" stroke-width="8" stroke-linecap="round"/><rect x="${x < 0 ? -25 : 7}" y="-9" width="19" height="9" rx="4.5" fill="${card.boot}"/>`
      : look === 'pixel'
        ? block(x < 0 ? -18 : 6, -24, 12, 18, c.dark) + block(x < 0 ? -24 : 6, -6, 18, 6, c.ink)
        : `<path d="M${x} -24V-7" stroke="${c.edge}" stroke-width="12" stroke-linecap="round"/><path d="M${x} -24V-8" stroke="${c.soft}" stroke-width="6" stroke-linecap="round"/><path d="M${x - 12} -5q0 -9 11 -9q14 0 14 9q0 5 -5 5h-15q-5 0 -5 -5Z" fill="url(#hand)"/><path d="M${x - 6} -10q4 -2 9 -1" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/>`

    return `<g class="${cls}">${shape}</g>`
  }

  const legs: Kit['legs'] = (cls = '') => leg(-15, cls && `${cls} legA`) + leg(15, cls && `${cls} legB`)

  const face = (at: Point, mouth: string, isAsleep: boolean, move: string, ink: string): string => {
    const eyes = isAsleep
      ? `<path d="M-21 -56q7 6 14 0M7 -56q7 6 14 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`
      : eyesOf(at, move, ink)

    return `${eyes}<path d="${mouth}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`
  }

  const pixelFace = (at: Point, mouth: string, isAsleep: boolean, move: string): string => {
    const ex = Math.sign(at[0]) * 3
    const ey = Math.sign(at[1]) * 3
    const n = (mouth.match(/-?[\d.]+/g) ?? []).map(Number)
    const bend = mouth.includes('Q') ? Math.sign((n[3] ?? 0) - (n[1] ?? 0)) : 0
    const eyes = isAsleep
      ? block(-24, -56, 18, 4, c.ink) + block(6, -56, 18, 4, c.ink)
      : `<g class="m1 blink">${block(-24, -66, 18, 18, '#fff') + block(6, -66, 18, 18, '#fff')}<g class="${move}">${block(-18 + ex, -60 + ey, 6, 6, c.ink) + block(12 + ex, -60 + ey, 6, 6, c.ink)}</g></g>`

    if (mouth.includes('a5')) {
      return eyes + block(-6, -42, 12, 12, c.ink) + block(-2, -38, 4, 4, c.light)
    }

    return eyes + (bend === 0
      ? block(-6, -40, 14, 4, c.ink)
      : block(-10, -40 - bend * 2, 4, 4, c.ink) + block(-6, -40 + bend * 2, 12, 4, c.ink) + block(6, -40 - bend * 2, 4, 4, c.ink))
  }

  const body: Kit['body'] = ({ look: at = AHEAD, mouth = SMILE, isAsleep = false, eyes = '' } = {}) => {
    if (look === 'card') {
      return `<rect x="-38" y="-84" width="76" height="62" rx="7" fill="${card.box}"/><path d="M-38 -34H38V-29Q38 -22 31 -22H-31Q-38 -22 -38 -29Z" fill="${card.side}" opacity=".45"/><rect x="-7" y="-84" width="14" height="15" fill="${card.tape}"/>${face(at, mouth, isAsleep, eyes, card.ink)}`
    }
    if (look === 'pixel') {
      return block(-36, -84, 72, 60, c.main) + block(-36, -36, 72, 12, c.dark) + block(30, -84, 6, 48, c.dark) + block(-36, -84, 6, 6, c.shine) + pixelFace(at, mouth, isAsleep, eyes)
    }

    return `<circle class="m1 aura" cx="0" cy="-53" r="66" fill="url(#aura)"/><rect x="-39" y="-86" width="78" height="66" rx="17" fill="url(#jelly)" stroke="${c.shine}" stroke-width="1.5"/><rect x="-33" y="-80" width="66" height="54" rx="12" fill="none" stroke="#fff" stroke-width="1.5" opacity=".28"/><g fill="#fff7d6"><circle cx="-25" cy="-34" r="1.8"/><circle cx="26" cy="-40" r="2.2"/><circle cx="19" cy="-74" r="1.6"/><circle cx="-4" cy="-29" r="1.5"/></g><path d="M-30 -66Q-30 -78 -17 -79" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/><circle cx="-7" cy="-79.5" r="2.5" fill="#fff" opacity=".85"/><path d="M33 -40Q32 -28 22 -26" fill="none" stroke="#ffedd5" stroke-width="3" stroke-linecap="round" opacity=".6"/>${face(at, mouth, isAsleep, eyes, c.ink)}`
  }

  const stand: Kit['stand'] = (x, at, cls = '', move = 'm2 bob') =>
    `<g transform="translate(${x} 194)"><g class="${move}">${legs(cls)}${body(at)}${arm('M-38 -48Q-58 -38 -46 -24', -45, -23)}</g></g>`

  // A small cube for one background task. Hover shows its name.
  const mini: Kit['mini'] = (x, y, name, isDone, index) => {
    const ink = look === 'card' ? card.ink : c.ink
    const fill = look === 'card' ? card.box : look === 'pixel' ? c.main : 'url(#jelly)'
    const mark = isDone
      ? '<path d="M-5 -2l4 4l7 -8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'
      : `<circle cx="-4.5" cy="-2" r="2.6" fill="#fff"/><circle cx="4.5" cy="-2" r="2.6" fill="#fff"/><circle cx="-4" cy="-1.5" r="1.3" fill="${ink}"/><circle cx="5" cy="-1.5" r="1.3" fill="${ink}"/><path d="M-3 4.5q3 2.500 6 0" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`

    return `<g transform="translate(${x} ${y})"><title>${escape(name)}${isDone ? ' (finished)' : ''}</title><g class="m1 ${isDone ? 'hopoff' : 'mini'}" style="animation-delay:${isDone ? 0 : -(index % 5) * 0.37}s">${isDone ? `<circle r="19" fill="${c.light}" opacity=".45"/>` : ''}<rect x="-12" y="-12" width="24" height="22" rx="${look === 'pixel' ? 0 : look === 'card' ? 3 : 6}" fill="${isDone ? '#16a34a' : fill}" stroke="${c.shine}" stroke-width="1"/>${mark}</g></g>`
  }

  return {
    look,
    ground: '<ellipse cx="180" cy="196" rx="150" ry="9" fill="#000" opacity=".28"/>',
    arm, legs, body, stand, mini,
    defs: `<defs><radialGradient id="jelly" cx=".5" cy=".55" r=".72"><stop offset="0" stop-color="${c.hot}"/><stop offset=".28" stop-color="${c.light}"/><stop offset=".62" stop-color="${c.main}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient><radialGradient id="aura"><stop offset="0" stop-color="${c.soft}" stop-opacity=".6"/><stop offset=".6" stop-color="${c.main}" stop-opacity=".22"/><stop offset="1" stop-color="${c.main}" stop-opacity="0"/></radialGradient><radialGradient id="hand" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${c.shine}"/><stop offset=".55" stop-color="${c.main}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient></defs>`,
  }
}

export const CUBE_CSS = `
.aura{animation:aura 2.8s ease-in-out infinite;transform-origin:0 -53px}@keyframes aura{50%{transform:scale(1.13);opacity:.7}}
.bob{animation:bob 1.6s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-3px)}}
.mini{animation:mini 1.5s ease-in-out infinite}@keyframes mini{50%{transform:translateY(-4px)}}
.hopoff{animation:hopoff 5s ease-in forwards}@keyframes hopoff{0%,55%{transform:none;opacity:1}62%{transform:translateY(-12px)}68%{transform:none}100%{transform:translate(60px,-46px);opacity:0}}
.blink{animation:blink 4.3s linear infinite;transform-origin:0 -56px}@keyframes blink{0%,93%,100%{transform:scaleY(1)}96.5%{transform:scaleY(.08)}}
.m1.legA,.m2.legA{animation:step .7s ease-in-out infinite}.m1.legB,.m2.legB{animation:step .7s ease-in-out -.35s infinite}@keyframes step{50%{transform:translateY(-6px)}}
`
