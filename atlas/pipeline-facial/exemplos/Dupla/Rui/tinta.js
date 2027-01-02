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
 const ink=(color,path,alpha=1)=>{c.fillStyle=color;c.globalAlpha=alpha;c.fill(new Path2D(path));c.globalAlpha=1}
 c.save();c.translate(206,0)
 glaze(0,213,166,175,'#ffdfba',.49)
 glaze(0,452,35,18,'#973519',.71)
 glaze(0,513,47,15,'#aa5531',.65)
 glaze(0,557,54,31,'#ffe0bb',.50)
 for(const s of [1,-1]){
  c.save();c.scale(s,1)
  glaze(106,422,53,57,'#e76943',.31)
  glaze(73,345,89,52,'#9d4c28',.88)
  glaze(82,358,62,25,'#5a210d',.85)
  glaze(87,378,44,15,'#a74322',.51)
  glaze(21,380,19,49,'#ac532d',.56)
  glaze(23,434,26,28,'#e76d3d',.62)
  glaze(20,446,18,9,'#77290f',.64)
  ink('#62240e','M11 449 Q16 433 29 441 Q34 446 28 445 Q17 441 11 449',.69)
  ink('#b76943','M0 478 C21 467 33 488 57 492 Q18 489 0 493',.61)
  ink('#e1855a','M0 493 Q29 491 55 492 C29 498 38 510 0 511')
  glaze(8,498,30,11,'#ffc08b',.68);glaze(54,492,10,6,'#782710',.64)
  ink('#652009','M0 491 C11 487 36 493 57 490 C57 495 14 489 0 494')
  for(let j=0;j<18;j++)glaze(rand()*23,497+rand()*4,1,2+rand()*4,'#ffeab9',.5)
  ink('#82391f','M42 376 C72 373 98 390 116 360 C104 393 68 375 42 376')
  ink('#68301b','M40 368 C57 327 109 339 117 355 Q67 325 40 368',.76)
  ink('#351506','M40 376 C47 345 93 335 118 359 L114 363 C90 345 53 348 42 376')
  for(let j=0;j<64;j++){
   let t=rand(),x=65+48*t,y=347+36*(t-.38)**2,l=3+6*t*rand()
   ink('#381405',`M${x} ${y+2} q${l*.8} -1 ${l} -${l} q-1 ${l} -${l+1} ${l+1}`,.76)
  }
  for(let j=0;j<33;j++){
   let t=rand(),x=76+35*t,y=378-12*t**3
   ink('#69381a',`M${x} ${y} l${rand()*4+2} ${rand()*5+1} l-5 -3`,.58)
  }
  ink('#793709','M26 338 L28 322 C50 322 74 308 94 308 Q117 314 138 335 Q104 320 93 325 Q41 341 26 338',.92)
  for(let i=0;i<310;i++){
   let t=rand(),x=27+t*101,y=338-13*Math.sin(t*2.41)-rand()*14*(1-t*t),h=-11+21*t
   ink(rand()<.61?'#592202':'#b6631a',`M${x} ${y} q4 ${h} 13 ${h} Q${x+7} ${y+h+2} ${x-1} ${y+1}`,.59)
  }
  // Sardas em grupos desiguais, atravessando o dorso nasal.
  for(let j=0;j<320;j++){
   let x=rand()*133,y=397+(rand()+rand()+rand()-1.5)*30+.16*x
   if(y<385&&x>32)continue
   dot(x,y,.18+rand()**2*1.15,'#973816',.11+rand()*.24)
  }
  c.translate(0,420);c.fillStyle='#fff1e4';c.fillRect(18,310,126,108)
  let [x,y,r]=R.iris
  dot(x,y,r+.5,'#34231b');dot(x,y,r-1,'#736553')
  glaze(x,y+12,17,12,'#c8b397',1)
  for(let i=0;i<280;i++){c.save();c.translate(x,y);c.rotate(rand()*6.283);poly(rand()<.56?'#ffe5b2':'#291f16',[[7,0],[10+rand()*6,.66],[12+rand()*4,-.42]],rand()*.41);c.restore()}
  dot(x,y-1,8.1,'#151313');glaze(x,349,63,24,'#24180e',.94)
  dot(x+s*5,356,1.61,'#fff');dot(x-s*3,355,.79,'#fff')
  c.restore()
 }
 glaze(0,386,12,48,'#ffdfc1',.43);glaze(0,424,19,13,'#fff0d7',.68)
 c.restore();c.translate(380,0)
 glaze(176,407,37,66,'#b54b29',.89);glaze(167,414,15,19,'#70200e',.93)
 ink('#a43916','M159 386 Q198 336 205 393 Q195 359 159 386',.55)
 ink('#ff9a5f','M187 373 Q165 386 182 399 Q195 413 179 432 Q203 410 189 398 Q176 385 187 373',.82)
 glaze(168,452,17,19,'#ff9b63',.72)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=3
 return {map,uv:(x,y,z,m)=>[(m<=1?206+x:m===3?380+Math.abs(x):860)/1024,1-(y+(m===1?420:0))/1024]}
}
