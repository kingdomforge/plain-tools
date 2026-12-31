import type { Visual } from './visual'

export const working: Visual = {
  id: 'working',
  name: "Working",
  note: "Hammers and stacks boxes",
  // The words that show this visual.
  words: [
    "Working",
    "Forging",
    "Crafting",
    "Bootstrapping",
  ],
  draw: kit => `${kit.ground}<g class="m1 act">${kit.stand(92, { look: [3, 2], mouth: 'M-7 -39Q0 -31 8 -39' }, '', '')}</g>
<g transform="translate(13 0)"><g class="m2 stack"><rect x="232" y="150" width="46" height="42" rx="4" fill="#38bdf8"/><path d="M232 171H278M255 150V192" stroke="#0369a1" stroke-width="3"/><rect x="284" y="150" width="46" height="42" rx="4" fill="#f472b6"/><path d="M284 171H330M307 150V192" stroke="#9d174d" stroke-width="3"/><rect x="258" y="104" width="46" height="42" rx="4" fill="#a3e635"/><path d="M258 125H304M281 104V146" stroke="#3f6212" stroke-width="3"/></g><g class="m1 drop"><rect x="258" y="58" width="46" height="42" rx="4" fill="#fbbf24"/><path d="M258 79H304M281 58V100" stroke="#92400e" stroke-width="3"/></g></g>
<g class="m1 jolt"><rect x="176" y="164" width="58" height="9" rx="3" fill="#a16207"/><path d="M206 163V151M200 151H212" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/></g><path d="M184 173V192M226 173V192" stroke="#a16207" stroke-width="7" stroke-linecap="round"/>
<g class="m1 act"><g class="m1 hammer">${kit.arm('M130 146Q146 128 156 112', 157, 110)}<path d="M150 116L178 92" stroke="#a16207" stroke-width="7" stroke-linecap="round"/><path d="M168 76L194 104" stroke="#cbd5e1" stroke-width="17"/></g></g>
<g class="m1 hit" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"><path d="M190 158l-10-2M222 158l10-2M192 148l-8-7M220 148l8-7"/></g>
<g fill="#d6a06a"><circle class="m2 chip h1" cx="198" cy="158" r="3"/><circle class="m2 chip h2" cx="214" cy="158" r="3.5"/><circle class="m2 chip h3" cx="208" cy="156" r="2.5"/></g>`,
  css: `
.act{animation:act .9s ease-in infinite;transform-origin:92px 194px}@keyframes act{0%,100%{transform:rotate(-6deg)}45%,55%{transform:rotate(6deg)}}
.hammer{animation:hammer .9s ease-in infinite;transform-origin:130px 146px}@keyframes hammer{0%,100%{transform:rotate(-20deg)}45%,55%{transform:rotate(28deg)}}
.hit{animation:hit .9s linear infinite}@keyframes hit{0%,40%{opacity:0}46%,60%{opacity:1}72%,100%{opacity:0}}
.jolt{animation:jolt .9s linear infinite}@keyframes jolt{0%,44%,64%,100%{transform:none}50%{transform:translateY(3px)}}
.chip{opacity:0;animation:chip .9s ease-out infinite}.h1{--x:-20px;--y:-26px}.h2{--x:24px;--y:-22px}.h3{--x:8px;--y:-36px}@keyframes chip{0%,45%{transform:none;opacity:0}48%{opacity:1}100%{transform:translate(var(--x),var(--y));opacity:0}}
.drop{animation:drop 4.5s cubic-bezier(.5,0,.8,.6) infinite}@keyframes drop{0%{transform:translateY(-90px);opacity:0}8%{opacity:1}22%,92%{transform:translateY(0px);opacity:1}100%{transform:translateY(0px);opacity:0}}
.stack{animation:stack 4.5s linear infinite;transform-origin:281px 192px}@keyframes stack{0%,21%,36%,100%{transform:none}25%{transform:scale(1.03,.94)}30%{transform:scale(.99,1.02)}}
`,
}
