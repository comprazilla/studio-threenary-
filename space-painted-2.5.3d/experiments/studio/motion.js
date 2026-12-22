// Universal Animation Library [Standard], Quaternius · CC0 1.0 + Canonical CMU-FBX Universal Skeleton.
// Rotações globais com pivôs de repouso locais a cada personagem. Interpolação SLERP em tempo contínuo.
import { Vector3, Quaternion } from 'three'
import {clips} from './clips.js'
import {joint,parents,restPivots,legacyCount} from './skeleton.js'
import lunaRest from './luna-rest.json' with {type:'json'}

const stride=3+15*4
const CMU_JOINTS=19
const CMU_STRIDE=3+CMU_JOINTS*4
const Z_AXIS=new Vector3(0,0,1)

function armAtoT(from,to,side){
 const dx=to.x-from.x, dy=to.y-from.y
 const horiz=side*dx
 if(Math.hypot(horiz,dy)<1e-4)return new Quaternion()
 const ang=Math.atan2(dy,Math.max(1e-4,horiz))
 return new Quaternion().setFromAxisAngle(Z_AXIS,side===1?-ang:ang)
}

/**
 * Compiles any Canonical Universal CMU-FBX clip (baked or streamed live from Hugging Face)
 * onto the active character's rest pivots (`space-painted/humanoid/1`).
 */
export function compileUniversalCmuClip(rawClip,rig,rootScale=2.5){
 const rest=rig?.pivots??restPivots(lunaRest)
 const bin=Uint8Array.from(atob(rawClip.data),c=>c.charCodeAt(0))
 const view=new DataView(bin.buffer)
 const values=Float32Array.from({length:bin.length/2},(_,i)=>view.getInt16(i*2,true)/32767)
 const count=Math.max(1,Math.floor(values.length/CMU_STRIDE))

 const legScale=Math.max(.45,Math.min(1.6,(rest[0].y-Math.min(rest[11].y,rest[14].y))/.86))
 const qUpperR=armAtoT(rest[3],rest[4],-1), qForeR=armAtoT(rest[4],rest[5],-1)
 const qUpperL=armAtoT(rest[6],rest[7],1),  qForeL=armAtoT(rest[7],rest[8],1)
 const soles=[11,14].flatMap(j=>[-.115,.121].map(z=>[j,new Vector3(rest[j].x,0,z)]))

 // Pre-allocated scratch buffers (zero per-frame allocations)
 const qA=new Quaternion(), qB=new Quaternion(), qCur=Array.from({length:CMU_JOINTS},()=>new Quaternion())
 const qWork=new Quaternion(), pos=new Vector3(), tmp=new Vector3()
 const {lumbar,upperChest,neck}=joint
 const clavR=joint['clavicle.R'], clavL=joint['clavicle.L']

 // Hierarchical application order matching space-painted/humanoid/1
 const placeJoint=(M,idx,parentIdx,worldQ,rootDx=0,rootDy=0,rootDz=0)=>{
   pos.copy(rest[idx])
   if(parentIdx>=0)pos.applyMatrix4(M[parentIdx])
   else {pos.x+=rootDx;pos.y+=rootDy;pos.z+=rootDz}
   M[idx].makeRotationFromQuaternion(worldQ).setPosition(pos.sub(tmp.copy(rest[idx]).applyQuaternion(worldQ)))
 }

 function apply(t,M){
   const frame=((t%1)+1)%1*count
   const f0=Math.floor(frame)%count, f1=(f0+1)%count, u=frame-Math.floor(frame)
   const b0=f0*CMU_STRIDE, b1=f1*CMU_STRIDE
   const rx=((1-u)*values[b0]+u*values[b1])*rootScale*legScale
   const ry=((1-u)*values[b0+1]+u*values[b1+1])*rootScale*legScale
   const rz=((1-u)*values[b0+2]+u*values[b1+2])*rootScale*legScale

   for(let j=0;j<CMU_JOINTS;j++){
     const o0=b0+3+j*4, o1=b1+3+j*4
     qA.set(values[o0],values[o0+1],values[o0+2],values[o0+3]).normalize()
     qB.set(values[o1],values[o1+1],values[o1+2],values[o1+3]).normalize()
     qCur[j].copy(qA).slerp(qB,u).normalize()
   }

   // Core spine: hips(0) -> lumbar(17) -> chest(1) -> upperChest(18) -> neck(19) -> head(2)
   placeJoint(M,0,-1,qCur[0],rx,ry,rz)
   placeJoint(M,lumbar,0,qCur[1])
   placeJoint(M,1,lumbar,qWork.copy(qCur[1]).slerp(qCur[2],.6).normalize())
   placeJoint(M,upperChest,1,qCur[2])
   placeJoint(M,neck,upperChest,qCur[3])
   placeJoint(M,2,neck,qCur[4])
   M[15].copy(M[2]); M[16].copy(M[2])

   // Right arm: clavicle.R -> upperArm.R(3) -> forearm.R(4) -> hand.R(5)
   placeJoint(M,clavR,upperChest,qWork.copy(qCur[2]).slerp(qCur[5],.55).normalize())
   placeJoint(M,3,clavR,qWork.copy(qCur[6]).multiply(qUpperR).normalize())
   placeJoint(M,4,3,qWork.copy(qCur[7]).multiply(qForeR).normalize())
   placeJoint(M,5,4,qWork.copy(qCur[8]).multiply(qForeR).normalize())

   // Left arm: clavicle.L -> upperArm.L(6) -> forearm.L(7) -> hand.L(8)
   placeJoint(M,clavL,upperChest,qWork.copy(qCur[2]).slerp(qCur[9],.55).normalize())
   placeJoint(M,6,clavL,qWork.copy(qCur[10]).multiply(qUpperL).normalize())
   placeJoint(M,7,6,qWork.copy(qCur[11]).multiply(qForeL).normalize())
   placeJoint(M,8,7,qWork.copy(qCur[12]).multiply(qForeL).normalize())

   // Right leg: thigh.R(9) -> shin.R(10) -> foot.R(11)
   placeJoint(M,9,0,qCur[13])
   placeJoint(M,10,9,qCur[14])
   placeJoint(M,11,10,qWork.copy(qCur[14]).slerp(qCur[15],.82).normalize())

   // Left leg: thigh.L(12) -> shin.L(13) -> foot.L(14)
   placeJoint(M,12,0,qCur[16])
   placeJoint(M,13,12,qCur[17])
   placeJoint(M,14,13,qWork.copy(qCur[17]).slerp(qCur[18],.82).normalize())

   // Automatic floor contact (allows jumps upward while keeping stance feet grounded on Y=0)
   let floor=Infinity
   for(const [j,p] of soles)floor=Math.min(floor,tmp.copy(p).applyMatrix4(M[j]).y)
   const jumpLift=Math.max(0,ry-.035)
   const dy=jumpLift-floor
   for(const idx of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,lumbar,upperChest,neck,clavR,clavL]){
     M[idx].elements[13]+=dy
   }
 }
 apply.universal=true
 return {id:rawClip.id,name:rawClip.name,category:rawClip.category||'CMU-FBX',file:rawClip.file,duration:rawClip.duration,apply,cmu:true}
}

export async function loadMotion(rig){
 const rest=rig?.pivots??restPivots(lunaRest)
 const soles=[11,14].flatMap(j=>[-.115,.121].map(z=>[j,new Vector3(rest[j].x,0,z)]))
 const quaternius=clips.map(({id,name,duration,data})=>{
   const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
   const bytes=new DataView(raw.buffer)
   const values=Float32Array.from({length:raw.length/2},(_,i)=>bytes.getInt16(i*2,true)/32767)
   const count=values.length/stride
   const a=new Quaternion(),b=new Quaternion(),pos=new Vector3(),tmp=new Vector3()
   function apply(t,matrices){
     const frame=(t-Math.floor(t))*count
     const lo=Math.floor(frame)*stride,hi=(lo+stride)%values.length,u=frame-Math.floor(frame)
     const lerp=i=>(1-u)*values[lo+i]+u*values[hi+i]
     for(let j=0;j<15;j++){
       const offset=3+j*4
       a.fromArray(values,lo+offset).normalize()
       b.fromArray(values,hi+offset).normalize()
       a.slerp(b,u)
       pos.copy(rest[j])
       if(j)pos.applyMatrix4(matrices[parents[j]])
       else {pos.x+=lerp(0);pos.z+=lerp(2)}
       matrices[j].makeRotationFromQuaternion(a).setPosition(pos.sub(tmp.copy(rest[j]).applyQuaternion(a)))
     }
     matrices[15].copy(matrices[2])
     matrices[16].copy(matrices[2])
     let floor=Infinity
     for(const [j,p] of soles)floor=Math.min(floor,tmp.copy(p).applyMatrix4(matrices[j]).y)
     for(let i=0;i<legacyCount;i++)matrices[i].elements[13]+=lerp(1)-floor
   }
   return {name,duration,apply,id}
 })

 let cmuClips=[]
 try{
   const res=await fetch('/assets/cmu-universal-pack.json')
   if(res.ok){
     const pack=await res.json()
     const scale=pack.rootScaleMeters||2.5
     cmuClips=(pack.clips||[]).map(c=>compileUniversalCmuClip(c,rig,scale))
   }
 }catch(err){
   console.warn('Pacote CMU-FBX indisponível:',err)
 }

 return [...cmuClips,...quaternius]
}
