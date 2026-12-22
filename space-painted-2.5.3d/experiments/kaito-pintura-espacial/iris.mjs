// A íris muda de lugar por baixo das pálpebras sem deslocar a esclera.
export function iris(e,x,y,top,bottom,gaze=0,up=0){
 const [cx,cy,rx,ry]=e.iris
 const u=(x-cx-4.8*gaze)/rx,v=(y-cy-2.4*up)/ry
 const d=Math.hypot(u,v),t=Math.atan2(v,u)
 const sat=a=>Math.max(0,Math.min(1,a))
 const shade=sat((y-top)/3.6)*sat((bottom-y+2)/3)
 let r=163+74*shade,g=125+100*shade,b=113+96*shade
 function wash(c,k){k=sat(k);r+=(c[0]-r)*k;g+=(c[1]-g)*k;b+=(c[2]-b)*k}
 const amber=(.47+.49*v+.09*Math.sin(35*t+d*5)+.05*Math.cos(61*t))*sat((d-.41)*6)*sat((.99-d)*5)
 wash([36+145*amber,23+93*amber,26+31*amber],(1.04-d)*10)
 wash([21,15,22],(.57-d)*15)
 wash([16,9,20],.62*sat(1-(y-top)/5))
 wash([255,252,237],(1.08-Math.hypot(u-.33,v+.19)*5)*2)
 wash([255,223,153],.68-Math.hypot(u-.05,v+.1)*8)
 return [r,g,b]
}
