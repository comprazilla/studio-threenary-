import * as T from 'three'
import {paint} from './portrait.js'
import {hair} from './hair.js'
const faces=[
 ['Íris','#efae83',73,32,19,8.7,3,34,13,59,21,103,.745,.31,16],
 ['Selene','#e7bc9b',70,30,17.5,7,5,39,12,65,22,111,.68,.255,20],
 ['Dália','#935038',79,35,19,9,1,34,18,60,26,102,.79,.37,15],
 ['Raul','#cb845e',79,32,16,5.7,2,42,16,68,25,117,.835,.45,21],
 ['Ivo','#eaba93',74,31,16.8,6.7,1,40,14,65,23,114,.75,.36,25],
 ['Caio','#784433',83,34,17.4,6.1,3,37,20,63,28,108,.876,.46,16]]
export const cast=faces.map(([name,skin,w,eye,ew,eh,tilt,nose,nw,mouth,mw,chin,jaw,tip,depth],i)=>({name,skin,w,eye,ew,eh,tilt,nose,nw,mouth,mw,chin,jaw,tip,depth,i,blink:0,smile:0,gaze:0}))
const {sin,cos,abs,PI,exp,pow}=Math
const G=(x,w)=>exp(-((x/w)**2))
function surface(n,m,fn,material){
 let v=[],uv=[],colors=[],ix=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  let [x,y,z,u=0,t=0,k=1]=fn(i/n,j/m)
  v.push(x,y,z);uv.push(u,1-t);colors.push(k,k,k)
  let a=j*(n+1)+i
  if(i<n&&j<m)ix.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)
 }
 let g=new T.BufferGeometry()
 for(let [k,a,d] of [['position',v,3],['uv',uv,2],['color',colors,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,d))
 g.setIndex(ix);g.computeVertexNormals()
 let norm=g.attributes.normal
 for(let j=0;j<=m;j++){let a=j*(n+1),b=a+n,p=new T.Vector3().fromBufferAttribute(norm,a).add(new T.Vector3().fromBufferAttribute(norm,b)).normalize();norm.setXYZ(a,...p);norm.setXYZ(b,...p)}
 return new T.Mesh(g,material)
}
function rows(table,t){
 let j=1;while(j<table.length-1&&t>table[j][0])j++
 let a=table[j-1],b=table[j],c=table[Math.max(0,j-2)],d=table[Math.min(table.length-1,j+1)],l=b[0]-a[0],k=(t-a[0])/l
 return a.slice(1).map((v,i)=>{i++;return v+(b[i]-v)*k*k*(3-2*k)+k*(1-k)*l*((1-k)*(b[i]-c[i])/(b[0]-c[0])-k*(d[i]-a[i])/(d[0]-a[0]))})
}
function texture(p){
 let c=document.createElement('canvas');c.width=1200;c.height=1300
 let ctx=c.getContext('2d');ctx.setTransform(5,0,0,5,600,650)
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 function update(){
 ctx.save();ctx.fillStyle=p.skin;ctx.fillRect(-120,-130,240,260)
 function wash(x,y,a,b,col,op){ctx.save();ctx.translate(x,y);ctx.scale(a,b);let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00');ctx.globalAlpha=op;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
 for(let s of [-1,1]){
  wash(s*43,21,37,24,'#bc382a',.25);wash(s*32,-4,36,22,'#571d28',.32)
  wash(s*14,p.nose-9,9,21,'#833524',.24);wash(s*37,12,23,7,'#ffe1ab',.14)
 }
 wash(0,p.mouth+14,17,6,'#55171a',.34);wash(-2,p.nose-10,7,6,'#ffedbc',.32)
 let seed=22+p.i,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<2900;i++){
  let x=rand()*160-80,y=rand()*220-110,l=rand()*10+1
  ctx.save();ctx.translate(x,y);ctx.rotate((x*y>0?-1:1)*(.3+rand()*.9));ctx.fillStyle=rand()<.5?'#542330':'#ffe3bb';ctx.globalAlpha=(.015+rand()*.046)*G(x,67)
  ctx.beginPath();ctx.moveTo(-l,0);ctx.lineTo(l*.4,-rand()*2);ctx.lineTo(l,.3);ctx.lineTo(0,rand());ctx.fill();ctx.restore()
 }
 (p.pintar||paint)(ctx,p);ctx.restore();tex.needsUpdate=true
 }
 update();return {tex,update}
}
export function buildHead(p){
 let root=new T.Group(),{tex,update}=texture(p),{w,chin:C,nose:N,nw:R,mouth:B,eye:E,ew:W,eh:H,i}=p
 let male=i>=3
 let mat=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.95,side:T.DoubleSide})
 let body=new T.MeshStandardMaterial({color:p.skin,roughness:.92,vertexColors:true,side:T.DoubleSide})
 function add(name,mesh){mesh.name=name;root.add(mesh);return mesh}
 let form=p.form||[[-120,.001,-9,-9],[-117,.27,16,-32],[-108,.50,36,-56],[-91,.73,55,-78],[-70,.88,69,-93],[-45,.97,78,-101],[-20,1,81,-102],[0,.986,79,-98],[22,.964,78,-89],[43,.916,76,-73],[C*.66,p.jaw,79,-45],[C*.81,p.jaw*(i===3?.87:.78),75,-12],[C*.925,p.tip,(male?74:71),33],[C*.976,p.tip*.55,66,46],[C,.001,57,57]]
 let face=surface(224,171,(u,v)=>{
  let a=(u-.5)*2*PI,y=-120+v*(C+120),[r,f,b]=rows(form,y),ca=cos(a),x=w*r*sin(a),q=abs(x)
  let z=(f+b)/2+(f-b)/2*ca
  let front=Math.max(0,ca),d=q-E,h=y+p.tilt*d/W
  z+=front**2*(.0027*x*x*G(y-20,74)+6*G(q-42,19)*G(y-19,17)-10*G(d,W*1.38)*G(h,14)+5*G(d,W*.79)*G(h,H*1.14)+(male?7:4)*G(d,24)*G(h+16,8))
  let nose=p.depth*(.57*G(x,R*.57)*G(y-N*.32,25)+.86*G(x,R*.67)*G(y-N+8,11))+8*G(q-R*.68,R*.39)*G(y-N+4,5)-3*G(q-R*.48,3.6)*G(y-N+1,2.7)
  let lip=(male?4.2:5)*G(x,p.mw*.87)*(G(y-B+4,4.3)+1.2*G(y-B-4,4.7)-.52*G(y-B,1.6))
  z+=front**4*(nose+lip+3.5*G(x,25)*G(y-B+6,14)-1.1*G(y-B-14,6)*G(x,18)+1.6*G(x,18)*G(y-C+12,10))
  let X=ca>0?x:Math.sign(x)*(w*r+(-ca)*(118-w*r))
  let k=1-.16*G(y-N,4)*G(x,15)*front-.16*G(y-C+1,7)-.09*G(y-43,26)*G(q-52,16)
  return [x,-y,z,(120+X)/240,(130+y)/260,k]
 },mat)
 add('Rosto',face)
 let neck=male?45:36
 add('Pescoço',surface(96,48,(u,v)=>{
  let a=u*PI*2,t=Math.min(v*48,47)*132/47,[w,r,c]=rows([[0,neck+6,46,-14],[60,neck,41,-10],[100,neck+1,40,-10],[123,neck+11,49,-9],[145,74,54,-10],[154,102,57,-10]],t)
  let tendon=3*G(abs(sin(a))-.8+.004*t,.12)*cos(a)**2
  if(v===1)return [0,-156,c,0,0,.5];return [(w+tendon)*sin(a),-t-24,c+(r+tendon)*cos(a),0,0,.62+.29*v-.16*G(t-78,24)*Math.max(cos(a),0)]
 },body))
 for(let s of [-1,1])add('Orelha'+s,surface(92,64,(u,v)=>{
  let a=2*PI*u,t=(v-.5)*PI,r=cos(t),h=sin(t),q=r*sin(a),d=r*cos(a)
  let rad=Math.hypot(q,h-.06),bowl=G(q+.13,.44)*G(h+.09,.43)
  let edge=G(rad-.84,.105),fold=G(q-.39+.37*h*h,.14)*G(h,.65)
  let crest=G(h-.24+q*.43,.105)*G(q-.16,.39)
  let depth=d*7+Math.max(d,0)*(edge*8+fold*4+crest*4-bowl*7+G(q+.56,.17)*G(h+.19,.22)*5)
  let k=.89+Math.max(d,0)*(.32*edge+.16*fold-.48*bowl-.17*G(rad-.64,.13))
  return [s*(w-2+q*10+h*6+depth*.8),-12+h*(male?30:27),-3-q*14+depth*.59-4*h,0,0,k]
 },body))
 let locks=add('Cabelo',(p.mecha||hair)(p))
 root.scale.setScalar(.001)
 return {root,locks,update}
}
