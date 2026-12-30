import * as T from 'three'
const locks=[]
const lock=(tone,planes,rows,type='front')=>locks.push({tone,planes,rows,type})
// Nape, undercut and longer blades behind her right ear.
for(let j=-7;j<=7;j++){
 const a=j/7,w=1-a*a, q=Math.sin(j*13.92), c=Math.cos(j*14.2)
 const l=195+58*w+28*a+18*q+(j===5?47:0)
 lock(2+((j+7)%2),[2,4],[
 [-29+21*a,23,-18,12,10],[54*a-14,37,-56-24*w,24,16],
 [85*a-8,79,-29-75*w,27,21],[90*a,130,-31-83*w,24,20],
 [88*a+6*q,162,-33-76*w,21,19],[70*a+9*q,l-28,-27-45*w,15,11],[71*a+16*c,l,-12-52*w,.12,.12]],'crown')
}
for(let j=-4;j<=4;j++){
 const a=j/4,z=-119+63*a*a
 lock(3+(j+4)%2,[1,3],[
 [-31,29,-5,5,9],[-17+35*a,14,-52,22,14],[62*a+6,51,z+19,28,19],
 [92*a+10,98,z-10,25,17],[102*a+8,134,z-13,16,11],[108*a-9,174+17*Math.cos(j*12.97),z-3,.1,.1]],'crown')
}
// Left temple, cropped above the ear.
for(let j=0;j<5;j++){
 const z=61-j*27
 lock(3+j%2,[1,2],[
 [-42,47,z*.83,3,6],[-71,55-j*3,z*.88,16,15],[-85,85-j*4,z*.79,13,13],[-86-j*2,119-j*3,z*.64-10,8,9],[-78-j*4,152-j*6,z*.61-12,.1,.1]])
}
lock(4,[1,2],[[-42,55,89,2,2],[-57,62,84,14,10],[-70,83,69,14,10],[-78,111,48,7,5],[-69,144,46,.1,.1]])
lock(4,[2],[[-42,52,90,1,1],[-64,51,79,11,11],[-83,69,66,12,11],[-88,88,61,7,6],[-109,98,54,.1,.1]])
lock(5,[1],[[-45,57,87,1,1],[-68,48,69,7,8],[-85,55,36,6,5],[-108,72,16,.1,.1]])
lock(4,[1],[[-38,56,90,3,3],[-61,34,68,8,9],[-74,30,55,5,4],[-98,42,38,.1,.1]])
lock(5,[1],[[-43,58,90,4,4],[-61,48,91,5,4],[-80,56,82,.1,.1]])
lock(4,[1],[[-46,55,92,2,2],[-64,75,88,6,5],[-78,103,79,.1,.1]])
// Large locks combed out from an offset crown, under to outer.
for(let j=0;j<5;j++){
 let z=52-23*j
 lock(3+j%2,[2,3],[[-42,49,z,5,6],[-18,18,z,23,15],[41,26,z,37,25],[80,55,z-6,30,24],[95,104,z-12,19,16],[89,153+8*j,z-32,16,13],[116-j*3,207+j*7,z-24,.1,.1]])
}
lock(3,[1,3],[[61,74,16,11,10],[85,106,11,20,17],[89,153,8,22,16],[81,205,16,18,13],[73,249,25,11,8],[90,291,26,.1,.1]])
lock(4,[2,4],[[70,116,5,9,8],[94,174,-2,16,14],[95,212,6,14,9],[107,249,12,.1,.1]])
lock(3,[1],[[62,142,47,4,5],[76,182,41,10,10],[70,222,38,7,5],[59,244,41,.1,.1]])
lock(4,[2,3],[[-48,47,58,4,4],[-16,2,37,23,17],[39,-7,16,22,18],[83,19,0,17,11],[119,61,-7,8,6],[158,55,-23,.1,.1]])
lock(4,[1,2],[[-51,50,70,3,2],[-18,-3,47,12,10],[15,-15,39,8,5],[41,-22,21,.1,.1]])
lock(5,[1],[[-50,51,70,1,1],[-37,15,54,8,7],[3,-12,41,8,5],[27,-24,26,.1,.1]])
lock(4,[1],[[-41,39,60,1,1],[-2,5,40,12,12],[35,-4,24,8,6],[72,-17,7,.1,.1]])
lock(3,[2,3],[[-20,33,58,6,7],[36,34,40,26,19],[78,64,31,35,21],[109,101,12,23,14],[155,119,-5,10,9],[196,102,-10,.1,.1]])
lock(4,[1,3],[[-28,34,66,3,5],[26,22,62,22,15],[87,48,44,23,17],[128,94,31,11,9],[165,101,22,.1,.1]])
lock(5,[2],[[-35,38,78,3,3],[4,10,59,12,9],[46,3,53,9,6],[80,6,46,.1,.1]])
lock(3,[2,3],[[-32,53,88,8,8],[2,45,91,26,20],[71,68,64,41,28],[101,113,42,25,18],[137,132,21,6,6],[158,121,4,.1,.1]])
// Forelock, framing the raised brow and sweeping past the cheek.
lock(3,[2,4],[[-45,54,92,3,3],[-10,79,95,21,14],[41,110,88,25,19],[75,150,74,22,15],[107,190,53,10,8],[127,227,46,.1,.1]])
lock(4,[2,3],[[-47,52,87,3,4],[-7,44,93,28,22],[45,72,86,39,28],[86,121,73,33,21],[109,173,63,15,11],[140,205,58,7,5],[169,214,56,.1,.1]])
lock(5,[2],[[-44,53,99,3,3],[-20,69,113,17,10],[14,99,111,19,11],[54,132,97,11,7],[98,151,82,.1,.1]])
lock(4,[1,2],[[-46,54,97,2,3],[-32,86,107,7,5],[-10,111,108,6,4],[23,145,113,.1,.1]])
lock(5,[2,4],[[-43,53,101,1,2],[1,48,115,15,9],[45,76,106,16,11],[80,115,94,12,8],[107,165,85,6,4],[141,190,77,.1,.1]])
lock(4,[1,2],[[-41,49,91,3,3],[-17,24,86,18,14],[21,22,81,16,12],[62,41,80,7,6],[84,42,70,.1,.1]])
// Loose paint-thin flicks.
const hairlines=[
 [[-43,57,99],[-63,70,91],[-81,92,80],[-95,91,67]],
 [[-42,51,89],[-64,29,75],[-72,25,63],[-76,13,61]],
 [[-44,58,90],[-68,32,81],[-93,34,61],[-106,51,44]],
 [[-47,51,88],[-28,-2,59],[6,-25,44],[25,-31,36]],
 [[-44,49,89],[-8,6,81],[32,-13,63],[66,-9,47]],
 [[-47,51,102],[-34,88,113],[-20,108,118],[12,126,116]],
 [[-46,51,100],[-5,44,119],[46,65,113],[78,76,103]],
 [[74,121,92],[100,169,86],[133,203,79],[163,208,78]],
 [[86,182,46],[106,236,51],[108,270,48],[115,287,49]],
 [[-74,104,34],[-88,124,33],[-90,148,34],[-89,164,28]]
]
hairlines.forEach((p,j)=>lock(4+j%2,[1],p.map((v,i)=>v.concat(i===0||i===3?[.09,.09]:[1.7,1.12]))))
// Turn the left-side strokes over the temple and finish the nape in points.
lock(4,[1,3],[[-48,43,63,2,2],[-72,33,31,16,10],[-93,59,-3,21,12],[-100,94,-43,14,9],[-104,129,-70,.18,.1]],'temple')
lock(4,[1,2],[[-68,53,66,3,2],[-87,68,43,16,11],[-95,88,13,18,11],[-99,120,-15,9,8],[-102,130,-42,.12,.1]],'temple')
lock(3,[1,3],[[-86,105,-12,3,3],[-89,154,-42,16,9],[-76,185,-55,15,8],[-69,209,-52,10,4],[-71,239,-36,.1,.1]],'temple')
lock(3,[1,2],[[-55,147,-89,7,4],[-63,190,-78,15,8],[-53,218,-63,11,7],[-62,249,-50,.1,.1]],'temple')
if(locks.length>71)throw new Error('Atlas de cabelo sem espaço')
for(let L of locks){
 const a=L.rows,b=[a[0]]
 for(let i=1;i<a.length-1;i++){
  for(let j of [-1,1])b.push(a[i].map((v,k)=>.8*v+.2*a[i+j][k]))
 }
 b.push(a.at(-1));L.rows=b;L.planes=L.planes.map(j=>2*j-.5)
}
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const palette=['#1f0c12','#340f0e','#591807','#76210a','#912d0d','#ad360c','#ce4d16','#df7434','#f8ab61','#fff1c1']
// A painted panel for each lock. Flat shapes stay attached to the volume.
function panel(ctx,id,tone,hits,n){
 const u=id%8,v=id>>3
 ctx.save();ctx.translate(u*256,v*448);ctx.scale(2.56,4.48)
 ctx.beginPath();ctx.rect(0,0,100,100);ctx.clip()
 function swatch(c,pts,a=1){
  ctx.globalAlpha=a;ctx.fillStyle=palette[Math.max(0,Math.min(9,c))]
  ctx.beginPath();for(let j=0;j<pts.length;j+=2)ctx.lineTo(pts[j],pts[j+1]);ctx.closePath();ctx.fill()
 }
 const x=31+Math.sin(id*11)*8,r=tone
 swatch(r,[0,0,100,0,100,100,0,100])
 swatch(r+1,[1,0,45,0,x+13,37,x+28,56,29,100,6,100,9,54])
 swatch(r+2,[11,2,41,21,x,42,35,75,12,95,22,52],.52)
 swatch(r-1,[62,0,100,0,100,100,52,100,71,70,61,35])
 swatch(r+1,[81,0,96,0,89,45,76,56,82,30],.8)
 swatch(r-2,[0,0,6,0,4,76,13,100,0,100])
 swatch(r,[55,0,47,25,56,36,54,59,41,87,60,77,60,50,72,24])
 swatch(r+2,[72,62,88,44,84,74,69,89],.44)
 swatch(r-1,[14,100,52,77,48,90,97,68,89,100])
 let seed=139+id*4861;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let j=0;j<91;j++){
  let a=rand()*89,b=rand()*100,f=rand()*19+2
  swatch(rand()<.55?r-1:r+3,[a,b,a+1+rand()*10,b-1,a+f*.39,b+f*1.04],.08+rand()*.41)
 }
 for(const k of hits){
  const y=k*100/(n-1)+rand()*8-4,a=10+rand()*24,dy=Math.min(6,18/(n-1)),h=r<2?r+1:r+2
  const side=rand()>.45?1:-1
  ctx.save()
  if(side<0){ctx.translate(100,0);ctx.scale(-1,1)}
  swatch(h,[5,y-6*dy,50,y-2*dy,68,y+4*dy,41,y+dy,37,y+3*dy,24,y+dy],.39)
  swatch(h+1,[a-9,y-5*dy,a+13,y-1.6*dy,a+28,y+4.6*dy,a+5,y+.5*dy,a+2,y+dy],.72)
  swatch(h+1,[a+20,y-dy*4,a+37,y-1.4*dy,a+42,y+dy*1.6],.46)
  if(r>1){
   swatch(h+2,[a-6,y-4*dy,a+13,y-1.5*dy,a+20,y+2*dy,a+5,y-.9*dy],.68)
   swatch(r+1,[a+4,y+1.1*dy,a+22,y+2.5*dy,a+29,y+5*dy],.71)
   if(id%3===1)swatch(8,[a-4,y-3*dy,a+7,y-2*dy,a+10,y-.2*dy],.58)
  }
  ctx.restore()
 }

 ctx.restore()
}
export function hairstyle(U){
 const page=document.createElement('canvas');page.width=2048;page.height=4032
 let ctx=page.getContext('2d'),pos=[],uv=[],idx=[],side=[]
 function add(v,id,u,t,w){pos.push(v.x,-v.y,v.z);uv.push(((id%8)+.014+.972*u)/8,((id>>3)+.01+.98*t)/9);side.push(w)}
 function bridge(start,cols,rows){
 for(let j=1;j<rows;j++)for(let i=0;i<cols;i++){
 let a=start+j*cols+i,b=start+j*cols+(i+1)%cols;idx.push(a-cols,b-cols,a,a,b-cols,b)
 }}
 // Skull backing, with high front hairline and lower nape.
 const crown=[[12,12,17,-9],[30,55,73,-9],[62,78,95,-9],[90,86,103,-9],[108,91,104,-8],[148,94,100,-7],[189,71,72,-25],[215,52,39,-43],[237,35,17,-57]]
 const count=24
 for(let [j,[y,xr,zr,z]] of crown.entries())for(let i=0;i<count;i++){
  let a=i*2*Math.PI/count,c=Math.cos(a),s=Math.sin(a)
  let rise=Math.max(0,y-75)*Math.pow(Math.max(0,c),.48)
  add(vec(s*xr,y-rise,z+c*zr),71,Math.abs(s),j/8,0)
 }
 panel(ctx,71,2,[],9);bridge(0,count,crown.length)
 for(let k=1;k<count-1;k++){let q=(crown.length-1)*count;idx.push(0,k,k+1,q,q+k+1,q+k)}
 for(let [id,{tone,planes,rows,type}] of locks.entries()){
 panel(ctx,id,tone,planes,rows.length)
 const start=pos.length/3,points=rows.map(p=>vec(...p))
 const cross=[[-1,0,0],[-.67,.69,.16],[-.2,1,.38],[.5,.72,.71],[1,0,1],[.61,-.75,.78],[-.14,-.92,.52],[-.75,-.52,.17]]
 let N=rows.length
 for(let j=0;j<N;j++){
 const tangent=points[Math.min(j+1,N-1)].clone().sub(points[Math.max(0,j-1)]).normalize()
 const right=type==="temple"?tangent.clone().cross(vec(-1,0,0)).normalize():type==='crown'?vec(-1,0,0).addScaledVector(tangent,tangent.x).normalize():tangent.clone().cross(vec(0,0,type==='front'?1:-1)).normalize()
 const up=right.clone().cross(tangent).normalize()
 const [,,,width,height,twist]=rows[j]
 let twistAngle=(twist||0)+.138*Math.sin(j*.39+id*2)
 right.applyAxisAngle(tangent,twistAngle);up.applyAxisAngle(tangent,twistAngle)
 for(let [a,b,u] of cross)add(points[j].clone().addScaledVector(right,Math.max(.08,width)*a).addScaledVector(up,Math.max(.08,height)*b),id,u,j/(N-1),type==='front'?1:-1)
 }
 bridge(start,8,N)
 for(let j=1;j<7;j++){let q=start+(N-1)*8;idx.push(start,start+j,start+j+1,q,q+j+1,q+j)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('fall',new T.Float32BufferAttribute(side,1));g.setIndex(idx)
 const tex=new T.CanvasTexture(page);tex.flipY=false;tex.anisotropy=4
 tex.colorSpace=T.SRGBColorSpace
 g.computeVertexNormals()
 return new T.Mesh(g,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
}
