import * as T from 'three'
// Pigmento fixo nas coordenadas de repouso. O relevo recebe matizes por profundidade.
export function pele(){
 const c=document.createElement('canvas');c.width=2048;c.height=3584
 const g=c.getContext('2d');g.setTransform(2,0,0,2,1024,0)
 let seed=243,r=()=>((seed=seed*16807%2147483647)/2147483647)
 const mark=(v,path)=>{g.fillStyle=v;g.fill(new Path2D('M'+path+'Z'))}
 g.fillStyle='#f2cfaf';g.fillRect(-512,0,1024,1792)
 mark('#995d44','-71 197L76 230 50 302 -8 366 -53 349')
 mark('#793f2d','-46 264L5 309 52 264 6 350 -9 358')
 mark('#ffe3b9a6','43 300L30 389 49 401 17 432 0 385')
 mark('#79647c7d','-65 284L-10 363 -19 378 8 435 -43 407')
 mark('#a974539c','-28 329L-4 358 -12 381 0 413 -23 368')
 for(let s of [-1,1]){
 g.save();g.scale(s,1)
 mark('#85553888','52 303L22 372 11 405 19 365')
 mark('#fff0ce8c','55 300L49 347 15 404 32 356')
 mark('#82534384','10 410L69 390 117 390 59 395')
 mark('#ffe4bd96','14 404L36 390 102 378 74 388')
 mark('#ffdfbaad','97 389L139 392 171 414 172 442 129 408')
 mark('#ab654a85','101 435L148 458 166 492 162 472 140 435')
 mark('#805547ab','108 462L158 487 174 521 142 508')
 mark('#92604d95','117 500L188 638 232 672 206 625 152 534')
 mark('#ffe6bc98','183 483L201 511 216 570 235 603 219 599 173 524')
 mark('#f6d6aaae','162 503L183 529 193 570 172 552')
 mark('#965d42a6','190 559L215 582 217 602 202 580')
 mark('#a365458a','204 590L248 609 225 611 220 627')
 mark('#ffd9a5ac','245 605L289 639 351 747 304 696 262 668')
 mark('#864f418f','224 674L249 675 355 788 313 754 243 709')
 mark('#fce0b9aa','364 759L438 822 396 803 373 812')
 mark('#9f523e71','352 801L396 823 421 821 400 835 377 830')
 mark('#853e325a','365 820L404 842 439 834 418 848 383 847')
 mark('#9861448e','32 576L69 596 98 541 91 613 51 660')
 mark('#f9d4aa9f','9 584L27 610 46 651 10 635')
 mark('#90524284','0 628L5 632 0 640')
 mark('#93503c7e','14 953L70 1189 21 1134')
 mark('#ffe3b688','83 975L157 960 111 1135 82 1198 95 1086')
 mark('#955a477e','24 1196L84 1238 137 1199 105 1280 52 1274')
 mark('#f9e0b0ad','47 1200L80 1178 114 1199 84 1231 65 1223')
 mark('#89534480','44 1260L76 1288 36 1453 18 1416')
 mark('#fce1b797','97 1300L77 1428 70 1586 97 1478 106 1388')
 mark('#94544278','27 1573L46 1624 24 1694')
 mark('#ffdfaf93','79 1599L76 1668 114 1743 88 1726')
 g.restore()
 }
 for(let i=0;i<27000;i++){
 let y=r()*1792,x=(r()-.5)*(y<415?275:y>960?330:1010),a=Math.abs(x)
 let ang=(a>136&&y<940?.72:y<420?-.35:.08)*Math.sign(x)
 let l=(r()**2*32+3)*(a>340?.5:1),w=(i<2800?.32:.052)*l*r()
 g.save();g.translate(x,y);g.rotate(-ang+r()*.9-.45);g.globalAlpha=.03+r()*.13
 mark(['#fff6cc','#875138','#fff6de','#563a4c'][i%4], '0 0L'+w+' '+l*.35+' '+w*.52+' '+l+' '+w*.23+' '+l*.73+' '+(-w*.1)+' '+l*.92)
 g.restore()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
export function tom(x,y,z){
 const a=Math.abs(x),f=Math.max(0,Math.min(1,(z+24)/48))
 const c=new T.Color(0xffffff)
 if(x<0)c.lerp(new T.Color(0xc28f86),.24)
 if(y<400)c.lerp(new T.Color(0x836375),(1-f)*.32)
 if(a>330||y>1600)c.lerp(new T.Color(0xe39478),.19)
 c.lerp(new T.Color(0xc49884),.22*(1-f))
 return c
}
