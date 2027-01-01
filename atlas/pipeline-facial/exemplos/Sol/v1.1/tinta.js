import dna from './DNA.json'
import * as T from 'three'
export function tinta(){
 const canvas=document.createElement('canvas');canvas.width=3072;canvas.height=3072
 const c=canvas.getContext('2d');c.scale(3,3);let seed=77
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const R=dna.frente,base=dna.cores.pele
 c.fillStyle=base;c.fillRect(0,0,1024,1024)
 function poly(col,p,a=1){c.beginPath();for(let [x,y] of p)c.lineTo(x,y);c.closePath();c.globalAlpha=a;c.fillStyle=col;c.fill();c.globalAlpha=1}
 function dot(x,y,r,col,a=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.globalAlpha=a;c.fill();c.globalAlpha=1}
 function brush(col,p,a=.5,slope=.5,n=40){
  poly(col,p,a);c.save();c.clip()
  let xx=p.map(q=>q[0]),yy=p.map(q=>q[1])
  for(let i=0;i<n;i++){
   let x=Math.min(...xx)+rand()*(Math.max(...xx)-Math.min(...xx)),y=Math.min(...yy)+rand()*(Math.max(...yy)-Math.min(...yy)),d=3+rand()*26,h=rand()*2
   poly(rand()<.55?'#fff1e0':'#834256',[[x,y],[x+d*.25,y+d*slope*.25-h],[x+d,y+d*slope],[x+d*.5,y+d*slope*.5+h*.3]],.045+rand()*.12)
  }c.restore()
 }
 function glaze(x,y,w,h,col,a){
  c.save();c.translate(x,y);c.scale(w,h)
  let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00')
  c.globalAlpha=a;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function ink(col,d,a=1,w=0){let p=new Path2D(d);c.globalAlpha=a;c.fillStyle=c.strokeStyle=col;c.lineWidth=w;if(w)c.stroke(p);else c.fill(p);c.globalAlpha=1}
 c.save();c.translate(205,0)
 glaze(0,281,162,205,'#ffe6cd',.5)
 glaze(0,509,32,14,'#a33820',.65)
 glaze(0,565,39,11,'#ab4026',.45)
 glaze(0,594,40,22,'#ffdfb7',.58)
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 glaze(97,466,63,64,'#ff7354',.43)
 glaze(79,405,83,53,'#c04921',.88)
 glaze(88,397,64,29,'#8c3114',.76)
 glaze(36,409,28,40,'#a73a20',.42)
 glaze(80,426,48,11,'#a33820',.6)
 glaze(42,428,13,6,'#f67c59',.85)
 glaze(18,479,20,39,'#da623a',.36)
 glaze(20,499,14,9,'#923215',.75)
 ink('#732311','M7 505 Q13 492 22 500 Q15 498 7 505')
 ink('#9c3320','M24 480 Q34 496 23 502 Q32 495 24 480',.52)
 ink('#ce512e','M0 529 C16 517 28 536 47 537 Q26 545 0 541Z',.87)
 ink('#e97451','M0 541 Q26 539 47 537 C29 543 27 559 0 559Z')
 glaze(12,546,25,10,'#ffb794',.7)
 for(let i=0;i<10;i++)glaze(rand()*19,546+rand()*3,.9,1+rand()*2,'#ffe6c5',.7)
 ink('#661a10','M0 540 C14 535 33 544 47 536 Q45 540 38 540 Q16 539 0 542')
 glaze(46,537,7,5,'#701a0a',.68)
 ink('#502010','M40 426 Q73 434 100 423 Q117 417 122 402 L119 402 Q105 435 40 426')
 ink('#4a130b','M35 421 Q56 365 126 398 Q59 370 35 421',.8)
 ink('#250f0c','M38 427 C54 386 87 385 120 399 Q133 402 144 388 Q134 406 119 406 C90 393 58 392 38 427')
 for(let i=0;i<53;i++){
 let t=rand(),x=54+69*t,y=393+36*(t-.53)**2,l=4+t*11*rand()
 ink('#210f0d',`M${x} ${y+2} q${l} -4 ${l*1.2} -${l} q-1 ${l-3} -${l*1.2+2} ${l}`,.8)}
 ink('#743a18','M28 384 Q34 367 89 358 Q117 352 140 370 C107 355 68 371 28 384',.79)
 for(let i=0;i<230;i++){
 let t=rand(),x=29+t*104,y=381-18*Math.sin(t*2.21)-rand()*11*(1-t),h=9*t-6
 ink(rand()<.7?'#49200b':'#985023',`M${x} ${y} q4 ${h} ${5+t*9} ${h-1} q${-5-t*9} 1 -${6+t*9} ${1-h}`,.62)}
 c.translate(0,400)
 glaze(80,412,70,55,'#fff6f4',1);c.fillStyle='#fff3e9';c.fillRect(20,376,115,70)
 let [x,y,r]=R.iris
 dot(x,y,r+1,'#391512');dot(x,y,r-1,'#9d4816')
 glaze(x,y+10,17,11,'#ffb13e',1)
 for(let i=0;i<480;i++){let t=rand()*6.28;c.save();c.translate(x,y);c.rotate(t);poly(i%2?'#ffcd72':'#461009',[[6,0],[10+rand()*8,.6],[10+rand()*6,-.4]],rand()*.58);c.restore()}
 dot(x,y-1,8.6,'#17090a')
 glaze(x,395,56,25,'#19070b',.98)
 dot(x+s*5,403,1.65,'#fff');dot(x-s*3,401,.8,'#fff')
 c.restore()
 }
 glaze(0,466,10,36,'#ffe3bd',.43);glaze(0,484,16,11,'#fff6de',.7)
 c.restore()
 c.translate(340,0)
 for(let [x,y,w,h,col,a] of [[198,431,66,58,'#d4522a',.9],[178,435,32,34,'#792214',.89],[211,410,54,20,'#a63212',.6],[183,473,22,13,'#ffca92',.8]])glaze(x,y,w,h,col,a)
 ink('#a93619','M153 448 Q149 383 328 311 Q192 375 185 410 Q201 430 162 461 Q175 438 153 448',.51)
 ink('#ffdbab','M158 406 Q163 372 329 309 Q177 373 158 406',.73)
 ink('#ffdcaf','M170 481 Q205 476 315 328 Q202 465 170 481',.54)
 glaze(170,442,14,18,"#611607",.81);glaze(183,428,23,7,"#ff9256",.74);glaze(170,466,21,12,"#ffa36a",.8)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,uv:(x,y,z,m)=>[(m<=1?205+x:m===3?340+Math.abs(x):850)/1024,1-(y+(m===1?400:0))/1024]}
}
