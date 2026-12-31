import type { Visual } from './visual'

export const percolating: Visual = {
  id: 'percolating',
  name: "Coffee break",
  note: "Hops with joy while coffee drips into the cup",
  // The words that show this visual.
  words: [
    "Percolating",
    "Infusing",
  ],
  draw: kit => `${kit.ground}
<path d="M218 194V46H282" fill="none" stroke="#64748b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="204" y="188" width="106" height="8" rx="4" fill="#64748b"/>
<path d="M238 58H308L284 98H262Z" fill="#e2e8f0"/><path d="M245 66H301L283 95H263Z" fill="#78350f"/><g fill="#b45309"><circle class="m2 pop q1" cx="260" cy="68" r="4"/><circle class="m2 pop q2" cx="274" cy="67" r="5"/><circle class="m2 pop q3" cx="288" cy="68" r="4"/></g><rect x="266" y="97" width="14" height="8" rx="2" fill="#94a3b8"/>
<path class="m1 drip" d="M273 108q7 9 0 13q-7-4 0-13Z" fill="#92400e"/>
<path d="M248 146H298V178Q298 188 288 188H258Q248 188 248 178Z" fill="#cbd5e1" opacity=".35"/><g class="m1 fill"><path d="M250 156H296V178Q296 186 288 186H258Q250 186 250 178Z" fill="#92400e"/><rect x="250" y="154" width="46" height="5" rx="2.5" fill="#d6a06a"/></g>
<path d="M248 146V178Q248 188 258 188H288Q298 188 298 178V146M298 154q16-1 15 11t-15 11" fill="none" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/>
<g fill="none" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round" opacity=".55"><path class="m2 steam" d="M256 142q-5-7 0-14t0-14"/><path class="m2 steam e2" d="M291 142q-5-7 0-14t0-14"/></g>
<g transform="translate(120 194)"><g class="m1 await">${kit.legs('m1 foot')}${kit.body({ look: [2, 0], mouth: 'M-4 -38a5 4 0 1 0 9 0a5 4 0 1 0 -9 0', eyes: 'm1 follow' })}${kit.arm('M-38 -48Q-58 -36 -42 -28', -40, -28)}<g class="m1 point">${kit.arm('M38 -48Q58 -40 62 -58', 62, -60)}</g></g></g>`,
  css: `
.await{animation:await 4.8s ease-in-out infinite}@keyframes await{0%,54%,64%,74%,84%,100%{transform:none}14%,40%{transform:rotate(7deg)}59%,79%{transform:translateY(-13px)}69%{transform:translateY(-9px)}}
.follow{animation:follow 1.2s ease-in infinite}@keyframes follow{0%{transform:translateY(-3px)}100%{transform:translateY(3px)}}
.foot.legA{animation:none}.foot.legB{animation:foot .6s ease-in-out infinite}@keyframes foot{50%{transform:translateY(-6px)}}
.point{animation:point 1.2s ease-in-out infinite;transform-origin:38px -48px}@keyframes point{50%{transform:rotate(-18deg)}}
.drip{animation:drip 1.2s ease-in infinite}@keyframes drip{0%{transform:translateY(0px);opacity:0}15%{opacity:1}100%{transform:translateY(42px);opacity:1}}
.fill{animation:fill 14s linear infinite;transform-origin:273px 186px}@keyframes fill{0%{transform:scaleY(.12)}88%,96%{transform:scaleY(1)}100%{transform:scaleY(.12)}}
.pop{animation:pop 1.4s ease-in-out infinite}.q2{animation-delay:-.5s}.q3{animation-delay:-.9s}@keyframes pop{50%{transform:translateY(-6px)}}
.steam{animation:steam 3s ease-in-out infinite}.e2{animation-delay:-1.5s}@keyframes steam{0%{transform:translateY(8px);opacity:0}40%{opacity:1}100%{transform:translateY(-14px);opacity:0}}
`,
}
