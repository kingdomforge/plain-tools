import type { Visual } from './visual'

export const moving: Visual = {
  id: 'moving',
  name: "On the move",
  note: "Hurries down a road past hills and signs",
  // The words that show this visual.
  words: [
    "Catapulting",
    "Dilly-dallying",
    "Frolicking",
    "Gallivanting",
    "Galloping",
    "Herding",
    "Honking",
    "Hyperspacing",
    "Lollygagging",
    "Meandering",
    "Moseying",
    "Pouncing",
    "Puttering",
    "Scampering",
    "Schlepping",
    "Scurrying",
    "Skedaddling",
    "Spelunking",
    "Swooping",
    "Waddling",
    "Wandering",
    "Warping",
    "Wrangling",
    "Zigzagging",
  ],
  draw: kit => `<path d="M20 190Q70 116 130 170Q190 92 250 166Q290 132 340 190Z" fill="#166534" opacity=".55"/>${kit.ground}
<rect x="24" y="190" width="312" height="10" rx="5" fill="#334155"/><g class="m1 road"><path d="M40 195H60M88 195H108M136 195H156M184 195H204M232 195H252M280 195H300" stroke="#fde68a" stroke-width="3" stroke-linecap="round"/></g>
<g class="m2 cloud" fill="#e2e8f0" opacity=".8"><circle cx="70" cy="48" r="12"/><circle cx="86" cy="42" r="16"/><circle cx="104" cy="50" r="11"/><rect x="66" y="48" width="42" height="13" rx="6"/></g>
<path d="M292 190V110" stroke="#a16207" stroke-width="7" stroke-linecap="round"/><path d="M262 100H312L326 113L312 126H262Z" fill="#fbbf24"/><path d="M272 113H302M294 105L303 113L294 121" fill="none" stroke="#78350f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<g class="m1 dash" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M62 128H92M52 146H88M66 164H94"/></g>
<g class="m1 lean"><g transform="translate(168 190)">${kit.legs('m1')}${kit.body({ look: [3, 0] })}${kit.arm('M-38 -48Q-60 -52 -52 -34', -51, -33)}${kit.arm('M38 -48Q60 -30 58 -50', 58, -52)}</g></g>`,
  css: `
.road{animation:road 1.1s linear infinite}@keyframes road{to{transform:translateX(-48px)}}
.m1.legA{animation:step .5s ease-in-out infinite}.m1.legB{animation:step .5s ease-in-out -.25s infinite}
.dash{animation:dash 1.2s linear infinite}@keyframes dash{0%{transform:translateX(12px);opacity:0}40%{opacity:.9}100%{transform:translateX(-22px);opacity:0}}
.lean{animation:lean .5s ease-in-out infinite;transform-origin:168px 190px}@keyframes lean{0%,100%{transform:rotate(4deg)}50%{transform:rotate(7deg) translateY(-3px)}}
.cloud{animation:cloud 12s linear infinite alternate}@keyframes cloud{to{transform:translateX(130px)}}
`,
}
