import type { Visual } from './visual'

export const ruminating: Visual = {
  id: 'ruminating',
  name: "Walking in circles",
  note: "Walks in slow circles, chin in hand",
  // The words that show this visual.
  words: [
    "Ruminating",
    "Mulling",
    "Pondering",
    "Perambulating",
    "Cogitating",
  ],
  draw: kit => `<ellipse cx="180" cy="176" rx="118" ry="24" fill="#111827" opacity=".55"/><ellipse class="m2 track" cx="180" cy="176" rx="96" ry="17" fill="none" stroke="#a78bfa" stroke-width="3" stroke-dasharray="3 11" stroke-linecap="round" opacity=".85"/>
<g transform="translate(180 190)"><g class="m1 circle"><g class="m1 face"><g class="m2 bob">${kit.legs('m1')}${kit.body({ look: [2, 3], mouth: 'M-6 -39Q0 -42 7 -39' })}<g class="m1 swing">${kit.arm('M-38 -48Q-56 -36 -46 -24', -45, -23)}</g>${kit.arm('M38 -50Q56 -20 13 -29', 11, -30)}</g></g><g class="m1 swirl"><path d="M0 -124a4 4 0 0 1 8 0a8 8 0 0 1-16 0a12 12 0 0 1 24 0a16 16 0 0 1-32 0" fill="none" stroke="#c4b5fd" stroke-width="4" stroke-linecap="round"/></g></g></g>`,
  css: `
.circle{animation:circle 9s linear infinite}@keyframes circle{0%,100%{transform:translate(0px,0px) scale(1)}12.5%{transform:translate(68px,-4px) scale(.95)}25%{transform:translate(96px,-14px) scale(.86)}37.5%{transform:translate(68px,-24px) scale(.78)}50%{transform:translate(0px,-28px) scale(.74)}62.5%{transform:translate(-68px,-24px) scale(.78)}75%{transform:translate(-96px,-14px) scale(.86)}87.5%{transform:translate(-68px,-4px) scale(.95)}}
.face{animation:face 9s linear infinite}@keyframes face{0%,24.99%{transform:scaleX(1)}25%,74.99%{transform:scaleX(-1)}75%,100%{transform:scaleX(1)}}
.track{animation:track 3s linear infinite}@keyframes track{to{stroke-dashoffset:-42}}
.swing{animation:swing .7s ease-in-out infinite;transform-origin:-38px -48px}@keyframes swing{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(16deg)}}
.swirl{animation:sway 3s ease-in-out infinite;transform-origin:4px -118px}@keyframes sway{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
`,
}
