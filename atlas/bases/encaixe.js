// Common body vertex IDs, donor geometry and welded transition rings.
export function assembly(data,raw,atlas,reference,morph,guard){
 const ids=new Uint32Array(raw('ia').buffer),part=raw('which'),pieces=new Float32Array(raw('modules').buffer)
 const unpack=k=>Uint8Array.from(atob(atlas[k]),c=>c.charCodeAt(0))
 const rest=Float32Array.from(new Int16Array(unpack('p').buffer),x=>x/16)
 const idx=new Uint32Array(unpack('i').buffer),region=unpack('regions')
 const degree=new Uint16Array(rest.length/3),edit=rest.slice()
 for(const i of idx)degree[i]++
 function calculate(spec){
  const {point}=morph(spec),v=rest.slice()
  for(let j=0,i=0;j<rest.length;j+=3,i+=2)point(rest[j],rest[j+1],rest[j+2],region[i]/255,region[i+1]/255,v,j)
  for(let t=0;t<5;t++){
   edit.fill(0)
   for(let i=0;i<idx.length;i++){
    let j=3*idx[i],k=3*idx[i%3===2?i-2:i+1]
    for(let c=0;c<3;c++)edit[j+c]+=v[k+c]
   }
   for(let i=0;i<v.length;i+=3){
    let y=rest[i+1],a=(y<283||y>1630||Math.abs(rest[i])>356)?.06:.43
    for(let c=0;c<3;c++)v[i+c]+=a*(edit[i+c]/degree[i/3]-v[i+c])
   }
  }
  return v
 }
 const rings=Array.from({length:6},()=>[])
 function body(spec){
  const v=calculate(spec)
  guard(v,calculate({...spec,campo:undefined}),idx)
  return v
 }
 const baseline=body(reference)
 for(const i of data.se){
  const k=3*ids[i],x=baseline[k],y=baseline[k+1]
  rings[y>1.3?1:y>.5?x>0?2:3:x>0?4:5].push(k)
 }
 const groups=data.bones.map(({name})=>/^(Head|Jaw)$/.test(name)?1:/_(Hand|Thumb|Index|Middle|Ring|Pinky)/.test(name)?name[0]==='L'?2:3:/_(Foot|Ball|Toe)/.test(name)?name[0]==='L'?4:5:0)
 return function fit(spec,out){
  const v=body(spec),scale=spec.altura/reference.altura
  const transforms=rings.map((ring,r)=>{
   if(!r)return null
   const start=[0,0,0],end=[0,0,0]
   for(const k of ring)for(let j=0;j<3;j++){
    start[j]+=baseline[k+j]/ring.length
    end[j]+=v[k+j]/ring.length
   }
   const factor=scale*(r===1?1+.00115*(spec.cabeca-reference.cabeca):r<=3?1+.00185*(spec.mao-reference.mao):1+.0022*(spec.pe-reference.pe))
   return (j,a)=>end[j]+(a-start[j])*factor
  })
  for(let i=0;i<ids.length;i++)for(let j=0;j<3;j++)out[3*i+j]=v[3*ids[i]+j]
  data.se.forEach((i,t)=>{for(let j=0;j<3;j++)out[3*i+j]+=data.offset[t][j]*(j===1?-1:1)*scale*.001})
  for(let i=0;i<part.length;i++)for(let j=0;j<3;j++){
   const x=pieces[3*i+j]
   out[3*(i+ids.length)+j]=transforms[part[i]](j,(j===1?1705.6-x:x)*.001)
  }
  return pts=>groups.forEach((r,i)=>{
   if(!r)return
   const q=data.anchors[i].map((x,j)=>transforms[r](j,(j===1?1753-x:x)*reference.altura/174000))
   pts[i].set(...q)
  })
 }
}
