import type { Visual } from './visual'

export const thinking: Visual = {
  id: 'thinking',
  name: "Thinking",
  note: "Taps its head and foot while a light bulb flickers and ideas float by",
  // The words that show this visual.
  words: [
    "Musing",
    "Calculating",
    "Cerebrating",
    "Considering",
    "Contemplating",
    "Deciphering",
    "Deliberating",
    "Determining",
    "Elucidating",
    "Envisioning",
    "Ideating",
    "Imagining",
    "Inferring",
    "Newspapering",
    "Noodling",
    "Perusing",
    "Philosophizing",
    "Pontificating",
    "Puzzling",
    "Thinking",
  ],
  draw: kit => `${kit.ground}
<g fill="none" stroke-width="5" stroke-linecap="round"><g transform="translate(76 104)"><g class="m2 idea i1" stroke="#a78bfa"><path d="M-10 -8Q-9 -18 1 -18Q12 -18 11 -8Q10 -1 1 3V8M1 19V19.5"/></g></g><g transform="translate(288 96)"><g class="m2 idea i2" stroke="#38bdf8"><path d="M0 -18V4M0 16V16.5"/></g></g><g transform="translate(262 150) scale(.7)"><g class="m2 idea i3" stroke="#f472b6"><path d="M-10 -8Q-9 -18 1 -18Q12 -18 11 -8Q10 -1 1 3V8M1 19V19.5"/></g></g></g>
<g class="m1 bulb"><circle cx="180" cy="46" r="38" fill="#fde68a" opacity=".28"/><circle cx="180" cy="46" r="26" fill="#fde68a" opacity=".35"/></g>
<path class="m2 rays" d="M136 46H124M224 46H236M149 17L141 9M211 17L219 9M180 9V2" stroke="#fde68a" stroke-width="4" stroke-linecap="round"/>
<path d="M180 26a18 18 0 0 1 11 32q-3 3-3 7h-16q0-4-3-7a18 18 0 0 1 11-32Z" fill="#fcd34d"/><path d="M174 65v-9l6-6 6 6v9" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/><rect x="172" y="66" width="16" height="9" rx="3" fill="#94a3b8"/>
<g transform="translate(180 194)"><g class="m1 ponder">${kit.legs('m1 foot')}${kit.body({ look: [1, -3], mouth: 'M-5 -37H6', eyes: 'm1 wander' })}${kit.arm('M-38 -50Q-56 -44 -46 -30', -44, -29)}<g class="m1 tap">${kit.arm('M38 -48Q72 -56 48 -82', 46, -83)}</g></g></g>`,
  css: `
.bulb{animation:bulb 2.6s ease-in-out infinite}@keyframes bulb{0%,100%{opacity:1}42%{opacity:.9}48%{opacity:.15}54%{opacity:.9}60%{opacity:.3}68%{opacity:1}}
.rays{animation:rays 2.6s ease-out infinite;transform-origin:180px 46px}@keyframes rays{0%,64%{transform:scale(.8);opacity:0}76%{opacity:1}100%{transform:scale(1.12);opacity:0}}
.ponder{animation:ponder 5.2s ease-in-out infinite}@keyframes ponder{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}
.wander{animation:wander 5.2s ease-in-out infinite}@keyframes wander{0%,18%,100%{transform:translate(0px,0px)}26%,46%{transform:translate(-4px,1px)}56%,82%{transform:translate(2px,3px)}}
.foot.legA{animation:none}.foot.legB{animation:foot .65s ease-in-out infinite}@keyframes foot{50%{transform:translateY(-6px)}}
.tap{animation:tap .65s ease-in-out infinite;transform-origin:38px -48px}@keyframes tap{50%{transform:rotate(11deg)}}
.idea{animation:idea 4.5s ease-in-out infinite}.i2{animation-delay:-1.5s}.i3{animation-delay:-3s}@keyframes idea{0%{transform:translateY(24px) rotate(-14deg);opacity:0}30%,65%{opacity:1}100%{transform:translateY(-34px) rotate(14deg);opacity:0}}
`,
}
