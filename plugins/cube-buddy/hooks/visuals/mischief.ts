import type { Visual } from './visual'

export const mischief: Visual = {
  id: 'mischief',
  name: "Silly tricks",
  note: "Juggles odd things and keeps them in the air",
  // The words that show this visual.
  words: [
    "Scheming",
    "Befuddling",
    "Bloviating",
    "Boondoggling",
    "Booping",
    "Canoodling",
    "Discombobulating",
    "Fiddle-faddling",
    "Finagling",
    "Flibbertigibbeting",
    "Flummoxing",
    "Hullaballooing",
    "Kerfuffling",
    "Shenaniganing",
    "Tomfoolering",
    "Topsy-turvying",
    "Whatchamacalliting",
    "Wibbling",
  ],
  draw: kit => `${kit.ground}
<g class="m1 toss t1"><circle r="13" fill="#38bdf8"/><path d="M-12 -4Q0 4 12 -4" fill="none" stroke="#e0f2fe" stroke-width="4"/></g>
<g class="m1 toss t2"><path d="M0 -15L5 -5L16 -4L8 4L10 15L0 9L-10 15L-8 4L-16 -4L-5 -5Z" fill="#fde047"/></g>
<g class="m1 toss t3"><rect x="-11" y="-11" width="22" height="22" rx="4" fill="#f472b6"/><path d="M-11 0H11M0 -11V11" stroke="#9d174d" stroke-width="3"/></g>
<g transform="translate(180 194)"><g class="m1 wobble">${kit.legs('m1')}${kit.body({ look: [0, -3], mouth: 'M-8 -40Q0 -30 9 -40', eyes: 'm1 follow' })}<g class="m1 armL">${kit.arm('M-38 -48Q-68 -40 -64 -62', -64, -64)}</g><g class="m1 armR">${kit.arm('M38 -48Q68 -40 64 -62', 64, -64)}</g></g></g>
<g class="m2 pop" stroke-width="4" stroke-linecap="round"><path d="M66 70l-10-8" stroke="#a78bfa"/><path d="M58 92H46" stroke="#34d399"/><path d="M294 70l10-8" stroke="#fb923c"/><path d="M302 92H314" stroke="#38bdf8"/></g>`,
  css: `
.toss{animation:toss 2.4s linear infinite}.t1{transform:translate(116px,118px)}.t2{transform:translate(180px,34px)}.t3{transform:translate(244px,118px)}.t2{animation-delay:-.8s}.t3{animation-delay:-1.6s}
@keyframes toss{0%,100%{transform:translate(116px,118px)}12%{transform:translate(132px,66px) rotate(60deg)}25%{transform:translate(180px,32px) rotate(120deg)}38%{transform:translate(228px,66px) rotate(180deg)}50%{transform:translate(244px,118px) rotate(240deg)}75%{transform:translate(180px,96px) rotate(300deg)}}
.wobble{animation:wobble 1.2s ease-in-out infinite}@keyframes wobble{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.follow{animation:follow 1.6s ease-in-out infinite}@keyframes follow{0%,100%{transform:translate(-3px,1px)}50%{transform:translate(3px,1px)}}
.armL,.armR{animation:toss2 .8s ease-in-out infinite;transform-origin:-38px -48px}.armR{animation-delay:-.4s;transform-origin:38px -48px}@keyframes toss2{50%{transform:translateY(-7px)}}
.pop{animation:pop 1.6s ease-in-out infinite}@keyframes pop{0%,100%{opacity:.2}50%{opacity:1}}
`,
}
