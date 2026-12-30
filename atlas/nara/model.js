import {atlas} from './tecido.js'
const steps=[]
import * as T from 'three'
import {mannequin,field} from '../bases/personagem.js'
import base from '../bases/dna/Ametista.json'
import dna from '../bases/dna/Nara.json'
const D=mannequin(base)
import {face,sheet} from './rosto.js'
export const group=new T.Group(), joints={},parts={},poses={}
group.name='Nara'
let seed=1257
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const {sin,cos,abs,max,min,PI}=Math,tau=2*PI,V=T.Vector3
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(a,b,t)=>a+(b-a)*t
function at(rows,x){let j=1;while(j<rows.length-1&&x>rows[j][0])j++;let a=rows[j-1],b=rows[j];return a.slice(1).map((v,k)=>mix(v,b[k+1],clamp((x-a[0])/(b[0]-a[0]))))}
const P=(x,y,z)=>new V(x,1774-y,z)
const map=(X,y,z)=>{
 const x=abs(X),s=Math.sign(X),arm=smooth((x-105)/64)*smooth((y-286)/110)*smooth((812-y)/97)
 let [w,h]=at(dna.tronco,y)
 const [ax,ay]=at(dna.bracos,x)
 return P(s*mix(w*x,x+ax,arm),mix(h,y+ay,arm),z*(y<230?1.035:1))
}
let bones=D.bones.map(({name,pos})=>{let b=new T.Bone();joints[name]=b;b.name=name;b.position.copy(map(...pos));return b})
for(let i=bones.length-1;i>=0;i--){const p=D.bones[i].parent;if(p>=0){bones[i].position.sub(bones[p].position);bones[p].add(bones[i])}else group.add(bones[i])}
group.updateMatrixWorld(true)
const rig=new T.Skeleton(bones),ids=Object.fromEntries(bones.map((b,i)=>[b.name,i]))
function layer(name){if(!parts[name]){let g=parts[name]=new T.Group();g.name=name;group.add(g)}return parts[name]}
function bind(g,m,l,name){
 let obj=new T.SkinnedMesh(g,m);obj.name=name;layer(l).add(obj);obj.bind(rig,new T.Matrix4());obj.frustumCulled=false;obj.normalizeSkinWeights();return obj
}
function attrs(g,idx,w){
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4))
}
const color=c=>new T.Color('#'+c)
function tex(c){let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function paint(){
 const c=document.createElement('canvas');c.width=c.height=1024
 let g=c.getContext('2d');g.fillStyle='#eeeeee';g.fillRect(0,0,1024,1024)
 for(let j=0;j<4600;j++){
  g.save();g.translate(rng()*1024,rng()*1024);g.rotate((rng()-.5)*1.2)
  const w=(.1+rng())*(j<750?60:16),h=rng()*100+7
  g.fillStyle=rng()<.5?'#392233':'#fff6d0';g.globalAlpha=.045+rng()*.13
  g.beginPath();g.moveTo(0,0);g.lineTo(w*.46,h*.3);g.lineTo(w*.26,h);g.lineTo(-w*.46,h*.46);g.fill()
  for(let i=0;i<5;i++)g.fillRect((rng()-.5)*w,0,rng()+.1,h*rng())
  g.restore()
 }
 let m=tex(c);m.wrapS=m.wrapT=T.RepeatWrapping;return m
}
const stroke=paint(),clothMat=new T.MeshStandardMaterial({map:stroke,side:T.DoubleSide,vertexColors:true,roughness:.93,flatShading:true})
const {p:src,index:faces,ids:skinIds,w:weights}=D
const loc=[],col=[],uv=[],front=[],body=[],uncovered=[],training=[]
const portrait=document.createElement('canvas');portrait.width=portrait.height=1024
let fm=tex(portrait)
export function expression(e,t=0){
 face(e,t);let g=portrait.getContext('2d')
 g.fillStyle='#af6041';g.fillRect(0,0,1024,1024)
 const glow=(x,y,r,c)=>{let a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,'#ad533500');g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r)}
 for(let s of [-1,1]){glow(512+s*260,555,170,'#b6462acc');glow(512+s*174,415,159,'#512416c9');glow(512+s*360,600,170,'#74291370')}
 glow(489,300,266,'#ffb47a88');glow(512,740,105,'#ffc18266')
 g.globalAlpha=.17;g.globalCompositeOperation='multiply';g.drawImage(stroke.image,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over'
 g.drawImage(sheet,0,235,1024,896)
 fm.needsUpdate=true
}
expression(0)
for(let k=0;k<src.length;k+=3){
 let x=src[k],y=src[k+1],z=src[k+2],p=map(x,y,z),a=abs(x)
 loc.push(...p.toArray());uv.push(.5+x/204.8,1-(y+47-59)/204.8)
 let f=false
 let shade=.995+.025*rng()-.06*smooth((y-193)/39)*smooth((324-y)/68)-.13*smooth((a-53)/25)*smooth((260-y)/30)-.12*Math.exp(-(((y-1160)/64)**2))
 col.push(...(f?color('ffffff'):color('af6041')).multiplyScalar(shade).toArray())
}
for(let i=0;i<faces.length;i+=3){
 let tri=Array.from(faces.slice(i,i+3)),[x,y,z]=[0,1,2].map(d=>tri.reduce((a,j)=>a+src[3*j+d]/3,0)),a=abs(x)
 if(y<235&&z>0){front.push(...tri);continue}
 let core=a<130&&y>360&&y<700||y>675&&y<870&&a<195
 let hidden=(a<126&&y>395&&y<840)||(y>1320)||(a>130&&a<177&&y>340&&y<390)
 if(!hidden)uncovered.push(...tri)
 if(core)training.push(...tri);else body.push(...tri)
}
const geom=new T.BufferGeometry()
geom.setAttribute('position',new T.Float32BufferAttribute(loc,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));attrs(geom,skinIds,weights)
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1}),headMat=new T.MeshStandardMaterial({vertexColors:false,map:fm,roughness:.97}),sport=new T.MeshStandardMaterial({color:0x301b25,roughness:1})
const actor=bind(geom,[headMat,mat,sport],'Corpo','Atlas · Nara')
export function dress(on){
 geom.setIndex(front.concat(on?uncovered:body,on?[]:training));geom.clearGroups();geom.addGroup(0,front.length,0);geom.addGroup(front.length,on?uncovered.length:body.length,1);if(!on)geom.addGroup(front.length+body.length,training.length,2)
 for(let l of ['Blusa','Manga longa','Manga curta','Shorts','Túnica','Botas','Equipamento'])if(parts[l])parts[l].visible=on
}
dress(false);geom.computeVertexNormals()
const batches={}
let part='Blusa',bone='Chest'
const torso=p=>{
 let y=1774-p.y
 for(let [a,b,h,w] of [['UpperChest','Chest',391,75],['Chest','Spine',478,67],['Spine','Waist',557,83],['Waist','Hips',650,90]]){
  if(y<h+w/2)return [a,b,smooth((y-h+w/2)/w)]
 }
 return 'Hips'
}
function surface(N,M,fn,c,shade=()=>1,weight=bone){
 const b=batches[part]??={p:[],c:[],i:[],uv:[],j:[],w:[]},base=b.p.length/3,off=rng(),off2=rng()
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const u=i/N,v=j/M,p=fn(u,v),k=base+j*(N+1)+i
  const col=color(typeof c==='function'?c(u,v,p):c).multiplyScalar(shade(u,v,p)*(.95+.1*rng()))
  b.p.push(p.x,p.y,p.z);b.c.push(col.r,col.g,col.b);b.uv.push(off+u*min(1,N/32),off2+v*min(1,M/24))
  let w=typeof weight==='function'?weight(p,u,v):weight
  if(typeof w==='string')w=[w,w,0]
  b.j.push(ids[w[0]],ids[w[1]],0,0);b.w.push(1-w[2],w[2],0,0)
  if(i&&j)b.i.push(k-N-2,k-1,k,k-N-2,k,k-N-1)
 }
}
function loft(rows,c,n=28,fold=0,shade=()=>1){
 surface(n,rows.length-1,(u,v)=>{
  let [y,x,z,w,d]=rows[Math.round(v*(rows.length-1))],a=tau*u
  const r=1+fold*(sin(7*a+v*2)+.4*sin(13*a-v*4))
  return P(x+w*sin(a)*r,y,z+d*cos(a)*r)
 },c,shade)
}
function path(points,r,c,n=7,m=0,light=()=>1){
 const curve=new T.CatmullRomCurve3(points),segs=m||max(2,points.length*2),frame=curve.computeFrenetFrames(segs,false)
 surface(n,segs,(u,v)=>{
  let k=Math.round(v*segs),radius=typeof r==='function'?r(v):r
  return curve.getPointAt(v).addScaledVector(frame.normals[k],radius*cos(tau*u)).addScaledVector(frame.binormals[k],radius*sin(tau*u))
 },c,light)
}
function line(points,r,c,n=6){path(points.map(q=>P(...q)),r,c,n)}
function oval(x,y,z,w,h,d,c,n=12,m=8){
 surface(n,m,(u,v)=>P(x+w*sin(PI*v)*sin(tau*u),y-h*cos(PI*v),z+d*sin(PI*v)*cos(tau*u)),c)
}
function ring(x,y,z,w,h,r,c){
 line(Array.from({length:17},(_,i)=>[x+w*cos(i*PI/8),y+h*sin(i*PI/8),z]),r,c)
}
function box(x,y,z,w,h,d,c,angle=0){
 const pos=(a,b,t)=>P(x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),z+t)
 for(let s of [-1,1]){
 surface(1,1,(u,v)=>pos((u-.5)*w,(v-.5)*h,s*d/2),c)
 surface(1,1,(u,v)=>pos((u-.5)*w,s*h/2,(v-.5)*d),c)
 surface(1,1,(u,v)=>pos(s*w/2,(v-.5)*h,(u-.5)*d),c)
 }
}
const gold='e9ac54',bronze='a7652f',glint='ffe197',ink='291619',leather='522e20',wine='962039',red='bd3045',dark='501226'
function jewel(x,y,z,r,c='008ab6'){
 oval(x,y,z,r,r*1.5,r*.64,c,5,2);oval(x-r*.22,y-r*.48,z+r*.38,r*.22,r*.45,r*.18,'92edff',4,2)
}
function buckle(x,y,z,r){
 box(x,y,z,r*1.25,r*1.25,7,bronze,PI/4)
 for(let s of [-1,1]){line([[x,y-r,z+6],[x+s*r,y,z+6],[x,y+r,z+6]],r*.095,s<0?glint:gold)}
 box(x,y,z+6,r*.78,r*.78,5,ink,PI/4);box(x,y,z+11,r*.54,r*.54,5,gold,PI/4)
}
bone=torso
const ribs=[[370,65,55,0],[397,115,78,-2],[430,143,96,0],[480,133,108,6],[523,132,116,8],[560,129,116,6],[592,117,107,2],[630,120,97,0],[648,123,102,0],[665,98,87,0],[700,103,91,2],[764,139,117,1],[835,162,124,-2],[910,178,130,-1],[1030,211,149,0]]
function chest(a,y,offset=0){
 let [w,d,cz]=at(ribs,y)
 let f=offset+(sin(9*a+y*.017)*3+sin(14*a-y*.008)*2+2*sin(23*a+y*.024))*(.42+smooth((y-525)/91))
 return P(sin(a)*(w+f),y,cz+cos(a)*(d+f))
}
function hem(a){return 642+12*sin(a*5)+16*cos(2*a)+5*sin(13*a)}
const collar=a=>398+max(0,1-abs(a)*1.05)*86
surface(72,25,(u,v)=>{let a=(u-.5)*tau;return chest(a,mix(collar(a),hem(a),v))},(u,v)=>v<.041?gold:v<.082?ink:v>.955?dark:wine,(u,v)=>.86+.19*sin(42*u+v*4)+.09*cos(97*u-v*3))
for(let s of [-1,1]){
 let top=[[0,487,126],[s*42,442,105],[s*78,396,66],[s*91,386,14],[s*96,396,-65],[s*55,415,-80],[0,420,-86]]
 line(top,14,'3c2023');line(top.map(([x,y,z])=>[x,y-5,z+6]),7,bronze)
 line(top.map(([x,y,z])=>[x,y-8,z+11]),2,glint)
 line([[0,425,100],[s*41,393,68],[s*40,360,15]],2,gold)
 for(let x of [38,61]){
  const p0=[[x,532],[x+8,548],[x-4,574],[x+4,582],[x-5,607]]
  path(p0.map(([x,y])=>chest(s*x/128,y,3)),1.9,'db8941')
 }
}
jewel(0,433,109,10)
for(let r of [1,.62,.25])line([[0,580+28*(1-r),117],[17*r,608,116],[0,608+27*r,111],[-17*r,608,116],[0,580+28*(1-r),117]],2,gold)
part='Túnica'
// Asymmetric split panels with a woven border and separate lining.
bone='Hips'
for(const [a,b,h,k,c] of [[-1.08,-.32,1070,807,'7c1429'],[-.44,.68,1030,920,wine],[.64,1.64,920,1013,'651426'],[1.54,5.24,1040,997,dark]]){
 const panel=(u,v,z=0)=>{
  let t=mix(a,b,u)-.19*v
  let y=mix(675,mix(h,k,u)+12*sin(PI*u),v)
  let out=chest(t,y,z+4+v*11)
  out.x-=28*v*v;return out
 }
 const drape=(p,u,v)=>['Hips',p.x>=0?'L_Thigh':'R_Thigh',smooth((1774-p.y-750)/250)*.61*smooth(abs(p.x)/68)]
 bone=drape
 surface(24,26,panel,(u,v)=>v>.95||u<.025?dark:c,(u,v)=>.86+.21*cos(13*u+v*3)+.09*sin(29*u))
 for(let u of [.045,.94])path(Array.from({length:10},(_,i)=>panel(u,i/9,4)),2.8,bronze)
 path(Array.from({length:11},(_,i)=>panel(i/10,.925,4)),3,gold)
 if(c===wine){
  path([[.17,.02],[.2,.46],[.34,.54],[.34,.68],[.46,.76],[.32,.88],[.18,.76],[.34,.68]].map(([u,v])=>panel(u,v,5)),3,'cf793b')
  for(let i=0;i<7;i++)path([panel(.24,.26+i*.038,5),panel(.29,.25+i*.038,5)],1.6,gold)
 }
}
bone='Hips'
function belt(y,w,d,h,c){
 loft([[y-h/2,0,0,w-5,d-5],[y-h/2,0,0,w,d],[y+h/2,0,0,w,d],[y+h/2,0,0,w-5,d-5]],c,48)
 for(let q of [-1,1])loft([[y+q*h*.39-1,0,0,w+1,d+1],[y+q*h*.39+1,0,0,w+1,d+1]],bronze,48)
}
bone=torso
loft([[580,0,0,104,98],[620,0,0,111,92],[658,0,0,103,94],[680,0,0,102,96],[723,0,0,112,101]],'521325',36,.018)
bone='Hips'
belt(674,112,104,39,leather)
function strap(points,w){
 const curve=new T.CatmullRomCurve3(points.map(q=>P(...q)))
 const pos=(u,v)=>{
  let d=curve.getTangent(v)
  return curve.getPoint(v).addScaledVector(new V(-d.y,d.x,0).normalize(),w*(u-.5))
 }
 surface(6,42,pos,u=>u<.1||u>.91?'301b19':'593527')
 for(let u of [.12,.88])path(Array.from({length:20},(_,i)=>pos(u,i/19)),1.2,bronze)
 for(let j=0;j<13;j++){let p=pos(.5,(j+.5)/13);oval(p.x,1774-p.y,p.z+1,2,2,2,gold,6,4)}
}
strap([[-108,653,33],[-60,683,113],[50,732,128],[145,773,77]],32)
buckle(-45,686,125,25)
ring(-57,746,144,9,10,2,gold)
line([[-45,703,134],[-57,736,144]],2,bronze);line([[-57,756,144],[-57,823,144],[-44,823,144]],3,gold)
for(let i of [801,812])box(-51,i,145,13,5,5,bronze)
line([[50,729,139],[44,793,145],[24,861,150]],7,leather);jewel(24,868,151,9)
bone=torso
strap([[-110,633,56],[-70,596,104],[-25,548,132],[46,480,122],[102,418,77],[128,399,2],[113,413,-68],[34,510,-117],[-85,612,-89],[-108,638,0]],36)
buckle(43,480,128,23);jewel(43,480,145,7)
// Local cross sections normal to the limbs
function sleeve(p,q,rows,c,fold=0){
 const axis=q.clone().sub(p),z=new V(0,0,1),a=axis.clone().cross(z).normalize(),b=a.clone().cross(axis).normalize()
 surface(32,rows.length-1,(u,v)=>{
  const [t,r,k=0]=rows[Math.round(v*(rows.length-1))],ang=tau*u,d=r*(1+fold*cos(7*ang+v))
  return p.clone().addScaledVector(axis,t).addScaledVector(a,sin(ang)*d).addScaledVector(b,cos(ang)*d).add(new V(0,-k*(1+sin(ang)*Math.sign(p.x)),0))
 },c,(u,v)=>.92+.12*cos(39*u+v))
}
for(const s of [-1,1]){
 const side=s>0?'L_':'R_',A=P(130*s,440,-5),B=P(233*s,627,2),C=P(371*s,790,53)
 const upper=side+'UpperArm',low=side+'Forearm',hand=side+'Hand'
 part=s<0?'Manga longa':'Manga curta'
 const opening=s<0?112:78
 const rows=[[-.21,13],[-.16,41],[-.09,56],[0,64],[.1,66],[.19,65],
  ...(s<0?[[.29,68],[.4,75,4],[.5,84,10],[.57,91,17],[.61,95,23],[.68,104,33],[.715,109,40],[.74,opening,44]]:
  [[.24,66],[.29,68],[.32,70],[.36,72],[.39,74],[.42,75],[.445,76],[.47,opening]])]
 // Turn only the narrow selvage inward. The cuff is a boundary loop.
 const [end,r,sag=0]=rows.at(-1)
 rows.push([end,r-3,sag],[end-.025,r-4,sag-1])
 bone=(p,u,v)=>['UpperChest',upper,smooth((rows[Math.round(v*(rows.length-1))][0]+.19)/.38)]
 sleeve(A,B,rows,(u,v)=>v>=14/15?dark:v>=13/15?gold:v>=11/15?leather:v>=10/15?bronze:wine,.047)
 bone=upper
 if(s<0)buckle(-230,581,103,21)
 part='Equipamento'
 if(s>0){
  // Fit both trims to the actual arm cross-section, including its taper.
  const axis=B.clone().sub(A),n=axis.clone().cross(new V(0,0,1)).normalize(),z=n.clone().cross(axis).normalize()
  const probe=new T.Mesh(geom,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster()
  for(const t of [.52,.63])surface(48,3,(u,v)=>{
   const h=t+.043*v,mid=A.clone().addScaledVector(axis,h).addScaledVector(n,9)
   const dir=n.clone().multiplyScalar(sin(tau*u)).addScaledVector(z,cos(tau*u))
   ray.set(mid,dir)
   const hit=ray.intersectObject(probe,false).find(h=>h.distance>15&&h.distance<55)
   return mid.addScaledVector(dir,(hit?.distance??39)+2.2)
  },leather)
  probe.material.dispose()
 }
 bone=(p,u,v)=>[low,side+'Twist',smooth((1774-p.y-650)/110)]
 sleeve(B,C,[[.22,38],[.24,46],[.32,43],[.67,34],[.94,27],[.96,24]],leather)
 for(let j=0;j<6;j++){
  let t=.26+j*.12,r=47-j*3.6
  sleeve(B,C,[[t,r],[t+.03,r+1],[t+.101,r-2]],j%2?'3e2320':'673a25')
 }
 for(let [t,r] of [[.22,48],[.87,30]])sleeve(B,C,[[t,r],[t+.045,r+1]],s<0?gold:bronze)
 if(s>0){buckle(318,703,77,21);jewel(318,701,90,7);for(let j=0;j<7;j++)oval(348+j*6,801-j*4,75,5,6,6,j%2?gold:'127da5',6,5)}
 part='Shorts';bone=side+'Thigh'
 loft([[822,s*78,0,80,116],[890,s*84,0,86,114],[947,s*87,2,82,112],[985,s*88,2,79,107],[995,s*88,2,80,106],[989,s*88,2,65,82]],(u,v)=>v>.72?'21151a':'3d2422',32,.012)
 for(let i=0;i<(s>0?2:1);i++){
 let y=1051+i*19
 surface(32,1,(u,v)=>P(s*86+70*sin(tau*u),y+v*10+sin(tau*u)*20*(i?-1:1),6+87*cos(tau*u)),ink)
 }
 part='Botas';bone=side+'Shin'
 const boot=[[1340,70,-10,57,68],[1388,71,-9,55,68],[1440,69,-8,53,65],[1490,65,-7,45,58],[1550,60,-6,39,52],[1598,59,-5,41,50],[1639,61,9,46,68],[1685,66,8,49,73],[1710,69,10,51,75]]
 loft(boot.map(([y,x,...a])=>[y,x*s,...a]),'48271c',24,.032)
 loft([[1363,69*s,-11,28,39],[1341,69*s,-11,57,79],[1350,69*s,-11,64,82],[1362,69*s,-11,62,80],[1434,69*s,-9,57,73],[1424,69*s,-9,49,65]],(u,v)=>v<.21?ink:v<.41?bronze:leather,26,.024)
 box(s*123,1412,28,33,82,50,leather,-s*.29)
 buckle(122*s,1430,59,19)
 for(let j=0;j<7;j++){
  let y=1435+j*21,[x,z,w,d]=at(boot,y)
  for(let dir of [-1,1]){
   line([[x*s-17*dir,y,z+d], [x*s,y+10,z+d+4], [x*s+17*dir,y+20,z+d-3]],3.1,'2c1713')
   oval(x*s-17*dir,y,z+d,3.5,3.5,3.5,bronze,6,4)
  }
 }
 bone=side+'Foot'
 loft([[1570,s*59,0,41,57],[1609,s*58,3,44,57],[1643,s*60,22,46,82],[1681,s*63,41,50,110],[1693,s*68,66,54,117],[1722,s*68,65,57,126],[1754,s*68,60,56,129]],'4a2b1f',28,.014)
 loft([[1744,s*68,59,59,131],[1751,s*68,59,60,132],[1768,s*68,59,59,132],[1771,s*68,59,.1,.1]],'211519',28)
 loft([[1739,s*68,61,59,130],[1743,s*68,61,59,130]],bronze,28)
 for(let [y,x,z,w,d] of [[1589,59,2,47,62],[1648,60,24,49,92],[1681,65,48,53,113]]){
 loft([[y-10,s*x,z,w,d],[y+11,s*x,z,w+1,d+5]],'321e19')
 buckle(s*x,y,z+d+6,y===1648?19:11)
 }
 part='Túnica'
}
part='Equipamento';bone='Hips'
box(176,843,20,142,202,106,'40241c',-.29)
for(let s of [-1,1]){
 line([[s*102,686,60],[s*119,736,68],[s*142,781,79]],4,bronze)
}

box(187,859,60,154,212,121,'46271d',-.32)
box(190,879,127,154,157,14,'6b3a23',-.29)
strap([[83,709,107],[124,804,145],[149,906,141],[183,980,141]],28)
buckle(144,857,156,22)
function book(x,y,z,w,h,c,t){
 box(x,y,z,w,h,47,'dbb981',t)
 for(let s of [-1,1])box(x,y,z+27*s,w+9,h+7,10,c,t)
 function local(a,b){return [x+cos(t)*a-sin(t)*b,y+sin(t)*a+cos(t)*b,z+35]}
 for(let s of [-1,1])for(let q of [-1,1]){
 let a=w*.5*s,b=h*.5*q
 line([local(a-s*19,b),local(a,b),local(a,b-q*21)],5,gold);line([local(a-s*19,b),local(a,b-q*21)],2,bronze)
 }
 line([local(-w*.37,-h*.46),local(-w*.37,h*.46)],2,bronze)
 buckle(x,y,z+36,16)
}
book(145,751,138,72,155,'203048',-.39)
book(223,806,146,79,174,'701d29',-.31)
line([[236,906,138],[287,975,154]],30,'b08150',14)
for(let i=0;i<3;i++)ring(288,969,181,24-7*i,24-7*i,3,'5f391f')
for(let x of [141,212]){
 line([[x,924,138],[x+5,994,140],[x+15,1036,141]],3,bronze)
 ring(x+15,1037,141,10,13,3,gold);jewel(x+15,1067,142,11)
}
bone='Head'
for(let s of [-1,1]){
 ring(s*82,266,11,9,14,2.3,gold)
 oval(s*82,251,9,4,4,5,glint)
}
part='Cachos'
const palette=['391b14','4c2318','52281d','331810','442119','421f17','603020']
// Scalp coordinates, polar angle measured from crown
const scalp=(a,b,d=0)=>P((89+d)*sin(a)*sin(b),168-(95+d)*cos(b),-10+(98+d)*cos(a)*sin(b))
const edge=a=>1.12+.63*(1-cos(a))+.035*sin(a*8)+.025*sin(a*13)
surface(72,24,(u,v)=>scalp(tau*u,v*edge(tau*u),4+sin(29*tau*u)*1.4),'2a130e',(_,v)=>.65+.24*v)
function lock(pts,r,c,thin=false){
 const cr=new T.CatmullRomCurve3(pts),m=thin?23:40,f=cr.computeFrenetFrames(m,false),phase=rng()*6
 surface(thin?4:9,m,(u,v)=>{
  const j=Math.round(v*m),a=tau*u+v*3+sin(8*v+phase)*.44
  const w=r*(.48+.52*smooth(v/.32))*(1-.998*smooth((v-.71)/.29))*(1+.13*sin(14*v+phase))
  return cr.getPointAt(v).addScaledVector(f.normals[j],w*cos(a)).addScaledVector(f.binormals[j],w*.66*sin(a))
 },(u,v)=>u<.12?'733923':u>.83?'27130e':c,(u,v)=>.54+.27*sin(15*v+phase)+.39*sin(PI*v)+.24*cos(8*u+phase))
}
// Each coil starts just beneath the scalp, slopes outward and drops in a spiral.
for(let row=0;row<6;row++){
 const count=18+row*3
 for(let j=0;j<count;j++){
  const a=1.66+(tau-3.32)*(j+rng()*.8)/count,sa=sin(a),ca=cos(a),q=(row+rng()*.9)/6
  const b=.14+q*(edge(a)-.18),root=scalp(a,b,-6)
  const radius=(134+37*sin(q*PI)+rng()*21)*(1-.21*ca*ca),y=68+q*197+16*sin(3*a)+rng()*28
  const twist=rng()*tau,rr=14+14*rng(),drop=49+42*rng(),turn=(1.23+rng()*.7)*tau
  const pts=[root,scalp(a,b,15),P(sa*radius*.72,y-27,ca*radius*.74-12)]
  for(let k=0;k<=19;k++){
   let v=k/19,h=twist+turn*v,w=rr*(.83+.17*sin(v*PI)),rad=radius+sin(h)*w*.6-23*v*v
   pts.push(P(sa*rad+ca*cos(h)*w,y+v*drop+sin(h)*w*.88,ca*rad-sa*cos(h)*w-14))
  }
  lock(pts,12+rng()*11,palette[(j+row)%7])
  if(j%3===0)lock(pts.map((p,i)=>p.clone().add(new V(sa*14,7*cos(i),ca*14).multiplyScalar(min(1,i/4)))),1.7,'602d19',true)
 }
}
// Part, forehead and temples
for(let s of [-1,1]){
 for(let j=0;j<22;j++){
  const t=j/21,a=s*(.05+.87*t),b=edge(a)-.06-rng()*.18
  const x=s*(130+25*t),y=95+88*t+s*7+18*rng(),z=52-85*t
  let pts=[scalp(a,b,-6),scalp(a,b,6),P(s*(23+t*63),89+t*61,81-31*t),P(s*(66+52*t),61+89*t+15*sin(j),75-28*t)]
  for(let k=0;k<=15;k++){
   let u=k/15,h=u*7.9+j*1.73
   pts.push(P(x+s*(35*u+21*cos(h)),y+97*u+21*sin(h),z+16*cos(h+.8)-63*u))
  }
  lock(pts,8+8*rng(),palette[j%7])
 }
 for(let j=0;j<12;j++){
  const t=j/11,z=53-120*t
  lock([scalp(s*.7,.57,-5),P(-12,71,z),P(s*31,43+12*sin(j),z+15),P(s*78,53,z-12),P(s*101,78,z),P(s*119,66,z+10),P(s*102,48,z+6),P(s*87,60,z)],10+9*rng(),palette[j%7])
 }
}
lock([P(-8,115,65),P(-23,122,85),P(-35,145,84),P(-29,160,87),P(-34,167,85)],3.3,'482017')
for(let s of [-1,1])lock([P(s*64,146,42),P(s*82,161,52),P(s*83,190,46),P(s*75,210,42),P(s*81,222,39)],4,'482017')
// Keep the roots in place and sweep the outer volume behind the cheek.
const hair=batches.Cachos.p
for(let i=0;i<hair.length;i+=3){
 const x=hair[i],y=1774-hair[i+1],z=hair[i+2],s=Math.sign(x)
 const outer=smooth((abs(x)-74)/40),q=outer*smooth((y-115)/79)
 hair[i]+=s*q*(9+6*sin(y*.051)+4*s)
 hair[i+2]-=q*(.16*max(0,z+44)+4)
 hair[i+1]+=outer*(s*9+6*sin(z*.055))
}
// Small perimeter ringlets break the broad silhouette.
for(const s of [-1,1])for(let j=0;j<20;j++){
 const t=j/20,a=s*(.68+.88*t),y=96+t*198+8*sin(j*11),x=116+69*sin(.45+2.52*t),z=38-68*t
 const pts=[scalp(a,edge(a)-.14,-5),P(s*(x-34),y-29,z-25)]
 for(let k=0;k<=18;k++){
  let v=k/18,h=j*3.82+v*8.8,r=14+8*sin(j*2.54)
  pts.push(P(s*(x+r*cos(h)-12*v),y+46*v+r*sin(h),z+14*sin(h+.81)))
 }
 lock(pts,5+6*rng(),palette[(j+2)%7])
 if(j%2===0)lock(pts.map((p,i)=>p.clone().add(new V(s*14,-6,4).multiplyScalar(min(1,i/4)))),1.6,'522519',true)
}
for(const [key,b] of Object.entries(batches)){
 let g=new T.BufferGeometry()
 for(let [name,a,n] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
 g.setIndex(b.i);attrs(g,b.j,b.w);g.computeVertexNormals()
 const garment=bind(g,clothMat,key,key)
 if(key==='Blusa'||key.startsWith('Manga'))steps.push(atlas(garment,key))
}
dress(true)
export function pose(id,t,dt=0){
 for(let b of bones)b.rotation.set(0,0,0)
 const walk=id===1,wave=id===2,a=sin(t*4),ease=sin(t*1.9)
 joints.Head.rotation.y=wave?-.15:.065*ease
 joints.Head.rotation.z=wave?.09:-.018*ease
 joints.Chest.rotation.x=.012*ease
 joints.Waist.rotation.y=walk?a*.09:0
 for(let s of [-1,1]){
 const b=n=>joints[(s>0?'L_':'R_')+n]
 b('UpperArm').rotation.z=s*(walk?-.105:wave&&s<0?.82:.012*ease)
 b('UpperArm').rotation.x=walk?-.34*s*a:0
 b('Forearm').rotation.z=wave&&s<0?-1.01:0
 b('Hand').rotation.z=wave&&s<0?.39*sin(7*t):0
 b('Thigh').rotation.x=walk?.26*s*a:0
 b('Shin').rotation.x=walk?.39*max(0,s*cos(4*t)):0
 b('Foot').rotation.x=walk?-.2*s*a:0
 }
 group.updateMatrixWorld(true)
 for(const step of steps)step(dt)
}

const patterns=[]
for(const [key,b] of Object.entries(batches))patterns.push([key,parts[key].children[0],Float32Array.from(b.p)])
const originHead=joints.Head.getWorldPosition(new V())
export function updateDNA(values){
 pose(0,0)
 const v=D.fit({...dna.ajustes,...values}),pos=geom.attributes.position
 for(let k=0;k<v.length;k+=3)map(v[k],v[k+1],v[k+2]).toArray(pos.array,k)
 pos.needsUpdate=true
 const was=parts.Blusa.visible
 dress(false);geom.computeVertexNormals();dress(was)
 bones.forEach((b,i)=>b.position.copy(map(...D.bones[i].pos)))
 for(let i=bones.length-1;i>=0;i--){let j=D.bones[i].parent;if(j>=0)bones[i].position.sub(bones[j].position)}
 group.updateMatrixWorld(true);rig.calculateInverses()
 const delta=joints.Head.getWorldPosition(new V()).sub(originHead)
 const warp=field(loc,pos.array)
 steps.length=0
 for(const [name,obj,pattern] of patterns){
  const g=obj.geometry,a=g.attributes.position
  for(let i=0;i<pattern.length;i+=3){
   if(name==='Cachos'||pattern[i+1]>1450)a.setXYZ(i/3,pattern[i]+delta.x,pattern[i+1]+delta.y,pattern[i+2]+delta.z)
   else warp(pattern,i,a.array)
  }
  a.needsUpdate=true;g.computeVertexNormals()
  if(name==='Blusa'||name.startsWith('Manga'))steps.push(atlas(obj,name))
 }
 group.userData={perfil:dna.perfil,ajustes:{...dna.ajustes,...values}}
 pose(0,0)
}
export const preset={...base,...dna.ajustes}
if(Object.keys(dna.ajustes).length)updateDNA({})
