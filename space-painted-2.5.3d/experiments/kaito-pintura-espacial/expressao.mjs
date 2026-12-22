import {iris as paintIris} from "./iris.mjs"
import * as T from 'three'
const fade=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
function sample(arr,t){
 const u=T.MathUtils.clamp(t,0,1)*(arr.length-1),i=Math.min(arr.length-2,Math.floor(u)),s=u-i
 const a=arr[Math.max(0,i-1)],b=arr[i],c=arr[i+1],d=arr[Math.min(i+2,arr.length-1)]
 return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
}
export const vowels={A:[.95,0,.06],E:[.39,0,.56],I:[.19,0,.72],O:[.78,.84,.02],U:[.36,1,0],M:[0,0,0]}
export function bind(parts,eyes,material){
 const lids=[],jaw=[]
 for(const name of ['rosto','palpebra','olho']){
   const attr=parts[name].geometry.attributes.position
   const dst=attr.array
   for(let i=0;i<dst.length;i+=3){
     const x=dst[i],y=dst[i+1],z=dst[i+2],a=Math.abs(x-512)
     if(z<20)continue
     if(y>207&&y<245&&a<56){
       const eye=eyes[x<512?0:1],u=(x-eye.x0)/(eye.x1-eye.x0)
       if(u<-.07||u>1.07)continue
       const top=sample(eye.yu,u),bottom=sample(eye.yl,u),mid=mix(top,bottom,.79)
       const upper=y<(top+bottom)/2
       const iris=name==='olho'
       const edge=upper?top:bottom
       const fall=1-fade(1,12,Math.abs(y-edge))
       const dy=iris?mid-y:(mid-edge)*fall
       lids.push({i,x,y,z,dy,top,bottom,iris,dst,side:x<512?0:1,fall})
     }
     if(name==='rosto'&&y>265&&y<326&&a<54){
       const cut=289.5-((x-512)/25)**2
       const f=Math.max(0,1-(a/24)**2)
       const jawWeight=fade(288,310,y)*(1-fade(24,54,a))*fade(22,55,z)
       const lower=y>=cut
       const weight=(1-fade(5,23,Math.abs(y-cut)))*fade(45,59,z)
       const lift=(lower?11:-3)*f*weight+6*jawWeight
       const grin=weight*(1-fade(24,36,a))*fade(0,21,a)
       jaw.push({i,x,y,z,dst,lift,grin,weight:weight*(1-fade(20,38,a)),jawWeight})
     }
   }
 }
 // Oral pigment behind the opening, with a recessed tongue and a curved dental edge.
 const positions=[],colors=[],width=[],mouth=[]
 for(let x=-24;x<=24;x+=.36)for(let j=0;j<=42;j++){
   const v=j/42,f=1-(x/24)**2
   const z=71-8*(x/24)**2-4*Math.sin(v*Math.PI)
   mouth.push({x,v,f,z})
   positions.push(512+x,289,z)
   const k=v<.212&&Math.abs(x)<18?[245,225,204]:v>.68?[146,63,61]:[58,24,30]
   colors.push(...k);width.push(.41)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('pigment',new T.Uint8BufferAttribute(colors,3,true))
 g.setAttribute('diameter',new T.Float32BufferAttribute(width,1))
 const inside=new T.Points(g,material)
 inside.frustumCulled=false
 parts.rosto.add(inside)
 return ({left,right,gaze,up,open,round,smile})=>{
   for(const p of lids){
     const k=p.side===0?left:right
     const {dst,i}=p
     if(p.iris) parts.olho.geometry.attributes.pigment.array.set(paintIris(eyes[p.side],p.x,p.y,p.top,p.bottom,gaze,up).map(Math.round),i)
     dst[i+1]=p.y+k*p.dy
     dst[i+2]=p.z+(p.iris?-3*k:k*p.fall*1.4)
   }
   parts.olho.geometry.attributes.pigment.needsUpdate=true
   for(const p of jaw){
     const {dst,i}=p
     dst[i]=p.x+(p.x-512)*p.weight*(.12*smile-.35*round)
     dst[i+1]=p.y+open*p.lift-4.3*smile*p.grin
     dst[i+2]=p.z+p.weight*round*4-2.6*open*p.jawWeight
   }
   for(const name of ['rosto','palpebra','olho'])parts[name].geometry.attributes.position.needsUpdate=true
   inside.visible=open>.012
   if(!inside.visible)return
   mouth.forEach(({x,v,f,z},i)=>{
     g.attributes.position.setXYZ(i,512+x*(1+.12*smile-.35*round),289.5-(x/25)**2-4.3*smile*fade(0,21,Math.abs(x))+open*((v*16-3.7)*f+v*2),z+4*round)
   })
   g.attributes.position.needsUpdate=true
 }
}
