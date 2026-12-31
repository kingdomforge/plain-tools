import type { Visual } from './visual'

// The teeth around a gear.
const teeth = (count: number, x: number, y: number, top: number): string => Array.from({ length: count }, (_, at) =>
  `<rect x="${x - 3.5}" y="${top}" width="7" height="9" rx="1.5" transform="rotate(${Math.round(at * 3600 / count) / 10} ${x} ${y})"/>`).join('')

export const tinkering: Visual = {
  id: 'tinkering',
  name: "Tinkering",
  note: "Fixes a small rattling machine with a wrench",
  // The words that show this visual.
  words: [
    "Tinkering",
    "Whirring",
    "Combobulating",
    "Recombobulating",
  ],
  draw: kit => `${kit.ground}<g class="m1 act">${kit.stand(122, { look: [3, 1], mouth: 'M-5 -39L6 -37' }, '', '')}</g>
<g fill="#cbd5e1"><circle class="m2 puff u1" cx="232" cy="96" r="8"/><circle class="m2 puff u2" cx="248" cy="96" r="10"/><circle class="m2 puff u3" cx="240" cy="94" r="7"/></g>
<g class="m2 rattle"><rect x="206" y="104" width="100" height="88" rx="10" fill="#0f766e"/><rect x="206" y="104" width="100" height="16" rx="8" fill="#14b8a6"/><rect x="286" y="78" width="7" height="28" fill="#64748b"/><circle class="m1 lamp" cx="289.5" cy="74" r="8" fill="#f87171"/><rect x="216" y="128" width="80" height="54" rx="7" fill="#042f2e"/>
<g class="m1 gearA"><g fill="#fbbf24">${teeth(8, 241, 156, 136)}<circle cx="241" cy="156" r="15"/></g><circle cx="241" cy="156" r="5.8" fill="#042f2e"/></g><g class="m1 gearB"><g fill="#fb923c">${teeth(7, 274, 157, 141)}<circle cx="274" cy="157" r="11"/></g><circle cx="274" cy="157" r="4.2" fill="#042f2e"/></g></g>
<g class="m1 act"><g class="m1 wrench">${kit.arm('M160 146Q178 152 186 146', 188, 146)}<path d="M184 148L212 136" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round"/><path d="M225 122a12 12 0 1 0 3 16l-10-3l-1-8Z" fill="#cbd5e1"/></g></g>
<g class="m1 spark" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"><path d="M222 112l-4-12M234 114l6-12M210 118l-11-6"/></g>`,
  css: `
.act{animation:act 1.1s ease-in-out infinite;transform-origin:122px 194px}@keyframes act{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}
.gearA{animation:turn 5s linear infinite;transform-origin:241px 156px}.gearB{animation:turn 4.4s linear infinite reverse;transform-origin:274px 157px}@keyframes turn{to{transform:rotate(360deg)}}
.lamp{animation:lamp 1.1s ease-in-out infinite}@keyframes lamp{50%{fill:#7f1d1d}}
.wrench{animation:wrench 1.1s ease-in-out infinite;transform-origin:160px 146px}@keyframes wrench{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
.rattle{animation:rattle .36s linear infinite;transform-origin:256px 192px}@keyframes rattle{0%,100%{transform:rotate(-.7deg)}50%{transform:rotate(.7deg) translateY(-1px)}}
.puff{opacity:0;animation:puff 2.7s ease-out infinite}.u2{animation-delay:-.9s}.u3{animation-delay:-1.8s}@keyframes puff{0%{transform:translateY(10px);opacity:0}25%{opacity:.8}100%{transform:translate(-10px,-62px);opacity:0}}
.spark{animation:spark 1.1s linear infinite}@keyframes spark{0%,40%{opacity:0}50%,65%{opacity:1}80%,100%{opacity:0}}
`,
}
