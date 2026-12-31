import type { Visual } from './visual'

export const resting: Visual = {
  id: 'resting',
  name: "Resting",
  note: "Looks around, waves now and then, ready for you",
  // The words that show this visual.
  words: [],
  draw: kit => `${kit.ground}
<g transform="translate(180 194)"><g class="m1 sway">${kit.legs()}${kit.body({ eyes: 'm1 glance' })}${kit.arm('M-38 -48Q-58 -38 -46 -24', -45, -23)}<g class="m1 hi">${kit.arm('M38 -48Q58 -38 46 -24', 45, -23)}</g></g></g>
<g class="m2 fly"><g class="m2 flap" fill="#a78bfa"><path d="M0 0Q-14 -16 -16 -4Q-16 4 0 1ZM0 0Q-10 14 -12 6Q-12 1 0 1Z"/><path d="M0 0Q14 -16 16 -4Q16 4 0 1ZM0 0Q10 14 12 6Q12 1 0 1Z"/></g><path d="M0 -5V7" stroke="#ddd6fe" stroke-width="3" stroke-linecap="round"/></g>`,
  css: `
.sway{animation:sway 4.8s ease-in-out infinite}@keyframes sway{0%,100%{transform:rotate(-3deg)}25%,75%{transform:translateY(-3px)}50%{transform:rotate(3deg)}}
.glance{animation:glance 7s ease-in-out infinite}@keyframes glance{0%,22%,100%{transform:translate(0px,0px)}28%,44%{transform:translate(-3px,-1px)}52%,70%{transform:translate(3px,-1px)}78%{transform:translate(0px,0px)}}
.hi{animation:hi 9s ease-in-out infinite;transform-origin:38px -48px}@keyframes hi{0%,58%,86%,100%{transform:none}64%,71%,78%{transform:rotate(-135deg)}67.5%,74.5%{transform:rotate(-105deg)}}
.fly{transform:translate(282px,84px);animation:fly 15s ease-in-out infinite}@keyframes fly{0%,100%{transform:translate(326px,150px) rotate(-10deg)}15%{transform:translate(286px,88px) rotate(12deg)}30%{transform:translate(236px,58px) rotate(-12deg)}45%{transform:translate(150px,38px) rotate(8deg)}60%{transform:translate(74px,74px) rotate(-14deg)}75%{transform:translate(48px,130px) rotate(10deg)}88%{transform:translate(180px,46px) rotate(-8deg)}}
.flap{animation:flap .32s ease-in-out infinite}@keyframes flap{50%{transform:scaleX(.35)}}
`,
}
