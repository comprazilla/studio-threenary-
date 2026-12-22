import * as T from 'three'
import {build as buildHair} from '../sora-final/hair.js'
import {build as buildTop} from '../sora-final/top.js'
import {build as buildShorts} from '../sora-final/shorts.js'
import {modelFace} from '../sora-manequim/face.js'
import {prepare,arm,unit as soraUnit} from '../sora-manequim/body.js'
import {createMotion} from '../maya-identidade/motion.js'

// Ordem glTF do Sora. Pescoço interpola entre o tronco e a cabeça.
const mapping={
 Pelve:'hips',Tronco:'chest','Pescoço':'chest','Cabeça':'head',
 Ombro1:'upperArm.L',Cotovelo1:'forearm.L',Pulso1:'hand.L',
 'Ombro-1':'upperArm.R','Cotovelo-1':'forearm.R','Pulso-1':'hand.R',
 Quadril1:'thigh.L',Joelho1:'shin.L',Tornozelo1:'foot.L',
 'Quadril-1':'thigh.R','Joelho-1':'shin.R','Tornozelo-1':'foot.R'
}
const V=()=>new T.Vector3(), Q=()=>new T.Quaternion()

async function readAsset(path){
 const res=await fetch(path)
 if(!res.ok)throw Error('Não foi possível carregar '+path)
 return path.endsWith('.json')?res.json():res.arrayBuffer()
}

async function loadSwatch(url){
 const image=new Image()
 image.src=url
 await image.decode()
 const {width,height}=image
 const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):Object.assign(document.createElement('canvas'),{width,height})
 const ctx=canvas.getContext('2d')
 ctx.drawImage(image,0,0)
 const {data}=ctx.getImageData(0,0,width,height)
 return (x,y)=>{
   const i=4*(T.MathUtils.clamp(Math.round(y),0,height-1)*width+T.MathUtils.clamp(Math.round(x),0,width-1))
   return [data[i],data[i+1],data[i+2]]
 }
}

function sampleCurve(points,t,closed=false){
 const n=points.length, u=T.MathUtils.clamp(t,0,1)*(closed?n:n-1)
 const k=Math.floor(u),s=u-k
 const at=i=>points[closed?(i+n)%n:T.MathUtils.clamp(i,0,n-1)]
 return [0,1].map(j=>{
   const a=at(k-1)[j],b=at(k)[j],c=at(k+1)[j],d=at(k+2)[j]
   return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)))
 })
}

function buildBodySurface(detail,groups,mask){
 const ids=[],indices=[],zones=[]
 for(const [tag,start,end] of groups){
   const before=ids.length
   const strips=tag==='ear'?4:2
   const step=tag==='ear'?2:tag==='head'?3:4
   for(let part=0;part<strips;part++){
     const length=(end-start)/strips
     const first=start+part*length,last=first+length
     let previous=[],row=0
     for(let a=first,b;a<last;a=b){
       b=a+1
       while(b<last&&detail.rest[3*b+1]===detail.rest[3*a+1])b++
       if(row++%step&&b!==last)continue
       const line=[]
       const count=Math.max(1,Math.ceil((b-a-1)/step))
       for(let j=0;j<=count;j++){
         const id=a+Math.round(j*(b-a-1)/count)
         line.push(mask[id]?-1:ids.length)
         if(!mask[id])ids.push(id)
       }
       let i=0,j=0
       while(previous.length&&(i<previous.length-1||j<line.length-1)){
         const x=previous[i],y=line[j]
         const next=(i+1)/(previous.length-1)<=(j+1)/(line.length-1)
         const z=next?previous[++i]:line[++j]
         if(x>=0&&y>=0&&z>=0){
           if(part%2)indices.push(x,y,z)
           else indices.push(x,z,y)
         }
       }
       previous=line
     }
   }
   zones.push([detail.bones[groups.findIndex(g=>g[0]===tag)][0],before,ids.length])
 }
 const rest=new Float32Array(ids.length*3),colors=new Uint8Array(rest.length)
 ids.forEach((id,i)=>{
   for(let k=0;k<3;k++){
     rest[3*i+k]=detail.rest[3*id+k]
     colors[3*i+k]=detail.base[3*id+k]
   }
 })
 return {rest,colors,indices,zones,name:'Sora · Corpo'}
}

async function buildProceduralSoraScene(){
 const [groups,rails,raw,iris,bodySheet,hairSheet]=await Promise.all([
   readAsset('/experiments/sora-manequim/groups.json'),
   readAsset('/experiments/sora-final/rails.json'),
   readAsset('/experiments/sora-manequim/pigment.bin'),
   readAsset('/experiments/sora-manequim/iris.bin'),
   loadSwatch('/src/assets/images/sora_datasheet_3views_1797003051879.jpg'),
   loadSwatch('/src/assets/images/sora_hair_headsheet_3views_1797003054452.jpg')
 ])
 const detail=prepare(new DataView(raw),groups)
 const face=modelFace(detail.rest,groups,soraUnit,new Uint8Array(iris))
 const neutral=face.xyz.slice(), neutralRGB=face.rgb.slice()
 const mask=new Uint8Array(detail.start)
 for(const [tag,a,b] of groups){
   if(tag!=='torso'&&tag!=='leg')continue
   for(let i=a;i<b;i++){
     const x=Math.abs(detail.rest[3*i])/soraUnit,y=753-detail.rest[3*i+1]/soraUnit
     if(tag==='torso'&&y>204&&y<284&&(y>231||x<34))mask[i]|=1
     if(y>=332-5*Math.min(1,x/54)**2&&y<=409-7*Math.min(1,x/67)**3)mask[i]|=2
   }
 }
 function section(tag,y){
   const {start,rows}=rails[tag],p=T.MathUtils.clamp(y-start,0,rows.length-1),a=Math.floor(p)
   const b=Math.min(a+1,rows.length-1)
   return rows[a].map((pair,i)=>pair.map((v,j)=>T.MathUtils.lerp(v,rows[b][i][j],p-a)))
 }
 const parts=[]
 function add(slot,zone,xyz,rgb,indices){
   const rest=Float32Array.from(xyz,(v,i)=>soraUnit*(i%3===1?753-v:v))
   parts.push({slot,zone,rest,colors:new Uint8Array(new Uint8ClampedArray(rgb).buffer),indices:Array.from(indices)})
 }
 const ctx={section,curve:sampleCurve,add,sample:bodySheet}
 buildTop(ctx)
 buildShorts(ctx)
 buildHair({...ctx,sample:hairSheet})
 const n=detail.start
 const shapes=[
   ...parts,
   buildBodySurface(detail,groups,mask),
   {rest:detail.rest.slice(n*3),colors:detail.base.slice(n*3),indices:detail.extra.indices,
    zones:detail.bones.slice(groups.length).map(([zone,a,b])=>[zone,a-n,b-n]),name:'Sora · Extremidades'},
   {rest:neutral,colors:neutralRGB,indices:face.indices,zone:'Rosto',name:'Sora · Expressões'}
 ]
 const root=new T.Group()
 const soraRig=createMotion(new Float32Array(0),[],arm)
 root.add(soraRig.bones[0])
 const linear=Array.from({length:256},(_,i)=>new T.Color(i/255,0,0).convertSRGBToLinear().r)
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 for(const part of shapes){
   const {rest,colors,indices,zones,slot,zone}=part
   const g=new T.BufferGeometry(), count=rest.length/3
   g.setAttribute('position',new T.BufferAttribute(rest.slice(),3))
   g.setIndex(indices)
   const rgb=new Float32Array(colors.length)
   for(let i=0;i<colors.length;i++)rgb[i]=linear[colors[i]]
   g.setAttribute('color',new T.BufferAttribute(rgb,3))
   const {skin}=createMotion(rest,zones??[[slot==='hair'?'Crânio':zone,0,count]],arm)
   const joints=new Uint16Array(count*4),weights=new Float32Array(count*4)
   for(let i=0;i<count;i++){
     joints[4*i]=skin.from[i];joints[4*i+1]=skin.to[i]
     weights[4*i]=1-skin.weight[i];weights[4*i+1]=skin.weight[i]
   }
   g.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
   g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
   if(zone==='Rosto'){
     const before=face.xyz.slice(),ink=face.rgb.slice()
     g.morphTargetsRelative=true
     g.morphAttributes.position=['blink','mouth','smile','brow'].map(name=>{
       face.update({[name]:1})
       const delta=Float32Array.from(face.xyz,(x,i)=>x-neutral[i])
       const attribute=new T.BufferAttribute(delta,3)
       attribute.name=name
       return attribute
     })
     face.xyz.set(before);face.rgb.set(ink)
   }
   const mesh=new T.SkinnedMesh(g,material)
   mesh.name=part.name??slot+' · '+zone
   mesh.bind(soraRig.skeleton,new T.Matrix4())
   if(zone==='Rosto')mesh.updateMorphTargets()
   root.add(mesh)
 }
 return root
}

// Inversão da guia de sora-manequim/body.js. Fechamento como alvo de
// forma antes do skin, conservando unhas e polpas da mesma malha.
function prepareGrip(mesh){
 const g=mesh.geometry, pos=g.attributes.position
 const delta=new Float32Array(pos.count*3), unit=1.68/708
 for(let i=0;i<pos.count;i++){
   const p=V().fromBufferAttribute(pos,i)
   if(p.y<.55)continue
   const u=Math.abs(p.x)/unit-130, v=p.y/unit-392
   let x=155+(.74*u+.14*v)/.5376, y=582+(.14*u-.70*v)/.5376
   let z=26+(p.z/unit-3+.05*(y-582))/.76
   const start=y
   if(x>182&&y<623){
     const a=T.MathUtils.smoothstep(x,182,206)
     x-=34*a
     z+=15*a
     y+=7*a
   }else if(y>619){
     x-=(x-165)*.57*T.MathUtils.smoothstep(y,623,665)
     for(const [pivot,height,angle] of [[655,40,.97],[643,37,1.37],[626,36,1.29]]){
       const t=angle*T.MathUtils.smoothstep(start,pivot-5,pivot+5)
       const dy=y-pivot,dz=z-height
       y=pivot+dy*Math.cos(t)-dz*Math.sin(t)
       z=height+dz*Math.cos(t)+dy*Math.sin(t)
     }
   }else continue
   delta[i*3]=Math.sign(p.x)*(130+.70*(x-155)+.14*(y-582))*unit-p.x
   delta[i*3+1]=(392-.74*(y-582)+.14*(x-155))*unit-p.y
   delta[i*3+2]=(3+.76*(z-26)-.05*(y-582))*unit-p.z
 }
 g.morphTargetsRelative=true
 g.morphAttributes.position=[new T.BufferAttribute(delta,3)]
 mesh.updateMorphTargets()
}

export async function loadSora(rig){
 const object=await buildProceduralSoraScene()
 const meshes=[]
 let count=0
 object.traverse(m=>{
   if(!m.isSkinnedMesh)return
   meshes.push(m)
   count+=m.geometry.attributes.position.count
   m.frustumCulled=false
 })
 const [top,shorts,cap,fringe,bob,,feet,face]=meshes
 prepareGrip(feet)
 const actual=top.skeleton.bones
 const bones=Object.keys(mapping).map(name=>actual.find(b=>b.name===name))
 const source=Object.values(mapping).map(id=>rig.joint[id])
 if(bones.length!==actual.length||bones.includes(undefined)||source.includes(undefined))throw Error('Esqueleto da Sora incompatível')
 const names=bones.map(b=>b.name.replace(/-1$/,' D').replace(/1$/,' E'))
 const parents=bones.map(b=>bones.indexOf(b.parent))
 object.updateMatrixWorld(true)
 const rest=bones.map(b=>b.getWorldPosition(V()))
 const rotations=bones.map(Q)
 const {pivots,matrices}=rig
 const ratio=rest[0].y/pivots[0].y
 // Corrigir os ângulos da pose A nos dois elos de cada braço e perna.
 const correction=bones.map(Q)
 for(const i of [4,5,7,8,10,11,13,14]){
   const j=source[i]
   const from=V().subVectors(rest[i+1],rest[i]).normalize()
   const to=V().subVectors(pivots[j+1],pivots[j]).normalize()
   correction[i].setFromUnitVectors(from,to)
 }
 correction[6].copy(correction[5])
 correction[9].copy(correction[8])
 // Pontos extremos das solas no espaço de cada tornozelo.
 const soles=[]
 const attr=feet.geometry.attributes.position
 for(const side of [12,15]){
   const grid=new Map()
   for(let i=0;i<attr.count;i++){
     const p=V().fromBufferAttribute(attr,i)
     if(p.y>.085||Math.sign(p.x)!==Math.sign(rest[side].x))continue
     const cell=Math.round(p.z*100)*100+Math.round(p.x*100)
     if(!grid.has(cell)||grid.get(cell).y>p.y)grid.set(cell,p)
   }
   for(const point of grid.values())soles.push([side,point.sub(rest[side])])
 }
 const jointsLocal=bones.map(V)
 const tmp=V()
 function animate(){
   bones[0].position.copy(pivots[0]).applyMatrix4(matrices[0]).sub(pivots[0]).multiplyScalar(ratio).add(rest[0])
   bones.forEach((bone,i)=>{
     const world=rotations[i].setFromRotationMatrix(matrices[source[i]])
     if(i===2)world.slerp(Q().setFromRotationMatrix(matrices[rig.joint.head]),.55)
     world.multiply(correction[i]).normalize()
     const parent=parents[i]
     if(parent<0){
       bone.quaternion.copy(world)
       jointsLocal[i].copy(bone.position)
     }else{
       bone.quaternion.copy(rotations[parent]).invert().multiply(world)
       jointsLocal[i].copy(bone.position).applyQuaternion(rotations[parent]).add(jointsLocal[parent])
     }
   })
   let floor=Infinity
   for(const [i,p] of soles)floor=Math.min(floor,tmp.copy(p).applyQuaternion(rotations[i]).y+jointsLocal[i].y)
   bones[0].position.y-=floor
   for(const p of jointsLocal)p.y-=floor
 }
 // A cor de vértice do glTF é linear. Reaplicar a paleta sobre a pintura
 // original a cada mudança evita acumular matizes entre trocas.
 const layers=[top,shorts,cap,fringe,bob]
 const originals=layers.map(m=>m.geometry.attributes.color.array.slice())
 const levels=[.078,.062,.09,.09,.09]
 function tint(index,hex){
   const attr=layers[index].geometry.attributes.color, src=originals[index]
   if(!hex)attr.array.set(src)
   else{
     const c=new T.Color(hex)
     for(let i=0;i<src.length;i+=3){
       const l=.2126*src[i]+.7152*src[i+1]+.0722*src[i+2]
       const shade=(l/levels[index])**.76,shine=Math.max(0,l-.16)*.45
       attr.array[i]=c.r*shade+shine
       attr.array[i+1]=c.g*shade+shine
       attr.array[i+2]=c.b*shade+shine
     }
   }
   attr.needsUpdate=true
 }
 let palette
 function update(opts={}){
   animate()
   feet.morphTargetInfluences[0]=opts.mode==='punch'||opts.mode?.startsWith('Punch')?1:opts.grip??0
   cap.visible=fringe.visible=opts.hair!=='none'
   bob.visible=(opts.hair??'long')==='long'
   const {hairColor,outfitColor,outfit}=opts
   const key=[hairColor,outfitColor,outfit].join('|')
   if(palette!==key){
     palette=key
     const base=outfitColor||(outfit==='mono'?'#394257':outfit==='contrast'?'#d64432':'')
     tint(0,base)
     tint(1,outfit==='mono'?base:outfit==='contrast'?'#e8dbbe':'')
     for(const i of [2,3,4])tint(i,hairColor)
   }
   const expressions={blink:opts.blink,mouth:opts.talk,smile:opts.smile,brow:opts.brow}
   for(const [name,val] of Object.entries(expressions))
     face.morphTargetInfluences[face.morphTargetDictionary[name]]=val??0
 }
 update()
 return {object,count,names,parents,joints:()=>jointsLocal.map(p=>p.clone()),update}
}
