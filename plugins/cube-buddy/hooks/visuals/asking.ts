import type { Visual } from './visual'

export const asking: Visual = {
  id: 'asking',
  name: "Needs you",
  note: "Hops and waves at you: Claude has a question",
  // The words that show this visual.
  words: [],
  draw: kit => `${kit.ground}
<g class="m1 bubble"><path d="M224 26H306Q318 26 318 38V76Q318 88 306 88H262L240 106L244 88H224Q212 88 212 76V38Q212 26 224 26Z" fill="#fff"/><g class="m1 mark"><path d="M254 48Q256 38 266 38Q278 38 277 49Q276 56 266 60V65" fill="none" stroke="#ea580c" stroke-width="6" stroke-linecap="round"/><circle cx="266" cy="76" r="4" fill="#ea580c"/></g></g>
<g transform="translate(150 194)"><g class="m1 plead">${kit.legs()}${kit.body({ look: [1, -1], mouth: 'M-7 -39Q0 -31 8 -39' })}<g class="m2 other">${kit.arm('M38 -48Q58 -38 46 -24', 45, -23)}</g><g class="m1 hello">${kit.arm('M-38 -50Q-66 -58 -60 -88', -60, -90)}</g></g></g>`,
  css: `
.hello{animation:hello .8s ease-in-out infinite;transform-origin:-38px -50px}@keyframes hello{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(22deg)}}
.other{animation:other 1.6s ease-in-out infinite;transform-origin:38px -48px}@keyframes other{50%{transform:rotate(-20deg)}}
.plead{animation:plead 2.4s ease-in-out infinite}@keyframes plead{0%,40%,100%{transform:none}8%,28%{transform:scale(1.05,.93)}15%{transform:translateY(-16px) rotate(-3deg)}34%{transform:translateY(-9px) rotate(3deg)}70%{transform:rotate(4deg)}}
.bubble{animation:bubble 2.4s ease-in-out infinite;transform-origin:240px 106px}@keyframes bubble{0%,40%,100%{transform:scale(1)}15%{transform:scale(1.1)}}
.mark{animation:mark 1.2s ease-in-out infinite;transform-origin:266px 62px}@keyframes mark{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
`,
}
