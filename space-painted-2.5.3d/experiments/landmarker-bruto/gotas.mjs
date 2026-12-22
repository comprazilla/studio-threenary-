import * as T from 'three'

// Traverse each guide triangle in strokes parallel to its shortest edge.
// Rest-space pigment is baked into the individual deposits once per character.
export function depositHead(geo,shell,paint,material){
 const xyz=[],rgb=[],diameter=[]
 const {data,width}=paint.image
 const light=new T.Vector3(-.45,.65,.65).normalize()
 const v=new T.Vector3(),n=v.clone(),q=v.clone()
 function deposit(g,facial){
   const pos=g.attributes.position,norm=g.attributes.softNormal||g.attributes.normal
   const p=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i))
   const normals=p.map((_,i)=>new T.Vector3().fromBufferAttribute(norm,i))
   const ids=g.index.array
   for(let i=0;i<ids.length;i+=3){
     let [a,b,c]=ids.subarray(i,i+3)
     for(let k=0;k<2;k++){
       const d=p[b].distanceToSquared(p[c])
       if(d<=p[a].distanceToSquared(p[b])&&d<=p[a].distanceToSquared(p[c]))break
       if(p[a].distanceToSquared(p[b])<p[a].distanceToSquared(p[c]))[a,c]=[c,a]
       else [a,b]=[b,a]
     }
     const pitch=facial?.0037:.008
     const rows=Math.ceil(Math.max(p[a].distanceTo(p[b]),p[a].distanceTo(p[c]))/pitch)||1
     const span=p[b].distanceTo(p[c])/pitch
     for(let r=0;r<=rows;r++){
       const u=r/rows,m=Math.ceil(u*span)
       for(let j=0;j<=m;j++){
         const t=m?u*j/m:0
         v.copy(p[a]).multiplyScalar(1-u).addScaledVector(p[b],u-t).addScaledVector(p[c],t)
         n.copy(normals[a]).multiplyScalar(1-u).addScaledVector(normals[b],u-t).addScaledVector(normals[c],t).normalize()
         const d=n.dot(light)
         const s=.7*T.MathUtils.smoothstep(d,-.45,.78)+.3*T.MathUtils.smoothstep(d,-.04,.26)
         const k=4*(Math.floor((v.y+1)*width/2)*width+Math.floor((v.x+1)*width/2))
         if(facial)q.set(data[k],data[k+1],data[k+2])
         else q.set(255,218,193)
         xyz.push(v.x,v.y,v.z)
         rgb.push(q.x*(.90+.10*s),q.y*(.76+.24*s),q.z*(.78+.22*s))
         diameter.push(pitch*51)
       }
     }
   }
 }
 deposit(geo,true)
 shell.traverse(o=>{if(o.isMesh)deposit(o.geometry,false)})
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('pigment',new T.BufferAttribute(new Uint8Array(new Uint8ClampedArray(rgb).buffer),3,true))
 g.setAttribute('diameter',new T.Float32BufferAttribute(diameter,1))
 return new T.Points(g,material)
}
