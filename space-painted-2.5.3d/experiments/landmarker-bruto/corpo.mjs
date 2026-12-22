import * as T from 'three'
import {prepare,unit} from '../sora-manequim/body.js'
import groups from '../sora-manequim/groups.json'
import {modelFace} from '../sora-manequim/face.js'
import {pigmentMesh} from '../maya-identidade/pigment-mesh.js'
import {build as hair} from '../sora-final/hair.js'
import {build as top} from '../sora-final/top.js'
import {build as shorts} from '../sora-final/shorts.js'
import rails from '../sora-final/rails.json'
export const labels={young:'Proporção jovem',mass:'Volume geral',shoulder:'Ombros',chest:'Busto',waist:'Cintura',hips:'Quadril',thigh:'Coxas',calf:'Panturrilhas'}
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const bell=x=>Math.exp(-x*x)
const decode=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0))
async function swatch(url){
 const image=new Image()
 image.src=url
 await image.decode()
 const {width,height}=image
 const canvas=new OffscreenCanvas(width,height)
 const ctx=canvas.getContext('2d')
 ctx.drawImage(image,0,0)
 const {data}=ctx.getImageData(0,0,width,height)
 return (x,y)=>{
  const i=4*(T.MathUtils.clamp(Math.round(y),0,height-1)*width+T.MathUtils.clamp(Math.round(x),0,width-1))
  return [data[i],data[i+1],data[i+2]]
 }
}
function curve(points,t,closed=false){
 const n=points.length, u=T.MathUtils.clamp(t,0,1)*(closed?n:n-1)
 const k=Math.floor(u),s=u-k
 const at=i=>points[closed?(i+n)%n:T.MathUtils.clamp(i,0,n-1)]
 return [0,1].map(j=>{
  const a=at(k-1)[j],b=at(k)[j],c=at(k+1)[j],d=at(k+2)[j]
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
 })
}

 function section(tag,y){
  const {start,rows}=rails[tag],p=T.MathUtils.clamp(y-start,0,rows.length-1),a=Math.floor(p)
  const b=Math.min(a+1,rows.length-1)
  return rows[a].map((pair,i)=>pair.map((v,j)=>T.MathUtils.lerp(v,rows[b][i][j],p-a)))
 }
export async function studio(){
 const data=JSON.parse(document.querySelector('#deposits').textContent)
 const [outfit,wig]=await Promise.all([data.outfit,data.hair].map(j=>swatch('data:image/jpeg;base64,'+j)))
 const detail=prepare(new DataView(decode(data.skin).buffer),groups)
 const {rest,base,size,start,extra}=detail
 const face=modelFace(rest,groups,unit,decode(data.iris))
 const original=pigmentMesh(face.xyz,face.rgb,face.indices)
 const tips=pigmentMesh(rest.slice(3*start),base.slice(3*start),extra.indices)
 const assembly=new T.Group()
 assembly.add(original,tips)
 const layers=[],wires=[],hairParts=[]
 const dots=new T.BufferGeometry()
 dots.setAttribute('position',new T.BufferAttribute(rest.slice(0,3*start),3))
 dots.setAttribute('diameter',new T.BufferAttribute(size.subarray(0,start),1))
 dots.setAttribute('pigment',new T.BufferAttribute(base.subarray(0,3*start),3,true))
 const pointMat=new T.ShaderMaterial({
 uniforms:{scale:{value:1},inspect:{value:false}},
 vertexShader:`attribute float diameter;attribute vec3 pigment;uniform float scale;uniform bool inspect;varying vec3 ink;
 void main(){ink=pigment;if(inspect&&gl_VertexID%13!=0){gl_Position=vec4(2.,2.,2.,1.);return;}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 gl_PointSize=inspect?max(1.15,diameter*scale*.64):max(1.8,diameter*scale+.65);}`,
 fragmentShader:`varying vec3 ink;void main(){vec2 uv=gl_PointCoord-.5;if(dot(uv,uv)>.25)discard;gl_FragColor=vec4(ink,1.);}`})
 const body=new T.Points(dots,pointMat)
 body.frustumCulled=false
 assembly.add(body)
 const visible=[]
 let headCount=0
 // Same coverage mask as Sora Índigo, before any changes to proportions.
 for(const [part,a,b] of groups){
   for(let i=a;i<b;i++){
     if(!size[i])continue
     const x=Math.abs(rest[3*i])/unit,y=753-rest[3*i+1]/unit
     if(part==='torso'||part==='leg'){
       if(part==='torso'&&y>204&&y<284&&(y>231||x<34))continue
       if(y>=332-5*Math.min(1,x/54)**2&&y<=409-7*Math.min(1,x/67)**3)continue
     }
     visible.push(i)
   }
   if(part==='ear')headCount=visible.length
   if(part!=='head'&&part!=='ear')layers.push({part,attr:dots.attributes.position,rest,a,b})
 }
 dots.setIndex(visible)
 for(const [tag,a,b] of detail.bones){
   if(a<start)continue
   layers.push({part:tag.startsWith('Dedo')?'arm':'leg',attr:tips.geometry.attributes.position,rest:rest.subarray(start*3),a:a-start,b:b-start})
 }
 const add=(slot,zone,xyz,rgb,indices)=>{
   const src=Float32Array.from(xyz,(v,i)=>unit*(i%3===1?753-v:v))
   const mesh=pigmentMesh(src.slice(),new Uint8Array(new Uint8ClampedArray(rgb).buffer),Array.from(indices))
   mesh.name=slot+' · '+zone
   assembly.add(mesh)
   if(slot==='hair')hairParts.push(mesh)
   else layers.push({part:slot,rest:src,attr:mesh.geometry.attributes.position,a:0,b:src.length/3})
 }
 const ctx={section,curve,add,sample:outfit}
 top(ctx);shorts(ctx);hair({...ctx,sample:wig})
 for(const m of [...assembly.children]){
   if(!m.isMesh)continue
   const lines=new T.Mesh(m.geometry,new T.MeshBasicMaterial({color:0x163344,wireframe:true,transparent:true,opacity:.37,depthWrite:false}))
   lines.frustumCulled=false
   lines.visible=false
   m.add(lines)
   wires.push(lines)
 }
 function update({young,mass,shoulder,chest,waist,hips,thigh,calf},frame){
   const h=1-.085*young
   const span=1+frame-.04*young
   const spread=.12*shoulder+.05*mass
   const hip=hips*.13+mass*.105
   const neutral=!frame&&![young,mass,shoulder,chest,waist,hips,thigh,calf].some(Boolean)
   for(const {part,rest,attr,a,b} of layers){
     const dst=attr.array
     if(neutral)dst.set(rest.subarray(3*a,3*b),3*a)
     else for(let j=3*a;j<3*b;j+=3){
       const y=753-rest[j+1]/unit,sign=Math.sign(rest[j])
       let x=Math.abs(rest[j])/unit,z=rest[j+2]/unit
       const join=smooth(158,193,y)
       if(part==='arm'){
         const axis=50+.42*(y-196)+.14*Math.max(0,y-290)
         const strength=mass*.23*(1-smooth(311,361,y))
         x+=(x-axis)*strength+spread*52+smooth(208,356,y)*Math.max(0,hip*45-spread*32)
         z+=(z+6)*strength
       }else{
         const mid=waist*.185*bell((y-295)/33)
         const bust=chest*bell((y-239)/27)
         const lower=hip*bell((y-370)/57)
         const bulk=mass*.128*bell((y-267)/72)
         const quad=(thigh*.20+mass*.12)*bell((y-442)/60)
         const shin=(calf*.24+mass*.125)*bell((y-600)/43)
         const side=x*(bulk+mid+lower+spread*bell((y-193)/39)+.045*bust)
         const depth=(z-11)*(bulk+mid)+(z+1)*lower+bust*smooth(8,43,z)*(9+6*bell((x-26)/18))
         x+=join*(side+(x-30)*quad+Math.max(0,quad)*29+(x-28)*shin)
         z+=join*(depth+z*quad+(z+10)*shin)
       }
       dst[j]=sign*x*unit*(1+(span-1)*join)
       dst[j+1]=(753-y+(1-h)*Math.max(0,y-165))*unit
       dst[j+2]=z*unit
     }
     attr.needsUpdate=true
   }
   return (1-h)*(753-165)*unit
 }
 function display(native,showHair,wire,inspect){
   original.visible=native
   dots.setDrawRange(native?0:headCount,visible.length-(native?0:headCount))
   hairParts.forEach(m=>m.visible=showHair)
   wires.forEach(m=>m.visible=wire)
   pointMat.uniforms.inspect.value=inspect
   return dots.drawRange.count
 }
 return {assembly,display,update,pointMat,scale(v){pointMat.uniforms.scale.value=1.68*unit*v}}
}
