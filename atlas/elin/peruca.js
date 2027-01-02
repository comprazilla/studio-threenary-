import * as T from 'three'
import {pigment} from './pincel.js'
const {sin,cos,PI,pow,abs,max,min}=Math
const vec=(x,y,z)=>new T.Vector3(x,490-y,z)
const attr=(a,n=3)=>new T.Float32BufferAttribute(a,n)
function pintura(random){
 const base=pigment(5),c=document.createElement('canvas');c.width=c.height=1024
 const b=c.getContext('2d')
 for(let i=0;i<16;i++){
  b.save();b.translate(i%4*256,(i>>2)*256);b.beginPath();b.rect(0,0,256,256);b.clip()
  let grad=b.createLinearGradient(0,0,0,256)
  for(let [t,k] of [[0,'#3d190e'],[.19,'#753119'],[.39,'#b96335'],[.56,'#954627'],[.8,'#68321e'],[1,'#512415']])grad.addColorStop(t,k)
  b.fillStyle=grad;b.fillRect(0,0,256,256)
  function paint(color,opacity,...pts){
   b.globalAlpha=opacity;b.fillStyle=color;b.beginPath()
   for(let j=0;j<pts.length;j+=2)b.lineTo(pts[j],pts[j+1])
   b.closePath();b.fill()
  }
  let m=86+random()*78,h=75+random()*55
  paint('#0b0503',.14,0,0,51,0,22,92,45,67,29,157,69,259,0,259)
  paint('#0b0503',.13,256,0,218,0,230,109,203,184,222,164,179,257,260,257)
  paint('#965a37',.34,m-60,0,m+24,56,m+60,143,m+34,121,m,222,m-21,175,m-53,208,m-35,97)
  paint('#d8925f',.12,18,h+18,75,h-9,69,h,m,h-29,m+36,h-12,214,h-28,198,h+5,151,h+19,158,h+8,98,h+29,106,h+16,46,h+40,57,h+20)
  for(let n=0;n<55;n++){
   let x=random()*256,y=random()*285-38,w=.6+random()**3*11,l=15+random()*119,d=(126-x)*.18
   paint(random()<.47?'#120904':'#bf8258',.055+random()*.115,x,y,x+w,y+l*.32,x+d,y+l,x+d*.43-w*.24,y+l*.5)
  }
  for(let n=0;n<17;n++){
   let x=random()*164+45,y=h+(x-m)*-.16+random()*21-14
   paint('#ffe2b8',random()*.36,x,y-16*random(),x+random()*10,y,x+4,y+random()*26)
  }
  paint('#120705',.23,0,0,7,0,4,130,13,256,0,256)
  paint('#120705',.22,256,0,247,0,251,154,236,256,256,256)
  b.restore()
 }
 b.globalAlpha=.09;b.drawImage(base.image,0,0);base.dispose()
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}
export function peruca(D,boundary){
 let seed=412,r=()=>((seed=seed*16807%2147483647)/2147483647)
 const root=new T.Group();root.name='Cabelo • pintura'
 // Selecionar a rede na superfície real e aproveitar as normais da pele.
 const surface=new T.BufferGeometry()
 surface.setAttribute('position',attr(D.v.flatMap(v=>vec(...v).toArray())))
 surface.setIndex(D.f.flat());surface.computeVertexNormals()
 const p=[],col=[],uv=[],idx=[],lookup=new Map()
 D.f.forEach((f,i)=>{
  if(![0,2].includes(D.m[i]))return
  let a=f.map(j=>{let [x,y,z]=D.v[j];return boundary(abs(Math.atan2(x,z+16)))-y})
  if(max(...a)<0)return
  for(let j of f){
   if(!lookup.has(j)){
    let [x,y,z]=D.v[j],u=Math.atan2(x,z+16),h=boundary(abs(u))-y
    let n=new T.Vector3().fromBufferAttribute(surface.attributes.normal,j)
    lookup.set(j,p.length/3)
    p.push(...vec(x,y,z).addScaledVector(n,2+min(8,max(0,h*.22))).toArray())
    let t=T.MathUtils.smoothstep(h,-8,12)
    col.push(.017,.006,.003,t)
    uv.push(u*2.5,y/215)
   }idx.push(lookup.get(j))
  }
 })
 let geo=new T.BufferGeometry();geo.setAttribute('position',attr(p));geo.setAttribute('color',attr(col,4));geo.setAttribute('uv',attr(uv,2));geo.setIndex(idx)
 const scalp=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,alphaTest:.06,side:T.DoubleSide}));scalp.name='Raízes • rede';root.add(scalp)
 const material=new T.MeshBasicMaterial({map:pintura(r),side:T.DoubleSide,vertexColors:true})
 const layers=[0,1,2,3].map(()=>({v:[],c:[],i:[],uv:[],dx:[],dy:[]}))
 function brush(points,width,normal,layer=1,light=1,bow=6){
  const shape=layers[layer],path=new T.CatmullRomCurve3(points.map(q=>vec(...q)))
  const first=shape.v.length/3,tile=Math.floor(r()*16),phase=r(),tip=.65+r()*.6
  let last
  for(let j=0;j<=24;j++){
   let t=j/24,v=path.getPoint(t),d=path.getTangent(t)
   let n=normal?new T.Vector3(...normal):v.clone().sub(vec(0,300,-13)).normalize()
   let side=d.clone().cross(n).normalize()
   if(last){if(side.dot(last)<0)side.negate();side.lerp(last,.56).projectOnPlane(d).normalize()}
   last=side
   const out=side.clone().cross(d).normalize()
   let w=width*(.005+pow(sin(PI*pow(t,.7)),.8))
   for(let i=0;i<=6;i++){
    const u=i/3-1,o=shape.v.length/3
    const q=v.clone().addScaledVector(side,w*u).addScaledVector(out,bow*(1-abs(u)**1.45)*w/width)
    if(normal&&normal[1]===1){
     const raio=((q.x+17)/221)**2+((q.z-4)/263)**2
     const teto=424-178*(1-Math.sqrt(max(.02,1-raio)))+4*Math.sin(q.z/42+phase*2)
     q.y-=Math.log1p(Math.exp((q.y-teto)/6))*6
    }
    shape.v.push(...q.toArray())
    const L=light*(.92+.08*cos(PI*u))*(.87+.13*T.MathUtils.smoothstep(q.y,40,334))
    shape.c.push(L,L,L)
    shape.uv.push(((tile%4)+.009+.982*i/6)/4,1-((tile>>2)+.006+.988*t)/4)
    if(i*j)shape.i.push(o-8,o-7,o,o-8,o,o-1)
    const f=tip*pow(max(0,(t-.25)/.75),2)
    shape.dx.push(f*(layer===1?5:10),-f*3*sin(phase*6),f*4*cos(phase*6))
    shape.dy.push(f*3,f*6,f*4)
   }
  }
 }
 function finish(){
  let springs=[]
  layers.forEach(({v,c,i,uv,dx,dy},l)=>{
   if(!v.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',attr(v));g.setAttribute('color',attr(c));g.setAttribute('uv',attr(uv,2));g.setIndex(i);g.computeVertexNormals()
   if(l){
    g.morphTargetsRelative=true;g.morphAttributes.position=[dx,dy].map((a,i)=>{let b=attr(a);b.name=i?'Vertical':'Lateral';return b})
   }
   let mesh=new T.Mesh(g,material);mesh.name=['Cobertura','Coroa','Franja','Pontas'][l];root.add(mesh)
   if(l)springs.push({mesh,x:0,y:0,u:0,v:0,k:[0,185,122,80][l]})
  })
  let time=0
  root.impulso=(x,y)=>{for(let s of springs){s.u=T.MathUtils.clamp(s.u+x*.062,-14,14);s.v=T.MathUtils.clamp(s.v-y*.065,-10,10)}}
  root.tick=t=>{
   let dt=min(.24,max(0,(t-time)*.001));time=t;let dirty=false
   for(let s of springs){
    if(!s.x&&!s.y&&!s.u&&!s.v)continue
    for(let j=0;j<24;j++){
     const h=dt/24,b=.76*Math.sqrt(s.k)
     s.u-=h*(s.k*s.x+b*s.u);s.v-=h*(s.k*s.y+b*s.v)
     s.x+=s.u*h;s.y+=s.v*h
    }
    if(abs(s.u)+abs(s.v)+abs(s.x)+abs(s.y)<.014)s.x=s.y=s.u=s.v=0
    s.mesh.morphTargetInfluences.splice(0,2,s.x,s.y);dirty=true
   }
   return dirty
  }
  root.parar=()=>springs.forEach(s=>{s.x=s.y=s.u=s.v=0;s.mesh.morphTargetInfluences.fill(0)})
  return root
 }
 return {brush,finish,r}
}
