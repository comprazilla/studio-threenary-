import * as T from 'three'
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Cut triangles along the existing patterns, keeping the skeleton and shoulder correctives.
export function tecido(body,src,layers,part){
 const base=body.geometry,uv=base.attributes.uv.array
 const mats=layers.map(({tex})=>new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,alphaTest:.23,roughness:.95}))
 let cloth,sim,settings
 function recut(opts){
  settings=opts
  if(cloth){body.remove(cloth);cloth.geometry.dispose()}
  const geo=new T.BufferGeometry(),tri=[],lookup=new Map(),samples=[]
  const ids=base.index.array
  for(let side=0;side<2;side++){
   const group=base.groups[side],start=tri.length
   const {ctx}=layers[side],{width:w,height:h}=ctx.canvas,rgba=ctx.getImageData(0,0,w,h).data
   function hit(i,j,t){
    const x=Math.floor(w*(uv[i*2]+(uv[j*2]-uv[i*2])*t)),y=Math.floor(h*(1-uv[i*2+1]-(uv[j*2+1]-uv[i*2+1])*t))
    return rgba[4*(x+w*y)+3]>104
   }
   const inside=Uint8Array.from({length:uv.length/2},(_,i)=>+hit(i,i,0))
   function vertex(i,j=i){
    const k=i===j?i:100000+Math.min(i,j)*65536+Math.max(i,j)
    if(!lookup.has(k)){
     let t=0
     if(i!==j){
      let lo=0,hi=1
      for(let q=0;q<7;q++){
       let mid=(lo+hi)*.5
       if(hit(i,j,mid)===!!inside[i])lo=mid;else hi=mid
      }
      t=(lo+hi)*.5
     }
     lookup.set(k,samples.length);samples.push([i,j,t])
    }
    return lookup.get(k)
   }
   for(let f=group.start;f<group.start+group.count;f+=3){
    if(!(inside[ids[f]]||inside[ids[f+1]]||inside[ids[f+2]]))continue
    const poly=[]
    for(let k=0;k<3;k++){
     const i=ids[f+k],j=ids[f+(k+1)%3]
     if(inside[i])poly.push(vertex(i))
     if(inside[i]!==inside[j])poly.push(vertex(i,j))
    }
    for(let k=2;k<poly.length;k++)tri.push(poly[0],poly[k-1],poly[k])
   }
   geo.addGroup(start,tri.length-start,side)
  }
  geo.setIndex(tri)
  const N=samples.length
  function interp(a,stride=3){
   let out=new Float32Array(N*stride)
   samples.forEach(([i,j,t],v)=>{for(let c=0;c<stride;c++)out[stride*v+c]=a[stride*i+c]*(1-t)+a[stride*j+c]*t})
   return out
  }
  const origin=interp(base.attributes.position.array),normal=interp(base.attributes.normal.array),local=interp(src)
  const joints=new Uint16Array(N*4),weights=new Float32Array(N*4)
  const joint=base.attributes.skinIndex.array,weight=base.attributes.skinWeight.array
  samples.forEach(([i,j,t],v)=>{
   let links=new Map()
   for(let n=0;n<4;n++)for(let p of [i,j]){
    const id=joint[4*p+n]
    links.set(id,(links.get(id)||0)+weight[4*p+n]*(p===i?1-t:t))
   }
   Array.from(links).sort((a,b)=>b[1]-a[1]).slice(0,4).forEach(([b,x],k)=>{joints[v*4+k]=b;weights[v*4+k]=x})
  })
  geo.setAttribute('position',new T.BufferAttribute(origin.slice(),3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('normal',new T.BufferAttribute(normal.slice(),3))
  geo.setAttribute('uv',new T.BufferAttribute(interp(uv,2),2))
  geo.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
  geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  geo.morphTargetsRelative=true
  geo.morphAttributes.position=base.morphAttributes.position.map(a=>{let b=new T.BufferAttribute(interp(a.array),3);b.name=a.name;return b})
  cloth=new T.SkinnedMesh(geo,mats);cloth.name='Brasa_'+part;cloth.frustumCulled=false
  cloth.normalizeSkinWeights();body.add(cloth);cloth.bind(body.skeleton,new T.Matrix4())
  cloth.morphTargetInfluences=body.morphTargetInfluences
  const arr=()=>new Float32Array(N)
  const offset=arr(),speed=arr(),prev=arr(),lastV=arr(),pin=arr(),loose=arr(),chest=arr(),blend=arr(),degree=arr()
  const edges=geo.index.array
  for(const v of edges)degree[v]++
  for(let i=0;i<N;i++){
   const x=Math.abs(local[i*3]),y=local[i*3+1],z=local[i*3+2]
   const flap=1-smooth(0,110,Math.abs(y-(555+1.69*opts.blusa)))
   const hem=1-smooth(0,140,Math.abs(y-(896+7.24*opts.barra)))
   chest[i]=smooth(340,395,y)*smooth(555,505,y)*smooth(8,62,z)*smooth(148,110,x)
   pin[i]=Math.max(smooth(395,333,y),smooth(63,15,Math.abs(y-694)),smooth(142,193,x)*.94)
   if(part==='Cinto'||part==='Braceletes')pin[i]=1
   if(part==='Blusa'&&opts.aventura)pin[i]=Math.max(pin[i],smooth(595,622,y)*smooth(707,670,y))
   loose[i]=(part==='Blusa'?flap:hem)*(1-pin[i])
  }
  // Span the sternum under tension, keeping the original attachment coordinates.
  const span=arr()
  if(part==='Blusa'){
   const tmp=arr()
   for(let pass=0;pass<14;pass++){
    tmp.fill(0)
    for(let j=0;j<edges.length;j++){
     const v=edges[j%3===2?j-2:j+1]
     tmp[edges[j]]+=origin[v*3+2]+span[v]
    }
    for(let i=0;i<N;i++){
     const x=Math.abs(local[i*3]),f=chest[i]*smooth(64,18,x)
     span[i]+=f*.71*Math.max(0,tmp[i]/degree[i]-origin[i*3+2]-span[i])
    }
   }
  }
  let ready=false
  const v=new T.Vector3()
  function step(dt){
   const mag=settings.ima*.01,gap=settings.folga*.001
   const pos=geo.attributes.position
   let peak=0,bust=0
   const reset=!ready||!dt||dt>.2
   const steps=Math.ceil(dt*120)||1,h=dt/steps
   for(let i=0;i<N;i++){
    const k=i*3,hold=Math.max(pin[i],mag*chest[i])
    // Measure actual motion of the attachment point, independent of the action being played.
    v.fromArray(origin,k)
    cloth.applyBoneTransform(i,v)
    const vy=reset?0:(v.y-prev[i])/dt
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
    const spacing=part==='Cinto'?.009:part==='Blusa'?.005*smooth(625,676,local[k+1]):0
    const lift=spacing+gap*(1-.55*pin[i])+.001+loose[i]*(.004+Math.abs(d)*.54)
    const out=lift-ny*d
    pos.setXYZ(i,origin[k]+nx*out,origin[k+1]+d+ny*out,origin[k+2]+nz*out+span[i])
    if(chest[i]>.98)bust=Math.max(bust,Math.abs(d))
    if(loose[i]>.8)peak=Math.max(peak,Math.abs(d))
   }
   if(part==='Blusa'&&reset)geo.computeVertexNormals()
   pos.needsUpdate=true
   cloth.userData.movimentoMM={busto:bust*1000,barra:peak*1000}
  }
  sim=step;step(0)
 }
 return {recut,step:dt=>sim?.(dt),set(a){settings=a},get mesh(){return cloth},
  surface(i){mats.forEach((m,j)=>{m.wireframe=i===2;m.map=i?null:layers[j].tex;m.color.set(i===1?0x94a4a1:i===2?0x984220:0xffffff);m.needsUpdate=true})},

  dispose(){cloth?.geometry.dispose();mats.forEach(m=>m.dispose())}}
}
