// Coordenadas na guia frontal. A profundidade, a flexão dos dedos e
// a curva plantar são estimadas. As extremidades sobrepõem as mangas de pele.
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.max(0,Math.min(1,x))
const fade=x=>{const t=clamp(x);return t*t*(3-2*t)}
const bell=x=>Math.exp(-x*x)
function at(path,i,t){
 const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(i+2,path.length-1)]
 return b.map((x,k)=>x+.5*t*(c[k]-a[k]+t*(2*a[k]-5*x+4*c[k]-d[k]+t*(3*(x-c[k])+d[k]-a[k]))))
}
// Os extremos dos traços longitudinais seguem as bordas radial e ulnar.
// Cada guia indica altura, deslocamento transversal, profundidade,
// semi-largura, relevo anterior e posterior e rotação da palma em Z.
const palm=[
 [788,1,15,15.5,19,19,0],[798,0,15,16,20,20,0],
 [812,-3,15,17,23,21,2],[826,-6,13,19,28,24,5],
 [844,-12,12,18,31,27,8],[858,-17,10,16,30,27,9],
 [869,-17,10,11,24,21,9],[874,-15,12,2,2,2,0]
]
const digits=[
 [[816,5,26,7,9,8,3],[831,8,32,10,10,11,2],[847,10,39,9,9,10,0],[864,9,44,7,8,8,0],[876,7,47,7,8,7,0],[890,6,48,6,6,6,0],[896,5,48,1,1,1,0]],
 [[850,-14,34,9,9,9,0],[867,-16,35,8,8,8,0],[888,-16,34,7,7,8,0],[901,-12,33,7,7,7,0],[914,-2,31,6,7,6,0],[925,7,28,4,5,5,0],[928,9,27,.2,.3,.3,0]],
 [[850,-22,17,8,10,10,0],[869,-23,17,7,9,9,0],[890,-23,16,7,9,8,0],[907,-18,16,7,7,8,0],[924,-9,14,6,7,6,0],[933,-2,12,4,5,5,0],[936,1,11,.2,.2,.2,0]],
 [[850,-24,0,7,9,9,0],[867,-25,-1,7,9,8,0],[887,-25,-1,7,8,8,0],[900,-24,-1,7,7,7,0],[916,-17,-1,6,6,6,0],[931,-10,-3,4,5,4,0],[935,-8,-3,.3,.2,.2,0]],
 [[846,-23,-14,6,8,7,0],[862,-27,-15,6,7,7,0],[880,-28,-15,6,6,6,0],[894,-27,-15,5,6,5,0],[906,-24,-17,5,5,4,0],[916,-18,-18,.2,.2,.2,0]]
]
// Controles do peito do pé, do calcanhar e da sola na curva de avanço.
// [centro lateral, largura, altura lateral, Z lateral, altura dorsal,
// Z dorsal, altura plantar, Z plantar]
const foot=[
 [0,18,1368,-16,1368,11,1368,-42],
 [0,20,1383,-16,1384,14,1383,-46],
 [1,23,1400,-15,1399,22,1403,-50],
 [1,24,1419,-16,1414,30,1425,-55],
 [0,25,1440,-16,1424,39,1450,-59],
 [1,27,1460,-11,1435,53,1477,-60],
 [0,28,1480,-3,1443,66,1499,-54],
 [0,30,1491,12,1451,76,1507,-36],
 [-3,31,1496,35,1458,88,1509,-4],
 [-6,35,1495,60,1465,99,1507,34],
 [-8,38,1490,88,1470,110,1509,69],
 [-9,42,1488,109,1474,119,1511,99],
 [-9,41,1490,127,1478,132,1511,121],
 [-8,37,1492,141,1481,144,1510,141],
 [-6,26,1493,150,1485,152,1507,151],
 [-4,1,1495,157,1494,157,1496,157]
]
export function extremos(dot){
 for(const dir of [1,-1]){
   const wrist=dir===1?253:741,ankle=dir===1?411:591
   const emit=(x,y,z,rgb,k,pitch)=>dot(x,y,z,...rgb.map(v=>Math.round(Math.min(255,v*k))),pitch)
   for(const [finger,path] of [palm,...digits].entries()){
     const pitch=finger?.84:1
     const count=finger?30:68
     for(const face of [1,-1])for(let j=0;j<=count;j++){
       const u=2*j/count-1
       const arc=u*(1.48-.48*u*u)
       const height=1-u*u
       for(let i=0;i<path.length-1;i++){
         const steps=Math.ceil((path[i+1][0]-path[i][0]+5)/(.89*pitch))
         for(let k=0;k<steps;k++){
           const t=k/steps
           const [y,x,z,w,front,back,slant]=at(path,i,t)
           const px=wrist+dir*(x+w*arc)
           const pz=z+slant*arc+face*height*(face>0?front:back)
           const light=bell((u+.38*dir)/.72)
           const crease=finger?.045*bell((t-.05)/.09):.05*bell((y-804)/2)
           const shade=.84+.16*light-.04*(face<0?1:0)-crease
           const nail=finger===1&&face>0&&((y-885)/6.3)**2+(arc/.63)**2<1
           emit(px,y,pz,nail?[255,219,192]:finger?[255,176,142]:[255,194,157],shade,pitch)
         }
       }
     }
   }
   for(const dorsal of [true,false])for(let j=0;j<=100;j++){
     const u=j/50-1,across=u*(1.48-.48*u*u),arch=1-u*u
     for(let i=0;i<foot.length-1;i++){
       const steps=[19,25,26,28,31,29,26,37,41,41,38,29,24,26,40][i]
       for(let k=0;k<steps;k++){
         const a=at(foot,i,k/steps)
         const [x,w,y,z,dy,dz,py,pz]=a
         const depth=mix(z,dorsal?dz:pz,arch)
         const px=ankle+dir*(x+across*w-.082*Math.max(0,depth-6))
         const lift=3*bell((depth-35)/31)*bell((u-.45)/.36)
         const h=mix(y,dorsal?dy:py,arch)-lift
         const edge=1439+35*fade((depth+45)/158)-20*u*u
         const shade=bell((u+.36*dir)/.59)
         let c=[255,193,154],brightness=.82+.18*shade
         if(h<1381){c=[38,58,64];brightness=.86}
         else if(h>=edge){
           const rim=h-edge<2
           const sole=h>1503-lift
           c=sole?[19,23,26]:rim?[92,118,97]:[38,76,70]
           brightness=sole?.9:.54+.47*shade+.36*bell((h-1480)/6)*shade
         }
         emit(px,h,depth,c,brightness,1.05)
       }
     }
   }
 }
}
