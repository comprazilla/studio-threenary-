import {pele,tom} from './pele.js'
import {blank,cenaCobre,relevo} from './runtime/bases/cobre.js'
import {atlas} from './tecido.js'
const steps=[]
import * as T from 'three'
import {mannequin,field} from '../bases/personagem.js'
import base from '../bases/dna/Ametista.json'
import dna from './corpo.json'
const D=mannequin(base)
import {head,locks,express} from './modelo.js'
export const group=new T.Group(), joints={},parts={},poses={}
group.name='Ayla'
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
const anchor=joints.Head.getWorldPosition(new V())
head.position.copy(P(0,194,6).sub(anchor));head.scale.setScalar(1.07);joints.Head.add(head)
parts.Cachos=locks
export function expression(e,t=0){
 const q=e===7?cenaCobre(t).e:{...blank(),joy:+(e===1),wow:+(e===6),round:+(e===6),jaw:e===6?.8:0,bl:+(e===2||e===4),br:+(e===2||e===3)}
 if(e===5)q.angry=.92
 express(q)
}
expression(0)
for(let k=0;k<src.length;k+=3){
 let x=src[k],y=src[k+1],z=src[k+2],p=map(x,y,z),a=abs(x)
 if(y<232){
 const q=smooth((232-y)/15)
 p.x=mix(p.x,Math.sign(x)*min(abs(p.x),38),q)
 p.y+=q*62
 }
 loc.push(...p.toArray());uv.push(.5+(p.x+.045*p.z)/1024,1-(1774-p.y+.055*p.z)/1792)
 let f=false
 let shade=.995-.22*smooth((260-y)/34)+.025*rng()-.06*smooth((y-193)/39)*smooth((324-y)/68)-.13*smooth((a-53)/25)*smooth((260-y)/30)-.12*Math.exp(-(((y-1160)/64)**2))
 col.push(...tom(p.x,1774-p.y,p.z).multiplyScalar(shade).toArray())
}
for(let i=0;i<faces.length;i+=3){
 let tri=Array.from(faces.slice(i,i+3)),[x,y,z]=[0,1,2].map(d=>tri.reduce((a,j)=>a+src[3*j+d]/3,0)),a=abs(x)
 if(y<220)continue
 let core=a<134&&y>320&&y<563||y>560&&y<850&&a<195
 let hidden=a>105&&a<329&&y>315&&y<581||y>670&&a<195&&y<1340||(a<122&&y>374&&y<840)||(y>1320)||(a>55&&a<177&&y>268&&y<366)
 if(!hidden)uncovered.push(...tri)
 if(core)training.push(...tri);else body.push(...tri)
}
const geom=new T.BufferGeometry()
geom.setAttribute('position',new T.Float32BufferAttribute(loc,3));geom.setAttribute('color',new T.Float32BufferAttribute(col,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));attrs(geom,skinIds,weights)
const peleBase=pele()
const treino=document.createElement('canvas');treino.width=2048;treino.height=4096
const ctx=treino.getContext('2d')
ctx.setTransform(2,0,0,2,0,0)
for(let i=0;i<2048;i++){
 const y=1774-map(0,i,0).y
 ctx.drawImage(peleBase.image,0,y*2,2048,2,0,i,1024,1)
}
for(const [start,end,c] of [[347,539,'#445338'],[585,824,'#22262b']]){
 ctx.fillStyle=c;ctx.fillRect(0,start,1024,end-start)
 ctx.fillStyle='#171817';ctx.fillRect(0,start,1024,7);ctx.fillRect(0,end-6,1024,6)
}
const mat=new T.MeshStandardMaterial({map:peleBase,vertexColors:true,roughness:1}),headMat=mat,sport=new T.MeshStandardMaterial({map:tex(treino),side:T.DoubleSide,roughness:1})
const sportUV=geom.attributes.uv.clone()
for(let i=0;i<sportUV.count;i++)sportUV.setY(i,1-src[i*3+1]/2048)
geom.setAttribute('uv1',sportUV)
sport.map.channel=1
const actor=bind(geom,[headMat,mat,sport],'Corpo','Atlas · Ayla')
export function dress(on){
 if(parts.Arco)parts.Arco.visible=parts.Aljava.visible=on
 geom.setIndex(front.concat(on?uncovered:body,on?[]:training));geom.clearGroups();geom.addGroup(0,front.length,0);geom.addGroup(front.length,on?uncovered.length:body.length,1);if(!on)geom.addGroup(front.length+body.length,training.length,2)
 for(let l of ['Blusa','Manga longa','Manga curta','Calça','Túnica','Botas','Equipamento'])if(parts[l])parts[l].visible=on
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
const gold='caa15a',bronze='927143',glint='ffe197',ink='1b1b17',leather='513824',wine='416632',red='bd3045',dark='1e3722'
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
const collar=a=>348+max(0,1-abs(a)*.91)*50
surface(72,25,(u,v)=>{let a=(u-.5)*tau;return chest(a,mix(collar(a),hem(a),v))},(u,v)=>v<.05||v>.955?dark:wine,(u,v)=>.91+.14*sin(42*u+v*4)+.08*cos(97*u-v*3))
part='Equipamento'
bone='UpperChest'
loft([[343,0,-6,62,62],[373,0,0,118,72],[403,0,0,142,82],[433,0,0,131,86]],'264227',60,.019)
loft([[312,0,-6,52,53],[322,0,-6,53,54],[336,0,-6,58,60],[380,0,-4,79,74],[410,0,-4,108,85]],'212223',44)
surface(68,10,(u,v)=>{
 let a=.13+u*(tau-.26),r=65+26*v+7*cos(PI*v),t=max(0,cos(a))
 return P(r*sin(a),298+80*v+21*t**5-8*sin(a),r*cos(a)-5)
},(u,v)=>v<.06||u<.022||u>.978?'a59763':u<.5?'34542b':'223d21')
bone=torso
// Diagonal leather-edged breast panel, fitted to the ribs
function bib(u,v,off=0){
 let a=mix(-1.08+.84*v,.82-.47*v,u)
 return chest(a,mix(472-95*u,526+65*u,v),off+9)
}
surface(38,29,bib,(u,v)=>u<.032||u>.97||v<.04||v>.966?'25311b':v>.70?'324829':'527534',(u,v)=>.84+.19*cos(18*u+8*v))
for(let u of [.03,.969])path(Array.from({length:14},(_,i)=>bib(u,i/13,3)),1.2,bronze)
path(Array.from({length:19},(_,i)=>bib(i/18,.05,3)),1.4,'8d8a57')
function leaf(x,y,z,dx,dy,w){
 surface(2,6,(u,v)=>P(x+dx*v+(u-.5)*w*sin(PI*v),y+dy*v+(u-.5)*w*dx/40*sin(PI*v),z+sin(u*PI)*3+v*3),u=>u<.55?gold:glint)
}
leaf(51,497,132,-2,-47,12);leaf(51,501,133,-18,-26,9);leaf(51,496,132,17,-27,10)
part='Túnica'
// Asymmetric split panels with a woven border and separate lining.
bone='Hips'
for(const [a,b,h,k,c] of [[-1.36,.17,895,841,'324d29'],[-.07,1.28,931,833,wine],[1.20,4.99,1022,1042,'2f4826']]){
 const panel=(u,v,z=0)=>{
  let t=mix(a,b,u)+.06*v
  let y=mix(675,mix(h,k,u)+12*sin(PI*u)+max(0,-cos(t))*68,v)
  let out=chest(t,y,z+13+v*15+28*smooth((y-694)/108)*(1-smooth((y-907)/117)))
  out.x+=0;return out
 }
 const drape=(p,u,v)=>['Hips',p.x>=0?'L_Thigh':'R_Thigh',smooth((1774-p.y-750)/250)*.61*smooth(abs(p.x)/68)]
 bone=drape
 surface(24,26,panel,(u,v)=>v>.95||u<.025?dark:c,(u,v)=>.86+.21*cos(13*u+v*3)+.09*sin(29*u))
 for(let u of [.045,.94])path(Array.from({length:10},(_,i)=>panel(u,i/9,4)),2.8,bronze)
 path(Array.from({length:11},(_,i)=>panel(i/10,.925,4)),1.5,bronze)
}
bone='Hips'
function belt(y,w,d,h,c){
 loft([[y-h/2,0,0,w-5,d-5],[y-h/2,0,0,w,d],[y+h/2,0,0,w,d],[y+h/2,0,0,w-5,d-5]],c,48)
 for(let q of [-1,1])loft([[y+q*h*.39-1,0,0,w+1,d+1],[y+q*h*.39+1,0,0,w+1,d+1]],bronze,48)
}
bone=torso
loft([[580,0,0,104,98],[620,0,0,111,92],[658,0,0,103,94],[680,0,0,102,96],[723,0,0,112,101]],'252620',36,.018)
bone='Hips'
belt(674,125,116,43,leather)
function strap(points,w){
 const curve=new T.CatmullRomCurve3(points.map(q=>P(...q)))
 const pos=(u,v)=>{
  let d=curve.getTangent(v)
  return curve.getPoint(v).addScaledVector(new V(-d.y,d.x,0).normalize(),w*(u-.5))
 }
 surface(6,42,pos,u=>u<.1||u>.91?'301b19':'49392a')
 for(let u of [.12,.88])path(Array.from({length:20},(_,i)=>pos(u,i/19)),1.2,bronze)
 for(let j=0;j<13;j++){let p=pos(.5,(j+.5)/13);oval(p.x,1774-p.y,p.z+1,2,2,2,gold,6,4)}
}
strap([[-137,772,68],[-66,735,140],[20,700,136],[102,665,69]],26)
box(-11,676,123,76,47,10,'33261d')
for(let s of [-1,1])line([[-45,676,134],[-34,676+s*20,135],[26,676+s*20,135],[13,676,135]],4.3,gold)
ring(-87,756,131,13,15,3,gold)
box(135,758,127,105,124,69,'39271e',-.12)
box(137,760,158,92,106,12,'48311f',-.12)
for(let s of [-1,1])line([[133+48*s,701,168],[138+46*s,804,168],[142+34*s,811,168]],1.8,'946735')
box(134,760,166,92,100,16,'714e30',-.12)
box(130,722,179,101,57,16,'563a24',-.12)
line([[80,736,189],[97,753,189],[158,746,189],[179,733,143]],2,bronze)
for(let y of [754,801])leaf(135,y,190,3,-24,14)
bone=torso
strap([[-109,394,-49],[-105,357,18],[-99,367,64],[-96,398,90],[-73,459,113],[-49,530,133],[8,600,122],[67,642,94]],32)
strap([[65,399,93],[95,369,34],[114,376,-37],[72,403,-88],[-71,531,-129],[-109,599,-57]],41)
ring(-78,443,117,14,12,3,gold)
oval(74,391,96,5,6,5,gold)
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
 const rows=[[-.26,15],[-.18,47],[-.08,59],[0,63],[.16,59],[.29,56],[.39,51],[.47,53],[.52,50],[.63,48],[.72,45],[.77,50],[.82,46],[.92,45],[1,43],[1,36]]
 bone=(p,u,v)=>['UpperChest',upper,smooth((rows[Math.round(v*(rows.length-1))][0]+.19)/.38)]
 sleeve(A,B,rows,(u,v)=>v>.9?dark:v>.7?'2d4821':'3b572b',.055)
 part='Equipamento'
 bone=upper
 sleeve(A,B,[[-.28,28],[-.17,63],[-.09,74],[.01,81],[.19,84],[.21,86],[.22,81]],(u,v)=>v>.83?'172518':v>.74?'888352':'3d592b',.02)
 for(let k=0;k<2;k++)line([[s*(168+9*k),477+18*k,57],[s*(190+9*k),496+18*k,53],[s*(199+9*k),498+18*k,48]],2.7,gold)
 oval(143*s,449,77,5,6,4,gold)
 line([[91*s,404,66],[117*s,438,80],[144*s,458,78],[184*s,433,66]],1.9,'908353')
 line([[170*s,488,52],[169*s,514,54],[204*s,537,50],[201*s,507,52]],2,'28331a')
 line([[170*s,488,53],[198*s,506,53]],1.4,bronze)
 bone=(p,u,v)=>[low,side+'Twist',smooth((1774-p.y-650)/110)]
 sleeve(B,C,[[-.15,35],[-.04,45],[.1,46],[.19,43],[.25,47],[.39,43],[.5,42],[.71,36],[.86,30],[.98,31],[.99,24]],(u,v)=>v<.25?'473122':v<.45||v>.87?leather:dark,.025)
 for(let [t,r] of [[.20,48],[.87,32]])sleeve(B,C,[[t,r],[t+.062,r+1],[t+.08,r-1]],leather)
 buckle(259*s,663,63,13)
 part='Botas';bone=side+'Shin'
 const boot=[[1340,70,-10,57,68],[1388,71,-9,55,68],[1440,69,-8,53,65],[1490,65,-7,45,58],[1550,60,-6,39,52],[1598,59,-5,41,50],[1639,61,9,46,68],[1685,66,8,49,73],[1710,69,10,51,75]]
 loft(boot.map(([y,x,...a])=>[y,x*s,...a]),'38281c',24,.032)
 loft([[1363,69*s,-11,28,39],[1341,69*s,-11,57,79],[1350,69*s,-11,64,82],[1362,69*s,-11,62,80],[1434,69*s,-9,57,73],[1424,69*s,-9,49,65]],(u,v)=>v<.21?ink:v<.41?bronze:leather,26,.024)
 surface(16,15,(u,v)=>{
 let y=1360+217*v,[x,z,w,d]=at(boot,y),a=(u-.5)*1.28
 return P(s*(x+sin(a)*w),y,z+cos(a)*(d+14))
 },(u,v)=>u<.09||u>.91?leather:'345329')
 const lace=(y,u)=>{
  const [x,z,w,d]=at(boot,y),a=u*.32
  return [s*(x+w*sin(a)),y,z+(d+16)*cos(a)]
 }
 for(let j=0;j<7;j++){
  let y=1435+j*20
  for(let dir of [-1,1]){
   line([lace(y,dir),lace(y+10,0),lace(y+20,-dir)],2.3,'231918')
   oval(...lace(y,dir),3.5,3.5,3.5,bronze,7,6)
  }
 }
 bone=side+'Foot'
 loft([[1570,s*64,0,41,57],[1609,s*64,3,44,57],[1643,s*66,22,46,82],[1681,s*70,41,50,110],[1693,s*76,66,54,117],[1722,s*76,65,57,126],[1754,s*76,60,56,129]],'493428',28,.014)
 loft([[1744,s*76,59,59,131],[1751,s*76,59,60,132],[1768,s*76,59,59,132],[1771,s*76,59,.1,.1]],'211519',28)
 loft([[1739,s*76,61,59,130],[1743,s*76,61,59,130]],bronze,28)
 for(let [y,x,z,w,d] of [[1589,64,2,47,62],[1648,66,24,49,92],[1681,71,48,53,113]]){
 loft([[y-10,s*x,z,w,d],[y+11,s*x,z,w+1,d+5]],'321e19')
 buckle(s*x,y,z+d+6,y===1648?19:11)
 }
 part='Túnica'
}
part='Calça'
for(const s of [-1,1]){
 const side=s>0?'L_':'R_'
 bone=p=>[side+'Thigh',side+'Shin',smooth((1774-p.y-1180)/130)]
 loft([[799,75,0,75,98],[861,84,0,82,110],[945,89,0,83,106],[1010,88,2,81,108],[1105,84,0,72,99],[1150,83,0,69,90],[1204,81,0,64,82],[1222,77,0,68,84],[1240,77,0,62,78],[1264,75,0,68,85],[1300,72,0,56,73],[1350,71,-8,57,71],[1400,70,-9,48,60]].map(([y,x,...a])=>[y,x*s,...a]),'47392f',36,.035,(u,v)=>.93+.13*sin(u*34+v*6))
 surface(18,14,(u,v)=>{
 let b=sin(PI*u),w=56-19*v
 return P(s*78+(u-.5)*w*2,1167+v*136+32*(1-b)*(1-2*v),59+37*b+7*sin(v*PI))
 },(u,v)=>u<.06||u>.94||v<.075||v>.92?'252c1e':u<.5?'315029':'526c32',(u,v)=>.83+.22*cos(u*7+v*3))
}
bone='Hips'
loft([[683,0,0,95,85],[761,0,0,125,99],[818,0,0,158,114],[871,0,0,158,110],[895,0,0,119,91],[907,0,0,1,1]],'302f28',40,.023)
part='Arco';bone='UpperChest'
const arc=[[ -472,220,128],[-467,298,142],[-513,470,148],[-538,604,133],[-476,756,93],[-446,835,78],[-432,970,108],[-431,1110,132],[-366,1260,147],[-324,1380,125]]
path(arc.map(q=>P(...q)),v=>5+12*sin(PI*v),'493721',9,60)
line([arc[0],[-332,801,137],arc.at(-1)],1.4,'b89861')
for(let t=0;t<12;t++)oval(-467+t*2.55,780+t*7,88-t,19,6,19,t%4?ink:bronze)
for(let t of [.07,.10,.27,.31,.63,.65,.83,.86,.94]){
 const p=new T.CatmullRomCurve3(arc.map(q=>P(...q))).getPointAt(t)
 oval(p.x,1774-p.y,p.z,8+12*sin(PI*t),7,8+11*sin(PI*t),t===.1||t===.65?gold:wine)
}
for(let i=0;i<batches.Arco.p.length;i+=3){
 const a=batches.Arco.p,y=1774-a[i+1]
 a[i]=-(a[i]+446)*.85+259-(y-220)*.425
 a[i+1]+=85
 a[i+2]=-247+(a[i+2]-90)*.24
}
part='Aljava';bone='UpperChest'
line([[-130,775,-165],[117,372,-177]],54,'304526',16)
line([[-78,712,-217],[99,427,-229]],5,'695333')
for(let t of [.2,.33,.65,.78])line([[-130+247*t,775-403*t,-165-t*12],[-126+247*t,769-403*t,-165-t*12]],55.5,bronze,16)
for(let t of [0,.13,.78,.94])line([[-130+247*t,775-403*t,-165-t*12],[-122+247*t,762-403*t,-165-t*12]],58,t===.94?bronze:leather,16)
for(let i=0;i<5;i++){
 let x=140+i*17,y=215+11*i
 line([[80+i*10,409,-159],[x,y,-160]],3.6,bronze)
 for(let s of [-1,1])surface(2,4,(u,v)=>P(x-v*26+s*u*11,y+v*68+u*14,-160),'484926')
}
for(let key of ['Arco','Aljava']){
 const gear=batches[key]
 for(let i=0;i<gear.p.length;i+=3)gear.p[i]*=-1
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
 for(let k=0;k<v.length;k+=3)if(src[k+1]>=232)map(v[k],v[k+1],v[k+2]).toArray(pos.array,k)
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
