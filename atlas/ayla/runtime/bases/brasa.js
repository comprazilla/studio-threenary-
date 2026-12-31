import {tecido} from './tecido.js'
import * as T from 'three'
import {face,sheet,front,back} from './pigmento.mjs'
import {hairstyle} from './ruivo.js'

export function corte(a={}){
 const num=(v,d)=>Number.isFinite(v)?Math.max(0,Math.min(100,v)):d
 return {ima:num(a.ima,87),folga:Math.max(3,Math.min(22,num(a.folga,7))),aventura:!!a.aventura,barra:num(a.barra,4),blusa:num(a.blusa,0),alca:num(a.alca,22),gola:num(a.gola,42),v:!!a.v,ruivo:a.ruivo!==false}
}
function tela(scale=1.5){
 const c=document.createElement('canvas');c.width=1024*scale;c.height=1792*scale
 const ctx=c.getContext('2d');ctx.scale(scale,scale);ctx.translate(512,0)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return {ctx,tex}
}
function pintar(g,a,rear,skin,part,external){
 const adv=a.aventura,hem=896+7.24*a.barra,end=555+1.69*a.blusa
 const wide=13+.32*a.alca,deep=rear?362:383+.61*a.gola
 const V=a.v&&!rear,neck=74-.21*a.alca
 const path=(d,col,stroke,w=1)=>{const p=new Path2D(d);if(col){g.fillStyle=col;g.fill(p)}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}return p}
 const grad=(x,y,X,Y,...colors)=>{let t=g.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>t.addColorStop(i/(colors.length-1),v));return t}
 const both=fn=>{for(let s of [1,-1]){g.save();g.scale(s,1);fn(s);g.restore()}}
 let seed=878
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function strokes(x,y,w,h,n,angle){
  for(let j=0;j<n;j++){
   const X=x+w*rand(),Y=y+h*rand(),d=5+rand()*48,r=1+rand()*7
   g.save();g.translate(X,Y);g.rotate(angle+(rand()-.5)*.84)
   path('M0 0L'+d+' '+(-r*.7)+'L'+(d*.66)+' 0L'+(d*1.11)+' '+(r*.1)+'L2 '+r+'Z',rand()>.46?'#ffe3af14':'#07132623');g.restore()
  }
 }
 if(skin){
 if(external){
  g.fillStyle='#cec4b5';g.fillRect(-512,0,1024,1792)
  path('M-116 447Q0 420 116 447L110 523Q0 508 -110 523Z','#173b4a')
  path('M-175 719Q0 749 175 719L179 851Q0 879 -175 851Z','#202536')
  return
 }
 g.drawImage(rear?back:front,-512,0,1024,1792)
 if(!rear)g.drawImage(sheet,-184,0,368,264)
 if(!rear){
  both(()=>{
   path('M0 458 Q-2 415 27 380 L13 405 17 402 Q5 419 0 458','#8736296b')
   path('M7 430 Q14 387 67 383 L40 389 52 388 26 403Z','#ffe4b281')
   path('M0 468Q18 513 110 477 Q66 549 0 496','#7d362c88')
  })
  path('M0 459 Q-6 430 1 415 L0 433 5 418Z','#8633269f')
 }else path('M-4 347 L4 463 1 558 -5 470Z','#9e4a3526')
 // A small opaque training lining underneath the separate cloth.
 path('M-116 447Q0 420 116 447L110 523Q0 508 -110 523Z','#173b4a')
 path('M-175 719Q0 749 175 719L179 851Q0 879 -179 851Z','#202536')
 return
 }
 g.clearRect(-512,0,1024,1792)
 // Trousers. The whole outline and its stitching move with the hem.
 const curve=24*(1-a.barra/100)
 const lower='M-185 '+(hem-curve)+' Q0 '+(hem+curve)+' 185 '+(hem-curve)
 const gold=grad(-120,350,112,480,'#c98843','#ffdf92','#8f5325','#ffe7a2','#bb732f')
 if(part==='Calca'){
 g.save()
 g.clip(path(lower+' L188 670 Q0 708 -188 670Z',grad(-173,0,173,0,'#151825','#343242','#161928','#393745','#121622')))
 strokes(-180,675,360,hem-665,850,.58)
 both(()=>{
  path('M0 819L128 743 44 808 115 785 7 840Z','#080c1977')
  path('M20 789L132 746 58 771 91 765Z','#b4a59936')
  path('M156 711 Q188 800 121 1110 L89 1300 119 1380 91 1620 103 1364 78 1300 114 1090Z','#b4c8de41')
  for(let y of [858,1160,1182,1210,1564])path('M19 '+y+'l112 -32 -36 16 31 -7 -66 25 18 -11Z','#070b176e')
 })
 path('M-188 677Q0 715 188 677',null,'#10101e',24)
 path('M-188 689Q0 727 188 689',null,'#706675',1.6)
 path(lower,null,'#100f18',20);g.translate(0,-10);path(lower,null,'#8e817c',1.6);g.restore()
 if(adv){
  g.save();g.clip(new Path2D(lower+' L188 683 Q0 720 -188 683Z'))
  both(()=>{
   path('M148 698L122 926 97 1121 109 1067 87 1190 144 944 173 702Z','#062f43')
   path('M156 696L110 1060 92 1147 128 892Z',gold)
   path('M134 790L149 841 125 896 113 838Z','#144d58',gold,3)
   path('M133 809L141 839 126 869 121 841Z','#25b8aa')
   path('M24 1321L82 1288 121 1327 102 1605 27 1616Z',grad(20,1390,123,1400,'#261a18','#694028','#462418','#241620'),gold,4)
   path('M20 1376L126 1326 40 1381 117 1357 32 1406Z','#251518')
   path('M23 1551L114 1504 112 1520 23 1567Z','#27191a',gold,2)
   strokes(28,1310,78,270,130,-.78)
  })
  g.restore()
 }
 }else if(part==='Blusa'){
 const edge=V?'L0 '+deep+' L'+neck+' 351':'C-'+neck+' '+(deep+22)+' '+neck+' '+(deep+22)+' '+neck+' 351'
 const reach=132+Math.max(0,a.blusa-32)*.62
 const cut='M-'+neck+' 351 '+edge+' L'+neck+' 295 H'+(neck+wide)+' Q'+(neck+wide)+' 370 131 430 L136 518 L'+reach+' '+(end+13)+' Q0 '+(end-14)+' -'+reach+' '+(end+13)+' L-136 518 L-131 430 Q-'+(neck+wide)+' 370 -'+(neck+wide)+' 295 H-'+neck+'Z'
 g.save()
 g.clip(path(cut,grad(0,335,0,end,'#082e4a','#107da3','#09517a','#062e48','#126289')))
 both(()=>{
  if(!rear){
   path('M9 445 Q44 397 92 415 L116 441 85 427 95 436 61 425 23 448 34 437Z','#62cdde38')
   path('M22 439 Q54 403 96 429 L67 421 72 425 47 423Z','#abebec25')
   path('M0 407 Q17 445 10 472 L4 463 0 492Z','#06264445')
   path('M3 476 Q53 532 135 466 L137 497 94 517 108 508 Q41 543 3 476Z','#001c3579')
   path('M14 492 Q60 532 118 487 Q69 535 14 492Z','#041b3573')
   path('M26 494 Q61 510 93 493 L76 504 82 499 58 505Z','#40abc24d')
  }
  path('M15 549L124 499 76 533 98 524 73 545Z','#07274588')
  path('M4 657L125 593 47 631 102 612Z','#32a2be76')
  strokes(0,308,132,end-293,270,-.61)
 })
 path(cut,null,'#06253e',9);path(cut,null,'#6cd2dd',2)
 path('M-'+reach+' '+(end-1)+' Q0 '+(end-28)+' '+reach+' '+(end-1),null,'#052139',3)
 if(adv){
  path('M-119 315L0 463 117 333 127 501 78 592 -5 696 -119 596Z','#07314879')
  path('M-130 632L120 412 29 528 64 513 -97 662Z','#1388a69c')
  path('M-127 592L96 498 -74 589 17 565 -102 628Z','#031e35a6')
  both(()=>{
   path('M49 316L9 448 90 384 78 366 106 359 102 309Z','#07223a',gold,3)
   path('M86 333L32 423 95 366 64 376Z','#1e7290')
   path('M115 417L83 530 68 580 116 517Z','#020e2266')
   path('M48 455L106 402',null,gold,3)
   for(let j=0;j<6;j++)path('M'+(48+j*9)+' '+(455-j*8)+'l-2 -9 10 1Z',gold)
  })
  if(!rear){
   path('M0 424L24 446 0 474 -24 446Z','#43251a',gold,6)
   path('M0 433L12 446 0 462 -12 446Z','#18c5ba','#ffe5a4',2)
   path('M0 434L0 459 -10 446Z','#056459')
  }
  strokes(-130,350,260,340,400,-.78)
 }
 g.restore()
 if(adv){
  if(rear){
   path('M0 389L13 446 55 457 14 471 0 517 -14 471 -55 457 -13 446Z',gold,'#07213a',3)
   path('M0 422L18 457 0 487 -18 457Z','#0aa9a1','#ffdd99',3)
  }
 }
 }else if(part==='Cinto'){
  path('M-154 668 Q-50 685 146 620 L153 638Q-40 709 -154 689Z','#542d1b','#26171b',4)
  path('M-161 607Q0 659 161 607L165 646Q10 693 -165 646Z',grad(0,610,0,670,'#9e5830','#351e16','#714025'),'#24141a',4)
  path('M-125 622Q0 657 125 622',null,'#d2914e',2)
  for(let i=-5;i<=5;i++)path('M'+(i*20)+' '+(652-i*i*.63)+'l4 3 -4 4 -4 -4Z',gold)
  if(!rear){
   path('M-30 633L25 636 22 671 -29 668 -36 650Z','#462318',gold,6)
   path('M-19 652H10',null,gold,4)
  }
 }else if(part==='Braceletes'){
  both(()=>{
   g.save()
   g.clip(path('M152 629L263 536 394 656 289 750Z',grad(210,630,297,570,'#2b1714','#9e5b30','#43261e')))
   strokes(180,542,190,210,360,.8)
   for(let j=0;j<4;j++)path('M'+(174+42*j)+' '+(601+46*j)+'l96 -76',null,gold,4)
   path('M204 567L292 641 245 611 311 686Z','#301615a3')
   g.restore()
  })
 }
}
export function atelier(geo,mesh,uv,src,idx,head,external=false){
 const sides=[[],[]],skin=[tela(),tela()],layers=[]
 for(let j=0;j<src.length/3;j++){
  uv[j*2]=.5+src[3*j]/1024;uv[j*2+1]=1-src[3*j+1]/1792
 }
 for(let i=0;i<idx.length;i+=3){
  let z=src[idx[i]*3+2]+src[idx[i+1]*3+2]+src[idx[i+2]*3+2]
  sides[+(z<0)].push(idx[i],idx[i+1],idx[i+2])
 }
 geo.setIndex(sides.flat());geo.addGroup(0,sides[0].length,0);geo.addGroup(sides[0].length,sides[1].length,1)
 mesh.material=skin.map(({tex})=>new T.MeshStandardMaterial({map:tex,roughness:1}))
 function express(e){
 face(e??{joy:0,wow:0,angry:0,sad:0,skew:0,jaw:0,round:0,nose:0,look:0,gaze:0,bl:0,br:0})
 const ink=sheet.getContext('2d')
 ink.save();ink.resetTransform();ink.globalCompositeOperation='destination-in'
 const fade=ink.createLinearGradient(0,sheet.height*.925,0,sheet.height)
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0')
 ink.fillStyle=fade;ink.fillRect(0,0,sheet.width,sheet.height);ink.restore()
 skin.forEach(({ctx,tex},i)=>{if(i&&e)return;pintar(ctx,corte(),!!i,true,null,external);tex.needsUpdate=true})
 }
 express()

 const names=['Blusa','Calca','Cinto','Braceletes'],pieces=new Map()
 const hair=external?new T.Group():hairstyle();head.add(hair)
 let mode=0,opts,visible=new Set(['Corpo',...names])
 function show(selection){
  visible=new Set(selection)
  mesh.material.forEach(m=>m.visible=visible.has('Corpo'))
  hair.visible=!external&&visible.has('Corpo')&&opts.ruivo&&mode===0
  for(const [name,p] of pieces)p.sim.mesh.visible=visible.has(name)
 }
 function draw(a,fit=false){
  const changed=opts&&opts.aventura!==a.aventura
  opts={...a}
  if(changed)visible=new Set(['Corpo',...names])
  for(const name of names){
   let p=pieces.get(name)
   if(!a.aventura&&names.indexOf(name)>1){
    if(p){
     mesh.remove(p.sim.mesh);p.sim.dispose()
     p.maps.forEach(l=>{l.tex.dispose();layers.splice(layers.indexOf(l),1)})
     pieces.delete(name)
    }
    continue
   }
   if(!p){
    const scale=name==='Cinto'||name==='Braceletes'?1:1.5
    const maps=[tela(scale),tela(scale)]
    layers.push(...maps)
    p={maps,sim:tecido(mesh,src,maps,name)}
    pieces.set(name,p)
   }
   const key=JSON.stringify([a.aventura,...(name==='Blusa'?[a.blusa,a.alca,a.gola,a.v]:name==='Calca'?[a.barra]:[])])
   if(p.key!==key){
    p.maps.forEach(({ctx,tex},i)=>{pintar(ctx,a,!!i,false,name);tex.needsUpdate=true})
   }
   if(fit||key!==p.key)p.sim.recut(a)
   p.sim.set(a);p.key=key
  }
  show(visible)
 }
 const cloth={
  get mesh(){return pieces.get('Blusa')?.sim.mesh},
  get visible(){return new Set(visible)},show,
  step(dt){for(const p of pieces.values())p.sim.step(dt)},
  set(a){for(const p of pieces.values())p.sim.set(a)},
  dispose(){for(const p of pieces.values())p.sim.dispose()}
 }
 function surface(i){
  mode=i
  mesh.material.forEach((m,j)=>{m.map=i?null:skin[j].tex;m.color.set([0xffffff,0xcec9be,0x22483e][i]);m.wireframe=i===2;m.needsUpdate=true})
  for(const p of pieces.values())p.sim.surface(i)
  show(visible)
 }
 return {draw,hair,surface,layers,skin,cloth,pieces,express:external?null:express}
}
