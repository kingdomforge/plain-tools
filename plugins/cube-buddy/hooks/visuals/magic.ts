import type { Visual } from './visual'

export const magic: Visual = {
  id: 'magic',
  name: "Magic show",
  note: "Waves a wand and a little cube pops out of a hat",
  // The words that show this visual.
  words: [
    "Beaming",
    "Enchanting",
    "Levitating",
    "Manifesting",
    "Metamorphosing",
    "Prestidigitating",
    "Transfiguring",
    "Transmogrifying",
    "Transmuting",
  ],
  draw: kit => `${kit.ground}<g class="m1 act">${kit.stand(104, { look: [3, -1], mouth: 'M-7 -39Q0 -31 8 -39' }, '', '')}</g>
<path d="M206 194V172H314V194Z" fill="#7c3aed"/><path d="M206 172H314V180H206Z" fill="#a78bfa"/><g class="m2 hat"><ellipse cx="260" cy="128" rx="42" ry="9" fill="#312e81"/><ellipse cx="260" cy="127" rx="27" ry="5" fill="#0f0a2a"/><g class="m1 peek">${kit.mini(260, 112, 'Ta-da', false, 0)}</g><path d="M232 128H288L282 170H238Z" fill="#1e1b4b"/><path d="M234 156H286L284 166H236Z" fill="#f43f5e"/><path d="M218 128A42 9 0 0 0 302 128H287A27 5 0 0 1 233 128Z" fill="#312e81"/></g>
<g fill="#fde047"><path class="m1 star s1" d="M260 78l4 9l10 1l-8 6l3 10l-9-6l-9 6l3-10l-8-6l10-1Z"/><path class="m1 star s2" d="M228 58l3 7l8 1l-6 5l2 8l-7-5l-7 5l2-8l-6-5l8-1Z" fill="#67e8f9"/><path class="m1 star s3" d="M294 54l3 7l8 1l-6 5l2 8l-7-5l-7 5l2-8l-6-5l8-1Z" fill="#f9a8d4"/><circle class="m1 star s2" cx="262" cy="44" r="4"/><circle class="m1 star s1" cx="310" cy="92" r="4" fill="#a7f3d0"/></g>
<g class="m1 act"><g class="m1 wand">${kit.arm('M142 146Q168 136 172 116', 172, 114)}<path d="M170 120L196 82" stroke="#1f2937" stroke-width="7" stroke-linecap="round"/><path d="M191 90L197 81" stroke="#fff" stroke-width="7" stroke-linecap="round"/><g class="m2 gleam" stroke="#fef08a" stroke-width="3" stroke-linecap="round"><path d="M200 66V56M209 71L216 64M212 80H222M190 69L184 62"/></g></g></g>`,
  css: `
.act{animation:act 1.8s ease-in-out infinite;transform-origin:104px 194px}@keyframes act{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(4deg) translateY(-4px)}}
.star{animation:star 3s ease-out infinite}.s2{animation-delay:-1s}.s3{animation-delay:-2s}@keyframes star{0%{transform:translateY(38px);opacity:0}30%{opacity:1}100%{transform:translateY(-26px);opacity:0}}
.wand{animation:wand 1.8s ease-in-out infinite;transform-origin:142px 146px}@keyframes wand{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}
.gleam{animation:gleam .9s ease-in-out infinite}@keyframes gleam{0%,100%{opacity:.1}50%{opacity:1}}
.peek{animation:peek 5.4s ease-in-out infinite}@keyframes peek{0%,28%,100%{transform:translateY(36px)}40%{transform:translateY(-14px)}47%,58%,70%{transform:translateY(0px)}52%,64%{transform:translateY(-5px)}86%{transform:translateY(36px)}}
.hat{animation:hat 5.4s linear infinite;transform-origin:260px 170px}@keyframes hat{0%,18%,42%,100%{transform:none}22%,30%{transform:rotate(-3deg)}26%,34%{transform:rotate(3deg)}}
`,
}
