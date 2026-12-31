import type { Visual } from './visual'

export const nature: Visual = {
  id: 'nature',
  name: "In the garden",
  note: "Waters a flower until it blooms while a bee buzzes by",
  // The words that show this visual.
  words: [
    "Billowing",
    "Burrowing",
    "Cultivating",
    "Ebbing",
    "Flowing",
    "Fluttering",
    "Germinating",
    "Gusting",
    "Misting",
    "Nesting",
    "Photosynthesizing",
    "Pollinating",
    "Precipitating",
    "Propagating",
    "Roosting",
    "Slithering",
    "Sprouting",
    "Swirling",
    "Thundering",
    "Undulating",
    "Unfurling",
    "Whirlpooling",
  ],
  draw: kit => `<g class="m2 sun"><circle cx="292" cy="44" r="19" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="4" stroke-linecap="round"><path d="M292 14V6M292 82V74M322 44H330M254 44H262M313 23L319 17M265 71L271 65M313 65L319 71M265 17L271 23"/></g></g><g class="m2 cloud" fill="#e2e8f0" opacity=".8"><circle cx="52" cy="46" r="11"/><circle cx="67" cy="40" r="15"/><circle cx="84" cy="48" r="10"/><rect x="48" y="46" width="40" height="12" rx="6"/></g>${kit.ground}<g class="m1 act">${kit.stand(104, { look: [3, 1] }, '', '')}</g>
<path d="M204 194Q208 172 248 172Q288 172 292 194Z" fill="#78350f"/><path d="M212 188Q250 176 284 188" fill="none" stroke="#92400e" stroke-width="3" stroke-linecap="round"/>
<g class="m1 grow"><g class="m1 nod"><path d="M248 174Q243 146 250 116" fill="none" stroke="#22c55e" stroke-width="7" stroke-linecap="round"/><path d="M247 154Q226 152 222 136Q242 134 247 154ZM248 142Q268 142 274 126Q254 122 248 142Z" fill="#4ade80"/><g fill="#f472b6"><circle cx="250" cy="93" r="10"/><circle cx="266" cy="104" r="10"/><circle cx="260" cy="122" r="10"/><circle cx="240" cy="122" r="10"/><circle cx="234" cy="104" r="10"/></g><circle cx="250" cy="109" r="10" fill="#fde047"/></g></g>
<g class="m1 act"><g class="m1 pour">${kit.arm('M142 146Q158 118 172 112', 174, 111)}<path d="M168 92H200V122H168Z" fill="#38bdf8"/><path d="M168 98Q154 98 156 110T168 118" fill="none" stroke="#0284c7" stroke-width="5"/><path d="M200 112L222 94" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/><path d="M216 86L230 100" stroke="#0284c7" stroke-width="6" stroke-linecap="round"/></g></g>
<g class="m1 water" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"><path d="M230 108V116M236 120V128M226 126V134M233 140V148M227 149V157"/></g>
<g class="m2 bee"><g class="m2 flap" fill="#e0f2fe" opacity=".85"><ellipse cx="-3" cy="-9" rx="4.5" ry="7"/><ellipse cx="4" cy="-9" rx="4" ry="6"/></g><ellipse rx="10" ry="7" fill="#fde047"/><path d="M-3 -6V6M3 -6V6" stroke="#1f2937" stroke-width="3"/><circle cx="7" cy="-1" r="1.5" fill="#1f2937"/></g>`,
  css: `
.act{animation:act 2.4s ease-in-out infinite;transform-origin:104px 194px}@keyframes act{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.sun{animation:sun 18s linear infinite;transform-origin:292px 44px}@keyframes sun{to{transform:rotate(360deg)}}
.cloud{animation:cloud 14s ease-in-out infinite alternate}@keyframes cloud{to{transform:translateX(110px)}}
.grow{animation:grow 10s ease-in-out infinite;transform-origin:248px 178px}@keyframes grow{0%{transform:scale(.3)}55%,90%{transform:scale(1)}100%{transform:scale(.3)}}
.nod{animation:nod 2.4s ease-in-out infinite;transform-origin:248px 176px}@keyframes nod{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}
.pour{animation:pour 2.4s ease-in-out infinite;transform-origin:142px 146px}@keyframes pour{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(7deg)}}
.water{animation:water 1s linear infinite}@keyframes water{0%{transform:translateY(-8px);opacity:0}30%{opacity:1}100%{transform:translateY(16px);opacity:0}}
.bee{transform:translate(296px,112px);animation:bee 7s ease-in-out infinite}@keyframes bee{0%,100%{transform:translate(322px,124px)}18%{transform:translate(290px,92px)}34%{transform:translate(306px,140px)}52%{transform:translate(262px,72px)}68%{transform:translate(216px,60px)}84%{transform:translate(278px,84px)}}
.flap{animation:flap .16s linear infinite;transform-origin:0px -3px}@keyframes flap{50%{transform:scaleY(.5)}}
`,
}
