// Optional real skeleton overlay. It reads the solved joint coordinates,
// never replaces or masks the skin.
const rigBoneG=new bg(),rigBoneP=new Float32Array(21*2*6*3),rigBoneM=new TC({color:0x82d4ff,side:Rg,transparent:true,opacity:.86,depthTest:false,depthWrite:false});
rigBoneG.setAttribute('position',new Bg(rigBoneP,3));
const rigBoneMesh=new tg(rigBoneG,rigBoneM);rigBoneMesh.name='rig-bone-overlay';rigBoneMesh.frustumCulled=false;rigBoneMesh.renderOrder=999;rigBoneMesh.visible=false;wB.add(rigBoneMesh);
const rigBoneLabel=document.createElement('label');rigBoneLabel.innerHTML='<input type="checkbox" id="rigBones"> Ossos';yA('rigFloor').closest('label').after(rigBoneLabel);
yA('rigBones').onchange=()=>{rigBoneMesh.visible=yA('rigBones').checked;window.drawRigBones();mQ()};
window.drawRigBones=()=>{
 if(!rigBoneMesh.visible)return;
 const v=rigBoneP;let o=0;v.fill(0);
 function emit(a,b,c){v.set([a.x,a.y+qQ,a.z,b.x,b.y+qQ,b.z,c.x,c.y+qQ,c.z],o);o+=9;}
 const pelvis=rigTransform(rigHipPivot,rigPq,rigPt),waist=rigTransform(rigSpinePivot,rigPq,rigPt),chest=rigTransform(new U(0,(1699-625)*Lg-qQ,-.012),rigCq,rigCt),neck=rigTransform(new U(0,(1699-510)*Lg-qQ,-.012),rigCq,rigCt),head=rigTransform(new U(0,(1699-355)*Lg-qQ,-.012),rigCq,rigCt);
 function line(a,b){const d=b.clone().sub(a).normalize();for(let ref of [rigZ,rigX]){let n=new U().crossVectors(d,ref).normalize().multiplyScalar(.003);let c=a.clone().add(n),e=a.clone().sub(n),f=b.clone().add(n),g=b.clone().sub(n);emit(c,e,f);emit(e,g,f);}}
 line(pelvis,waist);line(waist,chest);line(chest,neck);line(neck,head);
 for(const s of [-1,1]){const l=rigLastState.legs[s],a=rigLastState.arms[s];if(!l||!a)continue;line(pelvis,l.hip);line(l.hip,l.knee);line(l.knee,l.ankle);line(l.ankle,l.ankle.clone().add(new U(0,-.055,.12).applyQuaternion(l.footQ)));line(chest,a.shoulder);line(a.shoulder,a.elbow);line(a.elbow,a.wrist);}
 rigBoneG.setDrawRange(0,o/3);rigBoneG.attributes.position.needsUpdate=true;
};
const rigStylePrior=setSolidStyle;setSolidStyle=function(s){rigStylePrior(s);rigBoneMesh.material=rigBoneM;if(s!=='paint')updateSolidBody();};
