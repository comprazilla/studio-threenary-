import * as T from 'three'
export const tela=document.createElement('canvas')
tela.width=tela.height=1536
const c=tela.getContext('2d')
export const map=new T.CanvasTexture(tela)
map.colorSpace=T.SRGBColorSpace
const eye='M55 551 Q61 531 76 519 C96 501 136 504 155 523 Q142 551 109 554 Q82 556 55 551Z'
export function pintar(gaze=0){
 let seed=51,r=()=>((seed=seed*16807%2147483647)/2147483647)
 c.setTransform(1.5,0,0,1.5,768,0)
 c.fillStyle='#ffc39b';c.fillRect(-512,0,1024,1024)
 function grad(y,end,...cs){let g=c.createLinearGradient(0,y,0,end);cs.forEach((v,i)=>g.addColorStop(i/(cs.length-1),v));return g}
 function glow(x,y,a,b,k){c.save();c.translate(x,y);c.scale(a,b);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,k);g.addColorStop(1,k.slice(0,7)+'00');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
 function p(d,k,w=0){let path=new Path2D(d);if(w){c.strokeStyle=k;c.lineWidth=w;c.stroke(path)}else{c.fillStyle=k;c.fill(path)}}
 glow(0,389,185,171,'#fff2cd88')
 glow(0,764,70,21,'#a73c2480')
 glow(0,801,75,49,'#fff0cead')
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 glow(279,555,112,113,'#c05232c0');glow(243,577,43,51,'#892914e0')
 glow(130,619,103,73,'#ff684929')
 glow(92,514,109,72,'#c1644098');glow(133,516,62,43,'#8f3a1da8')
 glow(110,549,71,25,'#c15a37c5')
 glow(48,502,34,77,'#ac51364a')
 glow(26,645,26,35,'#e85d3c8a')
 glow(16,666,25,14,'#9d3624bd')
 p('M12 670 Q19 657 31 664 Q25 662 12 670','#682313')
 p('M31 665 Q46 661 38 636 Q48 658 31 665','#b65a3880')
 p('M38 491 C46 474 73 467 111 454 Q143 442 178 474 Q149 456 126 466 Q84 484 38 491',grad(451,496,'#a66a2d','#79401b','#bf7c3c'))
 for(let i=0;i<90;i++){let t=r(),x=40+131*t,y=487-29*Math.sin(t*2.25)+r()*12-6;p('M'+x+' '+y+' q8 '+(-13+16*t)+' 16 '+(-12+t*t*25),i%3?'#57220d65':'#ffd67985',.95)}
 p('M52 545 Q79 474 162 516 Q90 481 52 545','#87392299')
 p('M54 551 Q111 578 154 534 Q124 565 54 551','#b958357a');p('M54 551 Q111 568 150 538 Q123 563 54 551','#8e4230')
 p(eye,grad(506,555,'#8d5741','#ffead3','#fff0d4'))
 c.save();c.clip(new Path2D(eye))
 let x=103+s*gaze,y=531
 c.translate(x,y)
 c.fillStyle=grad(-26,25,'#15250d','#39730c','#b8e923')
 c.beginPath();c.arc(0,0,26,0,7);c.fill();c.strokeStyle='#323509';c.lineWidth=2;c.stroke()
 for(let j=0;j<135;j++){c.rotate(.37);p('M0 11 L1 '+(15+r()*10),j%2?'#ffe75748':'#27470a42',1)}
 c.restore()
 c.save();c.clip(new Path2D(eye));c.fillStyle='#0d170e';c.beginPath();c.arc(x,y,10,0,7);c.fill()
 c.fillStyle=grad(506,536,'#290818cf','#24081c00');c.fillRect(48,504,115,34)
 glow(x-s*8,y-9,7,6,'#ffffffed');glow(x+s*5,y-12,3,3,'#ffffffff');c.restore()
 p('M53 552 C67 495 132 495 158 513 Q170 517 182 506 Q173 522 150 530 L155 523 C129 503 78 495 53 552','#351409')
 p('M55 551 Q61 531 76 519 C96 501 136 504 155 523 Q172 521 182 506','#210c08',3.4)
 p('M155 523 Q142 553 109 554 Q147 553 162 518','#6c2616')
 for(let j=0;j<25;j++){let t=r(),u=105+54*t,v=503+14*t*t;p('M'+u+' '+v+' q'+(4+t*9)+' -2 '+(6+t*13)+' '+(-5-r()*10),'#33100ae0',1.25)}
 c.restore()
 }
 glow(0,655,42,34,'#f9855187');glow(0,641,12,11,'#fffbdedd');glow(0,601,9,50,'#fff3dc88')
 glow(0,730,88,38,'#e2694885')
 p('M-68 725 C-45 726 -31 699 -11 705 Q0 712 11 705 C31 699 45 726 68 725 Q36 728 0 730 Q-36 728 -68 725',grad(705,730,'#e5744e','#b1482e'))
 p('M-65 725 Q-39 728 0 730 Q39 728 65 725 C46 730 42 759 0 760 C-42 759 -46 730 -65 725',grad(726,760,'#bb442f','#fa9670','#db6845'))
 p('M-68 724 Q-54 728 -22 725 Q-11 724 0 728 Q11 724 22 725 Q54 728 68 724 Q59 730 22 728 Q12 727 0 731 Q-12 727 -22 728 Q-59 730 -68 724','#6b2016')
 glow(-5,742,25,5,'#ffe2caa0')
 map.needsUpdate=true
}
