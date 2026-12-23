import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {SparkRenderer,SplatMesh,PackedSplats,SplatSkinning} from '@sparkjsdev/spark';
const $=id=>document.getElementById(id),M=JSON.parse($('meta').textContent),U=M.unit;
const bytes=Uint8Array.from(atob($('dados').textContent.trim()),c=>c.charCodeAt(0));$('dados').remove();
const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),d=new DataView(buf);
const ranges={};let at=0;
for(const [name,n] of Object.entries(M.sourceCounts)){ranges[name]=[at,n];at+=n}
let ofs=M.sourceCount;for(const [name,n] of Object.entries(M.segments)){if(name!=='source'){ranges[name]=[ofs,n];ofs+=n}}
if(ofs*24!==buf.byteLength)throw Error('Byte count mismatch');
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setClearColor(0x202c39);
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));$('stage').append(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(18,1,.01,60),controls=new OrbitControls(cam,renderer.domElement);
let pending=false,busy=false,budget=4;
function draw(){renderer.render(scene,cam)}
async function flush(){if(busy)return;busy=true;try{while(pending){pending=false;await spark.update({scene,camera:cam});draw()}}finally{busy=false}}
function requestDraw(){pending=true;if(!busy)setTimeout(()=>flush().catch(e=>console.error(e)),0)}
const spark=new SparkRenderer({renderer,enableLod:false,autoUpdate:false,minSortIntervalMs:0,maxStdDev:Math.sqrt(8)});scene.add(spark);
const p=new T.Vector3(),sc=new T.Vector3(),qu=new T.Quaternion(),rgb=new T.Color(),origin=new T.Vector3(),idq=new T.Quaternion(),axisZ=new T.Vector3(0,0,1),axisX=new T.Vector3(1,0,0);
const bodyZero=.83;
function decode(i){const j=i*24;p.set(d.getInt16(j,true)/10000,d.getInt16(j+2,true)/10000-bodyZero,d.getInt16(j+4,true)/10000);sc.set(d.getUint16(j+6,true)/100000,d.getUint16(j+8,true)/100000,d.getUint16(j+10,true)/100000);qu.set(d.getInt16(j+12,true)/32767,d.getInt16(j+14,true)/32767,d.getInt16(j+16,true)/32767,d.getInt16(j+18,true)/32767).normalize();rgb.setRGB(d.getUint8(j+20)/255,d.getUint8(j+21)/255,d.getUint8(j+22)/255);return d.getUint8(j+23)/255}
function yy(v){return 1699-(v.y+bodyZero)/U}
const smooth=(a,b,v)=>{let k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k)};
const bones=[{name:'corpo',parent:-1,p:new T.Vector3()}];
function joint(name,parent,x,y,z){bones.push({name,parent,p:new T.Vector3(x*U,(1699-y)*U-bodyZero,z*U)});return bones.length-1}
const limb={};
for(const s of [-1,1]){
 const A=joint('ombro'+s,0,128*s,600,-19),B=joint('cotovelo'+s,A,194*s,795,-14),C=joint('pulso'+s,B,260*s,966,14);
 const D=joint('quadril'+s,0,73*s,1020,-4),E=joint('joelho'+s,D,77*s,1310,-8),F=joint('tornozelo'+s,E,85*s,1590,-38);
 const G=joint('barra manga'+s,A,157*s,670,-17),H=joint('barra shorts'+s,D,77*s,1085,-2);
 limb[s]={A,B,C,D,E,F,G,H};
}
function weight(group,v){let y=yy(v),s=group.endsWith('-1')?-1:group.endsWith('1')?1:(v.x<0?-1:1),b=limb[s];
 let a=0,c=0,t=0;
 if(group.startsWith('arm')||group.startsWith('sleeve')){
  if(y<715){a=0;c=b.A;t=smooth(556,642,y)}
  else if(y<900){a=b.A;c=b.B;t=smooth(753,837,y)}
  else{a=b.B;c=b.C;t=smooth(930,991,y)}
  if(group.startsWith('sleeve')&&y>654){a=b.A;c=b.G;t=smooth(655,690,y)*.65}
 }else if(group.startsWith('leg')||group.startsWith('thigh')||group.startsWith('shorts-')||group==='shorts1'){
  if(y<1170){a=0;c=b.D;t=smooth(995,1080,y)}
  else if(y<1500){a=b.D;c=b.E;t=smooth(1260,1355,y)}
  else{a=b.E;c=b.F;t=smooth(1545,1625,y)}
  if(group.startsWith('shorts')&&y>1070){a=b.D;c=b.H;t=smooth(1070,1120,y)*.26}
 }else if(group==='bodyTorso'||group==='shirtTorso') {
  const x=Math.abs(v.x);if(y<642&&x>.112){a=0;c=b.A;t=smooth(.112,.16,x)*smooth(550,600,y)*.45}else if(group==='bodyTorso'&&y>950){a=0;c=b.D;t=smooth(950,1014,y)*smooth(.035,.09,x)}
 }else if(group==='shortsWaist'){a=0;c=b.D;t=smooth(950,1014,y)*smooth(.035,.09,Math.abs(v.x))}
 return [a,c,1-t,t];
}
function valid(group,y,mode){if(mode==='original')return true;if(group==='torso')return false;if(group.startsWith('leg')&&y<1138)return false;return true}
function pigment(group,y,mode){
 if(mode==='original')return;
 if(mode==='mannequin'){
 const norm=new T.Vector3(0,0,1).applyQuaternion(qu);
 if(norm.x*p.x+norm.z*p.z<0)norm.negate();
 const l=.73+.24*Math.max(-.55,norm.dot(new T.Vector3(-.4,.6,.7).normalize()));
 rgb.setRGB(.72*l,.70*l,.66*l);
 }
 else if((group.startsWith('arm')&&y>=899&&y<=963)||(group==='neck'&&y>546)||(group.startsWith('leg')&&y<1168)){
  // Only former fabric bands/covered neck are corrected; other original skin is retained.
  let f=.965+.09*Math.max(-.5,Math.min(1,p.z*25));
  const target=new T.Color().setRGB(.795*f,.599*f,.511*f);
  let blend=1;
  if(group.startsWith('arm'))blend=smooth(899,908,y)*(1-smooth(952,963,y));
  else if(group.startsWith('leg'))blend=1-smooth(1153,1168,y);
  rgb.lerp(target,blend)
 }
}
const sourceGroups=Object.keys(M.sourceCounts),baseGroups=sourceGroups.filter(n=>n!=='torso').concat(['bodyTorso','thigh-1','thigh1']),shirtGroups=['shirtTorso','sleeve-1','sleeve1'],shortGroups=['shortsWaist','shorts-1','shorts1'];
const W=new T.Vector4(),I=new T.Vector4(),rigs=[];
async function build(groups,mode,rigged=true){
 const chosen=[],weightData=[];
 for(const group of groups){const [start,n]=ranges[group];for(let k=0;k<n;k++){
  // full original capture; adaptive live layers retain face density and skip alternating samples only below neck.
  const step=mode==='original'||group==='head'||group.startsWith('ear')?1:2;
  if(k%step)continue;const i=start+k;const alpha=decode(i),y=yy(p);
  if(!valid(group,y,mode))continue;
  chosen.push([i,group,step]);if(rigged)weightData.push(weight(group,p));
 }}
 const packed=new PackedSplats({maxSplats:chosen.length,construct:out=>{
 for(const [i,g,step] of chosen){const opacity=decode(i);pigment(g,yy(p),mode);if(step===2)sc.multiplyScalar(1.23);out.pushSplat(p,sc,qu,opacity,rgb)}
 }});await packed.initialized;
 const mesh=new SplatMesh({packedSplats:packed,lod:false});mesh.position.y=bodyZero;scene.add(mesh);await mesh.initialized;
 if(rigged){
  const skin=new SplatSkinning({mesh,numSplats:chosen.length,numBones:bones.length});
  for(let i=0;i<bones.length;i++)skin.setRestQuatPos(i,idq,origin);
  for(let i=0;i<weightData.length;i++){const [a,b,x,y]=weightData[i];I.set(a,b,0,0);W.set(x,y,0,0);skin.setSplatBones(i,I,W)}
  skin.skinTexture.needsUpdate=true;mesh.skinning=skin;mesh.updateGenerator();skin.updateBones();rigs.push(skin);
 }
 return {mesh,packed,count:chosen.length,chosen};
}
const orig=await build(sourceGroups,'original',false);orig.mesh.visible=false;
const base=await build(baseGroups,'skin',true),clay=await build(baseGroups,'mannequin',true);clay.mesh.visible=false;
const shirt=await build(shirtGroups,'skin',true),shorts=await build(shortGroups,'skin',true);
let mode='dressed',angle=0,time=0,playing=false,action='arms';
const qPose=bones.map(()=>new T.Quaternion()),pPose=bones.map(()=>new T.Vector3()),angles=bones.map(()=>new T.Quaternion());
function poseAt(t){time=t;const a=Math.sin(Math.PI*Math.min(1,t))**2;
 // 0..1 phase, smooth return to rest. Independent sleeve and shorts hem lag.
 const delayed=Math.sin(Math.PI*Math.max(0,Math.min(1,t-.055)))**2;
 bones.forEach((b,i)=>{angles[i].identity()});
 for(const s of [-1,1]){
 const b=limb[s];
 if(action==='arms'){angles[b.A].setFromAxisAngle(axisZ,s*(s>0?1.03:.62)*a);angles[b.B].setFromAxisAngle(axisZ,s*.38*a);angles[b.C].setFromAxisAngle(axisZ,s*.08*a);angles[b.G].setFromAxisAngle(axisZ,s*.055*(delayed-a));}
 if(action==='step'){const f=s>0?a:-.30*a;angles[b.D].setFromAxisAngle(axisX,-.65*f);angles[b.E].setFromAxisAngle(axisX,.83*Math.max(0,f));angles[b.F].setFromAxisAngle(axisX,-.25*f);angles[b.H].setFromAxisAngle(axisX,.08*(delayed-a));angles[b.A].setFromAxisAngle(axisX,s*.23*a);}
 }
 for(let i=0;i<bones.length;i++){const b=bones[i],parent=b.parent;
 // apply local rotation around measured pivot, then parent transform to the entire splat (center AND covariance quaternion).
 const tr=b.p.clone().sub(b.p.clone().applyQuaternion(angles[i]));
 if(parent<0){qPose[i].copy(angles[i]);pPose[i].copy(tr)}
 else{qPose[i].copy(qPose[parent]).multiply(angles[i]);pPose[i].copy(tr).applyQuaternion(qPose[parent]).add(pPose[parent])}
 }
 for(const sk of rigs){for(let i=0;i<bones.length;i++)sk.setBoneQuatPos(i,qPose[i],pPose[i]);sk.updateBones()}
 $('time').value=Math.round(t*1000);$('clock').textContent=(t*4).toFixed(2)+' s / 4 s';
 budget=3;requestDraw();
}
function select(m){mode=m;playing=false;orig.mesh.visible=m==='original';clay.mesh.visible=m==='mannequin';base.mesh.visible=m==='dressed';shirt.mesh.visible=m==='dressed'&&$('shirtCheck').checked;shorts.mesh.visible=m==='dressed'&&$('shortCheck').checked;poseAt(0);$('status').textContent=(m==='original'?'Captura original intacta':m==='mannequin'?'Manequim corrigido (argila)':'Corpo + camiseta + shorts independentes')+' • '+(m==='original'?orig.count:m==='mannequin'?clay.count:base.count+(shirt.mesh.visible?shirt.count:0)+(shorts.mesh.visible?shorts.count:0)).toLocaleString('pt-BR')+' gaussianas visíveis';}
function camera(a){angle=a;const dist=7;cam.fov=2*Math.atan(.95/dist)*180/Math.PI;controls.target.set(0,.83,0);cam.position.set(Math.sin(a)*dist,.83,Math.cos(a)*dist);cam.updateProjectionMatrix();controls.update();budget=4;requestDraw()}
function resize(){const w=$('stage').clientWidth,h=$('stage').clientHeight;renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();budget=3;requestDraw()}
window.addEventListener('resize',resize);controls.addEventListener('change',()=>{budget=3;requestDraw()});
$('original').onclick=()=>select('original');$('mannequin').onclick=()=>select('mannequin');$('dressed').onclick=()=>select('dressed');$('shirtCheck').onchange=$('shortCheck').onchange=()=>select('dressed');
$('front').onclick=()=>camera(0);$('quarter').onclick=()=>camera(Math.PI/4);$('side').onclick=()=>camera(Math.PI/2);$('back').onclick=()=>camera(Math.PI);
$('action').onchange=()=>{action=$('action').value;playing=false;poseAt(0)};$('time').oninput=()=>{playing=false;poseAt(+$('time').value/1000)};
$('play').onclick=()=>{if(mode==='original')select('dressed');playing=true;playStart=performance.now()-time*4000};$('pause').onclick=()=>{playing=false};
let playStart=0;setInterval(()=>{if(playing){const t=(performance.now()-playStart)/4000;poseAt(Math.min(t,1));if(t>=1)playing=false}},100);
resize();camera(0);select('dressed');
window.ready=true;window.setDemo=(m,a,t,yaw=0)=>{select(m);action=a;$('action').value=a;camera(yaw);poseAt(t);return {m,a,t}};
window.captureDemo=async(m,a,t,yaw=0)=>{window.setDemo(m,a,t,yaw);while(busy||pending){await new Promise(r=>setTimeout(r,100));if(!busy&&pending)await flush()}return renderer.domElement.toDataURL('image/png').split(',')[1]};
window.inspect=()=>({bones:bones.map(x=>x.name),counts:{orig:orig.count,base:base.count,shirt:shirt.count,shorts:shorts.count},totalSource:M.sourceCount,mode,time});
