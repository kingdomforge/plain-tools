import type { Visual } from './visual'

export const computer: Visual = {
  id: 'computer',
  name: "At the computer",
  note: "Types away while lines fill the screen and symbols fly off",
  // The words that show this visual.
  words: [
    "Accomplishing",
    "Actioning",
    "Actualizing",
    "Clauding",
    "Computing",
    "Crunching",
    "Doing",
    "Effecting",
    "Generating",
    "Gitifying",
    "Hashing",
    "Mustering",
    "Processing",
  ],
  draw: kit => `${kit.ground}<g class="m1 act">${kit.stand(104, { look: [3, 0], eyes: 'm1 scan' }, 'm2', '')}</g>
<g fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path class="m2 bit t1" d="M202 44l-9 8l9 8M216 44l9 8l-9 8" stroke="#34d399"/><path class="m2 bit t2" d="M252 42q-7 0-7 6q0 5-5 5q5 0 5 5q0 6 7 6M262 42q7 0 7 6q0 5 5 5q-5 0-5 5q0 6-7 6" stroke="#f472b6"/><path class="m2 bit t3" d="M292 44v16M301 44v16M288 49h18M287 56h18" stroke="#fbbf24"/></g>
<rect class="m2 glow" x="170" y="58" width="152" height="104" rx="16" fill="#38bdf8" opacity=".12"/><rect x="178" y="66" width="136" height="88" rx="9" fill="#334155"/><rect x="185" y="73" width="122" height="74" rx="5" fill="#0f172a"/><path d="M238 154H254L260 166H232Z" fill="#475569"/>
<g stroke-width="5" stroke-linecap="round"><path class="m1 code c1" d="M196 86H250" stroke="#34d399"/><path class="m1 code c2" d="M204 98H282" stroke="#38bdf8"/><path class="m1 code c3" d="M204 110H262" stroke="#f472b6"/><path class="m1 code c4" d="M196 122H290" stroke="#fbbf24"/><path class="m1 code c5" d="M204 134H244" stroke="#a78bfa"/></g><rect class="m1 cursor" x="254" y="129" width="7" height="10" fill="#e2e8f0"/>
<rect x="154" y="166" width="164" height="9" rx="4" fill="#a16207"/><path d="M166 175V194M306 175V194" stroke="#a16207" stroke-width="7" stroke-linecap="round"/><rect x="164" y="159" width="58" height="7" rx="3" fill="#94a3b8"/>
<g class="m1 act"><g class="m1 type">${kit.arm('M142 146Q162 134 178 152', 180, 153)}</g></g>`,
  css: `
.act{animation:act 1s ease-in-out infinite;transform-origin:104px 194px}@keyframes act{0%,100%{transform:rotate(-1deg)}50%{transform:rotate(3deg) translateY(-3px)}}
.scan{animation:scan 2s linear infinite}@keyframes scan{0%{transform:translate(-4px,-1px)}46%{transform:translate(0px,-1px)}50%{transform:translate(-4px,2px)}96%{transform:translate(0px,2px)}100%{transform:translate(-4px,-1px)}}
.code{stroke-dasharray:110;animation:code 5s linear infinite}@keyframes code{0%{stroke-dashoffset:110}16%,88%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}.c2{animation-delay:.6s}.c3{animation-delay:1.2s}.c4{animation-delay:1.8s}.c5{animation-delay:2.4s}
.cursor{animation:cursor .9s linear infinite}@keyframes cursor{0%,50%{opacity:1}51%,100%{opacity:0}}
.type{animation:type .34s ease-in-out infinite;transform-origin:142px 146px}@keyframes type{50%{transform:rotate(-11deg)}}
.glow{animation:glow 2.4s ease-in-out infinite}@keyframes glow{50%{opacity:.26}}
.bit{opacity:0;animation:bit 3.6s ease-out infinite}.t2{animation-delay:-1.2s}.t3{animation-delay:-2.4s}@keyframes bit{0%{transform:translateY(26px);opacity:0}25%,55%{opacity:1}100%{transform:translateY(-34px) rotate(6deg);opacity:0}}
`,
}
