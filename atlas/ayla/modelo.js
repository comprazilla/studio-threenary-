import {medir} from './identidade.js'
import ref from './referencia.json'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {buildHead} from '../modulos/heads.js'
import {cenaCobre,relevo,blank,interpretar} from './runtime/bases/cobre.js'
import {pintar} from './tinta.js'
import p from './dna.json'
const V=T.Vector3,vec=([x,y,z])=>new V(x,-y,z),{cos,sin,PI}=Math
let seed=859,rand=()=>((seed=seed*16807%2147483647)/2147483647)
function texture(){
 const t=document.createElement('canvas');t.width=t.height=512
 const c=t.getContext('2d');c.fillStyle='#f2eee9';c.fillRect(0,0,512,512)
 let state=654,r=()=>((state=state*16807%2147483647)/2147483647)
 for(let j=0;j<3800;j++){
  c.save();c.translate(r()*512,r()*512);c.rotate(r()-.5)
  c.fillStyle=r()<.5?'#472e31':'#fffce1';c.globalAlpha=r()*.31
  let w=r()*(j<500?19:4),h=r()*70
  c.beginPath();c.moveTo(0,0);c.lineTo(w,h);c.lineTo(-w*.5,h*.77);c.fill();c.restore()
 }
 const map=new T.CanvasTexture(t);map.colorSpace=T.SRGBColorSpace;return map
}
const tooth=texture()
function surf(parent,n,m,fn,col,map=tooth){
 let a=[],c=[],f=[],uv=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
 const u=i/n,v=j/m,k=a.length/3
 uv.push(u,v);a.push(...fn(u,v).toArray())
 const tint=new T.Color('#'+(typeof col==='string'?col:col(i,v,u)))
 c.push(...tint.multiplyScalar(.9+.18*rand()).toArray())
 if(i*j)f.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
 }
 let g=new T.BufferGeometry()
 for(let [s,t] of [['position',a],['color',c]])g.setAttribute(s,new T.Float32BufferAttribute(t,3))
 g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(f);g.computeVertexNormals()
 parent.add(new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,map,vertexColors:true,flatShading:true,roughness:1})))
}
function line(o,pts,r,c){
 const curve=new T.CatmullRomCurve3(pts.map(vec))
 o.add(new T.Mesh(new T.TubeGeometry(curve,pts.length*3,r,6),new T.MeshStandardMaterial({color:'#'+c,roughness:.84})))
}
function mecha(){
 const o=new T.Group()
 const colors=[['221610','3e2117','603825','915431'],['412516','693820','93592f','c68a57'],['5a2e1a','945431','b87443','e0a971'],['213617','496024','759037','bbe068']]
 function blade(pts,w,id,axis=[1,0,0]){
  const curve=new T.CatmullRomCurve3(pts.map(vec)),pal=colors[id],dir=new V(...axis),frames=curve.computeFrenetFrames(32,false)
  function point(u,v){
   const a=curve.getTangent(v),b=pts[0][2]<-60?new V(axis[0],0,axis[2]).normalize():axis[0]===1?new V(-a.y,a.x,0).normalize():dir.clone().addScaledVector(a,-a.dot(dir)).normalize(),d=b.clone().cross(a)
   if(d.z<0)d.negate()
   const r=w*Math.min(1,.03+v*3.3)*(.24+.82*sin(PI*(.14+.86*v)))*(1-.99*v**4)
   return curve.getPoint(v).addScaledVector(b,u*r).addScaledVector(d,r*.32*(1-Math.abs(u)))
  }
  surf(o,10,14,(u,v)=>point(2*u-1,v),(i,v)=>pal[Math.min(3,Math.max(0,Math.round((i<2?0:i<5?1:1.85)+.49*Math.sin(v*11+i*.55)+.75*(rand()-.5)+(v<.32?.5:0))))])
  surf(o,4,14,(u,v)=>point(2*u-1,v).add(new V(0,0,-w*.33*sin(PI*u)*(1-v))),pal[0])
  for(let j=0;j<21;j++){
   const a=rand()*1.9-.95,t=rand()*.64,l=.06+rand()*.28
   surf(o,1,3,(u,v)=>point(a+.08*v+u*(1-v)*(.01+.25*rand()),t+l*v).add(new V(0,0,.6)),pal[j%4===0?1:j%4])
  }
 }
 surf(o,76,29,(u,v)=>{
  let a=u*PI*2,t=(.965+.77*(1-cos(a))+.023*sin(19*a))*v
  return vec([84*sin(t)*sin(a),-13-123*cos(t),-14+110*sin(t)*cos(a)])
 },(i,v)=>v>.64?'492a20':'754530')
 // Collected locks contour the temples and meet behind the crown.
 for(let s of [-1,1])for(let i=0;i<12;i++){
  let t=i/11
  blade([[s*5,-105,51],[s*(35+25*t),-118+59*t,63],[s*(68+22*t),-87+77*t,12],[s*(60+11*t),-86+65*t,-74],[32,-114,-105]],12+7*t,i%4==0?0:1,[0,1,0])
 }
 // High ponytail with a dark core and offset, tapering brush planes
 surf(o,40,24,(u,v)=>vec([41+42*sin(PI*v)*sin(u*PI*2),-103-37*cos(PI*v),-83+47*sin(PI*v)*cos(u*PI*2)]),(i,v)=>v>.9?'392117':i%7?'5d3723':'8c5935')
 for(let j=0;j<7;j++)blade([[-11,-92,74],[-22+7*j,-124,45],[12+6*j,-139,-6],[38+3*j,-126,-71]],9,j%3===0?2:1,[.88,0,.2])
 const tail=new T.CatmullRomCurve3([[27,-86,-62],[82,-142,-119],[109,-82,-158],[113,13,-168],[132,94,-147],[116,143,-124]].map(vec))
 surf(o,48,31,(u,v)=>{
  const a=u*2*PI,r=(21+24*sin(PI*v)**.6)*(1-v**9)
  return tail.getPoint(v).add(new V(r*cos(a),0,r*sin(a)))
 },(i,v)=>v>.7?'553123':'603421')
 for(let j=0;j<21;j++){
  const a=j*2*PI/21,x=cos(a),z=sin(a)
  blade([[28,-97,-73],[73+x*19,-148+z*13,-113+z*23],[111+x*41,-98,-155+z*41],[111+x*46,0,-166+z*49],[135+x*52,76,-140+z*43],[108+x*46+rand()*22,108+rand()*45,-133+z*39]],18+rand()*12,j%4===0?2:j%3===0?0:1,[sin(a),0,-cos(a)])
 }
 const fringe=[
 [[4,-98,61],[-31,-114,67],[-82,-76,56],[-104,-36,50],[-139,-9,41]],
 [[4,-96,68],[-32,-87,94],[-72,-45,85],[-95,-3,60],[-132,38,40]],
 [[6,-98,70],[-21,-80,98],[-61,-34,92],[-97,-2,73]],
 [[6,-98,69],[-18,-68,99],[-35,-42,98],[-55,-20,92]],
 [[-53,-52,68],[-77,-9,51],[-87,27,46],[-91,78,35]],
 [[-43,-55,75],[-73,-2,62],[-72,29,47],[-52,73,33]],
 [[5,-99,76],[19,-70,98],[50,-46,89],[72,-26,54],[82,-15,16]],
 [[3,-103,76],[42,-87,92],[72,-65,68],[89,-59,19],[78,-63,-46]],
 [[4,-100,57],[33,-117,59],[67,-97,55],[77,-79,21]],
 [[2,-99,70],[-13,-119,65],[-39,-130,47],[-59,-134,37]],
 [[61,-36,49],[75,-8,43],[73,26,36],[74,72,28]]]
 fringe.forEach((f,i)=>blade(f,[21,22,17,7,9,5,14,18,13,9,3][i],[1,0,2,1,0,1,1,2,1,2,0][i]))
 for(let i of [0,1,3,4,6,9,10])blade(fringe[i].map(([x,y,z],k)=>[x-2*k,y-4,z+4]),1.1,0)
 for(let i=0;i<9;i++){
  let t=i/8,x=47+41*sin(t*1.67),y=-123+88*t,z=52-30*t
  for(let s of [-1,1])blade([[x-4+s*6,y-9,z],[x+5+s*8,y-3,z+5],[x+3,y+7,z+6],[x+2-s*4,y+13,z+4]],5.8,s<0?0:1)
 }
 for(let i=-1;i<=1;i++)blade([[91,-32,29],[94+i*3,-21,35],[98+i*6,-6,32],[98+i*8,12-5*i,28]],4,3)
 for(let j=0;j<3;j++)blade([[3,-92,76],[-14,-55+j*3,98],[-38,-24+j*4,96],[-70,-7+j*2,65]],.75+j*.28,1)
 blade([[65,-131,-122],[119,-82,-110],[140,-24,-82],[161,1,-62],[189,15,-42]],5,1)
 blade([[71,-128,-102],[123,-60,-111],[137,-38,-109],[162,-69,-121]],2,2)
 const geometry=mergeGeometries(o.children.map(m=>m.geometry))
 const material=o.children[0].material
 o.clear();o.add(new T.Mesh(geometry,material))
 return o
}
Object.assign(p,medir(ref),{pintar,mecha})
export const {root,locks,update}=buildHead(p),head=new T.Group()
root.add(head)
for(let m of [...root.children])if(m!==head&&m.name!=='Pescoço')head.add(m)
const face=head.getObjectByName('Rosto'),v=face.geometry.attributes.position
const change=relevo(face,i=>[v.getX(i),-v.getY(i),v.getZ(i)],p.mouth)
export function express(e){

 interpretar(p,e);update();change(e)
}
