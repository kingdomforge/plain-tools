import type { Visual } from './visual'

export const cooking: Visual = {
  id: 'cooking',
  name: "Cooking",
  note: "Stirs a big bubbling pot while vegetables hop in",
  // The words that show this visual.
  words: [
    "Baking",
    "Blanching",
    "Brewing",
    "Bunning",
    "Caramelizing",
    "Churning",
    "Concocting",
    "Cooking",
    "Drizzling",
    "Fermenting",
    "Flambéing",
    "Frosting",
    "Garnishing",
    "Julienning",
    "Kneading",
    "Leavening",
    "Marinating",
    "Onioning",
    "Proofing",
    "Sautéing",
    "Seasoning",
    "Simmering",
    "Smooshing",
    "Stewing",
    "Tempering",
    "Whisking",
    "Zesting",
  ],
  draw: kit => `${kit.ground}<g class="m1 act">${kit.stand(118, { look: [3, 1] }, 'm2', '')}</g>
<g class="m1 fire" fill="#f97316"><path d="M206 196q-9-12 2-24q2 8 8 10q-1-14 10-22q-1 14 8 20q5-4 5-12q12 14 3 28Z"/><path d="M214 196q-4-8 4-14q2 6 6 6q1-8 7-10q0 8 5 11q2 4-1 7Z" fill="#fde047"/></g>
<g class="m2 veg v1"><path d="M-6 -11H7L1 16Z" fill="#fb923c"/><path d="M-4 -12L-8 -20M1 -12V-22M5 -12L10 -19" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/></g><g class="m2 veg v2"><circle r="10" fill="#ef4444"/><path d="M-5 -9H5M0 -9V-14" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/></g>
<g class="m2 pot"><path d="M176 118H276L268 168Q266 178 254 178H198Q186 178 184 168Z" fill="#475569"/><rect x="168" y="108" width="116" height="13" rx="6.5" fill="#64748b"/><path d="M168 132q-13 0-12 10t14 8M284 132q13 0 12 10t-14 8" fill="none" stroke="#64748b" stroke-width="6" stroke-linecap="round"/>
<ellipse cx="226" cy="109" rx="50" ry="8" fill="#22c55e"/><ellipse class="m2 soup" cx="210" cy="108" rx="12" ry="3" fill="#86efac"/></g>
<g class="m1 act"><g class="m1 stir"><path d="M214 110L196 62" stroke="#e2e8f0" stroke-width="7" stroke-linecap="round"/>${kit.arm('M156 146Q182 122 199 78', 199, 76)}</g></g>
<g fill="none" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round" opacity=".5"><path class="m2 steam" d="M264 88q-7-9 0-18t0-18"/><path class="m2 steam e2" d="M282 96q-6-8 0-16t0-16"/></g>
<g fill="#4ade80"><circle class="m1 bub b1" cx="238" cy="98" r="9"/><circle class="m1 bub b2" cx="256" cy="88" r="6"/><circle class="m1 bub b3" cx="226" cy="72" r="5"/><circle class="m1 bub b4" cx="246" cy="54" r="7"/></g>`,
  css: `
.act{animation:act 1.8s ease-in-out infinite;transform-origin:118px 194px}@keyframes act{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.fire{animation:fire .9s ease-in-out infinite;transform-origin:224px 196px}@keyframes fire{50%{transform:scale(1.07,.86)}}
.stir{animation:stir 1.8s ease-in-out infinite}@keyframes stir{0%,100%{transform:translateX(-1px)}50%{transform:translateX(17px)}}
.soup{animation:soup 1.8s ease-in-out infinite}@keyframes soup{50%{transform:translateX(30px)}}
.pot{animation:pot .9s ease-in-out infinite;transform-origin:226px 178px}@keyframes pot{0%,100%{transform:rotate(-1.2deg)}50%{transform:rotate(1.2deg)}}
.veg{opacity:0;animation:veg 5s linear infinite}.v2{animation-delay:-2.5s}@keyframes veg{0%{transform:translate(344px,120px) rotate(0deg);opacity:0}4%{opacity:1}14%{transform:translate(322px,58px) rotate(90deg)}24%{transform:translate(290px,30px) rotate(180deg)}34%{transform:translate(262px,56px) rotate(260deg)}44%{transform:translate(248px,122px) rotate(330deg);opacity:1}45%,100%{transform:translate(248px,122px) rotate(330deg);opacity:0}}
.steam{animation:steam 3s ease-in-out infinite}.e2{animation-delay:-1.5s}@keyframes steam{0%{transform:translateY(12px);opacity:0}40%{opacity:1}100%{transform:translateY(-22px);opacity:0}}
.bub{animation:bub 2.4s ease-in infinite}.b2{animation-delay:-.7s}.b3{animation-delay:-1.3s}.b4{animation-delay:-1.9s}@keyframes bub{0%{transform:translateY(14px);opacity:0}25%{opacity:1}100%{transform:translateY(-34px);opacity:0}}
`,
}
