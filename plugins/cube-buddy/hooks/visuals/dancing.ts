import type { Visual } from './visual'

export const dancing: Visual = {
  id: 'dancing',
  name: "Dance party",
  note: "Dances under a disco ball",
  // The words that show this visual.
  words: [
    "Beboppin'",
    "Boogieing",
    "Choreographing",
    "Composing",
    "Gesticulating",
    "Grooving",
    "Harmonizing",
    "Improvising",
    "Jitterbugging",
    "Moonwalking",
    "Orchestrating",
    "Razzle-dazzling",
    "Razzmatazzing",
    "Shimmying",
    "Sock-hopping",
    "Vibing",
  ],
  draw: kit => `<g opacity=".28"><path class="m1 beamA" d="M180 40L70 194H150Z" fill="#f472b6"/><path class="m1 beamB" d="M180 40L210 194H292Z" fill="#38bdf8"/></g>${kit.ground}
<g opacity=".55"><ellipse class="m2 spot o1" cx="92" cy="196" rx="34" ry="6" fill="#f472b6"/><ellipse class="m2 spot o2" cx="180" cy="197" rx="38" ry="6" fill="#fde047"/><ellipse class="m2 spot o3" cx="268" cy="196" rx="34" ry="6" fill="#38bdf8"/></g>
<path d="M180 0V18" stroke="#94a3b8" stroke-width="3"/><circle cx="180" cy="38" r="21" fill="#cbd5e1"/><g stroke="#64748b" stroke-width="2" fill="none"><path d="M160 32H200M160 44H200M166 25H194M166 52H194"/><ellipse class="m2 spin" cx="180" cy="38" rx="9" ry="21"/><path d="M180 17V59"/></g><circle cx="172" cy="30" r="4" fill="#fff"/>
<g class="m1 note n1" fill="#fde047"><ellipse cx="78" cy="98" rx="8" ry="6"/><path d="M84 97V70L98 75V82L86 78V98Z"/></g><g class="m1 note n2" fill="#a78bfa"><ellipse cx="276" cy="108" rx="8" ry="6"/><path d="M282 107V80L296 85V92L284 88V108Z"/></g><g class="m1 note n3" fill="#4ade80"><ellipse cx="300" cy="66" rx="7" ry="5"/><path d="M305 65V42H309V66Z"/></g>
<g transform="translate(180 194)"><g class="m1 groove">${kit.legs('m1')}${kit.body({ mouth: 'M-8 -40Q0 -29 9 -40' })}<g class="m1 wave">${kit.arm('M38 -50Q66 -62 60 -90', 60, -92)}</g><g class="m1 pump">${kit.arm('M-38 -48Q-64 -34 -60 -60', -60, -62)}</g></g></g>`,
  css: `
.groove{animation:groove 1.1s ease-in-out infinite}@keyframes groove{0%,100%{transform:translateX(-14px) rotate(-8deg)}25%,75%{transform:translateY(-7px)}50%{transform:translateX(14px) rotate(8deg)}}
.wave{animation:wave 1.1s ease-in-out infinite;transform-origin:38px -50px}@keyframes wave{50%{transform:rotate(-22deg)}}
.pump{animation:pump .55s ease-in-out infinite;transform-origin:-38px -48px}@keyframes pump{50%{transform:rotate(20deg)}}
.beamA{animation:beam 5s ease-in-out infinite;transform-origin:180px 40px}.beamB{animation:beam 6s ease-in-out infinite reverse;transform-origin:180px 40px}@keyframes beam{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(10deg)}}
.spin{animation:spin 1.6s linear infinite;transform-origin:180px 38px}@keyframes spin{0%{transform:scaleX(2.2)}100%{transform:scaleX(-2.2)}}
.spot{animation:spot 1.65s ease-in-out infinite}.o2{animation-delay:-.55s}.o3{animation-delay:-1.1s}@keyframes spot{0%,100%{opacity:.15}50%{opacity:1}}
.note{animation:note 3s ease-out infinite}.n2{animation-delay:-1s}.n3{animation-delay:-2s}@keyframes note{0%{transform:translateY(16px);opacity:0}25%{opacity:1}100%{transform:translateY(-32px);opacity:0}}
`,
}
