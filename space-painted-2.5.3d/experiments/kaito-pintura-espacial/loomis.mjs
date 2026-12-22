// Marcacao Loomis 2D da vista frontal do Kaito em pixels da pintura 1024 x 1536.
const crown = 128, chin = 324, sole = 1458
const moduleHeight = chin - crown
const hairline = 166, third = (chin - hairline) / 3
const range = n => Array.from({length: n}, (_, i) => i)
const label = (x, y, text, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`
const levels = ['Cabelo', 'Sobrancelhas', 'Base do nariz', 'Queixo']

export function guides() {
  return `<g id="guides" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g id="figure" stroke-width="3">
    <g class="ruler">
      ${range(8).map(i => {
        const y = crown + i * moduleHeight
        return `<path d="M120 ${y}H904" stroke-dasharray="10 11"/>${label(100, y + 9, i, 'end')}`
      }).join('')}
      <path d="M120 104V1458M512 90V1458" stroke-dasharray="5 9"/>
      <path d="M120 1458H904" stroke="#ffc383"/>
      ${label(916, 1466, 'Pes')}
    </g>
    <g class="accent">
      <path d="M336 412L472 346L512 402L552 346L688 412 M384 770L640 770"/>
      <path d="M336 412L258 650L194 768 M688 412L766 650L830 768 M430 770L418 1040L386 1342 M594 770L606 1040L637 1342" stroke-dasharray="9 6"/>
      ${[[336,412],[688,412],[258,650],[766,650],[194,768],[830,768],[430,770],[594,770],[418,1040],[606,1040],[386,1342],[637,1342]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12"/>`).join('')}
    </g>
  </g>
  <g id="face" stroke-width="1.15">
    <g class="ink">
      <circle cx="512" cy="218" r="69"/>
      <path d="M454 166 Q442 216 452 262 L462 292 L488 318 Q512 326 536 318 L562 292 L572 262 Q582 216 570 166"/>
      <path d="M460 212 Q482 204 504 214 M520 214 Q542 204 564 212 M463 226 Q481 218 499 227 Q481 236 463 226 M525 227 Q543 218 561 226 Q543 236 525 227 M512 224L504 262L512 269L520 262 M494 289 Q512 291 530 289"/>
      <circle cx="482.5" cy="226.2" r="7.5"/><circle cx="541.5" cy="226.2" r="7.5"/>
    </g>
    <g class="accent">
      <ellipse cx="446" cy="222" rx="10" ry="44"/><ellipse cx="578" cy="222" rx="10" ry="44"/>
      <path d="M512 104V340M438 218H586"/>
    </g>
    <g id="labels" class="ruler">
      ${levels.map((name, i) => `<path d="M408 ${hairline + i * third}H616" stroke-dasharray="3 3"/>${label(622, hairline + i * third + 3, name)}`).join('')}
      <path d="M512 104H410M408 226H572" stroke-dasharray="2 3"/>
      ${label(402, 108, 'Topo', 'end')}${label(402, 229, 'Olhos', 'end')}
      ${range(3).map(i => label(416, 194 + i * third, '1/3', 'middle')).join('')}
    </g>
  </g></g>`
}

export function profile() {
  return `<g id="profile" fill="none" stroke-width="1.15" stroke-linecap="round">
  <g class="ruler">
    ${[104, 166, 218, 269, 292, 324].map(y => `<path d="M680 ${y}H860" stroke-dasharray="3 4"/>`).join('')}
    ${label(512, 96, 'Frente', 'middle')}${label(766, 96, 'Perfil Loomis', 'middle')}
  </g>
  <g class="ink">
    <circle cx="766" cy="218" r="69"/>
    <path d="M784 268 Q824 268 836 232 Q846 180 812 142 Q772 104 726 132 Q694 156 690 206 L678 262 Q676 268 692 269 L694 286 L688 290 L692 296 Q694 316 704 324 L758 292 L768 258"/>
  </g>
  <g class="accent"><circle cx="766" cy="222" r="44"/><path d="M766 178V266M722 222H810M766 222L758 292"/></g></g>`
}
