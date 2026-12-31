import type { Visual } from './visual'

export const done: Visual = {
  id: 'done',
  name: "All done",
  note: "Cheers when the work is finished",
  // The words that show this visual.
  words: [],
  draw: kit => `${kit.ground}
<g stroke-width="5" stroke-linecap="round"><path class="m1 party p1" d="M80 60l8 6" stroke="#f472b6"/><path class="m1 party p2" d="M112 30l2 10" stroke="#38bdf8"/><path class="m1 party p3" d="M250 34l-6 8" stroke="#fde047"/><path class="m1 party p1" d="M286 66l-9 4" stroke="#4ade80"/><path class="m1 party p2" d="M62 100h10" stroke="#a78bfa"/><path class="m1 party p3" d="M300 104h-10" stroke="#fb923c"/><path class="m1 party p2" d="M180 18v10" stroke="#f87171"/><path class="m2 party p3" d="M96 22l7 6" stroke="#4ade80"/><path class="m2 party p1" d="M222 24l-8 5" stroke="#a78bfa"/><path class="m2 party p2" d="M316 40l-4 9" stroke="#f472b6"/><path class="m2 party p3" d="M44 52l9 3" stroke="#fde047"/></g>
<g transform="translate(180 194)"><g class="m1 jump">${kit.legs()}${kit.body({ mouth: 'M-9 -41Q0 -28 10 -41' })}<g class="m1 cheerL">${kit.arm('M-38 -50Q-66 -60 -58 -90', -58, -92)}</g><g class="m1 cheerR">${kit.arm('M38 -50Q66 -60 58 -90', 58, -92)}</g></g></g>
<g class="m1 badge"><circle cx="270" cy="172" r="21" fill="#16a34a"/><path d="M260 172l7 8l14-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  css: `
.jump{animation:jump 1.1s ease-in-out infinite}@keyframes jump{0%,100%{transform:translateY(0px) scale(1.08,.9)}25%{transform:translateY(-14px) rotate(-4deg)}50%{transform:translateY(-26px) scale(.97,1.04)}75%{transform:translateY(-14px) rotate(4deg)}}
.cheerL,.cheerR{animation:cheerL .55s ease-in-out infinite;transform-origin:-38px -50px}.cheerR{animation-name:cheerR;transform-origin:38px -50px}@keyframes cheerL{50%{transform:rotate(16deg)}}@keyframes cheerR{50%{transform:rotate(-16deg)}}
.badge{animation:badge 1.1s ease-in-out infinite;transform-origin:270px 172px}@keyframes badge{0%,100%{transform:scale(1)}20%{transform:scale(1.18) rotate(-8deg)}40%{transform:scale(1)}}
.party{animation:party 2.4s ease-in infinite}.p2{animation-delay:-.8s}.p3{animation-delay:-1.6s}@keyframes party{0%{transform:translateY(-14px);opacity:0}20%{opacity:1}100%{transform:translateY(84px);opacity:0}}
`,
}
