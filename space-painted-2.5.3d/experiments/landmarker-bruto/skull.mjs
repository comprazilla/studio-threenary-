import * as T from 'three'

// O primeiro e o último marco são comuns aos dois lados.
const sides=[
 [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152],
 [10,109,67,103,54,21,162,127,234,93,132,58,172,136,150,149,176,148,152]
]
function surface(vertices,indices){
 const g=new T.BufferGeometry().setFromPoints(vertices)
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

// A hélice e o lóbulo têm volumes distintos. A cavidade recua até a raiz.
function ear(p,sign,material){
 const points=[],faces=[]
 const add=(x,y,z)=>points.push(new T.Vector3(p.x+sign*x,p.y+y,p.z+z))-1
 const contour=[
 [.01,.08,.076],[.077,.164,.067],[.146,.192,.013],[.191,.166,-.064],
 [.196,.107,-.116],[.177,.032,-.137],[.151,-.058,-.114],[.127,-.129,-.066],
 [.105,-.181,-.015],[.076,-.197,.029],[.047,-.173,.061],[.019,-.108,.07],
 [.025,-.054,.078],[.007,.012,.047]
 ]
 const outer=contour.map(a=>add(...a))
 const ridge=contour.map(([x,y,z])=>add(x+.019,y*.79,z*.79))
 const bowl=contour.map(([x,y,z])=>add(.047+.4*x,.53*y,.48*z))
 const back=contour.map(([x,y,z])=>add(x*.61-.058,.85*y,.88*z))
 const root=add(-.088,0,.008),canal=add(.064,-.021,.025)
 const tri=(a,b,c)=>sign<0?faces.push(a,b,c):faces.push(a,c,b)
 for(let i=0;i<outer.length;i++){
   const j=(i+1)%outer.length
   for(const [a,b] of [[back,outer],[outer,ridge],[ridge,bowl]]){
     tri(a[i],a[j],b[i]);tri(b[i],a[j],b[j])
   }
   tri(bowl[i],bowl[j],canal)
   tri(back[j],back[i],root)
 }
 return new T.Mesh(surface(points,faces),material)
}

export function skull(geo,material){
 const group=new T.Group()
 const vertices=[],indices=[],seam=new Map()
 const add=v=>vertices.push(v)-1
 function landmark(i){
   if(!seam.has(i))seam.set(i,add(new T.Vector3().fromBufferAttribute(geo.attributes.position,i)))
   return seam.get(i)
 }
 const brow=landmark(10),chin=landmark(152)
 const front=vertices[brow],jaw=vertices[chin]
 const median=[brow,...[
   [front.y+.165,front.z-.102],[1.135,.302],[1.26,.057],[1.335,-.22],
   [1.35,-.47],[1.318,-.763],[1.217,-1.013],[1.037,-1.25],
   [.802,-1.425],[.525,-1.519],[.25,-1.55],[.007,-1.517],
   [-.208,-1.428],[-.402,-1.245],[-.508,-1.02],[-.565,-.735],
   [jaw.y+.13,jaw.z-.201]
 ].map(([y,z])=>add(new T.Vector3(0,y,z))),chin]

 sides.forEach((ids,k)=>{
   const sign=k===0?1:-1
   const rim=ids.map(landmark)
   const temple=vertices[rim[6]],joint=vertices[rim[10]]
   const width=Math.abs(temple.x)/.79
   // Trajetória da têmpora, parietal e occipital. Os caminhos convergem no mento.
   const path=coords=>[brow,...coords.map(([x,y,z])=>add(new T.Vector3(sign*x*width,y,z))),chin]
   const temporal=path([
     [.26,.94,.45],[.47,.926,.361],[.649,.87,.208],[.75,.787,.008],
     [.811,.669,-.196],[.829,.526,-.392],[.82,.343,-.562],[.794,.176,-.653],
     [.752,.024,-.711],[.694,-.114,-.736],[.619,-.268,-.707],[.528,-.39,-.633],
     [.44,-.484,-.561],[.35,-.555,-.486],[.265,-.61,-.423],[.185,-.665,-.36],[.096,-.718,-.304]
   ])
   const parietal=path([
     [.209,1.028,.373],[.404,1.052,.226],[.554,1.023,.047],[.695,.946,-.193],
     [.773,.82,-.427],[.805,.659,-.622],[.811,.458,-.778],[.77,.232,-.892],
     [.723,.048,-.955],[.651,-.105,-.983],[.557,-.24,-.965],[.463,-.349,-.877],
     [.387,-.43,-.769],[.318,-.499,-.664],[.235,-.55,-.566],[.155,-.613,-.465],[.08,-.701,-.34]
   ])
   const occipital=path([
     [.11,1.025,.409],[.218,1.116,.264],[.326,1.177,.037],[.409,1.197,-.199],
     [.481,1.151,-.479],[.543,1.061,-.722],[.581,.908,-.956],[.598,.698,-1.136],
     [.577,.46,-1.262],[.526,.225,-1.334],[.454,.024,-1.364],[.389,-.157,-1.322],
     [.329,-.306,-1.19],[.256,-.438,-1.023],[.18,-.518,-.807],[.109,-.568,-.621],[.05,-.687,-.38]
   ])
   const tri=(a,b,c)=>sign>0?indices.push(a,b,c):indices.push(a,c,b)
   let previous=rim
   for(const next of [temporal,parietal,occipital,median]){
     for(let i=1;i<next.length;i++){
       if(i!==18)tri(previous[i-1],previous[i],next[i])
       if(i!==1)tri(previous[i-1],next[i],next[i-1])
     }
     previous=next
   }
   const pinna=ear(vertices[rim[9]].clone().lerp(joint,.25),sign,material)
   pinna.name=sign>0?'Orelha esquerda':'Orelha direita'
   group.add(pinna)
 })
 const shell=surface(vertices,indices)
 const normals=shell.attributes.normal
 const source=geo.attributes.softNormal||geo.attributes.normal
 for(const [i,j] of seam)normals.setXYZ(j,source.getX(i),source.getY(i),source.getZ(i))
 // Interpolação de Hermite nas faces amplas do crânio. Mantém a borda intacta.
 const fixed=new Set(seam.values()), splits=new Map(), smooth=[]
 const n=i=>new T.Vector3().fromBufferAttribute(normals,i)
 function midpoint(a,b){
   if(fixed.has(a)&&fixed.has(b))return null
   const key=Math.min(a,b)*normals.count+Math.max(a,b)
   const na=n(a), nb=n(b), delta=vertices[b].clone().sub(vertices[a])
   const pos=vertices[a].clone().lerp(vertices[b],.5)
   pos.addScaledVector(na,-delta.dot(na)/8).addScaledVector(nb,delta.dot(nb)/8)
   if(!splits.has(key))splits.set(key,add(pos))
   return splits.get(key)
 }
 for(let i=0;i<indices.length;i+=3){
   let [a,b,c]=indices.slice(i,i+3)
   for(let j=0;j<2;j++)if(fixed.has(c))[a,b,c]=[c,a,b]
   const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a)
   if(ab===null)smooth.push(a,b,bc,a,bc,ca,ca,bc,c)
   else smooth.push(a,ab,ca,ab,b,bc,ab,bc,ca,ca,bc,c)
 }
 shell.dispose()
 // Suaviza a linha central do topo sem deslocar a borda da face.
 const adjacent=vertices.map(()=>new Set())
 for(let i=0;i<smooth.length;i+=3){
   const face=smooth.slice(i,i+3)
   for(const a of face)for(const b of face)if(a!==b)adjacent[a].add(b)
 }
 for(let pass=0;pass<4;pass++){
   const old=vertices.map(v=>v.clone())
   vertices.forEach((point,i)=>{
     if(fixed.has(i))return
     const strength=.66*T.MathUtils.smoothstep(point.y,.87,1.22)
     if(!strength)return
     const avg=new T.Vector3()
     for(const j of adjacent[i])avg.add(old[j])
     point.lerp(avg.multiplyScalar(1/adjacent[i].size),strength)
   })
 }
 // Relax only the new submental surface. Preserve the entire mask seam.
 for(let pass=0;pass<7;pass++){
   const old=vertices.map(v=>v.clone())
   vertices.forEach((point,i)=>{
     if(fixed.has(i))return
     const strength=.58*T.MathUtils.smoothstep(-point.y,.32,.65)
     if(!strength||!adjacent[i].size)return
     const avg=new T.Vector3()
     for(const j of adjacent[i])avg.add(old[j])
     point.lerp(avg.multiplyScalar(1/adjacent[i].size),strength)
   })
 }
 const refined=surface(vertices,smooth)
 for(const j of fixed)refined.attributes.normal.setXYZ(j,normals.getX(j),normals.getY(j),normals.getZ(j))
 const mesh=new T.Mesh(refined,material)
 mesh.name='Crânio e mandíbula'
 group.add(mesh)
 return group
}
