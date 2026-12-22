import * as T from 'three'

// Coordinates of the frontal study. The side drawing in loomis.mjs places
// brow at (690,212) and chin at (703,302), looking left.
export function alignMask(geo){
 const attr=geo.attributes.position
 const points=Array.from({length:attr.count},(_,i)=>new T.Vector3(
   508+76*attr.getX(i),240-76*attr.getY(i),31+69*attr.getZ(i)))
 const midpoint=(a,b)=>points[a].clone().lerp(points[b],.5)
 const left=midpoint(159,145),right=midpoint(386,374)
 const center=left.clone().lerp(right,.5)
 const roll=-Math.atan2(right.y-left.y,right.x-left.x)
 const axis=new T.Vector3(0,0,1)
 for(const p of points)p.sub(center).applyAxisAngle(axis,roll)
 const level=points.map(p=>p.y)
 const chin=points[152],brow=points[9]
 const pitch=Math.atan2(brow.z-chin.z,chin.y-brow.y)-Math.atan2(13,90)
 axis.set(1,0,0)
 for(const p of points)p.applyAxisAngle(axis,pitch)
 const offsetZ=53-chin.z
 // Fit the vertical spacing to the drawing after rotation. Keep the eye
 // centres level and the facial landmarks in the same relative order.
 const anchors=[[points[10].y,176],[brow.y,206],[0,224],[points[2].y,257],[points[13].y,275],[chin.y,302]]
 function height(y){
   let i=1
   while(i<anchors.length-1&&anchors[i][0]<y)i++
   const [a,start]=anchors[i-1],[b,end]=anchors[i]
   return T.MathUtils.lerp(start,end,(y-a)/(b-a))
 }
 for(const [i,p] of points.entries()){
   const x=p.x+508
   // Blend into the fixed temple and ear roots at the rear of the mask.
   const weight=T.MathUtils.smoothstep(p.z+offsetZ,5,42)
   // Keep the source eyelid opening and the curve of the lips when
   // correcting pitch. Both are shallow regions compared to the nose.
   const eye=(1-T.MathUtils.smoothstep(Math.abs(Math.abs(p.x)-30),17,24))*
     (1-T.MathUtils.smoothstep(Math.abs(level[i]),9,17))
   const lip=(1-T.MathUtils.smoothstep(Math.abs(p.x),16,24))*
     (1-T.MathUtils.smoothstep(Math.abs(level[i]-level[13]),6,12))
   let projected=T.MathUtils.lerp(height(p.y),224+level[i],eye)
   projected=T.MathUtils.lerp(projected,275+level[i]-level[13],lip)
   const y=T.MathUtils.lerp(240-76*attr.getY(i),projected,weight)
   // Leave the crown and ear roots in the original frame. Ease the lower
   // jaw toward the neck behind the chin to keep the profile continuous.
   const depth=p.z+offsetZ
   const jaw=T.MathUtils.smoothstep(y,251,302)
   const z=T.MathUtils.lerp(31+69*attr.getZ(i),depth-2-5*jaw,weight)
   attr.setXYZ(i,(x-508)/76,(240-y)/76,(z-31)/69)
 }
 geo.computeBoundingBox()
 geo.computeVertexNormals()
 return {roll:roll*180/Math.PI,pitch:pitch*180/Math.PI}
}
