// Paths in the anatomical coordinates of the neutral pose.
function board(w,h,k,y){
 const c=document.createElement('canvas');c.width=w*k;c.height=h*k
 const g=c.getContext('2d');g.scale(k,k);g.translate(w/2,-y)
 const p=(a,d,alpha=1)=>{g.fillStyle=typeof a==='string'?'#'+a:a;g.globalAlpha=alpha*(w===1024&&d.indexOf('1792')<0?.66:1);g.fill(new Path2D('M'+d));g.globalAlpha=1}
 function paths(rows){for(let line of rows.trim().split('\n')){let [color,...d]=line.trim().split(' ');p(color,d.join(' '))}}
 function wash(a,b,x,y,cs){let f=g.createLinearGradient(a,b,x,y),arr=cs.split(' ');arr.forEach((h,i)=>f.addColorStop(i/(arr.length-1),'#'+h));return f}
 function dot(a,x,y,r,h=r){g.fillStyle='#'+a;g.beginPath();g.ellipse(x,y,r,h,0,0,Math.PI*2);g.fill()}
 function both(fn){for(let s of [-1,1]){g.save();g.scale(s,1);fn(s);g.restore()}}
 return {c,g,p,paths,wash,dot,both}
}
const portrait=board(368,264,6,0)
export const sheet=portrait.c
export function face(e){
 const {g,p,paths,wash,dot,both}=portrait
 const {joy:smile,wow:oh,angry,sad,skew,jaw,round,nose,look,gaze,bl,br}=e
 g.clearRect(-184,0,368,264)
 const glaze=(x,y,w,h,hex,opacity)=>{
  g.save();g.translate(x,y);g.scale(w,h)
  let f=g.createRadialGradient(0,0,0,0,0,1)
  f.addColorStop(0,'#'+hex);f.addColorStop(1,'#'+hex+'00')
  g.fillStyle=f;g.globalAlpha=opacity;g.fillRect(-1,-1,2,2);g.restore()
 }
 p(wash(-81,103,77,121,'bf5c33 e68856 f6ab75 f5a16b e68c52 bd5f38'),'-88 0H88V264H-88Z')
 glaze(-21,102,59,74,'ffdcaa',.36)
 glaze(0,213,46,38,'ffdbad',.44)
 glaze(0,258,44,16,'a85437',.44)
 paths(`
fff1d374 -84 112L-74 64 -32 29 -65 66 -71 93
e5aa8142 -58 107L-27 89 2 92 -22 93
fff3d044 -68 130L-48 106 -51 117
ba653920 36 69L61 76 73 111 59 89
ba684429 68 154L48 203 53 198 22 239 42 225
ffc8974d -68 184L-54 203 -37 227 -57 212
fff1c965 -53 213L-23 239 -32 234
ffe3bb66 -12 239L-2 235 13 236 -5 242
`)
 both(s=>{
 glaze(43,177,34,22,'d95028',.58)
 glaze(35,184,30,11,'ffd099',.33)
 glaze(62,208,20,41,'b25530',.34)
 glaze(38,152,37,21,'8f4024',.86)
 glaze(31,158,24,13,'792611',.45)
 glaze(25,136,23,11,'a65633',.52)
 glaze(12,168,7,25,'a96144',.58)
 glaze(42,144,24,6,'f9b17d',.4)
 paths(`
ffe5bf32 21 174L48 165 60 168 34 171
d588593a 38 187L65 166 54 185 56 180
ffe6c43f -1 178L4 181 2 192
`)
 paths(`
bb4a2b 68 166L79 151 179 113 98 201 71 202
ed8958 72 154L174 118 103 160 97 173 85 172
ffe0a8 77 153L164 120 116 141 119 137 87 155
962d14 77 179Q88 151 161 125L111 158 99 180 85 190
621b11 76 178L91 162 118 147 94 165 88 181 99 184 84 186
e76a39 99 178L110 154 153 129 123 155 130 144
ffbc8a 97 184L111 166 122 159 107 177
e9946d 78 180L87 188 111 175 88 194
ffd6a0 83 190L93 188 80 195
6d1d0ab8 75 178L86 168 90 165 86 176 94 183 87 186
ffbc6fa7 87 160L118 141 143 132 132 139 109 147
ffd39494 99 185L139 148 124 167
9a391ad2 119 161L137 143 126 151
ffcc8828 4 67L43 78 33 72 64 79 35 66
ffebbd19 5 121L-4 120 26 114 18 119
`)
 const shut=s>0?br:bl
 const raise=-8*oh-3*smile-3*sad-5*s*skew+3.4*angry
 g.save();g.translate(34,134+raise+.25*s);g.rotate(-.24*angry+.28*sad-.09*s*skew);g.translate(-34,-134)
 p(wash(10,142,54,126,'98401f 69210f 491707 742512'),'11 141C17 130 39 123 48 125Q54 126 64 135L51 131Q43 128 33 133L21 136Z')
 paths(`
782315d6 12 141L16 132 17 136 20 130 19 134 24 130 23 137
461507bd 22 132Q44 120 51 125Q37 123 26 133
ff8e576f 26 130L45 125 39 126 22 134
3c0f06c9 34 131L48 129 55 132 47 130
93321f9f 11 142L19 139 31 135 21 137
`)
 g.restore()
 const lift=1+.34*oh-.235*smile-.27*angry-.14*sad
 const lid=(1-shut)*lift
 const arch=v=>161-(161-v)*lid
 const edge='17 160C24 '+arch(145)+' 40 '+(166-22*lid)+' 58 '+(155-3*lid)
 const lower='Q42 171 17 160'
 const shape=edge+lower
 glaze(40,150,29,15,'793019',.58)
 p('803421','15 157Q30 134 58 144Q33 137 15 157',.68*(1-shut))
 p('ffe5ba','15 162Q36 171 57 154L46 166 29 168Z',.66)
 if(shut<.98){
 g.save();g.clip(new Path2D('M'+shape))
 p(wash(36,146,36,165,'73606c bcb1b1 f8f8ff fff5e9'),shape)
 glaze(18,160,7,8,'bf7980',.27)
 g.save();g.translate(s*look*6,gaze*4+1.6*smile)
 const x=36.2-s*.42
 dot('441003',x,154,10,10.4)
 g.fillStyle=wash(x,144,x,164,'260905 781b04 e85505 ffbb28');g.beginPath();g.arc(x,154,8.92,0,Math.PI*2);g.fill()
 for(let i=0;i<20;i++){let a=.22+i*.14;dot('ffcc4560',x+7.6*Math.cos(a),154+7.9*Math.sin(a),.34,.97)}
 dot('220603',x,153,4.65,5.5)
 p('321508','12 161Q27 145 59 154L62 139 19 135',.37)
 dot('fffde1',x-3.2*s,151,1.42)
 dot('ffef9dcd',x+4*s,158,.83)
 g.restore();g.restore()
 p('762009','17 160Q42 171 58 152Q44 173 17 160',1-shut)
 }
 p(wash(17,160,54,145,'69200f 300806 1c0605'),edge+'L65 '+(151-4*lid)+' 54 '+(154-8*lid)+'C41 '+(163-25*lid)+' 22 '+arch(142)+' 17 160')
 p('260702','46 149L57 143 55 146 64 142 60 146 67 145 57 151 52 150',1-shut)
 p('350b06','44 144L50 141 47 145 56 141 51 146',1-shut)
 p('a23718','21 164Q43 172 56 156L45 166 33 168',.7)
 p('ffe4af','16 162L23 163 19 164')
 })
 g.save();g.translate(0,-2*nose)

 glaze(0,189,14,16,'f6ac7f',.49)
 glaze(-2,179,5,21,'ffe7c3',.42)
 glaze(0,202,14,5,'a04c2b',.54)
 glaze(0,233,17,4,'bc6847',.44)
 paths(`
aa58367d 3 161L13 146 8 169 8 185 5 193
ffe3bc7f -4 154L0 161 -1 187 -6 194
cb724c7d -13 199L-9 189 -4 193 9 193 14 197 2 203
ffe0aa87 -11 195L-4 191 6 194 -2 195
ffedbdac -5 193L-2 192 2 193 -3 194
9c3512bb -14 197Q1 201 14 197L8 201 0 207 -6 202
fff5a7d7 -7 192L-1 192 -2 194 -6 193
fde9b2d1 2 193L7 192 6 194
ffcd8676 -13 196L-9 193 -10 195
ffc68274 -4 182L-3 169 -1 176 -2 185
67230f -14 198Q-10 195 -3 202L-10 200
61220f 3 202Q10 195 14 198L10 200
`)
 g.restore()
 // Copper stippling is seeded in the painted space so it remains fixed through blinks.
 let seed=73831,rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 for(let i=0;i<268;i++){
  let x=rand()*118-59, d=Math.abs(x), y=174+.05*d+27*(rand()+rand()+rand()-1.5)*.78
  if(y<166&&d>15 || y>189&&d<14 || d>52&&y<166)continue
  let r=.21+rand()**2*1.11
  g.globalAlpha=.24+rand()*.46
  dot(i%5===0?'a52e0a':'942805',x,y,r,r*(.63+.54*rand()))
  if(i%3===0)dot('ffd188',x-.18,y+r,r*.8,.26)
 }
 g.globalAlpha=1
 if(nose)both(()=>{p('a14029','5 180Q12 174 17 178Q10 176 5 182',nose*.78);p('fabc7a','6 183L16 178 11 182',nose)})
 if(smile+sad+angry+oh+jaw+round+Math.abs(skew)<.001){
 p(wash(0,212,0,230,'8d2911 b83613 f37437 fd9853'),'-25 217C-13 218 -11 208 0 213Q6 210 11 213L25 217C14 219 12 230 0 230Q-10 230 -14 224Z')
 paths(`
712212 -25 218L-9 217 0 219 9 217 26 217 12 220 1 221 -12 220
431608 -25 218Q-3 220 26 217Q2 222 -25 218
ffdaa7ce -10 223L2 222 9 223 -3 224
fff6bcaf -5 222L-2 223 -6 225
`)
 }else{
  g.save();g.translate(0,-90)
  let w=23.5+4*smile-3*angry-9*round-3*sad, gap=1+9.5*jaw, arc=307-5.6*smile+7.4*sad+3.7*angry+2*round
  let L=arc+2.8*skew,R=arc-2.8*skew-1,top=310-2*jaw,B=top+gap
  g.save();g.scale(w/24,1)
  p('8c3825',`-19 ${B+6}Q0 ${B+14} 18 ${B+6}Q0 ${B+17} -19 ${B+6}`,.27)
  p(wash(0,top-3,1,B+6,'79231b c44423 ff9453'),`-25 ${L} C-13 ${L} -9 ${top-9} 0 ${top-5} C7 ${top-10} 13 ${R} 25 ${R} C16 ${R+2} 15 ${B+7} 0 ${B+7} C-14 ${B+7} -16 ${L+3} -25 ${L}`)
  let inner=`-24 ${L} Q-13 ${top-1} 0 ${top} Q15 ${top-1} 24 ${R} C15 ${R+2} 13 ${B} 0 ${B} C-13 ${B} -16 ${L+2} -24 ${L}`
  p('481216',inner)
  g.save();g.clip(new Path2D('M'+inner))
  if(jaw>.15){
   p('bc483e',`-15 ${B+1} Q-5 ${B-8} 14 ${B}L14 338H-15`)
   if(round<.68)p('ffdfbd',`-19 289L-18 ${top+1} Q0 ${top+3+smile*2} 19 ${top}L19 289`,Math.min(1,(jaw-.15)*4))
  }
  g.restore()
  p('ffd280',`-10 ${B+2}L2 ${B+3} -4 ${B+4}`)
  dot('561622',-24,L,.98,1.42);dot('561622',24,R,1.24,1.43)
  g.restore();g.restore()
 }

}
function anatomy(rear){
const {c,p,paths,both,wash}=board(1024,1792,2,0)
p(wash(-225,0,225,30,'d97a47 f0a46c ee9258 e98a54 d27841'),'-512 0H512V1792H-512Z')
paths(`
73311fd6 -44 218L41 222 31 302 14 320 -7 310 -32 295
a8563c -38 247L-6 266 23 261 -1 283 5 324 -9 309
f4ae79 -42 246L-23 283 -10 327 -42 305
ffe0b5 -39 250L-29 280 -28 302 -39 272
bb6742 31 268L9 315 3 338 24 313 31 323
ffcc9379 36 272L24 314 56 335 7 337
a34b34 -31 311L-11 318 2 341 -13 333 -58 330
ffc78c -104 330L-60 322 -16 334 -59 333 -81 361
ab573b 13 341L41 330 96 333 34 335
ffe1aeac 17 343L71 335 103 361 65 346
ffddb7ab -71 340L-18 341 -43 353 -35 349 -68 379
ffd39470 -57 347L-9 354 8 411 -9 395
bc6541a7 -18 399L0 425 20 393 8 445 -7 447
9b4d317f -11 415L-2 427 1 456 -6 447
bf735796 -91 575L-34 645 -73 636
ffd59bb0 -53 595L-36 635 14 657 -34 650
a8593985 98 582L70 646 39 653 61 611
`)
both(s=>{
paths(`
ffdaa9a1 95 338L145 341 172 364 142 355 151 372
fff1ccad 124 345L145 342 168 357 144 351
9f492b72 117 396L147 414 156 397 151 421 129 437
8c382994 123 427L146 419 169 435 139 431 132 465
ffbd86ac 140 464L176 428 201 505 178 475 157 485
b75c3b77 144 465L164 494 217 562 180 531
f9bc8c9f 165 472L196 479 217 536 196 515
ffd8aeb5 189 448L212 493 206 492 231 544
a4462b7e 193 535L221 548 237 577 215 561
8b37208d 199 557L218 576 248 609 221 588
ffdab18c 236 553L261 574 276 607 263 593 281 633
ffedc295 237 552L270 580 289 626 261 581
fff1c276 252 600L278 623 301 680 269 630
ac512da3 231 596L252 633 299 701 257 652
d98156a1 240 596L268 620 313 694 276 649
ae583978 303 700L327 692 314 704
9e49328c 318 715L338 700 328 716
ffd49d8a 328 722L363 726 381 709 364 737
ac58397a 341 743L377 743 389 779 375 767
ffdda48f 354 780L379 765 388 789 374 778
fbc08088 46 896L79 1083 116 931 76 1029
ffd59d7c 64 910L85 1014 98 953 76 1104
b6634182 4 861L32 1014 55 1116 41 993
a8523c72 157 886L120 1100 115 1025
e5966d97 58 1057L78 1115 113 1085 99 1153 52 1165
a54a3089 29 1128L65 1169 119 1130 91 1202 64 1210
ffba8397 54 1136L87 1129 100 1151 74 1162
ffd7a8b4 58 1134L87 1135 66 1144
903b2895 51 1167L73 1179 95 1164 84 1196
bb6849a3 39 1186L66 1238 71 1353 50 1290
ffcf8c9c 77 1232L100 1297 79 1470 83 1341
a8583a8e 117 1212L140 1360 108 1479 120 1348
ffd9a5b2 64 1272L86 1329 67 1445 72 1342
ffc38874 49 1344L66 1526 62 1622 33 1443
a94d318d 98 1440L83 1571 97 1641
9d4b2f88 38 1606L52 1638 50 1651 34 1642
7c351d9b 83 1610L97 1632 87 1651
ffdaa59a 57 1559L72 1621 56 1690
ffebbea1 40 1658L57 1642 38 1682
b75c38a8 87 1648L105 1711 89 1698
bd604592 26 1713L59 1705 92 1717 52 1715
`)
if(rear)paths(`
8b3a2a87 10 351L69 352 91 401 46 386
ffcb927d 48 372L115 359 86 425
ba5a3485 17 1160L93 1133 115 1155 70 1178
`)
})
paths(`
ffebc1 -178 402L-164 351 -142 341 -168 373
fff0bd -206 487L-198 449 -178 426 -193 467
ffefbb -284 618L-275 591 -244 561 -267 597
ffe6b7b4 -158 917L-144 953 -145 983
fff0cda8 -128 1333L-123 1291 -119 1375
`)
if(!rear)paths(`
803710a2 -4 608L-3 601 2 598 5 607 3 604 0 605
57210acc -4 604Q-2 599 3 602L3 604 0 603
ffcc8dae -6 608L2 607 1 609
633b2fcb -207 452Q-185 436 -162 454L-171 450 -160 460Q-179 443 -207 452
653925ce -201 447L-193 431 -161 444 -177 442 -193 434
743522bd -199 447L-191 437 -168 446 -191 439
412e20bd -196 441L-188 443 -197 447 -188 445
583b29cc 113 959L144 937 150 957 142 941
3c2f22cf 113 959L144 945 120 960 144 948 123 961 146 955 147 958
6c4a36de 110 962L134 942 128 951 131 947
593621a0 107 962L148 959 145 963
ffd29489 -167 506L-182 494 -158 510 -141 484
ffd5909f -296 644L-270 618 -280 636 -310 661
ffddaca9 204 525L211 534 209 521 212 527
963d2299 112 1141L91 1172 118 1155 89 1175
ffdb9893 -125 1127L-116 1138 -123 1110
ffd89090 68 1170L84 1166 81 1170
a7472a7a -68 625L-47 643 -76 633
`)
return c
}
export const front=anatomy(false),back=anatomy(true)
