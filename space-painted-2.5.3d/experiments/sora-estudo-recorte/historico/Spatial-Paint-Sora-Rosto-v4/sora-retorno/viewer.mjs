import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id), S=1.66/1047, FLOOR=1150;
const data=JSON.parse($('asset').textContent);$('asset').remove();
async function unpack(s,T){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new T(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
R.setClearColor(0x22222c);R.setPixelRatio(Math.min(1.5,devicePixelRatio));R.outputColorSpace=THREE.SRGBColorSpace;
$('stage').append(R.domElement);const scene=new THREE.Scene();const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
const ctl=new OrbitControls(camera,R.domElement);ctl.enableDamping=false;ctl.rotateSpeed=.8;
const light=new THREE.HemisphereLight(0xffffff,0xc5b7c3,2.05);scene.add(light);
const key=new THREE.DirectionalLight(0xffffff,.64);key.position.set(-2,4,5);scene.add(key);
const fill=new THREE.DirectionalLight(0xe0e9ff,.35);fill.position.set(3,1,-4);scene.add(fill);
const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
// Mild normal-dependent lighting, retaining native deposited pigments.
// The face is a real surface rather than a flat color mask.
mat.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 nPaint;').replace('#include <begin_vertex>','#include <begin_vertex>\nnPaint=normalize(normalMatrix*normal);');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 nPaint;').replace('#include <opaque_fragment>','vec3 pn=normalize(nPaint); if(!gl_FrontFacing) pn=-pn; outgoingLight*=0.90+0.14*max(0.0,dot(pn,normalize(vec3(-0.35,0.48,0.80))));\n#include <opaque_fragment>');
};

const clayMat=new THREE.MeshStandardMaterial({color:0xb7b7b7,roughness:.9,side:THREE.DoubleSide});
const wireMat=new THREE.MeshBasicMaterial({color:0x628d95,wireframe:true,transparent:true,opacity:.32,side:THREE.FrontSide});
const items=[],features=[],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const toWorld=(x,y,z)=>V(x*S,(FLOOR-y)*S,z*S);
const hc=new THREE.Color();
function colors(c){const a=new Float32Array(c.length);for(let i=0;i<c.length;i+=3){hc.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,THREE.SRGBColorSpace);a[i]=hc.r;a[i+1]=hc.g;a[i+2]=hc.b}return a}
function build(name,kind,pos,col,idx){let g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(colors(col),3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();let m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.name=name;scene.add(m);let obj={name,kind,m,g,rest:pos.slice(),rgb:col};items.push(obj);return obj}
for(let a of data.meshes){const [p,c,i]=await Promise.all([unpack(a.p,Float32Array),unpack(a.c,Uint8Array),unpack(a.i,Uint32Array)]);build(a.name,a.kind,p,c,i)}
const fg=data.faceGrid,Z=await unpack(fg.z,Float32Array),irisPaint=await unpack(data.iris,Uint8Array),armSupport=data.armSupport?await unpack(data.armSupport,Float32Array):null;
function fz(x,y){const u=Math.max(0,Math.min(fg.w-1.001,(x-fg.x0)/fg.dx)),v=Math.max(0,Math.min(fg.h-1.001,(y-fg.y0)/fg.dy)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*fg.w+i;return (1-b)*((1-a)*Z[k]+a*Z[k+1])+b*((1-a)*Z[k+fg.w]+a*Z[k+fg.w+1])}
const HY=y=>104+(y-115)*.424,HX=x=>(x-256)*.424;
const skin=[249,221,201], black=[60,34,27],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),clamp=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=clamp(x);return x*x*(3-2*x)};
let state={blinkL:0,blinkR:0,smile:0,open:0,gaze:0,surprise:0,pucker:0,wrinkle:0,sad:0,raise:0,head:0,walk:0};
function patch(name,n,m,fn){const P=new Float32Array((n+1)*(m+1)*3),C=new Uint8Array(P.length),F=[];
 for(let a=0;a<n;a++)for(let b=0;b<m;b++){let k=a*(m+1)+b;F.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}
 const obj=build(name,'feature',P,C,new Uint32Array(F));obj.n=n;obj.patchM=m;obj.fn=fn;features.push(obj);return obj
}
function curve(keys,u){let t=Math.max(0,Math.min(keys.length-1-.000001,u*(keys.length-1))),i=Math.floor(t),v=t-i,a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[Math.min(keys.length-1,i+2)];return b+.5*v*(c-a+v*(2*a-5*b+4*c-d+v*(3*(b-c)+d-a)))}
function eyeShape(side,u){
 // Nine measured contours of the unobstructed right eye on the 1376x768 sheet.
 const sx=curve([292,301,310,319,329,340,350,361,373],u),x=side*HX(sx);
 const h=Math.sin(Math.PI*u)**.78,top=HY(curve([385,376,372,369,368,369,371,374,378],u))-1.7*state.surprise*h,
 bot=HY(curve([385,397,405,409,410,409,404,394,378],u))+.6*state.surprise*h-1.25*state.smile*h;
 const center=(top+bot)/2,bl=side<0?state.blinkL:state.blinkR,close=top+(bot-top)*.78;
 return {x,center,top,bot,up:top+(close-top)*bl,low:bot-(bot-close)*bl,h}
}
function irisPixel(u,v){const xx=clamp(u)*40,yy=clamp(v)*44,i=Math.min(39,Math.floor(xx)),j=Math.min(43,Math.floor(yy)),a=xx-i,b=yy-j,k=(41*j+i)*3;return [0,1,2].map(c=>(1-b)*((1-a)*irisPaint[k+c]+a*irisPaint[k+3+c])+b*((1-a)*irisPaint[k+123+c]+a*irisPaint[k+126+c]))}
const EX=[292,301,310,319,329,340,350,361,373], EZ=[572,579,583,587,591,596,602,619,633], ET=[385,376,372,369,368,369,371,374,378], EB=[385,397,405,409,410,409,404,394,378];
function lin(x,k,v){if(x<=k[0])return v[0];for(let i=1;i<k.length;i++)if(x<=k[i]){let t=(x-k[i-1])/(k[i]-k[i-1]);return v[i-1]+(v[i]-v[i-1])*t}return v[v.length-1]}
function eyeDepth(x,y,side){let q=256+Math.abs(x)/.424,mid=HY((lin(q,EX,ET)+lin(q,EX,EB))/2);return (700-lin(q,EX,EZ))*.424+.46*Math.exp(-Math.pow((q-326)/21,2)-Math.pow((y-mid)/8,2))}

for(const side of [-1,1]){
 patch('eye-'+side,76,44,(u,v)=>{
  let {x,top,bot,h}=eyeShape(side,u),y=top+(bot-top)*v,z=eyeDepth(x,y,side);
  const dx=(x-side*HX(324.5)-state.gaze*3.6)/8.65,dy=(y-HY(389.1)) /9.25,r=Math.hypot(dx,dy);
  let c=mix([252,247,236],[205,191,179],Math.pow(1-v,5)*.55);
  if(r<1.035){
   // The real golden iris pigment from the reference is transferred onto a
   // local curved surface, not painted onto the cheek or stretched to profile.
   c=irisPixel(.5+.5*dx,.5+.5*dy);
   c=mix(c,[246,240,230],sm((r-.98)/.055))
  }return [x,y,z,c]
 });
 for(const upper of [true,false]){
  patch('lid-'+side+'-'+upper,76,14,(u,v)=>{
   const p=eyeShape(side,u),{x,top,bot,up,low,h}=p;
   const edge=upper?up:low,outer=upper?top-2.8*h:bot+2.0*h,y=outer+(edge-outer)*v;
   // the lid passes in front of the independent ocular surface, not flattening it.
   const inside=y>top&&y<bot,z=inside?eyeDepth(x,y,side)+.36:THREE.MathUtils.lerp(fz(x,y)+.30,eyeDepth(x,y,side)+.36,sm((3.0-Math.min(Math.abs(y-top),Math.abs(y-bot)))/3.0));
   const col=mix(skin,[215,165,144],.14*h*v);
   return [x,y,z,col]
  });
  patch('lash-'+side+'-'+upper,76,5,(u,v)=>{
   const p=eyeShape(side,u),{x,up,low,h}=p,y=(upper?up:low)+(upper?-1:1)*(upper?curve([0,4.0,3.8,3.2,3.0,3.5,4.2,3.6,.15],u):.43)*v;
   return [x,y,eyeDepth(x,y,side)+.70,upper?[54,33,26]:mix([118,74,50],skin,.28)]
  })
 }
 patch('eyelid-crease-'+side,60,4,(u,v)=>{
  const x=side*HX(curve([297,307,319,331,343,354,365],u)),y=HY(curve([368,356,353,354,357,361,365],u))+2.2*(side<0?state.blinkL:state.blinkR);
  const w=.45*Math.sin(Math.PI*u)**.5;return [x,y+w*v,fz(x,y)+.28,mix(skin,[127,73,52],.62*Math.sin(Math.PI*u))]
 });
 patch('eyebrow-'+side,60,7,(u,v)=>{
  const x=side*HX(curve([292,301,312,324,336,348,358],u)),y=HY(curve([343,337,334,331,331,333,336],u))-state.surprise*3.5+state.sad*(u-.5)*4-.8*state.wrinkle;
  const w=1.8*Math.sin(Math.PI*u)**.6+.16;
  return [x,y+w*(v-.5),fz(x,y)+.8,[66,44,42]]
 })
 for(const l of [0,1,2]){
  patch('lash-tip'+side+l,9,3,(u,v)=>{
   const p=eyeShape(side,.83+l*.055),x=p.x+side*u*(3.6-l*.65),y=p.up-u*(3.1-l*.45)+.55*(v-.5)*(1-u);
   return [x,y,eyeDepth(x,y,side)+.75,black]
  })
 }
}
const mx=HY(476);
function lips(u){let k=(u-.5)*2,h=Math.max(0,1-k*k)**.65,width=11.5*(1+.26*state.smile-.38*state.pucker),x=k*width;
 let mid=mx-1.15*Math.abs(k)**2-1.4*state.smile*Math.abs(k)+state.sad*2.3*Math.abs(k),g=(.45+state.open*6.9+state.surprise*3.2+state.pucker*1.2)*h;
 return {x,top:mid-g*.32,bot:mid+g*.68,h}
}
patch('mouth-cavity',64,18,(u,v)=>{let p=lips(u),y=p.top+(p.bot-p.top)*v;return [p.x,y,fz(p.x,y)+.3,[49,24,31]]});
for(const up of [true,false]){
 patch('lip-'+up,64,10,(u,v)=>{let p=lips(u),edge=up?p.top:p.bot,y=edge+(up?-1:1)*(up?1.4:1.7)*p.h*v;
 let col=mix(up?[188,116,98]:[218,149,126],skin,v*.88);return [p.x,y,fz(p.x,y)+.7+1.1*p.h*(1-v),col]});
}
patch('teeth',64,9,(u,v)=>{let p=lips(u),y=p.top+(p.bot-p.top)*.24*v;return [p.x*.93,y,fz(p.x,y)+.65,[250,239,218]]})
patch('tongue',64,10,(u,v)=>{let p=lips(u),y=p.bot-(p.bot-p.top)*.27*v;return [p.x*.72,y,fz(p.x,y)+.61,mix([169,68,82],[228,126,133],v)]})
// small localized nostril relief and philtrum mark, not a profile-wide dark stripe.
patch('nose-shadow',24,8,(u,v)=>{
 let y=HY(437+6*u),x=.9+.43*Math.sin(Math.PI*u)*(2*v-1);
 let w=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
 return [x,y,fz(x,y)+.17,mix(skin,[137,87,72],.72*w)]
});
patch('nose-highlight',24,10,(u,v)=>{
 let y=HY(416+13*u),x=-1.15+1.15*Math.sin(Math.PI*u)*(2*v-1);
 let w=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
 return [x,y,fz(x,y)+.14,mix(skin,[255,252,235],.90*w)]
});
const headYTable=[104.0, 105.0, 106.0, 107.0, 108.0, 109.0, 110.0, 111.0, 112.0, 113.0, 114.0, 115.0, 116.0, 117.0, 118.0, 119.0, 120.0, 121.0, 122.0, 123.0, 124.0, 125.0, 126.0, 127.0, 128.0, 129.0, 130.0, 131.0, 132.0, 133.0, 134.0, 135.0, 136.0, 137.0, 138.0, 139.0, 140.0, 141.0, 142.0, 143.0, 144.0, 145.0, 146.00039, 147.00151, 148.0033, 149.00571, 150.00868, 151.01214, 152.01604, 153.02031, 154.0249, 155.02975, 156.0348, 157.03999, 158.04526, 159.05054, 160.05579, 161.06094, 162.06592, 163.07069, 164.07519, 165.07934, 166.0831, 167.0864, 168.08919, 169.0914, 170.09298, 171.09386, 172.09399, 173.09331, 174.09175, 175.08926, 176.08578, 177.08125, 178.0756, 179.06879, 180.06075, 181.05141, 182.04073, 183.02864, 184.01509, 185.0, 185.98528, 186.97266, 187.96184, 188.95252, 189.94441, 190.93721, 191.93062, 192.92434, 193.91809, 194.91155, 195.90443, 196.89644, 197.88728, 198.87665, 199.86425, 200.84979, 201.83296, 202.81348, 203.79104, 204.76535, 205.73611, 206.70301, 207.66578, 208.6241, 209.57768, 210.52622, 211.46943, 212.40701, 213.33865, 214.26407, 215.18297, 216.09504, 217.0, 217.89863, 218.792, 219.68026, 220.56352, 221.44193, 222.31562, 223.18471, 224.04933, 224.90963, 225.76574, 226.61777, 227.46587, 228.31017, 229.1508, 229.98789, 230.82157, 231.65198, 232.47924, 233.30349, 234.12486, 234.94349, 235.75949, 236.57302, 237.38419, 238.19314, 239.0, 239.80027, 240.59004, 241.37031, 242.14207, 242.90634, 243.66411, 244.41639, 245.16418, 245.90849, 246.65031, 247.39065, 248.13051, 248.8709, 249.61282, 250.35726, 251.10525, 251.85776, 252.61582, 253.38041, 254.15256, 254.93324, 255.72348, 256.52428, 257.33662, 258.16153, 259.0, 259.84844, 260.70371, 261.56748, 262.44142, 263.32721, 264.22652, 265.14102, 266.07239, 267.0223, 267.99243, 268.98443, 270.0, 271.05257, 272.15109, 273.2905, 274.46571, 275.67166, 276.90327, 278.15547, 279.42319, 280.70136, 281.9849, 283.26875, 284.54782, 285.81705, 287.07137, 288.3057, 289.51497, 290.6941, 291.83804, 292.94169, 294.0, 295.02529, 296.03331, 297.02413, 297.99781, 298.95441, 299.894, 300.81663, 301.72238, 302.6113, 303.48346, 304.33892, 305.17775, 306.0];
function mapHeadY(y){let i=Math.max(0,Math.min(210,y-104)),j=Math.floor(i);return headYTable[j]+(headYTable[j+1]-headYTable[j])*(i-j)}
function updateFeatures(){
 for(const o of features){const p=o.g.attributes.position.array,col=o.rgb;let at=0;
  for(let i=0;i<=o.n;i++)for(let j=0;j<=o.patchM;j++){
   const [x,y,z,c]=o.fn(i/o.n,j/o.patchM);const q=toWorld(x*.97*data.headScale*data.headScaleX,270+(mapHeadY(y)-270)*data.headScale,z*.985*data.headScale);p[at]=q.x;p[at+1]=q.y;p[at+2]=q.z;col.set(c,at);at+=3;}
  if(o.name==='teeth'||o.name==='tongue')o.m.visible=state.open+state.surprise>.16;
  o.rest.set(p);o.g.attributes.position.needsUpdate=true;o.g.attributes.color.array.set(colors(col));o.g.attributes.color.needsUpdate=true;o.g.computeVertexNormals();
 }
}
updateFeatures();
// Native articulation based on the newly measured V pose, not an imported rig.
const armRest={},armCaptured={},legRest={};
for(const s of [-1,1]){
 armRest[s]=data.armA[String(s)].map(q=>toWorld(...q));
 armCaptured[s]=data.armV[String(s)].map(q=>toWorld(...q));
 legRest[s]=[toWorld(s*48,620,-5),toWorld(s*38,845,-3),toWorld(s*37,1080,-17),toWorld(s*37,1143,50)]
}
function transform(a,b,c,d){const q=new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),d.clone().sub(c).normalize());const t=c.clone().sub(a.clone().applyQuaternion(q));return new THREE.Matrix4().compose(t,q,V(1,1,1))}
function poses(){
 let t={};
 for(const s of [-1,1]){
  const a=armRest[s],v=armCaptured[s],L1=a[0].distanceTo(a[1]),L2=a[1].distanceTo(a[2]),p=state.raise;
  const rest1=a[1].clone().sub(a[0]).normalize(),rest2=a[2].clone().sub(a[1]).normalize();
  const vd1=v[1].clone().sub(v[0]).normalize(),vd2=v[2].clone().sub(v[1]).normalize();
  let d1=rest1.clone().lerp(vd1,p).normalize(),d2=rest2.clone().lerp(vd2,p).normalize();
  if(state.walk){const phase=state.walk*Math.PI*2+s*Math.PI/2;d1.z+=.20*Math.sin(phase);d1.normalize();d2.z+=.16*Math.sin(phase);d2.normalize()}
  const b=a[0].clone(),c=b.clone().addScaledVector(d1,L1),d=c.clone().addScaledVector(d2,L2);
  t['upper'+s]=transform(a[0],a[1],b,c);
  const restDir=a[2].clone().sub(a[1]).normalize(),q=new THREE.Quaternion().setFromUnitVectors(restDir,d2);
  // Dorsal direction moves with the newly constructed forearm; no passing
  // bust/shoulder points into the wrist weight map.
  t['lower'+s]=new THREE.Matrix4().compose(c.clone().sub(a[1].clone().applyQuaternion(q)),q,V(1,1,1));
  const l=legRest[s],ll=l[0].distanceTo(l[1]),ll2=l[1].distanceTo(l[2]),phase=(state.walk*Math.PI*2)+(s===1?Math.PI:0);
  let hip=state.walk?Math.sin(phase)*.24:0,knee=state.walk?Math.max(0,Math.cos(phase))*.58:0;
  let q0=l[0].clone(),q1=q0.clone().add(V(l[1].x-l[0].x,-ll*Math.cos(hip),ll*Math.sin(hip))),q2=q1.clone().add(V(l[2].x-l[1].x,-ll2*Math.cos(hip-knee),ll2*Math.sin(hip-knee)));
  if(!state.walk){q1.copy(l[1]);q2.copy(l[2])}
  t['thigh'+s]=transform(l[0],l[1],q0,q1);t['shin'+s]=transform(l[1],l[2],q1,q2);t['foot'+s]=new THREE.Matrix4().makeTranslation(...q2.clone().sub(l[2]).toArray());
 }
 const pivot=toWorld(0,295,4),q=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),state.head*.5);t.head=new THREE.Matrix4().compose(pivot.clone().sub(pivot.clone().applyQuaternion(q)),q,V(1,1,1));
 return t
}
function weights(o){
 if(o.kind==='head'||o.kind==='hair'||o.kind==='feature')return null;
 const n=o.rest.length/3,ids=new Array(n),w=new Float32Array(n);
 if(o.name.startsWith('hand')||o.name.startsWith('nail-hand')){let s=o.name.endsWith('-1')?-1:1;for(let i=0;i<n;i++){ids[i]=['lower'+s,null];w[i]=1}return {ids,w}}
 if(o.name.startsWith('foot')||o.name.startsWith('nail-foot')){let s=o.name.endsWith('-1')?-1:1;for(let i=0;i<n;i++){let y=o.rest[i*3+1];ids[i]=['foot'+s,'shin'+s];w[i]=sm((.165-y)/.065)}return {ids,w}}
 for(let i=0;i<n;i++){
  const x=o.rest[i*3],y=o.rest[i*3+1],z=o.rest[i*3+2],s=x<0?-1:1;
  const a=armRest[s],q=V(x,y,z),u=q.clone().sub(a[0]).dot(a[1].clone().sub(a[0]))/a[1].distanceToSquared(a[0]),v=q.clone().sub(a[1]).dot(a[2].clone().sub(a[1]))/a[2].distanceToSquared(a[1]),
   du=q.distanceTo(a[0].clone().lerp(a[1],clamp(u))),dl=q.distanceTo(a[1].clone().lerp(a[2],clamp(v)));
  const yp=FLOOR-y/S,torsoWidth=yp<335?.103:yp<410?.115:yp<480?.093:yp<520?.105:.15;
  const nearArm=sm((.101-Math.min(du,dl))/.066),outer=sm((Math.abs(x)-torsoWidth+.024)/.068);
  let aw=nearArm*outer;
  if(u>.46&&Math.min(du,dl)<.058&&Math.abs(x)>torsoWidth+.022)aw=Math.max(aw,sm((u-.36)/.29));
  if(o.name==='skin-body'&&armSupport)aw*=armSupport[i];
  const proximal=sm((u+.30)/.53);
  if(o.name==='skin-body'&&y>.81&&aw*proximal>.0001){
   if(u<.70){ids[i]=['upper'+s,null];w[i]=Math.min(1,aw*proximal)}
   else if(aw<.97){ids[i]=['upper'+s,null];w[i]=aw}
   else{ids[i]=['lower'+s,'upper'+s];w[i]=sm((u-.73)/.47)}
  }else if(y<.87&&o.name!=='top'){
   if(y>.79){ids[i]=['thigh'+s,null];w[i]=sm((.87-y)/.08)}
   else if(y>.39){ids[i]=['shin'+s,'thigh'+s];w[i]=sm((.54-y)/.12)}
   else if(y>.13){ids[i]=['foot'+s,'shin'+s];w[i]=sm((.18-y)/.06)}
   else{ids[i]=['foot'+s,null];w[i]=1}
  }else{ids[i]=[null,null];w[i]=0}
 }return {ids,w}
}
for(const o of items)o.weights=weights(o);
const qv=V(),p1=V(),p2=V();
const shoulderCorrection=data.shoulderCorrection||null;const correctionMap=new Map(shoulderCorrection?shoulderCorrection.map(r=>[r[0],r.slice(1)]):[]);
function apply(){
 let t=poses();
 for(const o of items){
  const p=o.g.attributes.position.array,r=o.rest;
  if(!o.weights){
   for(let i=0;i<p.length;i+=3){qv.fromArray(r,i);if(state.wrinkle&&o.name==='head'){const xx=qv.x/S,yy=FLOOR-qv.y/S;if(qv.z>0){let w=Math.exp(-((xx/9)**2)-((yy-HY(420))/8)**2)*state.wrinkle;qv.z+=w*1.8*S;qv.y+=w*1.2*S}}qv.applyMatrix4(t.head);qv.toArray(p,i)}
  }else{
   let {ids,w}=o.weights;
   for(let i=0;i<ids.length;i++){let b=i*3;qv.fromArray(r,b);const [a,c]=ids[i],f=w[i];p1.copy(qv);p2.copy(qv);if(a)p1.applyMatrix4(t[a]);if(c)p2.applyMatrix4(t[c]);p1.lerp(p2,1-f);
    if(o.name==='skin-body'&&state.raise>0&&Math.abs(qv.x)<.147&&qv.y>1.215&&qv.y<1.365&&f<.95&&f>0){
     // Acromion immobile at the chest side, axilla protected from a long
     // triangle pull; blend the corrective smoothly into the humeral head.
     let root=sm((.147-Math.abs(qv.x))/.05)*sm((1.34-qv.y)/.11);
     p1.x=THREE.MathUtils.lerp(p1.x,qv.x+THREE.MathUtils.clamp(p1.x-qv.x,-.018,.018),root);
     p1.y=THREE.MathUtils.lerp(p1.y,qv.y+THREE.MathUtils.clamp(p1.y-qv.y,-.018,.018),root);
     p1.z=THREE.MathUtils.lerp(p1.z,qv.z+THREE.MathUtils.clamp(p1.z-qv.z,-.018,.018),root);
    }if(o.name==='skin-body'&&state.raise>0&&correctionMap.has(i)){
      const cv=correctionMap.get(i),f0=sm(state.raise);p1.x+=cv[0]*f0;p1.y+=cv[1]*f0;p1.z+=cv[2]*f0
    }if(o.name==='skin-body'){
 let ny=FLOOR-qv.y/S,hd=data.headStart!==undefined&&i>=data.headStart&&i<data.headStart+data.headVertexCount;
 if(hd&&state.wrinkle&&qv.z>0){let xx=qv.x/S,ww=Math.exp(-((xx/9)**2)-((ny-mapHeadY(HY(420)))/8)**2)*state.wrinkle;p1.z+=ww*1.8*S;p1.y+=ww*1.2*S}
 if(state.head){let nw=hd?sm((303-ny)/33):sm((303-ny)/33)*sm((.075-Math.abs(qv.x))/.035);if(nw>0)p1.lerp(p2.copy(p1).applyMatrix4(t.head),nw)}
}p1.toArray(p,b)}
  }
  o.g.attributes.position.needsUpdate=true;o.g.computeVertexNormals()
 }
 draw()
}
let mode='paint',viewMode='body',auto=false,playing=false,last=0,frame=0,yaw=0;
function draw(){R.render(scene,camera)}
function resize(){let w=$('stage').clientWidth,h=$('stage').clientHeight;R.setSize(w,h);let sy=viewMode==='face'?.24:viewMode==='hands'?.21:viewMode==='feet'?.24:viewMode==='clothes'?.37:1.01;camera.left=-sy*w/h;camera.right=sy*w/h;camera.top=sy;camera.bottom=-sy;camera.updateProjectionMatrix();draw()}
function view(v='body',a=0){viewMode=v;yaw=a;let ty=v==='face'?1.5:v==='feet'?.12:v==='hands'? .91:v==='clothes'?1.08:.83;ctl.target.set(v==='hands'?.41:0,ty,0);camera.position.copy(ctl.target).add(V(Math.sin(a)*4,v==='feet'?1.55:0,Math.cos(a)*4));ctl.update();resize()}
ctl.addEventListener('change',draw);window.addEventListener('resize',resize);
for(const [k,id] of Object.entries({blinkL:'blinkL',blinkR:'blinkR',smile:'smile',open:'open',gaze:'gaze',surprise:'surprise',pucker:'pucker',wrinkle:'wrinkle',sad:'sad',raise:'raise',head:'head'})){
 $(id).oninput=e=>{state[k]=+e.target.value/100;updateFeatures();apply()}
}
$('reset').onclick=()=>{playing=false;for(let k of Object.keys(state)){state[k]=0;if($(k))$(k).value=0}updateFeatures();apply()};
$('walk').onclick=()=>{playing=!playing;$('walk').textContent=playing?'Pausar':'Andar';if(!playing){state.walk=0;apply()}};
$('capture').onclick=()=>{state.raise=1;$('raise').value=100;state.walk=0;playing=false;apply()};
$('poseA').onclick=()=>{state.raise=0;$('raise').value=0;state.walk=0;playing=false;apply()};
for(const [id,v] of [['body','body'],['face','face'],['hands','hands'],['feet','feet'],['clothes','clothes']])$(id).onclick=()=>view(v,yaw);
for(const [id,a] of [['front',0],['quarter',Math.PI/4],['side',Math.PI/2],['back',Math.PI]])$(id).onclick=()=>view(viewMode,a);
$('rotate').onclick=()=>{auto=!auto};
for(const id of ['hair','cloth'])$(id).onchange=()=>{for(let o of items)if(o.kind===id)o.m.visible=$(id).checked;draw()};
function paintMode(m){mode=m;for(let o of items)o.m.material=m==='clay'?clayMat:m==='wire'?wireMat:mat;draw()}
$('paint').onclick=()=>paintMode('paint');$('clay').onclick=()=>paintMode('clay');$('wire').onclick=()=>paintMode('wire');
$('status').textContent=data.meta.gaussians.toLocaleString('pt-BR')+' gaussianas → '+items.slice(0,data.meshes.length).reduce((a,o)=>a+o.rest.length/3,0).toLocaleString('pt-BR')+' vértices • nenhuma malha prévia';
resize();view();apply();window.ready=true;window.audit={view,paintMode,pose(v){state.raise=v;state.walk=0;playing=false;apply()},expr(k,v){state[k]=v;updateFeatures();apply()},walk(t){state.walk=t;apply()},info:()=>({meshes:data.meshes.length,vertices:items.reduce((a,o)=>a+o.rest.length/3,0),state}),shoulderData:()=>{let o=items.find(m=>m.name==='skin-body'),a=o.g.attributes.position.array,b=o.rest,rows=[];for(let i=0;i<b.length;i+=3)if(Math.abs(b[i])>.073&&Math.abs(b[i])<.235&&b[i+1]>1.17&&b[i+1]<1.40)rows.push([i/3,b[i],b[i+1],b[i+2],a[i],a[i+1],a[i+2]]);return rows},neutralError:()=>{let max=0,count=0;for(const o of items){let a=o.g.attributes.position.array,b=o.rest;for(let i=0;i<a.length;i++){max=Math.max(max,Math.abs(a[i]-b[i]));count++}}return {max,count}}};
function tick(t){requestAnimationFrame(tick);if(t-last<60)return;last=t;if(auto){yaw+=.035;camera.position.copy(ctl.target).add(V(Math.sin(yaw)*4,0,Math.cos(yaw)*4));ctl.update();draw()}if(playing){state.walk=(frame++/24)%1;apply()}}
requestAnimationFrame(tick);
