// Bridge from the shared Atlas generator (metres) to painted patterns (mm).
import {create,sanitize} from './body.js'
export function mannequin(dna){
 const spec=sanitize(dna),base=create(spec,{geometryOnly:true}),g=base.mesh.geometry
 const ids=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array
 const index=g.index.array
 const bones=base.bones.map(b=>({name:b.name,parent:base.bones.indexOf(b.parent)}))
 function read(){
  const p=g.attributes.position.array.map((x,i)=>i%3===1?dna.altura*10-x*1000:x*1000)
  for(const [i,b] of base.bones.entries()){
   const m=b.matrixWorld.elements
   bones[i].pos=[1000*m[12],dna.altura*10-1000*m[13],1000*m[14]]
  }
  return p
 }
 return {bones,ids,w,index,p:read(),fit(delta){
  base.fit(sanitize({...spec,...delta}))
  return read()
 }}
}
// Average displacements on a small lattice, then interpolate for loose pieces.
export function field(rest,now){
 const cells=new Map(),size=42,key=(x,y,z)=>x+128*y+16384*z
 for(let i=0;i<rest.length;i+=3){
  const x=Math.round(rest[i]/size),y=Math.round(rest[i+1]/size),z=Math.round(rest[i+2]/size)
  const k=key(x,y,z),a=cells.get(k)||[0,0,0,0]
  for(let d=0;d<3;d++)a[d]+=now[i+d]-rest[i+d]
  a[3]++;cells.set(k,a)
 }
 const list=[...cells].map(([k,a])=>{
  let x=((k+64)%128+128)%128-64,y=Math.round((k-x)/128)%128
  if(y<0)y+=128
  return [x,y,(k-x-128*y)/16384,...a.slice(0,3).map(v=>v/a[3])]
 })
 const cache=new Map()
 function sample(x,y,z){
  const k=key(x,y,z)
  if(cache.has(k))return cache.get(k)
  let dx=0,dy=0,dz=0,w=0
  for(const a of list){
   const f=1/(.8+(x-a[0])**2+(y-a[1])**2+(z-a[2])**2)**3
   dx+=a[3]*f;dy+=a[4]*f;dz+=a[5]*f;w+=f
  }
  const r=[dx/w,dy/w,dz/w];cache.set(k,r);return r
 }
 return (p,i,out)=>{
  const x=p[i]/size,y=p[i+1]/size,z=p[i+2]/size
  const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z)
  let dx=0,dy=0,dz=0
  for(let j=0;j<8;j++){
   const a=X+(j&1),b=Y+((j>>1)&1),c=Z+(j>>2)
   const f=(1-Math.abs(x-a))*(1-Math.abs(y-b))*(1-Math.abs(z-c)),r=sample(a,b,c)
   dx+=f*r[0];dy+=f*r[1];dz+=f*r[2]
  }
  out[i]=p[i]+dx;out[i+1]=p[i+1]+dy;out[i+2]=p[i+2]+dz
 }
}
