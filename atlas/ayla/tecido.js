// Adapted from Atlas bases/tecido.js for already-cut pieces in millimetres.
import * as T from 'three'
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function atlas(cloth,part){
 const geo=cloth.geometry,origin=geo.attributes.position.array.slice(),normal=geo.attributes.normal.array
 const N=origin.length/3,arr=()=>new Float32Array(N),edges=geo.index.array
 const offset=arr(),speed=arr(),prev=arr(),lastV=arr(),pin=arr(),loose=arr(),chest=arr(),blend=arr(),degree=arr()
 for(const v of edges)degree[v]++
 for(let i=0;i<N;i++){
  const x=Math.abs(origin[i*3]),y=1774-origin[i*3+1],z=origin[i*3+2]
  if(part==='Blusa'){
   chest[i]=smooth(393,461,y)*smooth(601,553,y)*smooth(8,62,z)*smooth(148,110,x)
   pin[i]=Math.max(smooth(456,414,y),smooth(588,655,y),smooth(109,139,x))
   loose[i]=.38*(1-pin[i])
  }else{
   const along=(x-130)*.48+(y-440)*.88
   loose[i]=smooth(25,part==='Manga longa'?160:99,along)
   pin[i]=1-loose[i]*.84
  }
 }
 const settings={ima:96}
  let ready=false
  const v=new T.Vector3()
  function step(dt){
   const mag=settings.ima*.01
   const pos=geo.attributes.position
   let peak=0,bust=0
   const reset=!ready||!dt||dt>.2
   const steps=Math.ceil(dt*120)||1,h=dt/steps
   for(let i=0;i<N;i++){
    const k=i*3,hold=Math.max(pin[i],mag*chest[i])
    // Measure actual motion of the attachment point, independent of the action being played.
    v.fromArray(origin,k)
    cloth.applyBoneTransform(i,v)
    const vy=reset?0:(v.y-prev[i])*0.001/dt
    const impulse=clamp(lastV[i]-vy,-3.3,3.3)
    prev[i]=v.y;lastV[i]=vy
    if(reset){offset[i]=speed[i]=0;continue}
    const free=1-hold,omega=21+hold*35-loose[i]*7
    let d=offset[i],vel=speed[i]+impulse*free*(.39+loose[i]*.45)
    const limit=.00045+free*(.013+.022*loose[i])
    for(let n=0;n<steps;n++){
     vel-=h*(omega*omega*d+omega*1.06*vel)
     d+=h*vel
     if(Math.abs(d)>limit){d=Math.sign(d)*limit;vel*=.18}
    }
    speed[i]=vel;offset[i]=d
   }
   ready=true;blend.fill(0)
   for(let j=0;j<edges.length;j++)blend[edges[j]]+=offset[edges[j%3===2?j-2:j+1]]
   for(let i=0;i<N;i++){
    const k=i*3,d=offset[i]=.73*offset[i]+.27*blend[i]/degree[i]
    const nx=normal[k],ny=normal[k+1],nz=normal[k+2]
    // Project sliding onto the tangent plane and keep a positive local clearance.
    const slide=d*1000, out=-ny*slide+Math.abs(slide)*loose[i]*.35
    pos.setXYZ(i,origin[k]+nx*out,origin[k+1]+slide+ny*out,origin[k+2]+nz*out)
    if(chest[i]>.98)bust=Math.max(bust,Math.abs(d))
    if(loose[i]>.8)peak=Math.max(peak,Math.abs(d))
   }
   pos.needsUpdate=true
   cloth.userData.movimentoMM={busto:bust*1000,barra:peak*1000}
  }
  return step
}
