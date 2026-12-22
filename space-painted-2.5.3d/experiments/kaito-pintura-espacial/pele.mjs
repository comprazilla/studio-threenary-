import {skin} from './paleta.mjs'
const sat=t=>Math.max(0,Math.min(1,t))
const bell=t=>Math.exp(-t*t)
// Luz da direita, com luz secundária na borda da mandíbula.
export function tinta(x,y) {
 const dx=x-512,a=Math.abs(dx),h=dx/65
 const spot=(cx,cy,w,l)=>bell((a-cx)/w)*bell((y-cy)/l)
 const sun=(cx,cy,w,l)=>bell((dx-cx)/w)*bell((y-cy)/l)
 const light=11*h-27*h*h+18*sun(19,186,42,27)+23*sun(25,245,22,18)
   -23*sun(-42,262,17,39)-18*sun(-23,286,14,37)+18*sun(13,278,20,14)
   -47*spot(29,220,22,11)-30*sun(-23,218,23,11)-25*spot(15,227,7,12)
   -18*spot(47,273,14,18)-15*spot(0,169,65,8)
   -53*spot(0,328,31,9)+14*spot(0,310,16,11)
   -28*sun(-10,245,5,24)+13*sun(3,247,5,20)-40*spot(0,270,14,5)
   -23*sun(-7,268,11,9)-12*spot(0,277,3,6)-35*spot(0,300,15,5)
 let [r,g,b]=skin(light)
 function wash(c,t){t=sat(t);r+=(c[0]-r)*t;g+=(c[1]-g)*t;b+=(c[2]-b)*t}
 wash([231,134,116],.21*spot(42,255,14,11)+.23*spot(5,265,12,7))
 wash([255,225,192],.74*spot(1,262,5,2.6)+.34*sun(10,265,4,3))
 wash([76,33,21],.72*spot(8,268+.19*(a-8),3.4,1.7)+.26*spot(14,267,1.7,3.5))
 const brow=212-.19*(a-12)+.046*Math.max(0,a-41)**2
 const thickness=3.18+.48*bell((a-32)/11)-.23*Math.max(0,a-41)
 const stroke=sat((a-11+.11*(y-brow))/2)*sat((57-a)/4)*sat((thickness+1-Math.abs(y-brow))/1.9)
 const grain=2*Math.sin(4*a-2*y)+2*Math.sin(7*a-3*y)+3*(brow-y)
 wash([54,26,21],.36*spot(30,brow+3,21,5))
 wash([41+grain,31+grain,30+grain],stroke)
 const line=289.5-(a/25)**2,dy=y-line,span=sat(1-(a/24)**2)
 const height=dy<0?4.1+1.5*spot(6,286,4,10):8
 wash([255,233,192],.63*spot(2,283,6,2.3))
 wash(dy<0?[142,67,56]:[198,107,82],.80*sat(span*5)*sat((height*span-Math.abs(dy)+1.8)/3.5))
 wash([255,199,164],.70*sun(4,293,11,2.15))
 wash([73,31,23],.79*spot(0,line,25,1.32)*sat((26-a)/4)+.64*spot(22,288,3.6,1.8))
 return [r,g,b]
}
export function lid(x,y,dist,upper,arch){
 const c=tinta(x,y)
 const edge=upper?[34,17,13]:[177,126,94]
 const k=upper?sat(1.44+1.2*arch-dist):.75*sat(1.5-dist)
 const crease=upper?20*arch*bell((dist-4.6)/1.15)-22*arch*bell((dist-3.1)/.9):0
 return c.map((v,i)=>(v-crease)*(1-k)+edge[i]*k)
}
