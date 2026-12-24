import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id), S=1.66/1047, FLOOR=1150;
const data=JSON.parse($('asset').textContent);$('asset').remove();
async function unpack(s,T){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new T(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
async function packedPosition(m){if(!m.pq)return unpack(m.p,Float32Array);let a=await unpack(m.p,Uint16Array),n=m.pq.n,b=new Float32Array(n*3);for(let k=0;k<3;k++){let q=0;for(let j=0;j<n;j++){q=(q+a[k*n+j])&65535;b[j*3+k]=m.pq.lo[k]+q*m.pq.step[k]}}return b}
async function packedIndex(m){if(!m.i16)return unpack(m.i,Uint32Array);let a=await unpack(m.i,Uint16Array),q=0;return Uint32Array.from(a,v=>(q=(q+v)&65535))}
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
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 nPaint; varying vec3 pigmentP;').replace('#include <begin_vertex>','#include <begin_vertex>\nnPaint=normalize(mat3(modelMatrix)*normal);pigmentP=position;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 nPaint; varying vec3 pigmentP;').replace('#include <opaque_fragment>','vec3 pn=normalize(nPaint); if(!gl_FrontFacing) pn=-pn; float dif=max(0.,dot(pn,normalize(vec3(-.35,.65,.80))));float back=max(0.,dot(pn,normalize(vec3(.68,.34,-.77))));float tex=sin(pigmentP.x*1450.+pigmentP.y*180.)*cos(pigmentP.z*1690.);float aa=1.-smoothstep(.4,1.5,max(length(dFdx(pigmentP*1450.)),length(dFdy(pigmentP*1450.))));outgoingLight*= (.88+.15*dif+.07*back)*(1.+.009*tex*aa);\n#include <opaque_fragment>');
};

const clayMat=new THREE.MeshStandardMaterial({color:0xb7b7b7,roughness:.9,side:THREE.DoubleSide});
const wireMat=new THREE.MeshBasicMaterial({color:0x628d95,wireframe:true,transparent:true,opacity:.32,side:THREE.FrontSide});
const items=[],features=[],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const toWorld=(x,y,z)=>V(x*S,(FLOOR-y)*S,z*S);
const hc=new THREE.Color();
function colors(c){const a=new Float32Array(c.length);for(let i=0;i<c.length;i+=3){hc.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,THREE.SRGBColorSpace);a[i]=hc.r;a[i+1]=hc.g;a[i+2]=hc.b}return a}
function build(name,kind,pos,col,idx){let g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(colors(col),3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();let m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.name=name;scene.add(m);let obj={name,kind,m,g,rest:pos.slice(),rgb:col};items.push(obj);return obj}
for(let a of data.meshes){const [p,c,i]=await Promise.all([packedPosition(a),unpack(a.c,Uint8Array),packedIndex(a)]);if(a.headPatch){let q=await unpack(a.headPatch.ids,Uint16Array),d=await unpack(a.headPatch.d,Int16Array),v=a.headPatch.scale;for(let j=0;j<q.length;j++)for(let k=0;k<3;k++)p[q[j]*3+k]+=d[j*3+k]*v}let o=build(a.name,a.kind,p,c,i);o.oilRGB=c.slice();o.calibratedRGB=a.calibrated?await unpack(a.calibrated,Uint8Array):null}
const fg=data.faceGrid,Z=await unpack(fg.z,Float32Array),irisPaint=await unpack(data.iris,Uint8Array),armSupport=data.armSupport?await unpack(data.armSupport,Float32Array):null;
function fz(x,y){const u=Math.max(0,Math.min(fg.w-1.001,(x-fg.x0)/fg.dx)),v=Math.max(0,Math.min(fg.h-1.001,(y-fg.y0)/fg.dy)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*fg.w+i;return (1-b)*((1-a)*Z[k]+a*Z[k+1])+b*((1-a)*Z[k+fg.w]+a*Z[k+fg.w+1])}
const HY=y=>104+(y-115)*.424,HX=x=>(x-256)*.424;
const skin=[253,225,203], black=[60,34,27],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),clamp=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=clamp(x);return x*x*(3-2*x)};
let state={blinkL:0,blinkR:0,smile:0,open:0,gaze:0,surprise:0,pucker:0,wrinkle:0,sad:0,raise:0,head:0,walk:0,crouch:0,grip:0};
function patch(name,n,m,fn){const P=new Float32Array((n+1)*(m+1)*3),C=new Uint8Array(P.length),F=[];
 for(let a=0;a<n;a++)for(let b=0;b<m;b++){let k=a*(m+1)+b;F.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}
 const obj=build(name,'feature',P,C,new Uint32Array(F));obj.n=n;obj.patchM=m;obj.fn=fn;features.push(obj);return obj
}
function curve(keys,u){let t=Math.max(0,Math.min(keys.length-1-.000001,u*(keys.length-1))),i=Math.floor(t),v=t-i,a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[Math.min(keys.length-1,i+2)];return b+.5*v*(c-a+v*(2*a-5*b+4*c-d+v*(3*(b-c)+d-a)))}
// Canonical aperture, traced individually from the illustration. The eyeball
// does not get stretched by eyelid, blink, expression or by head geometry.
// Measured pixel boundaries: white+iris component, independently from outer ink.
function eyeShape(side,u){
 const L=side<0,t=data.eyeMeasurement[L?'left':'right'];
 const px=L?t.x.at(-1)-(t.x.at(-1)-t.x[0])*u:t.x[0]+(t.x.at(-1)-t.x[0])*u;
 const x=HX(px),h=Math.sin(Math.PI*u)**.72,a=HY(lin(px,t.x,t.top)),b=HY(lin(px,t.x,t.bottom));
 const line=HY(lin(px,t.x,t.lashTop)),top=a-1.35*h,bot=b+.75*h;
 const bl=L?state.blinkL:state.blinkR,close=a+(b-a)*.78;
 const up0=a-1.35*state.surprise*h+.35*state.smile*h,lo0=b+.75*state.surprise*h-1.25*state.smile*h;
 return {x,px,center:(a+b)/2,top,bot,up:up0+(close-up0)*bl,low:lo0+(close-lo0)*bl,h,liner:Math.max(0,a-line)*(1-.64*bl)};
}
function irisPixel(u,v){const xx=clamp(u)*40,yy=clamp(v)*44,i=Math.min(39,Math.floor(xx)),j=Math.min(43,Math.floor(yy)),a=xx-i,b=yy-j,k=(41*j+i)*3;return [0,1,2].map(c=>(1-b)*((1-a)*irisPaint[k+c]+a*irisPaint[k+3+c])+b*((1-a)*irisPaint[k+123+c]+a*irisPaint[k+126+c]))}
const EX=[292,301,310,319,329,340,350,361,373], EZ=[572,579,583,587,591,596,602,619,633], ET=[385,376,372,369,368,369,371,374,378], EB=[385,397,405,409,410,409,404,394,378];
function lin(x,k,v){if(x<=k[0])return v[0];for(let i=1;i<k.length;i++)if(x<=k[i]){let t=(x-k[i-1])/(k[i]-k[i-1]);return v[i-1]+(v[i]-v[i-1])*t}return v[v.length-1]}
function eyeDepth(x,y,side){let q=256+Math.abs(x)/.424,mid=HY((lin(q,EX,ET)+lin(q,EX,EB))/2);return (700-lin(q,EX,EZ))*.424+.46*Math.exp(-Math.pow((q-326)/21,2)-Math.pow((y-mid)/8,2))}

for(const side of [-1,1]){
 patch('eye-'+side,76,44,(u,v)=>{
  let {x,top,bot,h}=eyeShape(side,u),y=top+(bot-top)*v,z=eyeDepth(x,y,side);
  const dx=(x-HX(side<0?190.0:324.5)-state.gaze*3.25)/8.15,dy=(y-HY(387.0))/9.9,r=Math.hypot(dx,dy);
  let c=mix([253,249,242],[191,182,187],sm((.60-v)/.62)*.83);
  if(r<1.035){
   // The real golden iris pigment from the reference is transferred onto a
   // local curved surface, not painted onto the cheek or stretched to profile.
   // Native pigments matched to the source's upper ochre shadow, honey lower half,
   // long brown pupil and off-axis white highlight. No generic circular black pupil.
   // Procedural oil pigments: warm ochre above, gold below, dark amber rim,
   // oval cocoa pupil and distinct upper-left specular highlight.
   let ang=Math.atan2(dy,dx),petal=.5+.5*Math.cos(ang*13+1.15*Math.sin(ang*5));
   let band=sm((dy+.11+.22*Math.abs(dx))/.24);let gold=mix([122,78,39],[224,174,67],band);
   let glow=1-sm((Math.hypot(dx/.98,(dy-.62)/.53)-.70)/.26);gold=mix(gold,[255,227,146],glow*.86);
   gold=mix(gold,[238,197,106],petal*.24*sm((dy+.12)/.8));
   gold=mix(gold,[54,35,23],sm((r-.86)/.095)*.98);
   const pupil=Math.sqrt((dx/.29)**2+((dy+.08)/.405)**2);
   gold=mix(gold,[99,63,34],1-sm((pupil-.70)/.28));
   gold=mix(gold,[62,39,23],sm((pupil-.66)/.24)*(1-sm((pupil-.92)/.15))*.64);
   let h1=Math.hypot(dx+.46,dy+.37),h2=Math.hypot(dx-.34,dy-.34);
   c=mix(gold,[255,249,230],Math.max(1-sm((h1-.19)/.06),.3*(1-sm((h2-.035)/.02))));

   c=mix(c,[246,240,230],sm((r-.992)/.035))
  }return [x,y,z,c]
 });
 for(const upper of [true,false]){
  patch('lid-'+side+'-'+upper,76,14,(u,v)=>{
   const p=eyeShape(side,u),{x,top,bot,up,low,h}=p;
   const edge=upper?up:low,outer=upper?top-3.3*h:bot+2.5*h,y=outer+(edge-outer)*v;
   // the lid passes in front of the independent ocular surface, not flattening it.
   const inside=y>top&&y<bot,z=inside?eyeDepth(x,y,side)+.36:THREE.MathUtils.lerp(fz(x,y)+.30,eyeDepth(x,y,side)+.36,sm((3.0-Math.min(Math.abs(y-top),Math.abs(y-bot)))/3.0));
   const col=mix(skin,[222,177,159],.18*h*v);
   return [x,y,z,col]
  });
  if(!upper)patch('lash-'+side+'-'+upper,76,5,(u,v)=>{
   const p=eyeShape(side,u),{x,up,low,h}=p,y=(upper?up:low)+(upper?-1:1)*(upper?p.liner:curve([0,.25,.45,.45,.43,.40,.35,.5,0],u))*v;
   return [x,y,eyeDepth(x,y,side)+.70,upper?[47,29,26]:mix([117,78,56],skin,.32)]
  })
 }
 patch('eyelid-crease-'+side,60,4,(u,v)=>{
  const x=side*HX(curve([297,307,319,331,343,354,365],u)),y=HY(curve([368,356,353,354,357,361,365],u))+2.2*(side<0?state.blinkL:state.blinkR);
  const w=.45*Math.sin(Math.PI*u)**.5;return [x,y+w*v,fz(x,y)+.28,mix(skin,[127,73,52],.62*Math.sin(Math.PI*u))]
 });
 patch('eyebrow-'+side,60,7,(u,v)=>{
  const x=HX(curve(side<0?[225,211,199,185,172,156,143]:[290,301,312,324,336,348,358],u)),y=HY(curve(side<0?[344,340,334,332,331,335,339]:[341,337,334,331,331,333,336],u))-state.surprise*3.5+state.sad*(u-.5)*4-.8*state.wrinkle;
  const w=1.8*Math.sin(Math.PI*u)**.6+.16;
  return [x,y+w*(v-.5),fz(x,y)+.8,[61,49,56]]
 })
 // Trace the dark tapered outer wing from its own measured silhouette.
 // It cannot widen the underlying eye: the white and iris stop at their distinct endpoint.
 // One continuous pigment band covers the entire traced upper ink contour.
 // A white/iris aperture and liner are separate: the black wing never broadens the eye.
 patch('lash-upper-measured'+side,120,11,(u,v)=>{
 const d=data.eyeMeasurement[side<0?'left':'right'], t=d.liner;
 const px=t.x[0]+(t.x.at(-1)-t.x[0])*u;
 const bl=side<0?state.blinkL:state.blinkR;
 const U=side<0?(d.x.at(-1)-px)/(d.x.at(-1)-d.x[0]):(px-d.x[0])/(d.x.at(-1)-d.x[0]);
 const e=eyeShape(side,clamp(U));
 const mid=HY(lin(px,t.x,t.bottom));
 const top=HY(lin(px,t.x,t.top));
 let yy=top+(mid-top)*v;
 const neutral=HY(lin(px,d.x,d.top));
 yy+=e.up-neutral;
 const outer=U>1||U<0;
 let xx=HX(px);
 if(outer){xx=xx*(1-bl)+e.x*bl;yy=yy*(1-bl)+e.up*bl}
 else yy=e.up+(yy-e.up)*(1-.53*bl);
 return [xx,yy,eyeDepth(xx,yy,side)+.69,[47,29,26]]
 });
 // Two short tapered lashes, separately from the main liner. Each ends at one point.
 for(let j=0;j<2;j++)patch('lash-fine'+side+j,23,5,(u,v)=>{
  const t=data.eyeMeasurement[side<0?'left':'right'].liner;
  const px=side<0?(j===0?159:165):(j===0?353:347);
  const bl=side<0?state.blinkL:state.blinkR;
  let X=px+side*(4.0+j*.9)*u*(1-bl);
  let Y=lin(px,t.x,t.top)+.7-(6.0-j)*Math.pow(u,1.3)*(1-bl);
  Y+=(v-.5)*2.4*(1-u)*(1-bl);
  let x=HX(X),y=HY(Y);
  return [x,y,eyeDepth(x,y,side)+.72,[47,29,26]]
 });


}
const mx=HY(478);
function lips(u){let k=(u-.5)*2,h=Math.max(0,1-k*k)**.65,width=11.25*(1+.23*state.smile-.34*state.pucker),x=k*width;
 let mid=mx-2.0*Math.abs(k)**2-1.55*state.smile*Math.abs(k)+state.sad*2.3*Math.abs(k),g=(.66+state.open*6.9+state.surprise*3.2+state.pucker*1.2)*h;
 return {x,top:mid-g*.32,bot:mid+g*.68,h}
}
patch('mouth-cavity',64,18,(u,v)=>{let p=lips(u),y=p.top+(p.bot-p.top)*v;return [p.x,y,fz(p.x,y)+.3,mix([101,56,47],[49,24,31],Math.max(state.open,state.surprise))]});
patch('mouth-stroke',72,5,(u,v)=>{let p=lips(u),k=(u-.5)*2,y=(p.top+p.bot)/2+(v-.5)*.55*Math.pow(Math.max(0,1-k*k),.40);return [p.x,y,fz(p.x,y),mix([91,49,43],skin,Math.abs(v-.5)*.18)]});
for(const up of [true,false]){
 patch('lip-'+up,64,10,(u,v)=>{let p=lips(u),edge=up?p.top:p.bot,y=edge+(up?-1:1)*(up?1.4:1.7)*p.h*v;
 let col=mix(up?[219,160,133]:[243,191,165],skin,v*.96);return [p.x,y,fz(p.x,y)+.7+1.1*p.h*(1-v),col]});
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
 let y=HY(414+17*u),x=-1.6+1.75*Math.sin(Math.PI*u)*(2*v-1);
 let w=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
 return [x,y,fz(x,y)+.14,mix(skin,[255,252,235],.90*w)]
});
const headYTable=[104.0, 105.0, 106.0, 107.0, 108.0, 109.0, 110.0, 111.0, 112.0, 113.0, 114.0, 115.0, 116.0, 117.0, 118.0, 119.0, 120.0, 121.0, 122.0, 123.0, 124.0, 125.0, 126.0, 127.0, 128.0, 129.0, 130.0, 131.0, 132.0, 133.0, 134.0, 135.0, 136.0, 137.0, 138.0, 139.0, 140.0, 141.0, 142.0, 143.0, 144.0, 145.0, 146.00039, 147.00151, 148.0033, 149.00571, 150.00868, 151.01214, 152.01604, 153.02031, 154.0249, 155.02975, 156.0348, 157.03999, 158.04526, 159.05054, 160.05579, 161.06094, 162.06592, 163.07069, 164.07519, 165.07934, 166.0831, 167.0864, 168.08919, 169.0914, 170.09298, 171.09386, 172.09399, 173.09331, 174.09175, 175.08926, 176.08578, 177.08125, 178.0756, 179.06879, 180.06075, 181.05141, 182.04073, 183.02864, 184.01509, 185.0, 185.98528, 186.97266, 187.96184, 188.95252, 189.94441, 190.93721, 191.93062, 192.92434, 193.91809, 194.91155, 195.90443, 196.89644, 197.88728, 198.87665, 199.86425, 200.84979, 201.83296, 202.81348, 203.79104, 204.76535, 205.73611, 206.70301, 207.66578, 208.6241, 209.57768, 210.52622, 211.46943, 212.40701, 213.33865, 214.26407, 215.18297, 216.09504, 217.0, 217.89863, 218.792, 219.68026, 220.56352, 221.44193, 222.31562, 223.18471, 224.04933, 224.90963, 225.76574, 226.61777, 227.46587, 228.31017, 229.1508, 229.98789, 230.82157, 231.65198, 232.47924, 233.30349, 234.12486, 234.94349, 235.75949, 236.57302, 237.38419, 238.19314, 239.0, 239.80027, 240.59004, 241.37031, 242.14207, 242.90634, 243.66411, 244.41639, 245.16418, 245.90849, 246.65031, 247.39065, 248.13051, 248.8709, 249.61282, 250.35726, 251.10525, 251.85776, 252.61582, 253.38041, 254.15256, 254.93324, 255.72348, 256.52428, 257.33662, 258.16153, 259.0, 259.84844, 260.70371, 261.56748, 262.44142, 263.32721, 264.22652, 265.14102, 266.07239, 267.0223, 267.99243, 268.98443, 270.0, 271.05257, 272.15109, 273.2905, 274.46571, 275.67166, 276.90327, 278.15547, 279.42319, 280.70136, 281.9849, 283.26875, 284.54782, 285.81705, 287.07137, 288.3057, 289.51497, 290.6941, 291.83804, 292.94169, 294.0, 295.02529, 296.03331, 297.02413, 297.99781, 298.95441, 299.894, 300.81663, 301.72238, 302.6113, 303.48346, 304.33892, 305.17775, 306.0];
function mapHeadY(y){let i=Math.max(0,Math.min(210,y-104)),j=Math.floor(i);return headYTable[j]+(headYTable[j+1]-headYTable[j])*(i-j)}
const lipSurface=data.lipSurface,LS=lipSurface?await unpack(lipSurface.z,Float32Array):null;
function faceSurfaceZ(x,y){let a=Math.max(0,Math.min(lipSurface.w-1.001,(x-lipSurface.x0)/lipSurface.dx)),b=Math.max(0,Math.min(lipSurface.h-1.001,(y-lipSurface.y0)/lipSurface.dy)),i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,k=j*lipSurface.w+i;return (1-v)*((1-u)*LS[k]+u*LS[k+1])+v*((1-u)*LS[k+lipSurface.w]+u*LS[k+lipSurface.w+1])}
function updateFeatures(){
 for(const o of features){const p=o.g.attributes.position.array,col=o.rgb;let at=0;
  for(let i=0;i<=o.n;i++)for(let j=0;j<=o.patchM;j++){
   const [x,y,z,c]=o.fn(i/o.n,j/o.patchM);const q=toWorld(x*.985,y,z*.985);
if(LS){
 let E=FLOOR-q.y/S,X=q.x/S;
 if(E>175&&E<289&&Math.abs(X)<60){
  const dep=faceSurfaceZ(X,E);
  if(/^(mouth|lip|teeth|tongue|nose-|eyebrow|eyelid-crease)/.test(o.name)){
   let off=o.name.startsWith('lip')?.28+.16*Math.sin(Math.PI*j/o.patchM):o.name==='mouth-stroke'?.84:o.name==='mouth-cavity'?.46:o.name==='teeth'||o.name==='tongue'?.57:o.name.startsWith('eyebrow')?.34:o.name.startsWith('eyelid-crease')?.23:.15;
   q.z=(dep+off)*S;
  }else if(/^(eye-|lid-|lash)/.test(o.name)){
   // No per-vertex max/depth snap on the eyeball: the orbit was carved around it.
   // Lid membrane tapers from the actual skin surface to the curved eye.
   if(o.name.startsWith('lid-')){
    let side=o.name.includes('-1')?-1:1,base=eyeDepth(x,y,side)*.985,ap=eyeShape(side,i/o.n),fac=sm(j/o.patchM);
    // For every vertex inside the canonical aperture, the lid membrane is in
    // front of the rigid ocular surface, independently of blink amount.
    const edgeGap=Math.max(ap.top-y,y-ap.bot,0);
    let cover=1-sm(edgeGap/2.5);
    let a=(dep+.19)*(1-fac)+(base+.54)*fac;
    q.z=Math.max(a,base+.54*cover)*S;
   }else if(o.name.startsWith('lash'))q.z=Math.max(q.z,(dep+.24)*S);

  }
 }
}
p[at]=q.x;p[at+1]=q.y;p[at+2]=q.z;col.set(c,at);at+=3;}
  if(o.name==='teeth'||o.name==='tongue')o.m.visible=state.open+state.surprise>.16; if(o.name==='mouth-stroke')o.m.visible=state.open+state.surprise<.12; if(o.name==='mouth-cavity')o.m.visible=state.open+state.surprise>=.12;
  // Fully closed lids occlude the eye; hide its interior at full closure as a safety net.
  if(o.name==='eye--1'||o.name==='eye-1')o.m.visible=(o.name==='eye--1'?state.blinkL:state.blinkR)<.999;
  if(o.name.startsWith('lash-fine'))o.m.visible=(o.name.includes('-1')?state.blinkL:state.blinkR)<.96;
  if(o.name.startsWith('lash-wing'))o.m.visible=(o.name.endsWith('-1')?state.blinkL:state.blinkR)<.98;
  if(o.name.startsWith('lash-')&&o.name.endsWith('-false'))o.m.visible=(o.name.includes('-1-')?state.blinkL:state.blinkR)<.96;
  o.rest.set(p);o.g.attributes.position.needsUpdate=true;o.g.attributes.color.array.set(colors(col));o.g.attributes.color.needsUpdate=true;o.g.computeVertexNormals();
 }
}
updateFeatures();
// Sora's own measured bones and continuous regional weights. No Eliana geometry.
const skinObj=items.find(a=>a.name==='skin-body');
const armLeg=Uint16Array.from(await unpack(data.armLegWeights,Uint16Array));
const skinRest=skinObj.rest,restNormal=skinObj.g.attributes.normal.array.slice(),cloths=[];
for(let o of items.filter(a=>a.kind==='cloth')){
 const b=data.clothBind[o.name],ids=await unpack(b.ids,b.i16?Uint16Array:Uint32Array),ws=await unpack(b.w,Uint16Array),k=b.k;
 const offset=new Float32Array(o.rest.length),normal=new Float32Array(o.rest.length);
 for(let i=0;i<o.rest.length;i+=3){let ix=0,iy=0,iz=0,nx=0,ny=0,nz=0,sum=0;for(let j=0;j<k;j++){let a=ids[i/3*k+j]*3,w=ws[i/3*k+j]/65535;sum+=w;ix+=skinRest[a]*w;iy+=skinRest[a+1]*w;iz+=skinRest[a+2]*w;nx+=restNormal[a]*w;ny+=restNormal[a+1]*w;nz+=restNormal[a+2]*w}
  let l=Math.hypot(nx,ny,nz)||1;offset[i]=o.rest[i]-ix/sum;offset[i+1]=o.rest[i+1]-iy/sum;offset[i+2]=o.rest[i+2]-iz/sum;normal.set([nx/l,ny/l,nz/l],i);if(o.name==='top'){let E=FLOOR-o.rest[i+1]/S,margin=.0017*sm((329-E)/14);offset[i]+=nx/l*margin;offset[i+1]+=ny/l*margin;offset[i+2]+=nz/l*margin;}
 }
 cloths.push({o,ids,ws,k,offset,normal})
}
const X=V(1,0,0),Y=V(0,1,0),ZZ=V(0,0,1),tmp=V(),tmp2=V(),tmp3=V(),qv=V(),p1=V(),p2=V();
const pelvis=toWorld(0,617,0),headPivot=toWorld(0,290,3);
function transform(a,b,c,d){const q=new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),d.clone().sub(c).normalize());return new THREE.Matrix4().compose(c.clone().sub(a.clone().applyQuaternion(q)),q,V(1,1,1))}
const armRest={},armCaptured={},legRest={};
for(let s of [-1,1]){
 armRest[s]=data.armA[String(s)].map(q=>toWorld(...q));armCaptured[s]=data.armV[String(s)].map(q=>toWorld(...q));
 legRest[s]=[toWorld(s*47,620,-5),toWorld(s*38,845,-3),toWorld(s*37,1080,-17)];
}
function poses(){
 const c=state.crouch||0,walk=state.walk||0,phi=walk*Math.PI*2;
 const root=V(walk?.004*Math.sin(phi):0,-.285*c-(walk?.006*(1-.6*Math.cos(2*phi)):0),-.155*c);
 const tilt=.50*c+(walk?.035:0),yaw=walk?.045*Math.sin(phi):0;
 let t={root,tilt,yaw};
 for(let s of [-1,1]){
  const a=armRest[s],v=armCaptured[s],len1=a[0].distanceTo(a[1]),len2=a[1].distanceTo(a[2]),p=state.raise;
  let d1=a[1].clone().sub(a[0]).normalize().lerp(v[1].clone().sub(v[0]).normalize(),p).normalize();
  let d2=a[2].clone().sub(a[1]).normalize().lerp(v[2].clone().sub(v[1]).normalize(),p).normalize();
  if(walk){let swing=.26*Math.sin(phi)*s;d1.applyAxisAngle(X,-swing);d2.applyAxisAngle(X,-swing-.16*Math.max(0,s*Math.sin(phi)))}
  if(c){d1.applyAxisAngle(X,-1.48*c);d2.applyAxisAngle(X,-1.68*c)}
  let b=a[0].clone(),cc=b.clone().addScaledVector(d1,len1),dd=cc.clone().addScaledVector(d2,len2);
  t['upper'+s]=transform(a[0],a[1],b,cc);t['lower'+s]=transform(a[1],a[2],cc,dd);
  let l=legRest[s],L1=l[0].distanceTo(l[1]),L2=l[1].distanceTo(l[2]),phase=phi+(s>0?Math.PI:0);
  let hip=l[0].clone().add(root),foot=l[2].clone();
  if(walk){foot.z+=.115*Math.sin(phase);foot.y+=.055*Math.max(0,-Math.cos(phase));}
  let axis=foot.clone().sub(hip),len=Math.min(axis.length(),L1+L2-.00005);axis.normalize();foot.copy(hip).addScaledVector(axis,len);
  let along=(L1*L1-L2*L2+len*len)/(2*len),h=Math.sqrt(Math.max(0,L1*L1-along*along)),bend=V(s*.095*c,0,1);bend.addScaledVector(axis,-bend.dot(axis)).normalize();let knee=hip.clone().addScaledVector(axis,along).addScaledVector(bend,h);
  if(!walk&&!c){hip.copy(l[0]);knee.copy(l[1]);foot.copy(l[2])}
  t['thigh'+s]=transform(l[0],l[1],hip,knee);t['shin'+s]=transform(l[1],l[2],knee,foot);
  let angle=walk?.13*Math.sin(phase):0,quat=new THREE.Quaternion().setFromAxisAngle(X,angle);
  t['foot'+s]=new THREE.Matrix4().compose(foot.clone().sub(l[2].clone().applyQuaternion(quat)),quat,V(1,1,1));
 }
 let q=new THREE.Quaternion().setFromAxisAngle(Y,state.head*.5);t.head=new THREE.Matrix4().compose(headPivot.clone().sub(headPivot.clone().applyQuaternion(q)),q,V(1,1,1));return t
}
function torso(p,t,r=1,head=false){if(head&&state.crouch)p.sub(headPivot).applyAxisAngle(X,-.40*state.crouch).add(headPivot);return p.sub(pelvis).applyAxisAngle(Y,t.yaw*r).applyAxisAngle(X,t.tilt*r).add(pelvis).add(t.root)}
// Grip is evaluated in Sora's own local A-pose hand axis, before arm articulation.
const handAxis={};
for(let s of [-1,1]){
 let a=armRest[s],d=a[2].clone().sub(a[1]).normalize(),e=V().crossVectors(d,ZZ).normalize().multiplyScalar(s),n=V().crossVectors(e,d).normalize();if(n.z<0)n.negate();handAxis[s]={w:a[2],d,e,n}
}
function handGrip(p,s){
 let g=state.grip||0;if(!g)return p;let H=handAxis[s],r=p.clone().sub(H.w),u=r.dot(H.d)/S,v=r.dot(H.e)/S;
 if(u<20||u>82||Math.abs(v)>37)return p;
 // Bend from the knuckle with a smooth proximal-to-distal gradient. Thumb has its own shorter base.
 let thumb=v<-19,base=thumb?12:23,k=sm((u-base)/(thumb?29:43));if(k<=0)return p;
 let axis=H.e,ang=-g*k*(thumb?.62:1.34),pivot=H.w.clone().addScaledVector(H.d,base*S).addScaledVector(H.e,v*S);
 p.sub(pivot).applyAxisAngle(axis,ang).add(pivot);return p
}
const legQ={};
function applyClothes(){
 const pose=skinObj.g.attributes.position.array,nrm=skinObj.g.attributes.normal.array;
 for(const b of cloths){
  const out=b.o.g.attributes.position.array;
  for(let i=0;i<out.length;i+=3){let px=0,py=0,pz=0,nx=0,ny=0,nz=0,sum=0;
    for(let j=0;j<b.k;j++){let at=b.ids[i/3*b.k+j]*3,w=b.ws[i/3*b.k+j]/65535;sum+=w;px+=pose[at]*w;py+=pose[at+1]*w;pz+=pose[at+2]*w;nx+=nrm[at]*w;ny+=nrm[at+1]*w;nz+=nrm[at+2]*w}
    let L=Math.hypot(nx,ny,nz)||1;nx/=L;ny/=L;nz/=L;let ux=b.normal[i],uy=b.normal[i+1],uz=b.normal[i+2],vx=uy*nz-uz*ny,vy=uz*nx-ux*nz,vz=ux*ny-uy*nx,dot=ux*nx+uy*ny+uz*nz;
    let x=b.offset[i],y=b.offset[i+1],z=b.offset[i+2],tx=vy*z-vz*y,ty=vz*x-vx*z,tz=vx*y-vy*x,div=Math.max(.05,1+dot);
    let xx=x+tx+(vy*tz-vz*ty)/div,yy=y+ty+(vz*tx-vx*tz)/div,zz=z+tz+(vx*ty-vy*tx)/div;
    out[i]=px/sum+xx;out[i+1]=py/sum+yy;out[i+2]=pz/sum+zz
  }
  b.o.g.attributes.position.needsUpdate=true;b.o.g.computeVertexNormals()
 }
}
// Local collision contact, evaluated against the actual posed Sora skin.
// Each paired shell vertex receives the same displacement; fabric thickness stays intact.
function resolveClothContact(){
 const p=skinObj.g.attributes.position.array,n=skinObj.g.attributes.normal.array,cs=.013,grid=new Map();
 const key=(x,y,z)=>((x+128)*65536+(y+128)*256+(z+128));
 for(let i=0;i<p.length;i+=3){const oy=FLOOR-skinRest[i+1]/S;if(oy<292||oy>760)continue;let k=key(Math.floor(p[i]/cs),Math.floor(p[i+1]/cs),Math.floor(p[i+2]/cs));let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push(i)}
 for(const b of cloths){
  let arr=b.o.g.attributes.position.array,L=arr.length/6;
  let pairOffset=L*3;
  for(let pass=0;pass<6;pass++){
   let maxPush=0;
   for(let i=0;i<pairOffset;i+=3){
    let j=i+pairOffset,x=arr[j],y=arr[j+1],z=arr[j+2],ix=Math.floor(x/cs),iy=Math.floor(y/cs),iz=Math.floor(z/cs),best=-1,dist=.00028;
    for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)for(let d=-1;d<=1;d++){let list=grid.get(key(ix+a,iy+c,iz+d));if(!list)continue;for(let k of list){let dx=x-p[k],dy=y-p[k+1],dz=z-p[k+2],q=dx*dx+dy*dy+dz*dz;if(q<dist){dist=q;best=k}}}
    if(best<0)continue;
    let nx=n[best],ny=n[best+1],nz=n[best+2],signed=(x-p[best])*nx+(y-p[best+1])*ny+(z-p[best+2])*nz;
    // Small minimum clearance; no clipping or skin masking.
    let push=Math.min(.012,Math.max(0,(b.o.name==='top'?.0037:.0022)-signed));if(push<.00005)continue;
    arr[i]+=nx*push;arr[i+1]+=ny*push;arr[i+2]+=nz*push;arr[j]+=nx*push;arr[j+1]+=ny*push;arr[j+2]+=nz*push;maxPush=Math.max(maxPush,push)
   }
   if(maxPush<.00015)break
  }
  if(b.o.name==='top'){
   const fi=skinObj.g.index.array, tg=new Map(),tc=.018,tk=(x,y,z)=>(x+128)*65536+(y+128)*256+z+128;
   for(let j=0;j<fi.length;j+=3){let A=fi[j]*3,B=fi[j+1]*3,C=fi[j+2]*3;
    let E=(FLOOR-skinRest[A+1]/S+FLOOR-skinRest[B+1]/S+FLOOR-skinRest[C+1]/S)/3;if(E<285||E>395)continue;
    let min=[0,1,2].map(k=>Math.floor(Math.min(p[A+k],p[B+k],p[C+k])/tc)),max=[0,1,2].map(k=>Math.floor(Math.max(p[A+k],p[B+k],p[C+k])/tc));
    for(let x=min[0];x<=max[0];x++)for(let y=min[1];y<=max[1];y++)for(let z=min[2];z<=max[2];z++){let key=tk(x,y,z),v=tg.get(key);if(!v)tg.set(key,v=[]);v.push(j)}
   }
   const tri=new THREE.Triangle(),pt=V(),closest=V(),bestN=V(),bestPt=V(),nn=V(),seen=new Set();
   for(let pass=0;pass<3;pass++)for(let i=0;i<pairOffset;i+=3){
    let E=FLOOR-b.o.rest[i+1]/S;if(E>382)continue;let j=i+pairOffset;pt.fromArray(arr,j);let ix=Math.floor(pt.x/tc),iy=Math.floor(pt.y/tc),iz=Math.floor(pt.z/tc),best=.00032;seen.clear();
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){let ls=tg.get(tk(ix+x,iy+y,iz+z));if(!ls)continue;for(let k of ls){if(seen.has(k))continue;seen.add(k);tri.a.fromArray(p,fi[k]*3);tri.b.fromArray(p,fi[k+1]*3);tri.c.fromArray(p,fi[k+2]*3);tri.closestPointToPoint(pt,closest);let dd=closest.distanceToSquared(pt);if(dd<best){best=dd;bestPt.copy(closest);tri.getNormal(bestN)}}}
    if(best>=.00032)continue;let signed=nn.copy(pt).sub(bestPt).dot(bestN);let push=Math.min(.010,Math.max(0,.0030+.0025*(state.crouch||0)-signed));if(push<.00005)continue;
    for(let k of [i,j]){arr[k]+=bestN.x*push;arr[k+1]+=bestN.y*push;arr[k+2]+=bestN.z*push}
   }
  }
  b.o.g.attributes.position.needsUpdate=true;b.o.g.computeVertexNormals()
 }
}
function apply(){
 const t=poses(),movement=!!(state.walk||state.crouch||state.raise||state.head||state.grip),rest=skinObj.rest,out=skinObj.g.attributes.position.array;
 let c=state.crouch||0;for(let s of [-1,1]){
  let a=legRest[s];legQ[s]=[new THREE.Quaternion().setFromRotationMatrix(t['thigh'+s]),new THREE.Quaternion().setFromRotationMatrix(t['shin'+s]),a[1].clone().applyMatrix4(t['thigh'+s])]
 }
 for(let i=0;i<out.length;i+=3){
  qv.fromArray(rest,i);let xp=qv.x/S,yp=FLOOR-qv.y/S,zp=qv.z/S,s=xp<0?-1:1;
  p1.copy(qv);let au=armLeg[i/3*4]/65535,al=armLeg[i/3*4+1]/65535,tw=armLeg[i/3*4+2]/65535,sw=armLeg[i/3*4+3]/65535,aw=au+al;
  if(state.wrinkle&&yp<280&&zp>30){let w=Math.exp(-((xp/9)**2)-((yp-236)/8)**2)*state.wrinkle;p1.z+=w*1.5*S;p1.y+=w*.8*S}
  if(aw>.0001){
   tmp.copy(p1).applyMatrix4(t['upper'+s]);tmp2.copy(p1);if(state.grip)handGrip(tmp2,s);tmp2.applyMatrix4(t['lower'+s]);tmp.multiplyScalar(au).addScaledVector(tmp2,al);p1.multiplyScalar(1-aw).add(tmp);
  }
  if(state.head){let nw=sm((317-yp)/30);if(nw>0)p1.lerp(tmp.copy(p1).applyMatrix4(t.head),nw)}
  if(state.walk||c){
   let R=Math.max(aw,sm((648-yp)/72));torso(p1,t,R,yp<315);
   let leg=tw+sw;if(leg>.0001){tmp.copy(qv).applyMatrix4(t['thigh'+s]);tmp2.copy(qv).applyMatrix4(t['shin'+s]);let fo=sm((yp-1058)/37);tmp2.lerp(tmp3.copy(qv).applyMatrix4(t['foot'+s]),fo);
    if(c&&tw>.0001&&sw>.0001){let Q=legQ[s];let u=sw/leg;tmp.copy(qv).sub(legRest[s][1]).applyQuaternion(Q[0].clone().slerp(Q[1],u)).add(Q[2]);p1.lerp(tmp,leg)}
    else{tmp.multiplyScalar(tw).addScaledVector(tmp2,sw);p1.multiplyScalar(1-leg).add(tmp)}
   }
   // Monotonic hip/pelvis fold: common angular field avoids the sharp step from pelvis to thigh.
   if(c&&yp>485&&yp<795&&aw<.1){
    const hy=pelvis.y,hz=pelvis.z,dy=qv.y-hy,dz=qv.z-hz,rho=Math.hypot(dy,dz),phi=Math.atan2(dz,dy);
    const vv=tmp3.set(0,1,0).transformDirection(t['thigh'+s]),fold=Math.atan2(vv.z,vv.y),tt=Math.abs(phi)/Math.PI,elastic=tt-.32*Math.sin(Math.PI*2*tt)/(Math.PI*2),ang=t.tilt+(fold-t.tilt)*elastic;
    const blend=sm((yp-485)/88)*sm((795-yp)/158);
    tmp3.set(p1.x,hy+t.root.y+rho*Math.cos(phi+ang),hz+t.root.z+rho*Math.sin(phi+ang));p1.lerp(tmp3,blend)
   }
  }
  p1.toArray(out,i)
 }
 skinObj.g.attributes.position.needsUpdate=true;skinObj.g.computeVertexNormals();
 applyClothes();
 resolveClothContact();
 for(const o of items){if(o===skinObj||o.kind==='cloth')continue;let a=o.g.attributes.position.array;
  for(let i=0;i<a.length;i+=3){qv.fromArray(o.rest,i);qv.applyMatrix4(t.head);if(state.walk||c)torso(qv,t,1,true);qv.toArray(a,i)}o.g.attributes.position.needsUpdate=true;o.g.computeVertexNormals()
 }
 draw()
}

let mode='paint',viewMode='body',auto=false,playing=false,squatting=false,expressing=false,cycleStart=0,last=0,frame=0,yaw=0;
function draw(){R.render(scene,camera)}
function resize(){let w=$('stage').clientWidth,h=$('stage').clientHeight;R.setSize(w,h);let sy=viewMode==='face'?.265:viewMode==='hands'?.21:viewMode==='feet'?.24:viewMode==='clothes'?.37:1.01;camera.left=-sy*w/h;camera.right=sy*w/h;camera.top=sy;camera.bottom=-sy;camera.updateProjectionMatrix();draw()}
function view(v='body',a=0){viewMode=v;yaw=a;let ty=v==='face'?1.516:v==='feet'?.12:v==='hands'? .91:v==='clothes'?1.08:.83;ctl.target.set(v==='hands'?.41:0,ty,0);camera.position.copy(ctl.target).add(V(Math.sin(a)*4,v==='feet'?1.55:0,Math.cos(a)*4));ctl.update();resize()}
ctl.addEventListener('change',draw);window.addEventListener('resize',resize);
for(const [k,id] of Object.entries({blinkL:'blinkL',blinkR:'blinkR',smile:'smile',open:'open',gaze:'gaze',surprise:'surprise',pucker:'pucker',wrinkle:'wrinkle',sad:'sad',raise:'raise',head:'head',grip:'grip',crouch:'crouch'})){
 $(id).oninput=e=>{state[k]=+e.target.value/100;updateFeatures();apply()}
}
$('reset').onclick=()=>{playing=false;squatting=false;expressing=false;for(let k of Object.keys(state)){state[k]=0;if($(k))$(k).value=0}updateFeatures();apply()};
$('walk').onclick=()=>{squatting=false;state.crouch=0;playing=!playing;$('walk').textContent=playing?'Pausar':'Andar';if(!playing){state.walk=0;apply()}};
$('capture').onclick=()=>{state.raise=1;$('raise').value=100;state.walk=0;playing=false;apply()};
$('poseA').onclick=()=>{state.raise=0;$('raise').value=0;state.walk=0;playing=false;apply()};
for(const [id,v] of [['body','body'],['face','face'],['hands','hands'],['feet','feet'],['clothes','clothes']])$(id).onclick=()=>view(v,yaw);
for(const [id,a] of [['front',0],['quarter',Math.PI/4],['side',Math.PI/2],['back',Math.PI]])$(id).onclick=()=>view(viewMode,a);
$('rotate').onclick=()=>{auto=!auto};
for(const id of ['hair','cloth'])$(id).onchange=()=>{for(let o of items)if(o.kind===id)o.m.visible=$(id).checked;draw()};
$('squatCycle').onclick=()=>{playing=false;state.walk=0;squatting=!squatting;cycleStart=performance.now();if(!squatting){state.crouch=0;apply()}};
$('express').onclick=()=>{expressing=!expressing;cycleStart=performance.now()};
$('isolated').onclick=()=>{let on=$('isolated').dataset.on!=='yes';$('isolated').dataset.on=on?'yes':'no';for(let o of items)o.m.visible=on?o.kind==='cloth':o.kind==='hair'?$('hair').checked:o.kind==='cloth'?$('cloth').checked:true;draw()};
function paintMode(m){if(m==='oil'||m==='calibrated'){
 for (let o of items) if(o.oilRGB){
  const rgb=m==='oil'?o.oilRGB:o.calibratedRGB;
  if(rgb){o.rgb.set(rgb);o.g.attributes.color.array.set(colors(rgb));o.g.attributes.color.needsUpdate=true}
 }
 $('oilStyle').textContent=m==='oil'?'Óleo Kuwahara 3D':'Pigmento calibrado';
 m='paint';
 }mode=m;for(let o of items)o.m.material=m==='clay'?clayMat:m==='wire'?wireMat:mat;draw()}
$('paint').onclick=()=>paintMode('paint');$('clay').onclick=()=>paintMode('clay');$('wire').onclick=()=>paintMode('wire');
const tris=items.reduce((a,o)=>a+o.g.index.count/3,0),verts=items.reduce((a,o)=>a+o.rest.length/3,0);
$('status').textContent=tris.toLocaleString('pt-BR')+' triângulos · '+verts.toLocaleString('pt-BR')+' vértices · CPU rig / WebGL2 · '+(window.__SORA_BYTES__?((window.__SORA_BYTES__/1e6).toFixed(2)+' MB'):'arquivo local');

$('oil').onclick=()=>paintMode('oil');$('calibrated').onclick=()=>paintMode('calibrated');
resize();view();apply();window.ready=true;window.audit={view,paintMode,pose(v){state.raise=v;state.walk=0;playing=false;apply()},expr(k,v){state[k]=v;updateFeatures();apply()},walk(t){state.walk=t;state.crouch=0;apply()},squat(t){state.crouch=t;state.walk=0;apply()},exportMesh(name){let o=items.find(o=>o.name===name);let p=o.g.attributes.position.array,idx=o.g.index.array,b=new ArrayBuffer(4+idx.length*12),dv=new DataView(b);dv.setUint32(0,idx.length/3,true);for(let i=0;i<idx.length;i++)for(let j=0;j<3;j++)dv.setFloat32(4+i*12+j*4,p[idx[i]*3+j]*1000,true);let a=new Uint8Array(b),parts=[];for(let k=0;k<a.length;k+=32768)parts.push(String.fromCharCode(...a.subarray(k,k+32768)));return btoa(parts.join(''))},info:()=>({meshes:data.meshes.length,vertices:items.reduce((a,o)=>a+o.rest.length/3,0),state}),shoulderData:()=>{let o=items.find(m=>m.name==='skin-body'),a=o.g.attributes.position.array,b=o.rest,rows=[];for(let i=0;i<b.length;i+=3)if(Math.abs(b[i])>.073&&Math.abs(b[i])<.235&&b[i+1]>1.17&&b[i+1]<1.40)rows.push([i/3,b[i],b[i+1],b[i+2],a[i],a[i+1],a[i+2]]);return rows},neutralError:()=>{let max=0,count=0;for(const o of items){let a=o.g.attributes.position.array,b=o.rest;for(let i=0;i<a.length;i++){max=Math.max(max,Math.abs(a[i]-b[i]));count++}}return {max,count}}};
// Diagnostic visible opening: full real depth test, green only the two ocular surfaces.
window.audit.eyeMask=()=>{
 view('face',0);
 const w=R.domElement.width,h=R.domElement.height,blackmat=new THREE.MeshBasicMaterial({color:0x000000,side:THREE.DoubleSide}),greenmat=new THREE.MeshBasicMaterial({color:0x00ff00,side:THREE.DoubleSide});
 const saved=items.map(o=>o.m.material);for(let o of items)o.m.material=o.name==='eye--1'||o.name==='eye-1'?greenmat:blackmat;
 const polys=[];
 for(let side of [-1,1]){
  let poly=[];for(let dir of [0,1])for(let i=0;i<=120;i++){
   let u=dir?1-i/120:i/120, p=eyeShape(side,u),y=dir?p.low:p.up;
   let q=toWorld(p.x*.985,y,eyeDepth(p.x,y,side)*.985).project(camera);poly.push([(q.x*.5+.5)*w,(-q.y*.5+.5)*h]);
  }polys.push(poly);
 }
 const clear=R.getClearColor(new THREE.Color());R.setClearColor(0x000000);R.render(scene,camera);const png=R.domElement.toDataURL('image/png');for(let i=0;i<items.length;i++)items[i].m.material=saved[i];R.setClearColor(clear);blackmat.dispose();greenmat.dispose();draw();
 return {png,polys,w,h};
};
function tick(t){requestAnimationFrame(tick);if(t-last<60)return;last=t;if(auto){yaw+=.035;camera.position.copy(ctl.target).add(V(Math.sin(yaw)*4,0,Math.cos(yaw)*4));ctl.update();draw()}if(playing){state.walk=(frame++/24)%1+1e-6;apply()}if(squatting){let p=(t-cycleStart)%4200/4200;state.crouch=p<.38?sm(p/.38):p<.55?1:p<.93?1-sm((p-.55)/.38):0;apply()}if(expressing){let keys=['surprise','smile','blinkL','blinkR','pucker','wrinkle','sad'],k=(t-cycleStart)%10500/1500,j=Math.floor(k);for(let a of keys)state[a]=0;state[keys[j]]=Math.sin(Math.PI*(k-j))**2;updateFeatures();apply()}}
requestAnimationFrame(tick);
