import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {peruca} from './peruca.js'
const {sin,cos,PI,abs,max,min,sqrt,exp,pow}=Math
const V=(...p)=>new T.Vector3(...p), C=c=>new T.Color(c), mix=(a,b,t)=>a+(b-a)*t
const scene=new T.Scene,cam=new T.OrthographicCamera(-400,400,400,-400,1,4000),r=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setPixelRatio(min(devicePixelRatio,2));cam.position.set(0,-80,1200)
const orbit=new OrbitControls(cam,r.domElement);orbit.target.y=-80;orbit.update()
const root=new T.Group,head=new T.Bone,neck=new T.Bone
root.name='Elin';scene.add(root);root.add(neck);neck.add(head);head.name='Cabeça';neck.name='Pescoço'
const attr=(v,n=3)=>new T.Float32BufferAttribute(v,n)
function mesh(p,i,m,parent=head,col,uv){
 let g=new T.BufferGeometry;g.setAttribute('position',attr(p));g.setIndex(i);g.computeVertexNormals()
 if(col)g.setAttribute('color',attr(col))
 if(uv)g.setAttribute('uv',attr(uv,2))
 let a=parent===root?new T.SkinnedMesh(g,m):new T.Mesh(g,m);parent.add(a);return a
}
const basic=o=>new T.MeshBasicMaterial({side:T.DoubleSide,...o})
function grid(w,h,fn,m,parent=head){
 let p=[],i=[],u=[]
 for(let b=0;b<=h;b++)for(let a=0;a<=w;a++){
 let j=p.length/3;p.push(...fn(a/w,b/h));u.push(a/w,1-b/h)
 if(a*b)i.push(j-w-2,j-1,j,j-w-2,j,j-w-1)}
 return mesh(p,i,m,parent,null,u)
}
import {cortes,centro,sup,inf} from './pontos.js'
function spline(a,x,k=1){
 let i=1
 while(i<a.length-1&&x>a[i][0])i++
 let [l,b,c,d]=[-2,-1,0,1].map(j=>a[max(0,min(a.length-1,i+j))])
 let t=min(1,max(0,(x-b[0])/(c[0]-b[0])))
 return mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*(c[0]-b[0])*((1-t)*(c[k]-l[k])/(c[0]-l[0])-t*(d[k]-b[k])/(d[0]-b[0]))
}
let G=(x,w)=>exp(-((x/w)**2)),S=T.MathUtils.smoothstep
function face(x,y){
 x=abs(x)
 let W=max(1,spline(cortes,y)),Z=spline(cortes,y,2),B=spline(cortes,y,3)
 let u=x/W,R=(Z-B)/2
 let z=Z-R*(1-max(0,1-u*u)**mix(.5,.326,S(y,280,440)))
 let nose=spline(centro,y)-Z
 z+=nose*G(x,y<635?17+8*G(y-606,22):39)*S(y,476,500)
 z+=24*G(x-24,11)*G(y-612,13)-5*G(x-18,6)*G(y-621,4)
 z+=8*G(x-97,55)*G(y-551,25)+8*G(x-86,62)*G(y-447,19)
 let socket=G(y-498,37)*S(x,18,70)*(1-S(x,140,186))
 z=mix(z,229-.275*(x-98),socket)
 return z
}
function canvas(w,h,fn){
 let c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'))
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
function wash(b,x,y,w,h,c){
 b.save();b.translate(x,y);b.scale(w,h)
 let g=b.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00')
 b.fillStyle=g;b.fillRect(-1,-1,2,2);b.restore()
}
const complexion=canvas(1024,1792,b=>{
 b.scale(2,2);b.translate(256,-130);b.fillStyle='#ffcfad';b.fillRect(-256,130,512,896)
 wash(b,0,382,219,295,'#fff4d6a0')
 for(let s of [-1,1]){
 b.save();b.scale(s,1)
 wash(b,125,555,81,48,'#f5836766')
 wash(b,100,491,97,56,'#9c3d22b5')
 wash(b,100,501,72,40,'#742d1ee0')
 wash(b,41,503,25,69,'#a34e3059')
 wash(b,26,607,23,54,'#b458394d')
 wash(b,16,623,23,13,'#973d23e8')
 b.fillStyle='#80321d';b.beginPath();b.moveTo(10,626);b.quadraticCurveTo(17,611,26,624);b.quadraticCurveTo(17,621,10,626);b.fill()
 wash(b,58,679,11,8,'#994827b0')
 b.fillStyle='#874827';b.beginPath();b.moveTo(40,461);b.bezierCurveTo(53,435,98,430,125,431);b.quadraticCurveTo(151,431,171,451);b.bezierCurveTo(133,426,77,451,40,461);b.fill()
 for(let i=0;i<91;i++){
 let t=i/90,x=41+125*t,y=457-19*sin(t*2.83)-5*t
 b.beginPath();b.moveTo(x,y+3*sin(i*16));b.quadraticCurveTo(x+3,y-9+10*t,x+12,y-15+23*t)
 b.strokeStyle=i%3?'#6d341f73':'#cc814c9a';b.lineWidth=.9;b.stroke()
 }
 b.restore()
 }
 wash(b,0,625,42,22,'#b65338a2');wash(b,0,600,17,32,'#fff3ddcc');wash(b,0,531,14,66,'#fff1d987')
 wash(b,0,705,50,24,'#ab4f3080');wash(b,0,744,68,37,'#fff0d8b0')
 let g=b.createLinearGradient(0,659,0,710)
 for(let [p,c] of [[0,'#f29773'],[.35,'#d45e42'],[.43,'#ad442f'],[.55,'#fb866a'],[.73,'#ff9e7e'],[1,'#ee8966']])g.addColorStop(p,c)
 b.fillStyle=g;b.beginPath();b.moveTo(-59,678);b.bezierCurveTo(-29,678,-26,650,0,665);b.bezierCurveTo(25,651,32,678,59,678);b.bezierCurveTo(33,685,40,710,0,709);b.bezierCurveTo(-39,710,-35,684,-59,678);b.fill()
 b.strokeStyle='#7b2a1f';b.lineWidth=2;b.beginPath();b.moveTo(-58,678);b.bezierCurveTo(-40,684,-24,672,0,681);b.bezierCurveTo(21,673,40,684,58,678);b.stroke()
 wash(b,0,691,26,6,'#ffe9cbad')
})
const P=[],F=[],col=[],uv=[],skinW=[],bones=[],N=256,A=10,B=35
const eyeX=k=>49+105*(k-A)/(B-A)
function pt(i,j){
 let t=i*2*PI/N,f=cos(t),v=sin(t),k=abs(i)
 let x0=eyeX(max(A,min(B,k))),q=min(1,max(0,(j-24)/15),max(0,(69-j)/15))
 let y=j<39?mix(155,476,j/39):j<=54?mix(476,525,(j-39)/15):mix(525,642,(j-54)/34)
 let side=k<A?k/A:k>B?max(0,(64-k)/(64-B)):1
 let eye=mix(spline(sup,x0),spline(inf,x0),min(1,max(0,(j-39)/15)))
 y=mix(y,eye,q*side)
 let w=spline(cortes,y),z0=spline(cortes,y,2),z1=spline(cortes,y,3)
 let x=w*v+Math.sign(i)*side*q*(x0-w*sin(2*PI*max(A,min(B,k))/N))
 let z=f>0?face(x,y):mix(z0,z1,(1-f)/2)
 if(j>88){
 let a=max(0,f),u=min(1,(j-88)/22)
 let jawY=706+79*a**2.15-39*max(0,-f),jawZ=65+150*a-165*max(0,-f),jawX=124*v
 y=mix(642,jawY,u);x=mix(x,jawX,u**1.12)
 z=mix(z,jawZ,u)
 let profile=spline(centro,y)
 z+=(profile-mix(spline(centro,642),215,(y-642)/143))*G(x,47)*S(f,0,.6)
 if(j>110){
 let h=(j-110)/28,neckT=S(h,0,.345),flare=S(h,.45,1)
 y=mix(jawY,947+71*a,h)-a**3*spline([[0,0],[.06,20],[.15,51],[.23,69],[.30,72],[.42,58],[.65,24],[1,0]],h)
 x=mix(jawX,(115+184*flare**2)*v,neckT)
 z=mix(jawZ,-30-40*h+(111+63*flare)*f,neckT)
 }}
 return [x,y,z]
}
for(let j=0;j<=138;j++)for(let i=-128;i<128;i++){
 const k=P.length,[x,y,z]=pt(i,j)
 P.push([x,y,z])
 const next=i===127?k-255:k+1
 if(j&&!(j>39&&j<=54&&abs(i+.5)>A&&abs(i+.5)<B))F.push([k-N,k,next],[k-N,next,next-N])
 let back=1-S(z,22,128),shade=S(abs(x),102,222)
 let c=C('#fff5ec').lerp(C('#cc8d71'),.42*back+.36*shade)
 if(j>=106)c.lerp(C('#99472e'),.69*S(j,106,115)*(1-S(j,115,134)))
 col.push(...c.toArray());uv.push(.5+mix(x,x>=0?246:-246,back)/512,1-(min(y,815)-130)/896)
 let w=S(j,110,129)
 skinW.push(w,1-w,0,0);bones.push(0,1,0,0)
}
for(let j=1;j<N-1;j++)F.push([0,j+1,j])
// Relaxar a transição para a mandíbula sem perder o arco dos lábios.
for(let pass=0;pass<18;pass++){
 const prev=P.slice()
 for(let k=N*76;k<N*118;k++){
  const j=Math.floor(k/N),d=k%N
  const w=.93*(1-S(abs(j-88),4,12))*(.24+.76*S(abs(prev[k][0]),26,69))+.42*(1-S(abs(j-110),1,7))
  P[k]=prev[k].map((p,c)=>mix(p,(prev[k-N][c]+prev[k+N][c]+prev[k+(d===0?255:-1)][c]+prev[k+(d===255?-255:1)][c])/4,w))
 }
}
// A linha de contato vira dois arcos com comissuras compartilhadas.
const line=94*N+128, half=16, baseCount=P.length, inner=new Map()
const seal=x=>spline([[0,681],[16,677.5],[37,679],[59,678]],abs(x))
for(let j=89;j<110;j++)for(let i=-33;i<=33;i++){
 const k=j*N+128+i,p=P[k],x=p[0],d=j-94
 const blend=G(d,3.6)*(1-S(abs(i),16,33))
 p[1]=mix(p[1],seal(x)+d*6.2,blend)
 p[2]+=G(x,48)*(6*G(d+2,1.4)+7*G(d-2,1.5)-1*G(d,.8))
 uv[k*2+1]=1-(p[1]-130)/896
}
function cloneLip(i,t,depth,color){
 const k=line+i,p=P[k],n=P.length,u=1-(i/half)**2
 P.push([p[0],p[1]+(t-.5)*.25*u,p[2]-depth*u])
 col.push(...(color?C(color).toArray():col.slice(3*k,3*k+3)))
 uv.push(...uv.slice(k*2,k*2+2));skinW.push(0,1,0,0);bones.push(0,1,0,0)
 inner.set(n,[t,i]);return n
}
const arc=Array.from({length:33},(_,i)=>line+i-half)
const lower=arc.map((k,i)=>i===0||i===32?k:cloneLip(i-half,1,0))
for(const tri of F)if(tri.some(k=>k>=95*N))for(let n=0;n<3;n++){
 const i=tri[n]-line
 if(abs(i)<half)tri[n]=lower[i+half]
}
let before=arc
for(const [t,z,c] of [[.02,5,'#8c4042'],[.12,16,'#591623'],[.37,37,'#390e1a'],[.6,35,'#470d1e'],[.72,23,'#c34154'],[.85,17,'#e96b79'],[.97,5,'#8f3940'],[1,0]]){
 const next=arc.map((k,i)=>!z?lower[i]:i===0||i===32?k:cloneLip(i-half,t,z,c))
 for(let i=0;i<32;i++){
  const a=before[i],b=before[i+1],c=next[i],d=next[i+1]
  if(a!==c)F.push([a,c,b]);if(b!==d)F.push([b,c,d])
 }
 before=next
}
const shapes=[[],[],[]]
P.forEach(([x,y,z],k)=>{
 const j=Math.floor(k/N),i=k%N-128,front=S(z,48,175)
 let opening=0
 if(inner.has(k)){
  let [t,q]=inner.get(k);opening=(t*42-7)*Math.pow(max(0,1-(q/half)**2),.95)
 }else if(j>94){
  let aperture=Math.pow(max(0,1-(i/half)**2),.95)
  opening=mix(35*aperture,36*S(z,55,235),S(j,94,103))*(1-S(j,110,121))
 }else opening=-7*G(j-94,2.6)*Math.pow(max(0,1-(i/half)**2),.95)
 const lip=G(y-680,33)*G(x,76)*front
 shapes[0].push(0,-opening,-opening*(.16+.25*S(y,701,779)))
 shapes[1].push(-x*.53*lip,0,14*lip)
 shapes[2].push(x*.32*lip,5*lip*S(abs(x),8,53),-3*lip)
})
// Arcade supérieure derrière le bord des lèvres
const teeth=grid(36,4,(u,v)=>{
 const x=(u-.5)*82
 return [x,490-(666+21*v-3*(x/44)**2),260-.008*x*x+sin(PI*v)*2]
},new T.MeshStandardMaterial({color:'#ffe9d9',side:T.DoubleSide}))
teeth.name='Arcada'

const skin=mesh(P.flatMap(([x,y,z])=>[x,490-y,z]),F.flat(),new T.MeshStandardMaterial({map:complexion,emissive:0xffffff,emissiveMap:complexion,emissiveIntensity:.31,roughness:1,vertexColors:true,side:T.DoubleSide}),root,col,uv)
skin.geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));skin.geometry.setAttribute('skinWeight',attr(skinW,4));skin.bind(new T.Skeleton([neck,head]))
skin.name='Rosto'
skin.geometry.morphTargetsRelative=true
skin.geometry.morphAttributes.position=shapes.map((a,i)=>{let b=attr(a);b.name=['jawOpen','mouthPucker','mouthStretch'][i];return b})
skin.updateMorphTargets()
window.dados=()=>({v:P,f:F})
function iris(){
 return canvas(640,640,b=>{
 function dot(x,y,r,col){b.fillStyle=col;b.beginPath();b.arc(x,y,r,0,PI*2);b.fill()}
 let g=b.createLinearGradient(0,200,0,411)
 g.addColorStop(0,'#956955');g.addColorStop(.45,'#eee2cc');g.addColorStop(1,'#fff9ec')
 b.fillStyle=g;b.fillRect(0,0,640,640)
 dot(320,320,105,'#14312e')
 let fill=b.createLinearGradient(0,227,0,421)
 ;['#091e22','#06322d','#00675b','#00b298','#74f5c7'].forEach((c,i)=>fill.addColorStop(i/4,c))
 dot(320,320,98,fill)
 for(let i=0;i<114;i++){
 let t=PI*2*i/114;b.strokeStyle=i%2?'#acffda2a':'#031e2825';b.lineWidth=1+i%4
 b.beginPath();b.moveTo(320+90*cos(t),320+90*sin(t));b.lineTo(320+50*cos(t),320+53*sin(t));b.stroke()
 }
 wash(b,320,320,78,81,'#061b23fb');dot(320,315,43,'#082122')
 dot(343,292,12,'#ffffff');dot(362,304,5,'#d1fff8');dot(283,372,7,'#97ffe8a9')
 })
}
let eyes=[]
for(let s of [-1,1]){
 let tex=iris(),eye=grid(50,20,(t,b)=>{
 let x=49+t*105,y=mix(spline(sup,x),spline(inf,x),b)
 return [s*x,490-y,face(x,y)-4*sin(PI*t)*sin(PI*b)+.6]
 },basic({map:tex}))
 eyes.push({s,tex})
 let g=eye.geometry
 for(let i=0;i<g.attributes.position.count;i++){
 let x=s*g.attributes.position.getX(i),y=490-g.attributes.position.getY(i)
 g.attributes.uv.setXY(i,.5+(x-99)/160,.5-(y-499)/160)}
 function lid(pts,dy,width,color){
 grid(50,1,(t,u)=>{let x=49+t*105,y=spline(pts,x)+dy+(u-.5)*width*sin(t*PI)**.45*(.58+t*.76)
 return [s*x,490-y,face(x,y)+2]},basic({color}))
 }
 lid(sup,-1,8,'#321711');lid(sup,-10,2,'#974527');lid(inf,1,2.3,'#8f482f')
 for(let i=0;i<17;i++){
 let t=.38+.60*i/16,x=49+105*t,y=spline(sup,x)
 grid(6,1,(v,u)=>{let X=x+v*v*(4+11*t),Y=y-v*(7+6*t)+(u-.5)*3*(1-v)
 return [s*X,490-Y,face(X,Y)+3+v*5]},basic({color:'#351714'}))}
 // Orelha em concha com hélice exterior e anti-hélice
 const ear=grid(52,22,(t,u)=>{
 let a=t*PI*2,b=sin(a),c=cos(a),rad=.002+u*.998
 let l=rad*c*37*(1-.15*b),Y=536+rad*b*75
 let h=13*G(u-.81,.12)-10*G(u-.37,.23)+9*G(u-.55,.1)
 return [s*(199+l-.24*(Y-536)+h*.55),490-Y,-38-1.03*l+.27*(Y-536)+h]
 },new T.MeshStandardMaterial({color:'#ffa579',side:T.DoubleSide,roughness:1,vertexColors:true}))
 let cc=[]
 for(let j=0;j<=22;j++)for(let k=0;k<=52;k++)cc.push(...C('#ffefda').lerp(C('#983025'),G(j-8,5)*.85).toArray())
 ear.geometry.setAttribute('color',attr(cc))
 let rear=grid(52,12,(t,u)=>{
 let a=t*PI*2,Y=536+u*sin(a)*75,l=u*cos(a)*37*(1-.15*sin(a))
 return [s*(199+l-.24*(Y-536)-19*(1-u)),490-Y,-38-1.03*l+.27*(Y-536)-22*(1-u)]
 },basic({color:'#cc7955'}))
}
const {brush,finish,r:rnd}=peruca({v:P,f:F,m:F.map(()=>0)},a=>350+130*S(a,.65,1.22)+175*S(a,1.4,2.42))
function crown(a,t,k=1){return [k*255*sin(t)*sin(a),398-k*313*cos(t),18+k*299*sin(t)*cos(a)]}
for(let j=0;j<42;j++){
 let a=(j-21)*PI/21,L=1.62+.87*S(abs(a),.7,2.3)
 brush([.01,.22,.46,.7,.91,1].map(t=>crown(a+.15*(1-t),L*t)),56,null,0,.79,11)
}
for(let s of [-1,1]){
 for(let j=0;j<16;j++){
 let a=1.18+j*.132,c=cos(a),v=sin(a),x=s*v
 let len=1500+220*rnd()-140*v,depth=280*c-36
 brush([[0,91,21],[x*162,141,25+193*c],[x*241,280,22+303*c],[x*257,479,20+295*c],[x*270,706,299*c-6],[x*324,1008,depth-80],[x*414,1261,depth-147],[x*(337+115*rnd()),len-110,depth-125],[x*(384+70*rnd()),len,depth-97]],74,[x,0,c],j%3===0?3:1,.57+.5*rnd(),11)
 }
 for(let j=0;j<5;j++){
 let t=j/4
 brush([[12,93,19],[s*163,144,109],[s*(222+31*t),285,132-56*t],[s*(204+53*t),516,124-58*t],[s*(156+82*t+25*rnd()),776,124-58*t],[s*(166+85*t+25*rnd()),948,216-65*t],[s*(266+53*t),1120,278-81*t],[s*(195+112*t+50*rnd()),1200+60*rnd(),302-119*t],[s*(164+127*t),1250+196*t,291-122*t]],51,[.73*s,0,.74],3,.77+rnd()*.28,10)
 }
 for(let j=0;j<4;j++){
 let x=152+j*16
 brush([[4,86,30],[s*127,131,155],[s*(x+24),286,228-j*17],[s*(x+30),444,174-j*17],[s*(x+25),521,153-j*17],[s*(x-5),567-9*j,138-j*13]],29,[s*.5,0,1],2,1.04,8)
 }
}
for(let j=0;j<15;j++){
 let x=-142+j*18,edge=abs(x)/158
 let y=427-22*edge+18*rnd()-(j>12?(j-12)*40:0)
 brush([[12,88,38],[x*.43,133,196],[x*.84,246,303-edge*32],[x,339,337-edge*37],[x+10,y-24,327-edge*32],[x+8+rnd()*15,y,303-edge*28]],33+rnd()*15,[0,0,1],2,.95+rnd()*.25,6)
}
for(let s of [-1,1])for(let j=0;j<3;j++){
 let a=s*(.9+j*.09)
 brush([.01,.29,.51,.74,.91,1].map(t=>crown(a+.21*(1-t),t*(1.21+.04*j),1.01)),46,null,1,1.05,8)
}
for(let j=0;j<16;j++){
 let a=j*PI/8
 brush([[-21*sin(a),86,30-22*cos(a)],[47*sin(a),65,12+50*cos(a)],[125*sin(a),100,18+143*cos(a)],[190*sin(a),169,18+215*cos(a)],[235*sin(a),239,15+271*cos(a)]],45,null,1,1.16,6)
}
for(let s of [-1,1]){
 brush([[0,80,65],[137*s,121,146],[242*s,281,132],[260*s,406,66],[232*s,487,98]],16,[s*.8,0,.6],3,1.2,5)
 brush([[198*s,331,49],[258*s,641,11],[331*s,945,-16],[459*s,1242,-49],[395*s,1462,-110]],17,[s*.35,0,1],3,1.17,5)
}
const hair=finish();head.add(hair)
const pin=new T.Group;hair.add(pin);pin.position.set(214,93,213);pin.rotation.set(0,.85,.64)
for(let k of [-1,1]){
 let m=new T.Mesh(new T.BoxGeometry(67,17,9),basic({color:'#06635d'}));m.position.y=k*10;pin.add(m)
 let gold=new T.Mesh(new T.BoxGeometry(65,2,2),basic({color:'#e4ac56'}));gold.position.set(0,k*17,5);pin.add(gold)
}
for(let [r,z,col] of [[18,6,'#f2c061'],[14,10,'#00ad96']]){
 let gem=new T.Mesh(new T.OctahedronGeometry(r),new T.MeshStandardMaterial({color:col,flatShading:true}));gem.scale.y=1.26;gem.position.z=z;pin.add(gem)}
