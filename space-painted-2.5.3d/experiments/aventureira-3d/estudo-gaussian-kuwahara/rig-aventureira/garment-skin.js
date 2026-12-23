// Rest-space garment attachments: outer garment vertices follow the actual
// deformed underlying skin, with their original spatial offsets preserved.
const rigGarmentPack=JSON.parse(yA('rigGarmentBind').textContent);yA('rigGarmentBind').remove();
const rigBodyBinding=rigWeights.find(o=>o.r.kind==='body'),rigClothBindings=[];
for(const p of rigGarmentPack){
 const r=bodyMeshes.find(o=>o.mesh.name==='wardrobe:'+p.name);if(!r)continue;
 const ids=new Uint16Array(await unzip64(p.data)),weights=new Float32Array(p.n*3),offsets=new Float32Array(p.n*3);
 const br=rigBodyBinding.r.rest;
 for(let i=0;i<p.n;i++){const k=i*3;let sum=0,ax=0,ay=0,az=0;
  for(let j=0;j<3;j++){const q=ids[k+j]*3,dx=r.rest[k]-br[q],dy=r.rest[k+1]-br[q+1],dz=r.rest[k+2]-br[q+2];const w=1/(dx*dx+dy*dy+dz*dz+.00005);weights[k+j]=w;sum+=w;}
  for(let j=0;j<3;j++){const q=ids[k+j]*3,w=weights[k+j]/sum;weights[k+j]=w;ax+=br[q]*w;ay+=br[q+1]*w;az+=br[q+2]*w;}
  offsets[k]=r.rest[k]-ax;offsets[k+1]=r.rest[k+1]-ay;offsets[k+2]=r.rest[k+2]-az;
 }
 rigClothBindings.push({r,ids,weights,offsets});
}
const rigClothBaseUpdate=updateSolidBody;
const rigOffset=new U(),rigOffsetA=new U(),rigOffsetB=new U(),rigAcc=new U(),rigAnchor=new U(),rigResult=new U();
function rigRotateOffset(v,b,w,out){if(b===0){out.copy(v).applyQuaternion(rigPq);if(w>0)out.lerp(rigTmpC.copy(v).applyQuaternion(rigCq),w);}else out.copy(v).applyQuaternion(dE[b]);return out;}
function rigClothUpdate(){
 const body=rigBodyBinding.r.mesh.geometry.attributes.position.array,inf=rigBodyBinding.inf;
 for(const {r,ids,weights,offsets} of rigClothBindings){
  if(!r.mesh.visible)continue;
  const pos=r.mesh.geometry.attributes.position.array;
  if(r.layer==='panels'||r.layer==='innerSkirt'){
   // Both independent skirt layers use the SAME continuous drape deformation,
   // rather than independently snapping to different underlying points.
   // Smooth side blending keeps the central gap from tearing; extra outward
   // clearance is pose-driven, and the outer panel stays over the inner layer.
   const L=gt[-1].D,R=gt[1].D;
   const bend=Math.max(rigLastState.action==='crouch' ? Math.sin(Math.PI*rigLastState.time/4)**2:0,.35*Math.max(dE[L].angleTo(rigPq),dE[R].angleTo(rigPq)));
   for(let i=0;i<r.rest.length/3;i++){
    const k=i*3,x=r.rest[k]/Lg,y=1699-r.rest[k+1]/Lg,z=r.rest[k+2]/Lg,side=rigSM(-38,38,x);
    const w=rigSM(900,1040,y)*.94,fall=rigSM(920,1050,y);
    rigOffset.set(r.rest[k],r.rest[k+1]-qQ,r.rest[k+2]);
    rigAnchor.copy(rigOffset).applyQuaternion(rigPq).add(rigPt);
    rigOffsetA.copy(rigOffset).applyQuaternion(dE[L]).add(We[L]);
    rigOffsetB.copy(rigOffset).applyQuaternion(dE[R]).add(We[R]);
    rigAnchor.lerp(rigOffsetA.lerp(rigOffsetB,side),w);
    rigAcc.set(x/115,0,(z+4)/77).normalize();
    rigOffsetA.copy(rigAcc).applyQuaternion(dE[L]);rigOffsetB.copy(rigAcc).applyQuaternion(dE[R]);
    rigAcc.applyQuaternion(rigPq).lerp(rigOffsetA.lerp(rigOffsetB,side),w).normalize();
    let extra=bend*fall*(r.layer==='panels'?.048:.041);
    rigAnchor.addScaledVector(rigAcc,extra);
    pos[k]=rigAnchor.x;pos[k+1]=rigAnchor.y+qQ;pos[k+2]=rigAnchor.z;
   }
   r.mesh.geometry.attributes.position.needsUpdate=true;if(solidStyle!=='paint')r.mesh.geometry.computeVertexNormals();continue;
  }
  for(let i=0;i<r.rest.length/3;i++){
   const k=i*3,y=1699-r.rest[k+1]/Lg;let blend=r.layer==='shorts'?rigSM(940,1010,y):rigSM(925,992,y);
   if(blend<.001)continue;
   rigOffset.fromArray(offsets,k);rigAcc.set(0,0,0);rigAnchor.set(0,0,0);
   for(let j=0;j<3;j++){
    const id=ids[k+j],q=id*3,a=id*5,w=weights[k+j];
    rigAnchor.addScaledVector(rigResult.fromArray(body,q),w);
    rigRotateOffset(rigOffset,inf[a],inf[a+4],rigOffsetA);
    rigRotateOffset(rigOffset,inf[a+1],inf[a+4],rigOffsetB);
    rigOffsetA.multiplyScalar(inf[a+2]).addScaledVector(rigOffsetB,inf[a+3]);
    rigAcc.addScaledVector(rigOffsetA,w);
   }
   rigResult.copy(rigAnchor).add(rigAcc);pos[k]+=(rigResult.x-pos[k])*blend;pos[k+1]+=(rigResult.y-pos[k+1])*blend;pos[k+2]+=(rigResult.z-pos[k+2])*blend;
  }
  r.mesh.geometry.attributes.position.needsUpdate=true;if(solidStyle!=='paint')r.mesh.geometry.computeVertexNormals();
 }
}
updateSolidBody=function(){rigClothBaseUpdate();rigClothUpdate()};
window.rigClothInfo=()=>rigClothBindings.map(b=>({layer:b.r.layer,n:b.ids.length/3}));
