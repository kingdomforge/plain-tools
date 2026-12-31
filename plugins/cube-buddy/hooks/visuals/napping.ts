import type { Visual } from './visual'

export const napping: Visual = {
  id: 'napping',
  name: "Napping",
  note: "Sleeps under the moon until the background work is done",
  // The words that show this visual.
  words: [],
  draw: kit => `<g class="m2 moon"><path d="M70 24A25 25 0 1 0 92 62A21 21 0 0 1 70 24Z" fill="#fde68a"/></g><g fill="#e0e7ff"><circle class="m2 twinkle w1" cx="116" cy="34" r="2.5"/><circle class="m2 twinkle w2" cx="34" cy="92" r="2"/><circle class="m2 twinkle w3" cx="152" cy="60" r="2"/><circle class="m2 twinkle w2" cx="326" cy="110" r="2.5"/><circle class="m2 twinkle w1" cx="96" cy="112" r="1.8"/></g>${kit.ground}
<path d="M92 194Q96 176 130 176H232Q266 176 270 194Z" fill="#6366f1"/><path d="M104 186H258" stroke="#a5b4fc" stroke-width="3" stroke-dasharray="7 7"/>
<g transform="translate(180 184)"><g class="m1 breathe">${kit.body({ isAsleep: true, mouth: 'M-4 -38Q0 -35 4 -38' })}${kit.arm('M-38 -40Q-52 -28 -34 -22', -32, -22)}${kit.arm('M38 -40Q52 -28 34 -22', 32, -22)}<circle class="m1 snore" cx="16" cy="-40" r="9" fill="#bae6fd" stroke="#fff" stroke-width="1.5" opacity=".75"/></g></g>
<g fill="none" stroke="#c7d2fe" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="m1 zed z1" d="M232 88H246L232 104H246"/><path class="m1 zed z2" d="M254 58H272L254 78H272"/><path class="m1 zed z3" d="M282 22H304L282 46H304"/></g>`,
  css: `
.breathe{animation:breathe 4s ease-in-out infinite;transform-origin:0px -20px}@keyframes breathe{0%,100%{transform:scale(1.02,.95)}50%{transform:scale(1.03,1.06)}}
.snore{animation:snore 4s ease-in-out infinite;transform-origin:7px -39px}@keyframes snore{0%,100%{transform:scale(1.3)}50%{transform:scale(.2)}}
.moon{animation:moon 8s ease-in-out infinite;transform-origin:74px 46px}@keyframes moon{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg) translateY(4px)}}
.twinkle{animation:twinkle 2.6s ease-in-out infinite}.w2{animation-delay:-.9s}.w3{animation-delay:-1.7s}@keyframes twinkle{0%,100%{opacity:.15}50%{opacity:1}}
.zed{animation:zed 4s ease-in-out infinite}.z2{animation-delay:-2.7s}.z3{animation-delay:-1.4s}@keyframes zed{0%{transform:translate(-12px,18px) rotate(-10deg);opacity:0}35%,65%{opacity:1}100%{transform:translate(12px,-16px) rotate(10deg);opacity:0}}
`,
}
