// Luna. Front landmarks in drawing pixels. Z from independent profile strokes,
// with positive depth toward the viewer. No mesh or depth map is loaded.
const mix=(a,b,t)=>a+t*(b-a)
const clamp=x=>Math.min(1,Math.max(0,x))
const fade=x=>clamp(x)**2*(3-2*clamp(x))
const bell=x=>Math.exp(-x*x)
function interpolate(keys,y){
 let i=1
 while(i<keys.length-1&&keys[i][0]<y)i++
 const l=keys[Math.max(0,i-2)],a=keys[i-1],b=keys[i],r=keys[Math.min(keys.length-1,i+1)]
 const h=b[0]-a[0],t=clamp((y-a[0])/h)
 return a.slice(1).map((v,j)=>{
   const k=j+1
   return mix(v,b[k],fade(t))+h*(t*(1-t)**2*(b[k]-l[k])/(b[0]-l[0])-t*t*(1-t)*(r[k]-v)/(r[0]-a[0]))
 })
}
// Sternum, anterior shoulder, flank, shoulder blade and spine.
const trunk=[
 [262,512,26,6,1,-19,-45,-54],[285,510,30,8,4,-19,-49,-54],
 [305,507,31,11,6,-20,-53,-56],[330,505,42,19,12,-18,-55,-61],
 [352,504,82,32,21,-14,-58,-66],[366,503,136,42,27,-11,-55,-67],
 [390,503,142,53,43,-11,-65,-73],[424,503,125,69,64,-10,-73,-75],
 [454,503,119,81,92,-6,-72,-71],[478,503,119,86,103,-3,-69,-66],
 [496,503,118,82,98,0,-67,-65],[521,503,112,73,77,3,-63,-60],
 [551,503,101,68,59,6,-58,-55],[598,503,81,61,48,9,-49,-46],
 [623,503,80,63,48,8,-49,-47],[650,503,92,69,54,5,-59,-54],
 [696,503,119,75,59,-5,-82,-77],[733,503,133,76,60,-9,-98,-88],
 [766,503,139,71,58,-8,-102,-91],[788,503,126,55,48,-4,-90,-72],
 [806,503,75,28,24,-2,-42,-37],[814,503,12,5,4,0,-6,-5]]
// Limb contours are measured separately for each side. The last three
// coordinates place the leading plane, the receding plane and the side ridge.
const arms=[
 [365,374,386,621,631,-8,-19,-14],[378,350,400,607,655,14,-44,-15],
 [404,334,399,609,672,29,-57,-13],[442,325,390,617,681,34,-55,-11],
 [459,325,388,620,680,31,-50,-10],[486,324,387,621,681,27,-51,-11],
 [532,315,374,635,688,19,-46,-12],[580,303,357,649,697,11,-42,-14],
 [603,294,351,653,705,13,-40,-13],[642,277,341,664,726,24,-36,-6],
 [687,265,318,685,736,27,-25,0],[733,253,292,709,747,28,-14,7],
 [777,240,272,725,757,32,-7,13],[799,237,269,725,757,35,-5,15]]
const legs=[
 [678,425,459,548,581,18,-43,-9],[704,392,480,525,613,44,-75,-12],
 [740,370,492,513,635,62,-94,-12],[777,357,497,507,647,68,-105,-9],
 [811,354,498,506,650,67,-104,-7],[857,356,497,508,648,64,-86,-2],
 [919,368,490,515,637,60,-59,5],[987,385,480,524,621,54,-42,10],
 [1029,390,475,529,614,52,-35,11],[1055,389,474,530,614,53,-34,12],
 [1090,383,465,538,620,44,-42,5],[1122,375,458,545,628,38,-56,-2],
 [1180,367,462,541,635,31,-75,-17],[1230,374,454,549,627,24,-71,-24],
 [1305,388,437,567,611,16,-53,-22],[1351,388,432,570,613,14,-45,-16],
 [1381,390,432,570,612,15,-47,-16]]
function stroke(nodes,pitch,emit){
 let px=nodes[0][0],pz=nodes[0][1],remain=0
 for(let i=1;i<nodes.length;i++){
   const a=nodes[Math.max(0,i-2)],b=nodes[i-1],c=nodes[i],d=nodes[Math.min(nodes.length-1,i+1)]
   for(let j=1;j<=9;j++){
     const t=j/9
     const sample=k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])))
     const x=sample(0),z=sample(1),len=Math.hypot(x-px,z-pz)
     if(len>0)while(remain<len){
       const f=remain/len
       emit(mix(px,x,f),mix(pz,z,f),(i-1+(j-1+f)/9)/(nodes.length-1))
       remain+=pitch
     }
     remain-=len;px=x;pz=z
   }
 }
}
export function paintBody(dot,pixels){
 const pitch=1.06
 const skin=[255,194,164],top=[29,65,58],pants=[36,56,64]
 function mark(x,y,z,front,kind,shade){
   const color=kind===0?skin:kind===1?top:pants
   let r=color[0]*shade,g=color[1]*shade,b=color[2]*shade
   const k=4*(Math.round(x)+1024*Math.round(y))
   const R=pixels[k],G=pixels[k+1],B=pixels[k+2]
   // Only the visible side acquires reference pigment. Keep rear strokes
   // independent of the front, especially at the neckline and inner thighs.
   const bg=fade((B-G-7)/6)*fade((B-R-20)/8)
   if(front>0){
     const skinWeight=fade((R-124)/56)
     const weight=front*(1-bg)*(kind===0?skinWeight:1)
     r=mix(r,R,weight);g=mix(g,G,weight);b=mix(b,B,weight)
   }
   if(kind===0){
     const shadow=.14*bell((y-304)/27)*fade((z+42)/47)
     g*=1-shadow;b*=1-shadow
   }
   dot(x,y,z,r,g,b,pitch)
 }
 for(let y=262;y<815;y+=pitch){
   const [cx,w,f,pec,l,blade,back]=interpolate(trunk,y)
   for(const sign of [-1,1]){
     const shoulder=bell((y-397)/43)
     const nodes=[[0,f],[.24*w,mix(f,pec,.42)],[.53*w,pec],[.84*w,mix(pec,l,.35+.14*shoulder)],
      [w,l],[.88*w,mix(l,blade,.69)],[.56*w,blade],[.24*w,mix(blade,back,.67)],[0,back]]
     stroke(nodes,pitch,(a,z,u)=>{
       const x=cx+sign*a,front=1-fade((u-.36)/.17)
       const neck=y<355||y<360+116*(1-a/98)*front+12*bell(a/65)*(1-front)
       const kind=neck?0:y<659-15*(a/w)**2?1:2
       const d=bell((y-756)/53)
       z+=d*(1-front)*(10*bell(a/16)-2*bell((a-55)/39))
       z+=front*bell((y-474)/42)*(5*bell((a-58)/27)-2*bell(a/15))
       const shade=.76+.27*bell((u-.78)/.18)+.12*bell((u-.58)/.06)-.1*d*bell(a/12)-.15*bell((y-314)/31)
       mark(x,y,z,front,kind,shade)
     })
   }
 }
 for(const table of [legs,arms]){
   const leg=table===legs
   for(let y=table[0][0];y<=table.at(-1)[0];y+=pitch){
     const [a,b,c,d,f,back,l]=interpolate(table,y)
     for(const [inner,outer] of [[b,a],[c,d]]){
       const w=outer-inner
       const nodes=[[0,l],[.09,mix(l,f,.61)],[.4,f],[.69,mix(f,l,.08)],[.92,mix(f,l,.48)],[1,l],
         [.91,mix(l,back,.62)],[.62,back],[.32,mix(l,back,.92)],[.09,mix(l,back,.61)],[0,l]]
       stroke(nodes.map(([u,z])=>[inner+w*u,z]),pitch,(x,z,u)=>{
         const s=(x-inner)/w,front=1-fade((u-.31)/.20)
         const kind=leg?2:y<481-30*s?1:0
         if(leg)z+=front*(4*bell((y-1045)/24)*bell((s-.5)/.23)+2*bell((y-1150)/99)*bell((s-.37)/.12))
         const shade=.75+.30*bell((u-.72)/.17)+.13*bell((u-.54)/.064)-.14*bell((y-(leg?1085:606))/25)
         mark(x,y,z,front,kind,shade)
       })
     }
   }
 }
}
