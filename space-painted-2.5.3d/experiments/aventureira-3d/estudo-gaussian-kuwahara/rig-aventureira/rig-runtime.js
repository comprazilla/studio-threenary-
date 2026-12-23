// Body rig with the original paint/mesh, CMU 08_03 retargeting and analytic
// two-bone IK. No replacement mannequin or projected texture.
const rigMotion=JSON.parse(yA('rigMotionData').textContent);yA('rigMotionData').remove();
const rigFrames=rigMotion.data,rigPeriod=rigMotion.duration;
const rigUP=new U(0,1,0),rigX=new U(1,0,0),rigZ=new U(0,0,1);
const rigPq=new XA(),rigPt=new U(),rigCq=new XA(),rigCt=new U();
const rigSpinePivot=new U(0,(1699-820)*Lg-qQ,-.018);
const rigHipPivot=new U(0,(1699-1020)*Lg-qQ,-4*Lg);
const rigQ1=new XA(),rigQ2=new XA(),rigQV=new XA();
const rigTmpA=new U(),rigTmpB=new U(),rigTmpC=new U(),rigTmpD=new U();
const rigGround=Math.min(...[-1,1].map(side=>{
 let b=solidBindings.get(side<0?'peD':'peE');let y=Infinity;for(let k=1;k<b.rest.length;k+=3)y=Math.min(y,b.rest[k]);return y;}));
const rigSoles={};
for(let s of [-1,1]){const b=solidBindings.get(s<0?'peD':'peE'),arr=b.rest,ankle=ug[gt[s].F].p,pts=[];
 for(let k=0;k<arr.length;k+=3){const y=1699-arr[k+1]/Lg;if(y>1630)pts.push([arr[k]-ankle.x,arr[k+1]-qQ-ankle.y,arr[k+2]-ankle.z]);}
 rigSoles[s]=pts;
}
const rigHeadMeshes=wB.children.filter(mesh=>/^(face$|ear|eye|lid|oral|palpebra-)/.test(mesh.name)||hairMeshes.includes(mesh));
function rigSM(a,b,x){let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function rigQuats(x,y,z){return new XA().setFromAxisAngle(rigUP,y).multiply(new XA().setFromAxisAngle(rigX,x)).multiply(new XA().setFromAxisAngle(rigZ,z))}
function rigTransform(p,q,t,out=new U()){return out.copy(p).applyQuaternion(q).add(t)}
function rigSetBone(id,q,p){dE[id].copy(q);We[id].copy(p).sub(rigTmpD.copy(ug[id].p).applyQuaternion(q));}
function rigAim(a,b,u,v){const r=new U().subVectors(b,a).normalize(),s=new U().subVectors(v,u).normalize();return new XA().setFromUnitVectors(r,s)}
function rigSoleHeight(s,q){let min=Infinity;for(let p of rigSoles[s]){rigTmpA.set(...p).applyQuaternion(q);min=Math.min(min,rigTmpA.y)}return rigGround-min-qQ;}
function rigLeg(s,target,footQ){
 const C=gt[s],H=rigTransform(ug[C.D].p,rigPq,rigPt),restH=ug[C.D].p,restK=ug[C.E].p,restA=ug[C.F].p;
 const L1=restK.distanceTo(restH),L2=restA.distanceTo(restK);
 let axis=target.clone().sub(H),d=Math.max(.01,axis.length());axis.divideScalar(d);
 const dist=Math.max(Math.abs(L1-L2)+.001,Math.min(L1+L2-.001,d));const ankle=H.clone().addScaledVector(axis,dist);
 let pole=new U(s*.045,0,1).addScaledVector(axis,-axis.dot(new U(s*.045,0,1))).normalize();
 const a=(L1*L1-L2*L2+dist*dist)/(2*dist),h=Math.sqrt(Math.max(0,L1*L1-a*a));
 const K=H.clone().addScaledVector(axis,a).addScaledVector(pole,h);
 const q1=rigAim(restH,restK,H,K),q2=rigAim(restK,restA,K,ankle);
 rigSetBone(C.D,q1,H);rigSetBone(C.E,q2,K);rigSetBone(C.F,footQ,ankle);
 // Garment hem bone follows the actual thigh with no extra rotation.
 rigSetBone(C.H,q1,rigTransform(ug[C.H].p,q1,We[C.D]));
 return {hip:H,knee:K,ankle,footQ,reachError:target.distanceTo(ankle)};
}
function rigArm(s,upper,lower,wristTurn=0){
 const C=gt[s],H=rigTransform(ug[C.A].p,rigCq,rigCt),restH=ug[C.A].p,restE=ug[C.B].p,restW=ug[C.C].p;
 const E=H.clone().addScaledVector(upper.clone().normalize(),restH.distanceTo(restE));
 const W=E.clone().addScaledVector(lower.clone().normalize(),restE.distanceTo(restW));
 const q1=rigAim(restH,restE,H,E),q2=rigAim(restE,restW,E,W);
 const q3=q2.clone().multiply(new XA().setFromAxisAngle(rigZ,wristTurn));
 rigSetBone(C.A,q1,H);rigSetBone(C.B,q2,E);rigSetBone(C.C,q3,W);rigSetBone(C.G,q1,rigTransform(ug[C.G].p,q1,We[C.A]));
 return {shoulder:H,elbow:E,wrist:W};
}
function rigDirection(s,which,q){let C=gt[s];let a=which===0?C.A:C.B,b=which===0?C.B:C.C;return ug[b].p.clone().sub(ug[a].p).normalize().applyQuaternion(q)}
function rigSample(phase){let f=(phase%1+1)%1*(rigFrames.length-1),a=Math.floor(f),t=f-a;
 return rigFrames[a].map((v,i)=>v+(rigFrames[Math.min(a+1,rigFrames.length-1)][i]-v)*t);}
const rigClip={walk:{label:'Andar · CMU 08_03',duration:rigPeriod*3,loop:true},arms:{label:'Braços · elevar e alcançar',duration:4,loop:true},crouch:{label:'Agachar · pés plantados',duration:4,loop:true},step:{label:'Elevar perna',duration:3,loop:true}};
let rigLastState={action:'walk',time:0,legs:{},arms:{},track:0},rigTravel=0,rigRunning=false,rigRAF=0,rigStartMS=0,rigStartT=0,rigLastFrame=0;
function rigHeadFollow(){
 const yw=new XA().setFromAxisAngle(rigUP,headYaw*Math.PI/180),pivot=new U(0,(1699-510)*Lg,-.012),yawPos=pivot.clone().sub(pivot.clone().applyQuaternion(yw));
 const worldT=rigCt.clone().add(new U(0,qQ,0)).sub(new U(0,qQ,0).applyQuaternion(rigCq));
 for(const m of rigHeadMeshes){m.quaternion.copy(rigCq).multiply(yw);m.position.copy(yawPos).applyQuaternion(rigCq).add(worldT);m.updateMatrixWorld(true)}
 neckJoin_jm.quaternion.copy(rigCq);neckJoin_jm.position.copy(worldT);neckJoin_jm.updateMatrixWorld(true);
}
const rigOldTurn=turnHead;turnHead=function(d){rigOldTurn(d);rigHeadFollow()};window.headTurn=turnHead;yA('headTurn').oninput=()=>turnHead(+yA('headTurn').value);
// The rig's torso and sleeve deformation ranges are anchored on anatomy.
// Bind chest separately from pelvis; shoulder influence never extends into
// the bust. This supplements the previous two bone weights without changing rest geometry.
const rigWeights=[];
for(const r of bodyMeshes){
 const inf=new Float32Array(r.rest.length/3*5);
 for(let j=0;j<r.rest.length/3;j++){
  let k=j*3,x=r.rest[k]/Lg,y=1699-r.rest[k+1]/Lg,ax=Math.abs(x),[i,h,w,u]=r.weights[j],C=gt[x<0?-1:1];
  let chest=1-rigSM(770,958,y);
  // Anatomical shoulder mask: restrict shoulder pull to deltoid, not chest.
  const shoulderFactor=rigSM(108,148,ax)*rigSM(548,610,y);
  if(y<710){
   if(i===C.A&&h===0){w*=shoulderFactor;u=1-w;}
   if(h===C.A&&i===0){u*=shoulderFactor;w=1-u;}
  }
  if(r.kind==='wardrobe'&&['sash','belt','pouch'].includes(r.layer)){i=0;h=0;w=1;u=0;chest=0;}
  if(r.kind==='wardrobe'&&['panels','innerSkirt'].includes(r.layer)){
   // Independent panels follow each leg at the hem while their waist stays
   // on the pelvis. The deformation is layered; do not stretch the body.
   const blend=rigSM(905,1035,y)*.88; i=0;h=C.D;w=1-blend;u=blend;chest=0;
  }
  inf.set([i,h,w,u,chest],j*5);
 }
 rigWeights.push({r,inf});
}
function rigBonePoint(base,b,chest,out){
 if(b===0){
  out.copy(base).applyQuaternion(rigPq).add(rigPt);
  if(chest>0)out.lerp(rigTmpC.copy(base).applyQuaternion(rigCq).add(rigCt),chest);
 }else out.copy(base).applyQuaternion(dE[b]).add(We[b]);return out;
}
updateSolidBody=function(){
 let A=new U(),B=new U(),C=new U();
 for(const {r,inf} of rigWeights){
  if(r.kind!=='body'&&!r.mesh.visible)continue;
  const a=r.mesh.geometry.attributes.position.array;
  for(let j=0;j<r.rest.length/3;j++){const k=j*3,w=j*5;A.set(r.rest[k],r.rest[k+1]-qQ,r.rest[k+2]);
   rigBonePoint(A,inf[w],inf[w+4],B);rigBonePoint(A,inf[w+1],inf[w+4],C);
   B.multiplyScalar(inf[w+2]).addScaledVector(C,inf[w+3]);a[k]=B.x;a[k+1]=B.y+qQ;a[k+2]=B.z;
  }
  r.mesh.geometry.attributes.position.needsUpdate=true;if(solidStyle!=='paint')r.mesh.geometry.computeVertexNormals();
 }
 hideBodySplats();mQ();
};
// Turning off a clothing layer while posed remains supported.
const rigOldWardrobe=window.setWardrobeLayer;window.setWardrobeLayer=function(k,on){rigOldWardrobe(k,on);if(on)updateSolidBody();};
const rigOldHeadFace=meshFaceUpdate;meshFaceUpdate=function(q){rigOldHeadFace(q);rigHeadFollow()};
// Recompute only the shoulder's rest normal field after the local sculpt.
if(typeof skinRestNormals==='function'){const r=bodyMeshes.find(o=>o.kind==='body');r.mesh.geometry.setAttribute('skinRestN',new Bg(skinRestNormals(r.mesh.geometry,r.rest).norm,3));}
function rigApplyTrack(action,t,follow=true){
 const clip=rigClip[action]||rigClip.arms;const s=Math.max(0,Math.min(clip.duration,t));let phase=(s/rigPeriod)%1,row=rigSample(phase);
 let dy=0,dx=0,dz=0,hy=0,hr=0,cp=0,cy=0,cr=0,amt=0;
 if(action==='walk'){dx=row[0]*.0085;dy=-.055+row[1]*.0075;hy=row[2]*.68;hr=row[3]*.65;cp=row[6]*.65;cy=row[4]*.85;cr=row[5]*.75;}
 else if(action==='crouch'){amt=Math.sin(Math.PI*Math.min(1,s/clip.duration))**2;dy=-.245*amt;dz=-.128*amt;cp=.43*amt;}
 else if(action==='arms'){amt=Math.sin(Math.PI*Math.min(1,s/clip.duration))**2;cp=.035*amt;}
 else if(action==='step'){amt=Math.sin(Math.PI*Math.min(1,s/clip.duration))**2;dy=-.035*amt;}
 rigPq.copy(rigQuats(0,hy,hr));rigPt.set(dx,dy,dz).add(rigHipPivot).sub(rigHipPivot.clone().applyQuaternion(rigPq));
 rigCq.copy(rigPq).multiply(rigQuats(cp,cy-hy,cr-hr));
 rigCt.copy(rigTransform(rigSpinePivot,rigPq,rigPt)).sub(rigSpinePivot.clone().applyQuaternion(rigCq));
 dE[0].copy(rigPq);We[0].copy(rigPt);
 rigLastState={action,time:s,phase,legs:{},arms:{},track:0};
 // Compute feet first. In a walk the long stance phase is constrained to the
 // floor (including heel/toe pitch), with the swing lift driven by mocap.
 for(let side of [-1,1]){
  const C=gt[side];let target=ug[C.F].p.clone(),pitch=0,footYaw=side*.045,lift=0;
  if(action==='walk'){
   let k=side<0?8:18,q=(phase+(side<0?.5:0))%1;
   const stance=.57,travel=1.10,forward=.305,back=forward-travel*stance;
   pitch=Math.max(-.28,Math.min(.55,row[k+3]*.56));
   if(q<stance){
    target.z=ug[C.F].p.z+forward-travel*q;
    target.x=ug[C.F].p.x;lift=0;
   }else{
    const u=(q-stance)/(1-stance),e=rigSM(0,1,u);
    target.z=ug[C.F].p.z+back+(forward-back)*e;
    target.x=ug[C.F].p.x+Math.max(-.035,Math.min(.035,row[k]*.004))*Math.sin(Math.PI*u);
    const env=Math.sin(Math.PI*u);
    lift=Math.min(.145,Math.max(.025*env,row[k+1]*.008))*Math.pow(env,.5);
   }
   // Heel strike and toe-off rotate the real foot around its own ankle.
   if(q<.08)pitch=-.15*(1-rigSM(0,.08,q));
   else if(q<.45)pitch*=.15;
   else if(q<stance)pitch=.32*rigSM(.45,stance,q);
  }else if(action==='crouch'){
   target.x+=side*.035*amt;footYaw=side*.11*amt+.045*side;
  }else if(action==='step'&&side>0){
   target.z+=.20*amt;lift=.15*amt;pitch=-.14*amt;
  }
  const fq=rigQuats(pitch,footYaw,0);target.y=rigSoleHeight(side,fq)+lift;
  rigLastState.legs[side]=rigLeg(side,target,fq);
 }
 // Arms: CMU real directions for walk, local analytic controlled gestures
 // and counterbalance during squat.
 for(let side of [-1,1]){
  let a,b;
  if(action==='walk'){
   let k=side<0?8:18;
   a=new U(row[k+4],row[k+5],row[k+6]);b=new U(row[k+7],row[k+8],row[k+9]);
   // Retarget the lateral clearance of the original character rather than
   // allowing the study subject's hand to pass through her torso.
   a.x=side*Math.max(.13,Math.abs(a.x)*.78);b.x=side*Math.max(.035,Math.abs(b.x)*.70);
   a.normalize();b.normalize();
  }else if(action==='arms'){
   const phaseA=s/clip.duration,raise=side<0?1.15:1.40,forward=.45+.35*Math.sin(phaseA*Math.PI*2);
   const qa=rigCq.clone().multiply(rigQuats(-forward*amt,0,side*raise*amt));
   const qb=qa.clone().multiply(rigQuats(-.46*amt,0,side*.17*amt));a=rigDirection(side,0,qa);b=rigDirection(side,1,qb);
  }else if(action==='crouch'){
   const qa=rigCq.clone().multiply(rigQuats(-1.00*amt,0,-side*.15*amt));
   const qb=qa.clone().multiply(rigQuats(-.34*amt,0,0));a=rigDirection(side,0,qa);b=rigDirection(side,1,qb);
  }else {
   const qa=rigCq.clone().multiply(rigQuats(side*.23*amt,0,0));a=rigDirection(side,0,qa);b=rigDirection(side,1,qa);
  }
  rigLastState.arms[side]=rigArm(side,a,b,0);
 }
 // Existing glyph and digit rig reads the exact new bone transforms.
 if(!Bt)for(let group of xo){for(let i=0;i<ug.length;i++)group.setBoneQuatPos(i,dE[i],We[i]);group.updateBones()}
 if(Bt)meshExtUpdate();rigHeadFollow();
 // In-place option is useful for inspection. With travel on, translate the
 // entire real model and follow the pelvis; the floor remains fixed.
 let travel=action==='walk'&&yA('rigTravel').checked ?1.10*s/rigPeriod:0;
 let delta=travel-rigTravel;rigTravel=travel;wB.position.z=travel;
 if(follow&&Math.abs(delta)>1e-8){xQ.position.z+=delta;Uo.target.z+=delta;Uo.update();}
 rigLastState.track=travel; if(typeof window.drawRigBones==="function")window.drawRigBones();
 yA('time').value=Math.round(s/clip.duration*1000);yA('clock').textContent=s.toFixed(2)+' s / '+clip.duration.toFixed(2)+' s';
 mQ();
}
// Small, optional floor grid (world fixed, no texture).
const rigGridGeometry=new bg(),rigGridVertices=[],rigGridIndex=[];
function rigQuad(x0,z0,x1,z1,w){let dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,ux=-dz*w/l,uz=dx*w/l,y=rigGround-.003,i=rigGridVertices.length/3;rigGridVertices.push(x0+ux,y,z0+uz,x0-ux,y,z0-uz,x1-ux,y,z1-uz,x1+ux,y,z1+uz);rigGridIndex.push(i,i+1,i+2,i,i+2,i+3);}
for(let i=-12;i<=12;i++){const a=i*.24;rigQuad(a,-4,a,5,.00085);rigQuad(-2.9,a,2.9,a,.00085);}
rigGridGeometry.setAttribute('position',new Bg(new Float32Array(rigGridVertices),3));rigGridGeometry.setIndex(new Bg(new Uint32Array(rigGridIndex),1));
const rigGridMesh=new tg(rigGridGeometry,new TC({color:0x3e5060,side:Rg,transparent:true,opacity:.55}));rigGridMesh.name='rig-floor-grid';aQ.add(rigGridMesh);rigGridMesh.visible=false;
// Extend the existing controls, not a competing viewer.
const rigSelect=yA('action');rigSelect.innerHTML=Object.entries(rigClip).map(([k,v])=>'<option value="'+k+'">'+v.label+'</option>').join('');rigSelect.value='walk';JE='walk';DC=false;
const rigCtl=document.createElement('span');rigCtl.innerHTML='<label><input id="rigTravel" type="checkbox" checked> Deslocar</label> <label><input id="rigFloor" type="checkbox" checked> Piso</label>';rigSelect.closest('label')?rigSelect.closest('label').after(rigCtl):rigSelect.after(rigCtl);
yA('rigFloor').onchange=()=>{rigGridMesh.visible=yA('rigFloor').checked&&cC==='body';mQ()};yA('rigTravel').onchange=()=>rigApplyTrack(rigSelect.value,rigLastState.time);
function rigStop(){rigRunning=false;cancelAnimationFrame(rigRAF);DC=false;}
function rigSelectAction(){rigStop();JE=rigSelect.value;rigApplyTrack(JE,0);rigGridMesh.visible=yA('rigFloor').checked&&cC==='body';}
rigSelect.onchange=rigSelectAction;yA('time').oninput=()=>{rigStop();let c=rigClip[rigSelect.value];rigApplyTrack(rigSelect.value,+yA('time').value/1000*c.duration)};
yA('play').onclick=()=>{rigStop();rigRunning=true;rigStartMS=performance.now();rigStartT=rigLastState.action===rigSelect.value?rigLastState.time:0;rigLastFrame=0;rigGridMesh.visible=yA('rigFloor').checked&&cC==='body';function loop(now){
 if(!rigRunning)return;let c=rigClip[rigSelect.value];if(now-rigLastFrame>31){let t=(rigStartT+(now-rigStartMS)/1000)%c.duration;rigApplyTrack(rigSelect.value,t);rigLastFrame=now;}rigRAF=requestAnimationFrame(loop);
 }rigRAF=requestAnimationFrame(loop);};
yA('pause').onclick=rigStop;
const rigOldLB=lB;lB=function(v){if(!Bt){rigOldLB(v);return;}const c=rigClip[JE]||rigClip.arms;rigStop();rigApplyTrack(JE,v*c.duration)};
for(const id of ['bodyView','faceView','handView','feetView'])yA(id).addEventListener('click',()=>{rigGridMesh.visible=id==='bodyView'&&yA('rigFloor').checked;mQ()});
const rigOldI0=i0;i0=function(y){rigOldI0(y);if(rigTravel){xQ.position.z+=rigTravel;Uo.target.z+=rigTravel;Uo.update()}rigGridMesh.visible=yA('rigFloor').checked&&cC==='body';};
window.rigPose=async({action='walk',time=0,yaw=0,style='paint',travel=false}={})=>{
 rigStop();rigSelect.value=JE=action;yA('rigTravel').checked=travel;cC='body';i0(yaw);enableMesh(style);rigGridMesh.visible=true;rigApplyTrack(action,time);
 for(;P0||tQ;){await new Promise(r=>setTimeout(r,25));if(!P0&&tQ)await It()}
 let feet=[];
 for(let side of [-1,1]){
  const bind=solidBindings.get(side<0?'peD':'peE'),p=bind.mesh.geometry.attributes.position.array;let low=Infinity;for(let i=1;i<p.length;i+=3)low=Math.min(low,p[i]);feet.push({side,groundClearance:low-rigGround,reachError:rigLastState.legs[side].reachError,ankle:rigLastState.legs[side].ankle.toArray()});}
 return {image:v0.domElement.toDataURL('image/png').split(',')[1],action,time,feet,travel:rigTravel,source:rigMotion.source};
};
window.rigInfo=()=>({motionSource:rigMotion.source,rigBones:ug.length,skinMeshes:rigWeights.length,actions:Object.keys(rigClip)});
rigApplyTrack('arms',0,false);rigSelect.value=JE='walk';rigGridMesh.visible=false;
