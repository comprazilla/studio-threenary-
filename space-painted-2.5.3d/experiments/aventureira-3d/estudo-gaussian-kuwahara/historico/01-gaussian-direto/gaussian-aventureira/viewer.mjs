import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {SparkRenderer,SplatMesh,PackedSplats} from '@sparkjsdev/spark';
const $=id=>document.getElementById(id);
const bytes=Uint8Array.from(atob($('dados').textContent.trim()),c=>c.charCodeAt(0));$('dados').remove();
const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const d=new DataView(buf),n=buf.byteLength/24;
const r=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false});
r.setClearColor(0x202c39);r.setPixelRatio(Math.min(devicePixelRatio||1,1.5));$('stage').append(r.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(20,1,.01,60);
let pending=false,budget=3;function requestDraw(){if(!pending){pending=true;setTimeout(()=>{pending=false;r.render(scene,cam)},100)}}
const spark=new SparkRenderer({renderer:r,enableLod:false,maxStdDev:Math.sqrt(8),onDirty:()=>{if(budget>0){budget--;requestDraw()}}});scene.add(spark);
const control=new OrbitControls(cam,r.domElement);control.enableDamping=false;control.enablePan=true;control.rotateSpeed=.8;
const p=new THREE.Vector3(),s=new THREE.Vector3(),q=new THREE.Quaternion(),c=new THREE.Color();
function createSubset(headOnly){return new PackedSplats({maxSplats:headOnly?90000:n,construct:(out)=>{
 for(let i=0;i<n;i++){
   const j=i*24; if(headOnly&&d.getInt16(j+2,true)<12900)continue; p.set(d.getInt16(j,true)/10000,d.getInt16(j+2,true)/10000-(headOnly?1.50:.83),d.getInt16(j+4,true)/10000);
   s.set(d.getUint16(j+6,true)/100000,d.getUint16(j+8,true)/100000,d.getUint16(j+10,true)/100000);
   q.set(d.getInt16(j+12,true)/32767,d.getInt16(j+14,true)/32767,d.getInt16(j+16,true)/32767,d.getInt16(j+18,true)/32767).normalize();
   c.setRGB(d.getUint8(j+20)/255,d.getUint8(j+21)/255,d.getUint8(j+22)/255);
   out.pushSplat(p,s,q,d.getUint8(j+23)/255,c);
 }
}})};
const splats=createSubset(false),headSplats=createSubset(true);await Promise.all([splats.initialized,headSplats.initialized]);
const mesh=new SplatMesh({packedSplats:splats,lod:false});mesh.position.y=.83;scene.add(mesh);
const headMesh=new SplatMesh({packedSplats:headSplats,lod:false});headMesh.visible=false;headMesh.position.y=1.50;scene.add(headMesh);await Promise.all([mesh.initialized,headMesh.initialized]);
let target='body',yaw=0,auto=false,scope=0,last=0;
function resize(){const w=$('stage').clientWidth,h=$('stage').clientHeight;r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
function look(view='body',a=0){
 target=view;yaw=a;auto=false;mesh.visible=view!=='head';headMesh.visible=view==='head';budget=4;
 const y=view==='head'?1.51:.83,span=view==='head'?.35:1.87;
 const dist=7;
 cam.fov=2*Math.atan(span*.5/dist)*180/Math.PI;
 control.target.set(0,y,view==='head'?.01:0);
 cam.position.copy(control.target).add(new THREE.Vector3(Math.sin(a)*dist,0,Math.cos(a)*dist));
 cam.updateProjectionMatrix();control.update();$('mode').textContent=(view==='head'?'Rosto':'Corpo');r.render(scene,cam);
}
window.addEventListener('resize',()=>{resize();requestDraw()});control.addEventListener('change',()=>{budget=3;requestDraw()});resize();look();
$('front').onclick=()=>look(target,0);$('quarter').onclick=()=>look(target,Math.PI/4);$('side').onclick=()=>look(target,Math.PI/2);$('back').onclick=()=>look(target,Math.PI);$('body').onclick=()=>look('body',yaw);$('head').onclick=()=>look('head',yaw);$('rotate').onclick=()=>{auto=!auto;$('rotate').textContent=auto?'Pausar giro':'Girar 360°'};
$('status').textContent=n.toLocaleString('pt-BR')+' gaussianas • Spark 2.4.0 • zero malha';
window.setView=(v,a)=>look(v,a);window.splatCount=n;window.splatReady=true;
setInterval(()=>{if(auto){yaw+=.055;const dist=cam.position.distanceTo(control.target);cam.position.set(control.target.x+Math.sin(yaw)*dist,control.target.y,control.target.z+Math.cos(yaw)*dist);control.update();requestDraw()}},100);
