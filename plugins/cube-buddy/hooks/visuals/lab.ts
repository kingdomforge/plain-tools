import type { Visual } from './visual'

export const lab: Visual = {
  id: 'lab',
  name: "Science lab",
  note: "Watches a bubbling experiment that changes color and puffs",
  // The words that show this visual.
  words: [
    "Cascading",
    "Channeling",
    "Coalescing",
    "Crystallizing",
    "Hatching",
    "Incubating",
    "Ionizing",
    "Nebulizing",
    "Nucleating",
    "Orbiting",
    "Osmosing",
    "Quantumizing",
    "Spinning",
    "Sublimating",
    "Symbioting",
    "Synthesizing",
    "Twisting",
    "Unraveling",
  ],
  draw: kit => `${kit.ground}
<g transform="translate(284 58)"><circle class="m2 core" r="7" fill="#f472b6"/><g fill="none" stroke="#67e8f9" stroke-width="2.5" opacity=".85"><ellipse rx="34" ry="12"/><ellipse rx="34" ry="12" transform="rotate(60)"/><ellipse rx="34" ry="12" transform="rotate(120)"/></g><g class="m1 orbit"><circle cx="34" cy="0" r="5" fill="#fde047"/><circle cx="-34" cy="0" r="5" fill="#fde047"/></g></g>
<g class="m1 act">${kit.stand(100, { look: [3, 1], mouth: 'M-4 -38a5 4 0 1 0 9 0a5 4 0 1 0 -9 0' }, 'm2', '')}</g>
<g class="m2 poof" fill="#ddd6fe"><circle cx="204" cy="88" r="11"/><circle cx="218" cy="80" r="14"/><circle cx="232" cy="89" r="10"/></g>
<rect x="172" y="164" width="146" height="9" rx="3" fill="#64748b"/><path d="M184 173V194M306 173V194" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
<g class="m1 shake"><path d="M206 106H226V128L246 158Q248 164 242 164H190Q184 164 186 158L206 128Z" fill="#e2e8f0" opacity=".35"/><path class="m2 brew" d="M197 142H235L245 158Q247 163 242 163H190Q185 163 187 158Z" fill="#a78bfa"/><path d="M206 106V128L186 158Q184 164 190 164H242Q248 164 246 158L226 128V106M201 106H231" fill="none" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>
<path d="M264 120H284V154Q284 163 274 163Q264 163 264 154Z" fill="#e2e8f0" opacity=".35"/><path d="M266 138H282V154Q282 161 274 161Q266 161 266 154Z" fill="#34d399"/><path d="M260 120H288M264 120V154Q264 164 274 164Q284 164 284 154V120" fill="none" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round"/>
<g fill="#c4b5fd"><circle class="m1 fizz f1" cx="212" cy="140" r="5"/><circle class="m1 fizz f2" cx="221" cy="134" r="4"/><circle class="m1 fizz f3" cx="216" cy="126" r="6"/></g><circle class="m1 fizz f2" cx="274" cy="132" r="4" fill="#6ee7b7"/>
<g class="m1 act"><g class="m1 reach">${kit.arm('M138 146Q160 138 176 140', 178, 140)}</g></g>`,
  css: `
.act{animation:act 6s ease-in-out infinite;transform-origin:100px 194px}@keyframes act{0%,50%,100%{transform:rotate(4deg)}25%{transform:rotate(-1deg)}66%{transform:rotate(-9deg) translateY(-6px)}78%{transform:rotate(-5deg)}}
.orbit{animation:orbit 4s linear infinite}@keyframes orbit{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
.core{animation:core 1.5s ease-in-out infinite}@keyframes core{50%{transform:scale(1.35)}}
.shake{animation:shake 1.2s ease-in-out infinite;transform-origin:216px 164px}@keyframes shake{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.brew{animation:brew 6s ease-in-out infinite}@keyframes brew{0%,30%,100%{fill:#a78bfa}58%{fill:#f43f5e}72%{fill:#34d399}}
.poof{opacity:0;animation:poof 6s ease-out infinite;transform-origin:216px 100px}@keyframes poof{0%,56%{transform:scale(.2);opacity:0}64%{transform:scale(1.1);opacity:.95}88%,100%{transform:scale(1.7) translateY(-22px);opacity:0}}
.fizz{animation:fizz 2.6s ease-in infinite}.f2{animation-delay:-.9s}.f3{animation-delay:-1.8s}@keyframes fizz{0%{transform:translateY(10px);opacity:0}20%{opacity:1}100%{transform:translateY(-54px);opacity:0}}
.reach{animation:reach 1.2s ease-in-out infinite;transform-origin:138px 146px}@keyframes reach{0%,100%{transform:rotate(5deg)}50%{transform:rotate(-9deg)}}
`,
}
