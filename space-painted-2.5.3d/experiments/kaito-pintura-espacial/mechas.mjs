// Kaito. Caminhos de implantação, topete, coroa e nuca da mesma mecha.
// Unidades da prancha. O quinto marco atravessa o topo. A risca sai
// de x=536 e curva para o centro nas costas.
const left = [
 [[0,167,54],[0,166,74],[-7,146,89],[-10,125,76],[-10,105,36],[-7,111,-19],[-5,136,-61],[-4,181,-86],[-3,223,-81],[-2,260,-67],[-1,282,-46],[0,288,-32]],
 [[-21,164,48],[-21,163,73],[-32,143,81],[-35,123,65],[-28,109,32],[-22,116,-18],[-21,139,-59],[-20,184,-83],[-20,225,-79],[-18,260,-65],[-15,281,-45],[-13,287,-29]],
 [[-39,164,39],[-39,163,65],[-53,146,70],[-56,134,55],[-50,121,24],[-42,125,-17],[-40,146,-56],[-38,186,-78],[-36,228,-72],[-32,259,-57],[-27,281,-40],[-23,286,-25]],
 [[-50,168,27],[-51,167,58],[-65,156,61],[-72,150,39],[-67,137,14],[-61,143,-25],[-56,161,-51],[-53,193,-68],[-50,228,-64],[-45,259,-52],[-40,275,-39],[-32,283,-20]],
 [[-56,179,25],[-56,178,51],[-71,171,54],[-81,167,31],[-78,156,7],[-71,163,-26],[-66,181,-48],[-63,206,-57],[-59,231,-52],[-55,252,-44],[-48,269,-35],[-36,277,-16]],
 [[-58,196,21],[-59,194,49],[-74,188,40],[-83,182,24],[-80,179,0],[-76,185,-23],[-71,206,-40],[-68,217,-45],[-64,231,-42],[-60,244,-37],[-53,261,-31],[-40,270,-14]],
 [[-62,216,16],[-63,212,40],[-72,204,35],[-78,200,16],[-78,200,-3],[-74,207,-20],[-71,216,-30],[-70,223,-32],[-66,231,-31],[-63,245,-28],[-56,257,-25],[-47,263,-13]],
 [[-64,243,13],[-64,240,31],[-70,222,27],[-73,217,14],[-74,215,-4],[-71,216,-18],[-69,221,-24],[-67,227,-24],[-65,233,-23],[-62,242,-20],[-56,256,-22],[-50,260,-12]]
]
const right = [
 [[22,164,45],[22,163,74],[27,149,85],[32,130,70],[28,114,32],[26,115,-21],[21,140,-60],[18,180,-85],[15,223,-80],[13,261,-65],[11,281,-45],[11,287,-30]],
 [[12,163,50],[12,165,76],[16,146,91],[19,124,78],[10,104,35],[10,111,-19],[8,136,-60],[7,181,-86],[5,223,-81],[4,260,-67],[3,282,-46],[3,288,-32]]
]
const guides=[
 ...left.slice().reverse(),
 ...right.slice().reverse(),
 [[25,165,40],[26,163,71],[39,147,71],[42,132,51],[39,124,29],[38,126,-19],[35,145,-56],[31,185,-80],[29,226,-76],[26,261,-60],[22,281,-41],[20,286,-26]],
 [[40,165,34],[40,164,65],[54,154,64],[62,141,43],[57,129,19],[53,139,-22],[49,157,-54],[46,190,-72],[43,229,-69],[40,259,-54],[35,279,-40],[29,284,-22]],
 [[51,170,28],[51,169,55],[67,162,57],[75,159,35],[71,147,11],[68,156,-24],[61,173,-48],[60,201,-60],[55,229,-58],[49,256,-46],[44,271,-36],[36,279,-17]],
 ...left.slice(4).map((row,j)=>row.map(([x,y,z],i)=>[-x,y+(i<5?(j===0?4:1):0),z]))
]
function spline(keys,t){
 const k=Math.min(keys.length-2,Math.floor(t)),f=t-k
 const a=keys[Math.max(0,k-1)],b=keys[k],c=keys[k+1],d=keys[Math.min(keys.length-1,k+2)]
 return b.map((x,i)=>x+.5*f*(c[i]-a[i]+f*(2*a[i]-5*x+4*c[i]-d[i]+f*(3*(x-c[i])+d[i]-a[i]))))
}
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const bell=t=>Math.exp(-t*t)
function swatch(image,x,y,col,weight){
 const a=Math.floor(x),b=Math.floor(y),dx=x-a,dy=y-b
 for(let j=0;j<4;j++){
   const p=((b+(j>>1))*1024+a+(j&1))*4
   const r=image[p],g=image[p+1],bl=image[p+2]
   // Keep only the cold strands, reject warm forehead and blue paper.
   const ink=smooth((26-bl+r)/8)*smooth((18-r+bl)/15)
   const w=weight*(j&1?dx:1-dx)*(j&2?dy:1-dy)*ink
   col[0]+=w*r; col[1]+=w*g; col[2]+=w*bl; col[3]+=w
 }
}
export function paintHair(dot,pixels){
 const across=guides[0].map((_,i)=>guides.map(row=>row[i]))
 const density=34
 for(let j=0;j<=(guides.length-1)*density;j++){
   const v=j/density
   const path=across.map(row=>spline(row,v))
   for(let i=0;i<path.length-1;i++){
     const [px,py,pz]=path[i],[qx,qy,qz]=path[i+1]
     const steps=Math.ceil(Math.hypot(px-qx,py-qy,pz-qz)/.62)+4
     for(let k=0;k<steps;k++){
       const u=i+k/steps
       let [x,y,z]=spline(path,u)
       const root=smooth((u-7.1)/1.5)*smooth((10.7-u)/1.3)
       x+=Math.sign(x)*4*root*smooth((Math.abs(x)-40)/18)
       z-=6*root
       const strand=v+.13*Math.sin(.92*u+v*.48)
       const ridge=Math.cos(strand*6.08)+.36*Math.cos(strand*11.4)
       const part=bell((v-8.53)/.19)*bell((u-3)/1.8)
       const lift=(.57*ridge-3.6*part)*smooth((u-.85)/1.8)
       y-=lift*bell((u-4)/2)
       x+=lift*x/82
       z+=lift*(1-2*smooth((u-3)/3))
       const shine=bell((u-4.4-.25*ridge)/.67)+.55*bell((u-6.75+.23*ridge)/.84)
       const fiber=3*Math.sin(69*strand)+2*Math.cos(104*strand)
       const tone=20+11*bell((u-5)/3)+22*shine+fiber+6*ridge-15*part
       const transfer=smooth((z-1)/48)*smooth((84-Math.abs(x))/19)*smooth((5-u)/1.6)
       const col=[0,0,0,0]
       if(transfer>0)swatch(pixels,512+x,y,col,transfer)
       const rest=1-col[3]
       dot(512+x,y,z,col[0]+rest*tone,col[1]+rest*(tone-.4),col[2]+rest*(tone+10),.84)
     }
   }
 }
}
