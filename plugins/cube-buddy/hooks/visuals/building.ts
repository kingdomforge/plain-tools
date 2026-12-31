import type { Visual } from './visual'

export const building: Visual = {
  id: 'building',
  name: "Drawing plans",
  note: "Walks along a big board and draws a house on it",
  // The words that show this visual.
  words: [
    "Triangulating",
    "Architecting",
    "Creating",
    "Doodling",
    "Embellishing",
    "Forming",
    "Polishing",
    "Reticulating",
    "Sketching",
  ],
  // The cube's steps and the pencil follow the same clock as the lines they draw.
  draw: kit => `${kit.ground}
<path d="M206 194L228 60M312 194L290 60M259 60V188" stroke="#a16207" stroke-width="7" stroke-linecap="round"/><rect x="186" y="42" width="146" height="112" rx="5" fill="#1d4ed8"/><g stroke="#60a5fa" stroke-width="1" opacity=".5"><path d="M186 64H332M186 86H332M186 108H332M186 130H332M208 42V154M230 42V154M252 42V154M274 42V154M296 42V154"/></g>
<g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path class="m1 plan" pathLength="100" d="M218 136V92L259 60L300 92V136H218"/><path class="m1 door" pathLength="100" d="M246 136V108H272V136"/></g>
<g class="m1 walk">${kit.stand(96, { look: [3, -1] }, 'm1', '')}<g class="m1 pen">${kit.arm('M134 146Q164 142 184 124', 186, 122)}<path d="M180 128L208 100" stroke="#fbbf24" stroke-width="8" stroke-linecap="round"/><path d="M206 102L213 95" stroke="#1f2937" stroke-width="5" stroke-linecap="round"/></g></g>`,
  css: `
.plan,.door{stroke-dasharray:100}
.plan{animation:plan 12s linear infinite}@keyframes plan{0%{stroke-dashoffset:100}46%,94%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.door{animation:door 12s linear infinite}@keyframes door{0%,47%{stroke-dashoffset:100;opacity:0}48%{stroke-dashoffset:100;opacity:1}62%,94%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.walk{animation:walk 12s linear infinite}@keyframes walk{0%,7.4%{transform:translate(0px,0px)}16.1%{transform:translate(40px,0px)}24.8%,32.2%{transform:translate(70px,0px)}46%{transform:translate(0px,0px)}48%,52.8%{transform:translate(25px,0px)}57.2%,62%{transform:translate(45px,0px)}70%,75%{transform:translate(0px,0px)}78%{transform:translate(0px,-14px)}81%{transform:translate(0px,0px)}84%{transform:translate(0px,-14px)}87%,100%{transform:translate(0px,0px)}}
.pen{animation:pen 12s linear infinite;transform-origin:134px 146px}@keyframes pen{0%{transform:rotate(26deg) scale(.9)}7.4%{transform:rotate(0deg) scale(1.06)}16.1%{transform:rotate(-12.5deg) scale(1.29)}24.8%{transform:rotate(3.5deg) scale(1.17)}32.2%{transform:rotate(26.8deg) scale(1.03)}46%{transform:rotate(26deg) scale(.9)}48%{transform:rotate(26.2deg) scale(.93)}52.8%{transform:rotate(9.2deg) scale(1.01)}57.2%{transform:rotate(10.6deg) scale(1.07)}62%{transform:rotate(26.7deg) scale(1)}72%,88%{transform:rotate(-20deg) scale(.9)}100%{transform:rotate(26deg) scale(.9)}}
`,
}
