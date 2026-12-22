// Marcação manual da vista frontal da Luna em pixels da pintura 1024 × 1536.
const crown=132, chin=302, sole=1512
const moduleHeight=chin-crown
const hairline=167, third=(chin-hairline)/3
const range=n=>Array.from({length:n},(_,i)=>i)
const label=(x,y,text,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`
const levels=['Cabelo','Sobrancelhas','Base do nariz','Queixo']
export function guides(){
 return `<g id="guides" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <g id="figure" stroke-width="3">
 <g class="ruler">
 ${range(9).map(i=>{
   const y=crown+i*moduleHeight
   return `<path d="M127 ${y}H897" stroke-dasharray="10 11"/>${label(106,y+9,i,'end')}`
 }).join('')}
 <path d="M127 132V1492M507 100L501 1512" stroke-dasharray="5 9"/>
 <path d="M127 1512H897" stroke="#ffc383"/>
 ${label(912,1520,'Pés')}
 </g>
 <g class="ink">
 <path d="M476 284 Q482 338 407 357 L369 366 Q333 375 323 451 L304 581 Q302 598 284 628 Q269 661 257 718 L239 782 L220 860 L224 897 L243 935 L259 928 L243 886 L248 850 L254 893 L264 893 L273 821 L267 790 Q279 751 322 688 Q348 649 354 597 L385 491 Q397 524 424 602 L415 643 Q350 726 354 824 Q354 867 389 1020 L389 1073 Q363 1157 371 1205 L390 1368 L377 1427 L350 1468 Q345 1518 405 1509 L434 1497 L427 1364 Q426 1339 459 1212 Q467 1170 455 1120 L469 1051 L497 812 L506 812 L532 1050 L546 1123 Q536 1190 549 1220 L574 1368 L568 1495 Q651 1530 653 1478 L623 1424 L614 1365 Q645 1203 628 1138 L612 1067 L615 1016 Q652 868 650 813 Q653 743 589 643 L581 602 Q598 544 622 490 L651 596 Q658 661 679 687 Q731 771 727 796 L723 832 L731 894 L742 894 L746 854 L752 891 L734 932 L750 934 L771 895 L775 857 L753 776 Q736 653 711 611 L696 581 L680 451 Q669 365 628 365 L599 357 Q533 337 539 284"/>
 <path d="M406 358 Q444 405 592 546 M601 358 L504 475 M323 451L384 481 M621 481L680 451 M415 643 Q505 678 589 643"/>
 </g>
 <g class="accent">
 <path d="M354 400L476 374L504 387L538 374L652 400 M391 457 Q503 405 616 457 Q606 559 503 598 Q395 558 391 457Z M503 387V812 M416 644L589 644L636 760L502 812L370 760Z"/>
 <path d="M354 400L328 596L253 791 M652 400L674 596L741 791 M423 747L431 1049L408 1371 M580 747L572 1049L593 1371" stroke-dasharray="9 6"/>
 ${[[354,400],[652,400],[328,596],[674,596],[253,791],[741,791],[423,747],[580,747],[431,1049],[572,1049],[408,1371],[593,1371]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="12"/>`).join('')}
 </g></g>
 <g id="face" stroke-width="1.05">
 <g class="ink">
 <circle cx="508" cy="204" r="72"/>
 <path d="M456 155 Q439 202 453 241 L475 281 L497 299 Q508 305 519 299 L540 282 L563 241 Q577 203 559 155"/>
 <path d="M454 211 Q469 196 493 208 M522 208 Q546 196 562 211 M458 220 Q478 208 492 225 Q475 239 458 220 M524 225 Q540 208 558 220 Q541 239 524 225 M502 224L496 256L509 261L519 256 M491 274Q508 278 526 274 M497 281Q508 286 520 281 M477 282Q482 334 446 342 M539 282Q533 334 566 342"/>
 <circle cx="479" cy="224" r="6.4"/><circle cx="539" cy="224" r="6.4"/>
 </g>
 <g class="accent">
 <ellipse cx="449" cy="212" rx="10" ry="45"/><ellipse cx="567" cy="212" rx="10" ry="45"/>
 <path d="M508 113V321M436 212H580 M449 167V257M567 167V257"/>
 </g>
 <g id="labels" class="ruler">
 ${levels.map((name,i)=>`<path d="M412 ${hairline+i*third}H603" stroke-dasharray="3 3"/>${label(608,hairline+i*third+3,name)}`).join('')}
 <path d="M508 132H413M412 224H568" stroke-dasharray="2 3"/>
 ${label(407,135,'Topo','end')}${label(407,227,'Olhos','end')}
 ${range(3).map(i=>label(421,193+i*third,'⅓','middle')).join('')}
 </g></g></g>`
}

// Side study shares the vertical landmarks. Depth is an artistic estimate.
export function profile(){
 return `<g id="profile" fill="none" stroke-width="1.1" stroke-linecap="round">
 <g class="ruler">
 ${[132,167,212,257,281,302].map(y=>`<path d="M677 ${y}H861" stroke-dasharray="3 4"/>`).join('')}
 <path d="M412 281H475" stroke-dasharray="3 3"/>
 ${label(407,284,'Gônio','end')}${label(508,108,'Frente','middle')}${label(764,108,'Perfil estimado','middle')}
 </g>
 <g class="ink">
 <circle cx="765" cy="204" r="72"/>
 <path d="M782 251Q820 256 837 223 Q850 176 814 150 Q777 119 729 142 Q697 157 691 190 L690 209 Q696 218 691 231 L680 249 Q678 254 689 257 L692 269 L687 274 L694 277 L690 281 Q696 286 694 292 Q692 302 703 302 L755 281 L767 245"/>
 <path d="M700 208Q714 199 729 206 M700 219 Q713 215 722 220 L703 230Z M704 219Q700 224 705 228 M690 257L699 255 M693 276L708 275 M755 281Q736 302 746 339 M807 239Q797 308 830 338"/>
 <path d="M761 228 Q780 203 785 226 Q780 253 767 252 Q758 243 761 228 M767 233Q779 212 778 231L770 243"/>
 </g>
 <g class="accent"><circle cx="765" cy="212" r="45"/><path d="M765 166V258 M720 212H810 M765 212L755 281 M688 165L690 213L682 248"/></g></g>`
}
