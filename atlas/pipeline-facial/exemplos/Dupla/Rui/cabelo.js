import * as T from 'three'
import {peruca} from './peruca.js'
const {sin,cos,PI,abs,max,min}=Math
const xyz=(a,y,r)=>[r*sin(a),y,r*cos(a)-16]
const low=a=>275+53*(1-cos(a))+7*sin(a)+4*cos(3*a)
const high=a=>low(a)-83+14*(1-cos(a))
function couro(D){
 // Amostras polares da própria testa e do osso occipital para assentar o tecido.
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(D.v.flat(),3))
 g.setIndex(D.f.filter((_,i)=>[0,2].includes(D.m[i])).flat())
 const skull=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 let R=[]
 for(let j=0;j<=20;j++){
  const row=[]
  for(let i=0;i<=36;i++){
   let a=PI*i/36
   const ray=new T.Raycaster(new T.Vector3(0,110+20*j,-16),new T.Vector3(sin(a),0,cos(a)))
   row.push(ray.intersectObject(skull,false)[0]?.distance||R[j-1]?.[i]||110)
  }
  R.push(row)
 }
 g.dispose();skull.material.dispose()
 return (a,y)=>{
  let u=Math.acos(cos(a))*36/PI,v=max(0,min(20,(y-110)/20)),i=min(35,Math.floor(u)),j=min(19,Math.floor(v))
  const h=k=>R[k][i]*(1-u+i)+R[k][i+1]*(u-i)
  return h(j)*(1-v+j)+h(j+1)*(v-j)
 }
}
function pano(parent,rad,r){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128
 const ctx=canvas.getContext('2d')
 const dye=ctx.createLinearGradient(0,0,0,128)
 for(const [t,c] of [[0,'#102133'],[.08,'#204969'],[.30,'#2a628c'],[.48,'#215276'],[.55,'#163a59'],[.8,'#295e7e'],[.91,'#306b8f'],[1,'#091829']])dye.addColorStop(t,c)
 ctx.fillStyle=dye;ctx.fillRect(0,0,1024,128)
 for(let i=0;i<3200;i++){
  let x=1120*r()-65,y=128*r()
  ctx.strokeStyle=r()>.55?'#80bbd423':'#05142122';ctx.lineWidth=.4+r()
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r()*80,y-10*r());ctx.stroke()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
 const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.86})
 function tecido(nome,n,m,f){
  let pos=[],uv=[],idx=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   let t=i/n,u=j/m,[x,y,z]=f(t,u),o=i*(m+1)+j
   pos.push(x,490-y,z);uv.push(2*t,1-u)
   if(i*j)idx.push(o-m-2,o-1,o,o-m-2,o,o-m-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  const o=new T.Mesh(g,mat);o.name=nome;parent.add(o)
 }
 tecido('Faixa • índigo',96,18,(t,u)=>{
  let a=(2*t-1)*PI,y=high(a)*(1-u)+low(a)*u+4*sin(4*a+2*u)*sin(PI*u)
  let d=17+2*sin(3*a+15*u)+2*sin(6*a-7*u)-10*(2*u-1)**14
  return xyz(a,y,rad(a,y)+d)
 })
 let y=low(PI)-22,z=-rad(PI,y)-33
 const knot=new T.Mesh(new T.SphereGeometry(23,18,12),mat)
 knot.name='Laço • nó';knot.scale.set(1.14,1.02,.89);knot.position.set(-7,490-y,z-7);parent.add(knot)
 for(let s of [-1,1]){
  tecido('Laço • ponta '+s,24,8,(t,u)=>{
   let v=(u-.5)*2,w=12+9*sin(PI*t)-11*t**5
   return [-7+s*(t*(s<0?94:49)+w*v),y+(s<0?87:109)*t+6*sin(t*PI*2)+4*v,z-9-74*t-6*sin(t*PI)+v*w*.8+6*v*v]
  })
 }
}
export function cabelo(D){
 const rad=couro(D)
 const {brush:b,finish,r}=peruca(D,a=>a<1.08?248:a<1.34?340+(a-1.08)*236:a<1.79?345:a<2.04?331+(a-1.79)*495:470+24*cos(7*a))
 const P=[89,148,148],F=[0,0,1]
 const at=(a,y,d)=>xyz(a,y,rad(a,y)+d)
 // Implantação sob a faixa. O topo e a distribuição da nuca são inferidos.
 for(let i=0;i<28;i++){
  let a=i*PI/14
  b([[28,101,47],[0,88,-12],xyz(a,115,106),at(a,167,6),at(a,high(a)+8,10),at(a,low(a)-15,4)],38,null,0,.55,5)
 }
 for(let i=0;i<18;i++){
  let a=1.99+i*.136,h=484+r()*36
  b([at(a,high(a)+25,2),at(a,low(a),6),at(a+.06,408,18),at(a+.12,452,14),at(a+.19,h,8)],21,null,i%3?3:0,.62+r()*.38,6)
 }
 for(let s of [-1,1]){
  for(let i=0;i<5;i++){
   let a=s*(1.13+.046*i)
   b([at(a,261,3),at(a,311,7),at(a,344,13),at(a,379,11),at(a+.025*s,415-7*i+6*r(),5)],14,[s,0,.3],3,.82,4)
  }
 }
 for(let i=0;i<17;i++){
  let a=-1.08+.134*i
  b([at(a+.13,228,6),at(a+.06,263,6),at(a+.02,low(a)-2,6),at(a-.06+.065*sin(i*2),low(a)+1+21*r()+6*sin(i*2.3),3)],10+5*cos(i*3),null,0,.76,3)
 }
 // Espessura da coroa e pontas em leque até a parte de trás.
 for(let i=0;i<25;i++){
  let a=1+i*.18,h=high(a)+7+26*r()
  b([P,[32,77,45],xyz(a,102+14*r(),136),at(a,155,25),at(a+.08,h-37,31),at(a+.24,h-12,37),at(a+.4,h-32+29*r(),46)],34+10*r(),null,1,.76+.38*r(),8)
 }
 for(let i=0;i<10;i++){
  let a=1.23+i*.41
  b([P,[53,96,87],[16,71,0],xyz(a,87,116),at(a,160,42),at(a+.26,208,47)],30,[0,1,0],1,1.1,7)
 }
 // Silhueta da franja medida na prancha em detalhe. Picos de cobre e ranhuras escuras.
 const guides=[
 [[50,121,170],[-51,108,194],[-125,126,171],[-162,111,128]],
 [[30,133,201],[-70,133,229],[-146,174,187],[-198,165,128]],
 [[5,159,226],[-85,182,242],[-158,217,180],[-228,209,125]],
 [[14,169,228],[-80,210,247],[-157,240,180],[-218,246,111]],
 [[65,181,235],[16,219,266],[-25,238,269],[-56,267,267]],
 [[86,181,231],[67,210,264],[41,222,272],[14,247,277]],
 [[98,180,223],[99,213,258],[82,229,258],[70,248,259]],
 [[131,178,197],[144,210,218],[135,236,221],[109,255,231]],
 [[141,174,178],[165,210,182],[171,234,165],[165,260,159]],
 [[157,154,156],[181,190,151],[191,222,136],[207,245,104]],
 [[152,153,142],[174,186,131],[193,199,113],[216,196,88]],
 [[94,117,141],[59,94,136],[43,69,102],[25,62,75]],
 [[53,118,145],[-4,111,171],[-49,93,132],[-69,56,77]]
 ]
 guides.forEach((path,i)=>{
  let n=i>6&&i<11?[.59,0,1]:F
  b([P,...path],i<4?39:i>10?28:25,n,i>10?1:2,1.04+r()*.21,8)
  for(let k=0;k<2;k++)b([P,...path.map(([x,y,z],j)=>[x+(k?6:-6)*(j+1)/2,y+8*sin(j+i+k),z+9])],3+r()*6,n,3,.66+r()*.57,3)
 })
 b([P,[19,129,226],[-38,164,254],[-88,213,256],[-128,234,231]],33,F,2,1.24,9)
 b([P,[42,144,233],[-23,184,266],[-77,223,260],[-97,250,246]],27,F,2,.9,7)
 b([P,[17,115,195],[-76,141,230],[-124,168,206],[-174,177,167]],29,F,1,1.08,7)
 for(let j=-3;j<=3;j++)b([[65,148,143],[j*19,122,176],[j*34,165,224-4*j*j],[j*39,224,241-5*j*j]],43,F,0,.61,6)
 for(let i=0;i<8;i++)b([P,[37+i*7,98,109],[i*21-87,73+6*sin(i),45],[i*28-110,108,-99],[i*26-94,178,-188]],27,[0,.94,-.3],1,.79+.29*cos(i),8)
 const group=finish()
 pano(group.children[0],rad,r)
 return group
}
