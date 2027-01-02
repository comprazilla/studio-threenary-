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
 glaze(0,253,169,169,'#ffdbb4',.5);glaze(0,462,43,18,'#893a20',.55)
 glaze(0,530,44,16,'#8b4024',.59);glaze(0,561,51,26,'#ffd2a2',.62)
 for(let s of [1,-1]){
 c.save();c.scale(s,1)
 glaze(74,350,80,53,'#80321e',.78);glaze(82,360,54,26,'#511f13',.91)
 glaze(96,413,53,45,'#e77046',.38);glaze(87,399,46,20,'#ffd7a4',.47)
 glaze(19,410,19,64,'#af502d',.39);glaze(42,501,22,12,'#944329',.67)
 ink('#74301d','M39 356 Q61 323 112 352 Q65 328 39 356',.72)
 ink('#2a120c','M39 373 Q48 343 76 344 Q100 343 116 359 L105 359 Q102 349 77 348 Q53 346 39 373')
 ink('#632b20','M40 372 Q100 381 108 357 Q100 384 40 372',.84)
 ink('#4a220e','M22 343 Q25 332 29 324 Q50 318 83 312 L101 310 Q121 316 132 333 Q114 323 101 325 Q67 339 22 343')
 for(let i=0;i<190;i++){
 let x=24+rand()*101,y=x<102?342-(x-24)*.21:325+(x-102)*.24
 let h=rand()*19,w=Math.min(x-19,5+rand()*16)
 poly(i%3?'#240f09':'#ad6030',[[x,y],[x-w*.64,y-h*.4-1.5],[x-w,y-h],[x-w*.45,y-h*.35]],.42)
 }
 glaze(22,450,16,15,'#b4512b',.69)
 ink('#702818','M9 460 Q14 446 26 453 Q20 452 9 460')
 ink('#cb7050','M0 490 Q11 484 23 490 L51 502 L0 502',.94)
 ink('#e88b69','M0 502 L50 502 Q32 525 0 522')
 ink('#5e1c10','M0 501 Q12 498 25 500 L55 502 Q52 505 44 503 Q21 501 0 504')
 glaze(12,509,16,5,'#ffddb5',.71)
 c.restore()
 c.save();c.translate(72*s,780)
 c.fillStyle='#ffe6d3';c.fillRect(-67,-61,134,122)
 dot(0,0,15.6,'#39180a');dot(0,0,14,'#814020')
 glaze(-2,10,14,8,'#ee9332',.94)
 for(let j=0;j<107;j++){c.rotate(.059);poly(j%2?'#efac52':'#2f1308',[[0,5],[1,13+rand()],[1.5,8]],.39)}
 dot(0,-1,7.9,'#120c09');glaze(0,-12,61,24,'#210f09',.94)
 dot(4,-5,1.55,'#fff');dot(6,-3,.6,'#fff')
 c.restore()
 }
 glaze(0,415,11,41,'#ffdaaf',.6);glaze(0,437,14,10,'#ffebc4',.74)
 c.restore();c.translate(380,0)
 glaze(163,390,30,56,'#ad4525',.97);glaze(152,396,14,22,'#7e2916',.8)
 ink('#943116','M150 373 Q177 314 184 375 Q174 332 150 373',.66)
 ink('#ffb082','M164 357 Q156 370 169 380 Q181 395 155 412 Q183 401 178 385 Q162 368 164 357',.8)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return {map,uv:(x,y,z,m)=>[(m<=1?206+x:m===3?380+Math.abs(x):860)/1024,1-(y+(m===1?420:0))/1024]}
}
