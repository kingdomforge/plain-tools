import type { Visual } from './visual'

// Seconds of waiting until each new part of the house appears.
export const FLOORS = [0, 20, 60, 120, 240, 420, 720, 1200, 1800]

const PARTS = [
  '<g fill="#f97316"><rect x="300" y="180" width="24" height="12" rx="2"/><rect x="312" y="167" width="24" height="12" rx="2"/><rect x="326" y="180" width="24" height="12" rx="2"/></g>',
  '<rect x="186" y="182" width="112" height="12" rx="3" fill="#64748b"/>',
  '<path d="M194 146H290V182H194Z" fill="#fcd9a5"/>',
  '<path d="M194 104H290V148H194Z" fill="#fcd9a5"/><path d="M194 182V104H290V182" fill="none" stroke="#d6a06a" stroke-width="3"/>',
  '<path d="M206 182V142Q206 136 212 136H226Q232 136 232 142V182Z" fill="#92400e"/><circle cx="226" cy="161" r="2.5" fill="#fde047"/>',
  '<rect x="246" y="124" width="32" height="30" rx="3" fill="#7dd3fc" stroke="#fff" stroke-width="3"/><path d="M262 124V154M246 139H278" stroke="#fff" stroke-width="3"/>',
  '<path d="M180 108L242 58L304 108Z" fill="#dc2626"/><path d="M180 108L242 58L304 108" fill="none" stroke="#7f1d1d" stroke-width="4" stroke-linejoin="round"/>',
  '<path d="M266 80V52H282V94Z" fill="#b45309"/><rect x="262" y="48" width="24" height="7" rx="2" fill="#78350f"/><g fill="#cbd5e1"><circle class="m1 smoke k1" cx="274" cy="38" r="6"/><circle class="m1 smoke k2" cx="280" cy="28" r="8"/></g>',
  '<path d="M322 194V160" stroke="#92400e" stroke-width="8"/><circle cx="322" cy="140" r="21" fill="#22c55e"/><g fill="#f87171"><circle cx="314" cy="134" r="4"/><circle cx="329" cy="145" r="4"/><circle cx="326" cy="128" r="4"/></g><rect class="m1 lit" x="249" y="127" width="26" height="24" fill="#fde047"/><path d="M242 58V34" stroke="#94a3b8" stroke-width="4"/><path class="m1 flag" d="M242 34H266L259 42L266 50H242Z" fill="#38bdf8"/>',
]

export const house: Visual = {
  id: 'house',
  name: 'Building a house',
  note: 'Builds a house bit by bit while background work runs',
  words: [],
  draw: (kit, floor) => `<g class="m2 cloud" fill="#e2e8f0" opacity=".7"><circle cx="46" cy="40" r="10"/><circle cx="60" cy="34" r="14"/><circle cx="76" cy="42" r="9"/><rect x="42" y="40" width="38" height="11" rx="5"/></g>${kit.ground}
${PARTS.map((part, at) => at > floor || (at === 0 && floor > 7) ? '' : at === floor && at > 0 && at < 8 ? `<g class="m1 land">${part}</g>` : part).join('')}
<g class="m1 rock"><g transform="translate(94 194)"><g>${kit.legs()}${kit.body({ look: [3, -1], mouth: floor < 8 ? 'M-6 -38Q0 -33 6 -38' : 'M-9 -41Q0 -28 10 -41' })}${kit.arm('M-38 -48Q-58 -38 -46 -24', -45, -23)}</g></g>
${floor < 8 ? `<g class="m1 knock">${kit.arm('M132 146Q150 134 158 116', 159, 114)}<path d="M153 120L178 98" stroke="#a16207" stroke-width="6" stroke-linecap="round"/><path d="M169 86L190 108" stroke="#cbd5e1" stroke-width="14"/></g>` : `<g class="m1 knock">${kit.arm('M132 146Q160 132 154 104', 154, 102)}</g>`}</g>
${floor < 8 ? '<g class="m1 hit" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"><path d="M206 92l9-8M210 106h12M204 78l3-11"/></g>' : ''}`,
  css: `
.rock{animation:rock 1.2s ease-in-out infinite;transform-origin:94px 194px}@keyframes rock{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
.hit{animation:hit 1.2s linear infinite}@keyframes hit{0%,42%{opacity:0}50%,60%{opacity:1}74%,100%{opacity:0}}
.land{animation:land 6s ease-out infinite}@keyframes land{0%{transform:translateY(-26px);opacity:0}5%{opacity:1}8%,14%,100%{transform:translateY(0px)}11%{transform:translateY(-6px)}}
.cloud{animation:cloud 16s ease-in-out infinite alternate}@keyframes cloud{to{transform:translateX(230px)}}
.knock{animation:knock 1.2s ease-in-out infinite;transform-origin:132px 146px}@keyframes knock{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(16deg)}}
.smoke{animation:smoke 4s ease-out infinite}.k2{animation-delay:-2s}@keyframes smoke{0%{transform:translateY(12px);opacity:0}30%{opacity:.8}100%{transform:translate(12px,-24px);opacity:0}}
.lit{animation:lit 5s ease-in-out infinite}@keyframes lit{0%,100%{opacity:.9}50%{opacity:.45}}
.flag{animation:flag 2s ease-in-out infinite;transform-origin:242px 42px}@keyframes flag{50%{transform:skewY(6deg)}}
`,
}
