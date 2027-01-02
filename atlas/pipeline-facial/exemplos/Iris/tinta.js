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
 glaze(0,248,157,185,'#ffe2ca',.56);glaze(0,483,28,14,'#98361e',.6)
 glaze(0,545,42,16,'#b14c32',.56);glaze(0,578,36,21,'#ffdfbd',.63)
 for(const s of [1,-1]){
  c.save();c.scale(s,1)
  glaze(102,430,62,56,'#ff7360',.38)
  glaze(81,368,80,58,'#be452a',.8);glaze(75,373,65,32,'#791f19',.71)
  glaze(109,371,35,24,'#46101a',.8);glaze(80,393,51,14,'#ab3625',.69)
  glaze(21,390,21,48,'#b84a28',.36);glaze(23,461,21,26,'#ec774c',.52)
  glaze(17,472,14,9,'#92351c',.73)
  ink('#742514','M7 475 Q13 464 22 471 Q14 469 7 475')
  ink('#de573d','M0 506 C14 493 28 517 46 515 Q34 520 0 519',.87)
  ink('#ed7358','M0 519 Q29 517 45 515 C29 521 35 541 0 540')
  glaze(8,525,26,9,'#ffb394',.72);glaze(43,516,9,6,'#842a17',.69)
  ink('#711917','M0 518 C12 512 32 521 47 514 C37 522 21 514 0 520')
  for(let j=0;j<13;j++)glaze(rand()*20,525+rand()*3,1,1+3*rand(),'#ffe4c3',.56)
  ink('#551923','M40 395 C63 392 106 408 124 367 L120 369 C104 404 64 389 40 395')
  ink('#501320','M42 383 Q68 332 120 357 Q70 335 42 383',.73)
  ink('#1b0b17','M39 395 C49 358 83 343 118 361 Q129 367 141 354 Q135 368 121 371 C87 352 57 362 39 395')
  for(let j=0;j<70;j++){
   let t=rand(),x=54+69*t,y=355+34*(t-.5)**2,l=6+t*13*rand()
   ink('#230b15',`M${x} ${y+2} q${l*.8} -3 ${l} -${l} q-1 ${l} -${l+2} ${l}`,.78)
  }
  for(let j=0;j<34;j++){
   let t=rand(),x=78+41*t,y=395-22*t**3
   ink('#51201a',`M${x} ${y} l${rand()*6+1} ${rand()*6+1} l-6 -4`,.54)
  }
  ink('#5f2d28','M30 341 C34 315 112 306 121 321 L139 338 C108 316 68 336 30 341',.85)
  for(let i=0;i<255;i++){
   let t=rand(),x=31+t*96,y=340-14*Math.sin(t*2.32)-rand()*12*(1-t*t),h=-10+15*t
   ink(rand()<.7?'#421b1c':'#9d5c45',`M${x} ${y} q5 ${h} 11 ${h} Q${x+5} ${y+h+1} ${x-1} ${y+1}`,.67)
  }
  c.translate(0,420);c.fillStyle='#ffede6';c.fillRect(22,325,120,95)
  let [x,y,r]=R.iris
  dot(x,y,r+1,'#2c102d');dot(x,y,r-1,'#672373')
  glaze(x,y+12,19,12,'#f97cfa',1)
  for(let i=0;i<410;i++){c.save();c.translate(x,y);c.rotate(rand()*6.283);poly(rand()<.5?'#f69dee':'#2e0b53',[[7,0],[13+rand()*6,.8],[12+rand()*7,-.45]],rand()*.48);c.restore()}
  dot(x,y-1,8.5,'#180c1c');glaze(x,359,66,24,'#220d1b',.93)
  dot(x+s*5,371,1.8,'#fff');dot(x-s*3,370,.87,'#fffcff')
  c.restore()
 }
 glaze(0,424,12,46,'#ffe6c9',.56);glaze(0,453,16,11,'#fff4d7',.74)
 c.restore();c.translate(380,0)
 glaze(174,401,34,62,'#b44a2d',.9);glaze(164,406,16,18,'#7e2616',.9)
 ink('#912916','M158 381 Q190 327 200 388 Q194 349 158 381',.57)
 ink('#ffa17b','M180 365 Q167 376 186 391 Q190 406 177 422 Q196 407 191 391 Q171 377 180 365',.9)
 glaze(169,444,16,16,'#ffa57e',.76)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return {map,uv:(x,y,z,m)=>[(m<=1?206+x:m===3?380+Math.abs(x):860)/1024,1-(y+(m===1?420:0))/1024]}
}
