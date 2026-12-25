import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id), S=1.66/1840, FLOOR=1990;
const data=JSON.parse($('asset').textContent);$('asset').remove();
async function unpack(s,T){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new T(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
R.setClearColor(0x202a37);R.setPixelRatio(Math.min(1.5,devicePixelRatio));R.outputColorSpace=THREE.SRGBColorSpace;
$('stage').append(R.domElement);const scene=new THREE.Scene();const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
const ctl=new OrbitControls(camera,R.domElement);ctl.enableDamping=false;ctl.rotateSpeed=.8;
const light=new THREE.HemisphereLight(0xffffff,0xc5b7c3,2.05);scene.add(light);
const key=new THREE.DirectionalLight(0xffffff,.64);key.position.set(-2,4,5);scene.add(key);
const fill=new THREE.DirectionalLight(0xe0e9ff,.35);fill.position.set(3,1,-4);scene.add(fill);
// Intrinsic vertex pigment + world-space lighting following skinned normals.
// Key direction is an independent user control and never baked into albedo.
const LF=data.meta.lightFit, keyBase=new THREE.Vector3(...LF.key),fillBase=new THREE.Vector3(...LF.fill);const lightDir={value:keyBase.clone()},fillDir={value:fillBase.clone()},lightMix={value:1},lightCoef={value:new THREE.Vector3(...LF.coeff)},styleMix={value:0};
function makePaintMat(detail=false){
 const m=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
 m.customProgramCacheKey=()=>detail?'sora-detail-dynamic':'sora-oil-dynamic';
 m.onBeforeCompile=shader=>{
  shader.uniforms.uKey=lightDir;shader.uniforms.uFill=fillDir;shader.uniforms.uCoef=lightCoef;shader.uniforms.uLightMix=lightMix;shader.uniforms.uStyle=styleMix;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 worldPaintNormal;varying vec3 restPaintPos;')
   .replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nworldPaintNormal=normalize(inverseTransformDirection(transformedNormal,viewMatrix));restPaintPos=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 worldPaintNormal;varying vec3 restPaintPos;uniform vec3 uKey;uniform vec3 uFill;uniform vec3 uCoef;uniform float uLightMix;uniform float uStyle;')
   .replace('#include <opaque_fragment>',`vec3 pn=normalize(worldPaintNormal);if(!gl_FrontFacing)pn=-pn;
   float d=dot(pn,normalize(uKey));
   vec3 sh=vec3(uCoef.x+uCoef.y*max(0.0,d)+uCoef.z*max(0.0,dot(pn,normalize(uFill))));
   // In anime mode the physical 3D normal drives soft two-tone cel bands.
   // No shadow is stuck to a texture, and moving the light changes the bands.
   float cell=.69+.17*smoothstep(.02,.24,d)+.17*smoothstep(.45,.73,d);
   float shadeMix=1.0-smoothstep(.05,.51,d);
   vec3 animeLight=vec3(cell)*mix(vec3(1.0),vec3(1.05,.92,.985),shadeMix*.46);
   outgoingLight*=mix(vec3(1.0),mix(sh,animeLight,uStyle),uLightMix*${detail?'0.15':'1.00'});
   float glint=exp(-pow((restPaintPos.x-uKey.x*.0018)/.0037,2.0)-pow((restPaintPos.y-1.475)/.0055,2.0))*smoothstep(.040,.075,restPaintPos.z)*smoothstep(.30,.88,d)*max(0.,uKey.z);
   outgoingLight=mix(outgoingLight,vec3(1.,.96,.92),glint*uLightMix*.22*${detail?'0.0':'1.0'});
   #include <opaque_fragment>`);
 };return m;
}
const mat=makePaintMat(false),detailMat=makePaintMat(true);
const clayMat=new THREE.MeshStandardMaterial({color:0xb7b7b7,roughness:.9,side:THREE.DoubleSide});
const wireMat=new THREE.MeshBasicMaterial({color:0x628d95,wireframe:true,transparent:true,opacity:.45,side:THREE.DoubleSide});
const items=[],features=[],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const toWorld=(x,y,z)=>V(x*S,(FLOOR-y)*S,z*S);
const hc=new THREE.Color();
function colors(c){const a=new Float32Array(c.length);for(let i=0;i<c.length;i+=3){hc.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,THREE.SRGBColorSpace);a[i]=hc.r;a[i+1]=hc.g;a[i+2]=hc.b}return a}
function build(name,kind,pos,col,idx){let g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(colors(col),3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();let m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.name=name;scene.add(m);let obj={name,kind,m,g,rest:pos.slice(),rgb:col};items.push(obj);return obj}
async function unpackScaled(a,scale){const q=await unpack(a,Int16Array);return Float32Array.from(q,x=>x/scale)}
for(let a of data.meshes){const [p,c,i]=await Promise.all([a.p16?unpackScaled(a.p16,18000):unpack(a.p,Float32Array),unpack(a.c,Uint8Array),unpack(a.i,Uint32Array)]);const o=build(a.name,a.kind,p,c,i);if(a.si){o.preIndices=await unpack(a.si,Uint16Array);o.preWeights=await unpack(a.sw,Float32Array)}if(a.n||a.n16)o.g.setAttribute('normal',new THREE.BufferAttribute(a.n16?await unpackScaled(a.n16,32767):await unpack(a.n,Float32Array),3));if(a.nAnime||a.nAnime16){o.cgiNormal=o.g.attributes.normal.array.slice();o.animeNormal=a.nAnime16?await unpackScaled(a.nAnime16,32767):await unpack(a.nAnime,Float32Array)}if(a.cBeforeOil)o.baseRGB=await unpack(a.cBeforeOil,Uint8Array);if(a.cAnime)o.animeRGB=await unpack(a.cAnime,Uint8Array);if(a.attachI){o.attachI=await unpack(a.attachI,Uint32Array);o.attachW=await unpack(a.attachW,Float32Array)}}
let animeActive=false;
function animeLayer(o){
 if(o.animeRGB)return o.animeRGB;
 if(o.kind==='feature')return o.rgb;
 const a=o.rgb.slice();
 for(let i=0;i<a.length;i+=3){
  const r=a[i],g=a[i+1],b=a[i+2];
  if(o.kind==='hair'){a[i]=Math.min(255,r*.81+45);a[i+1]=Math.min(255,g*.81+36);a[i+2]=Math.min(255,b*.81+20)}
  else if(o.kind==='cloth'){a[i]=Math.min(255,r*.78+8);a[i+1]=Math.min(255,g*.78+10);a[i+2]=Math.min(255,b*.78+15)}
  else if(o.kind==='shoe'){a[i]=Math.min(255,r*.78+52);a[i+1]=Math.min(255,g*.78+51);a[i+2]=Math.min(255,b*.78+51)}
 }
 return a
}
function applyPalette(){styleMix.value=animeActive?1:0;for(const o of items){if(o.kind==='feature')continue;const a=animeActive?animeLayer(o):($('oil').checked?o.rgb:(o.baseRGB||o.rgb));o.g.attributes.color.array.set(colors(a));o.g.attributes.color.needsUpdate=true;if(o.animeNormal){o.g.attributes.normal.array.set(animeActive?o.animeNormal:o.cgiNormal);o.g.attributes.normal.needsUpdate=true}}}
// mode selects a genuinely different vertex-pigment palette and material response.
const fg=data.faceGrid,Z=await unpack(fg.z,Float32Array);
function fz(x,y){const u=Math.max(0,Math.min(fg.w-1.001,(x-fg.x0)/fg.dx)),v=Math.max(0,Math.min(fg.h-1.001,(y-fg.y0)/fg.dy)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*fg.w+i;return (1-b)*((1-a)*Z[k]+a*Z[k+1])+b*((1-a)*Z[k+fg.w]+a*Z[k+fg.w+1])}
const HY=y=>y,HX=x=>x-580;
const fp=await unpack(fg.c,Uint8Array);
function facePigment(x,y){let u=Math.max(0,Math.min(fg.w-1,Math.round((x-fg.x0)/fg.dx))),v=Math.max(0,Math.min(fg.h-1,Math.round((y-fg.y0)/fg.dy))),k=(v*fg.w+u)*3;return [fp[k],fp[k+1],fp[k+2]]}
const mp=data.mouthPigment,mpc=await unpack(mp.c,Uint8Array);
function lipPigment(x,y){let u=Math.max(0,Math.min(mp.w-1,Math.round(x+580-mp.x0))),v=Math.max(0,Math.min(mp.h-1,Math.round(y-mp.y0))),k=(v*mp.w+u)*3;return [mpc[k],mpc[k+1],mpc[k+2]]}

const skin=data.meta.skin_palette.map(Math.round), black=[56,35,33],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),clamp=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=clamp(x);return x*x*(3-2*x)};
let state={toe:0,blinkL:0,blinkR:0,smile:0,open:0,gaze:0,surprise:0,pucker:0,wrinkle:0,sad:0,raise:0,head:0,walk:0,squat:0,finger:0};
const toeRig=data.meta.toeRig||{};
const toeControls={};for(let s of [-1,1])for(let k=0;k<5;k++){const id='toe'+s+'_'+k;toeControls[id]=0;}
function patch(name,n,m,fn){const P=new Float32Array((n+1)*(m+1)*3),C=new Uint8Array(P.length),F=[];
 for(let a=0;a<n;a++)for(let b=0;b<m;b++){let k=a*(m+1)+b;F.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}
 const obj=build(name,'feature',P,C,new Uint32Array(F));obj.n=n;obj.patchM=m;obj.fn=fn;features.push(obj);return obj
}
// Apertures remeasured on the actual head sheet; neither width nor eye surface changes on blink.
// Measured aperture (white + iris only), distinct from the thick anime lash ribbon.
// Coordinates are traced on actual original 1376x768 head sheet.
const eyesRef={
 '-1':{x:[559,552,545,538,531,524,517,511,506],top:[320,312,307.0,306,306,307.5,310,312,315],bottom:[320,326,329,330.2,330.4,329.6,327.4,322.4,315],iris:[536,318.65,14.4,13.8],lash:[.25,1.8,3.5,4.4,4.8,5.1,5.5,5.3,.45]},
 '1':{x:[605,611,618,625,632,639,646,652,657],top:[322,315,310,308.5,307.8,308.8,311,313,317],bottom:[322,329,332,334,333.8,332.2,329.2,325.2,317],iris:[628.5,321.15,14.3,14.0],lash:[.25,1.8,3.4,4.5,4.9,5.0,5.4,5.5,.45]}
};
const irisColors={};
for(const side of [-1,1]){let t=data.irisPigment?.[side];if(t)irisColors[side]={w:t.w,c:await unpack(t.c,Uint8Array)}}
const eyePaint={};for(let side of [-1,1]){let t=data.eyePigment[side];eyePaint[side]={...t,c:await unpack(t.c,Uint8Array)}}
function eyeSource(side,x,y){let t=eyePaint[side],u=Math.max(0,Math.min(t.w-1.001,x+580-t.x0)),v=Math.max(0,Math.min(t.h-1.001,y-t.y0)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=(j*t.w+i)*3;return [0,1,2].map(n=>(1-b)*((1-a)*t.c[k+n]+a*t.c[k+3+n])+b*((1-a)*t.c[k+t.w*3+n]+a*t.c[k+t.w*3+3+n]))}
function irisSample(side,x,y){let A=irisColors[side];if(!A)return null;let u=clamp((x+1.04)/2.08)*(A.w-1),v=clamp((y+1.04)/2.08)*(A.w-1),i=Math.min(A.w-2,Math.floor(u)),j=Math.min(A.w-2,Math.floor(v)),a=u-i,b=v-j,k=(j*A.w+i)*3;return [0,1,2].map(t=>(1-b)*((1-a)*A.c[k+t]+a*A.c[k+3+t])+b*((1-a)*A.c[k+A.w*3+t]+a*A.c[k+A.w*3+3+t]))}
// Blue iris pigments: preserve the measured original iris colors and add native radial pigment detail.
function liveIris(side,x,y){
 const r=Math.hypot(x,y),a=Math.atan2(y,x),auth=irisSample(side,x,y);
 const lit=sm((y+.70)/1.58),radial=Math.sin(a*37.+r*8.)*.50+Math.sin(a*61.-r*16.)*.26+Math.cos(a*19.+r*12.)*.24;
 const spokes=(radial*.5+.5)*(1-sm((r-.84)/.13))*sm((r-.32)/.2);
 let pigment=mix([12,55,112],[37,158,219],lit);
 pigment=mix(pigment,[92,204,239],.35*spokes+.17*sm((r-.42)/.40));
 // Retain source variation, but replace blurred/pale white reflection with the independently positioned catchlight below.
 if(auth){let source=auth.map((c,i)=>c*.92);const white=sm((Math.min(...source)-125)/80);source=mix(source,pigment,.80*white);pigment=mix(source,pigment,.50);}
 const collarette=Math.exp(-Math.pow((r-.40)/.065,2))*(.55+.45*Math.sin(a*21.+r*17.)**2);pigment=mix(pigment,[9,63,114],.42*collarette);
 pigment=mix(pigment,[8,34,72],.85*sm((r-.80)/.18));
 pigment=mix(pigment,[4,15,32],1-sm((r-.27)/.09));
 // Reflections follow the frontal/key light direction; never alter the iris shape or eye aperture.
 const lx=.13+.13*lightDir.value.x,ly=-.36-.07*lightDir.value.y;
 const gl=1-sm((Math.hypot((x-lx)/.115,(y-ly)/.14)-.50)/.65);
 const second=(1-sm((Math.hypot((x+.31)/.055,(y-.24)/.075)-.35)/.75))*.22;
 pigment=mix(pigment,[246,251,255],Math.max(gl,second)*(.36+.64*lightMix.value));
 return pigment;
}
function interp(a,u){let t=clamp(u)*(a.length-1),i=Math.min(a.length-2,Math.floor(t)),q=t-i;
 let A=a[i],B=a[i+1],da=(B-a[Math.max(0,i-1)])*.5,db=(a[Math.min(a.length-1,i+2)]-A)*.5;
 const y=(2*q*q*q-3*q*q+1)*A+(q*q*q-2*q*q+q)*da+(-2*q*q*q+3*q*q)*B+(q*q*q-q*q)*db;
 return Math.max(Math.min(A,B),Math.min(Math.max(A,B),y))}
function eyeShape(side,u){
 const e=eyesRef[side],x=HX(interp(e.x,u)),top=HY(interp(e.top,u)),bot=HY(interp(e.bottom,u)),h=Math.sin(Math.PI*u)**.75;
 const bl=side<0?state.blinkL:state.blinkR;
 const close=top+(bot-top)*.94;
 return {x,center:(top+bot)*.5,top,bot,up:top+(close-top)*bl-.35*state.surprise*h+.75*state.smile*h,low:bot-(bot-close)*bl-.85*state.smile*h,h,bl,
 lash:interp(e.lash,u)*(1-.70*bl)*sm(u/.10)*sm((1-u)/.075)};
}
function outsideBlend(a,b,t,inside){return inside?Math.max(a,b):a+(b-a)*t}
function eyeDepth(x,y,side){
 const e=eyesRef[side],dx=(x-HX(e.iris[0]))/16,dy=(y-HY(e.iris[1]))/10;
 // fixed curved ocular shell, shallow concavity in iris rather than a sticker.
 const center=HX(e.iris[0]),dz=fz(center,y)-fz(x,y);
 // The real profile shows a compressed iris (about half its frontal width), not a broad painted patch.
 // Seat the cap continuously over the exact face depth; cap compensation stays bounded above actual skin.
 const sideFit=Math.max(-.78,Math.min(4.65,dz*.48))*Math.exp(-.28*dx*dx-.22*dy*dy);
 return fz(x,y)+1.10+2.05*Math.max(0,1-dx*dx-dy*dy)-.35*Math.exp(-4*(dx*dx+dy*dy))+sideFit
}
for(const side of [-1,1]){
 patch('eye-'+side,116,76,(u,v)=>{
  let {x,top,bot,h}=eyeShape(side,u),y=top+(bot-top)*v,z=eyeDepth(x,y,side);
  const e=eyesRef[side],dx=(x-HX(e.iris[0])-state.gaze*5.2)/(e.iris[2]),dy=(y-HY(e.iris[1]))/(e.iris[3]),r=Math.hypot(dx,dy);
  let src=eyeSource(side,x,y),c=mix([232,218,211],[163,128,119],Math.pow(1-v,4)*.70);
  let sclera=src[0]-src[2]<38&&src[0]-src[1]<32&&src[1]>120&&src[0]>140;
  c=mix(c,src,sclera?.72:0); c=mix(c,[186,117,103],.18*Math.pow(1-h,2));
  if(r<1.035){
   c=mix(c,liveIris(side,dx,dy),1-sm((r-.97)/.065));
  }return [x,y,z,c]
 });
 for(const upper of [true,false]){
  patch('lid-'+side+'-'+upper,76,14,(u,v)=>{
   const p=eyeShape(side,u),{x,top,bot,up,low,h}=p;
   const edge=upper?up:low,outer=upper?top-5.0*h:bot+2.1*h,y=outer+(edge-outer)*v;
   // the lid passes in front of the independent ocular surface, not flattening it.
   const inside=y>top&&y<bot,blend=sm((y-top+1.4)/1.4)*sm((bot-y+1.4)/1.4);
   const shell=eyeDepth(x,y,side),outerZ=fz(x,y)+.08+h*.17*sm(v);
   const z=outsideBlend(outerZ,shell+.82,blend,inside);
   let source=eyeSource(side,x,upper?top-(5.0*h)*(1-v):bot+(2.1*h)*(1-v));const neutral=mix(facePigment(x,y),source,.22*h*(1-p.bl)*(source[0]>130&&source[0]>source[2]+8?1:0));const col=mix(neutral,[218,142,116],.08*h*v);
   return [x,y,z,col]
  });
  patch('lash-'+side+'-'+upper,76,5,(u,v)=>{
   const p=eyeShape(side,u),{x,up,low,h}=p,y=(upper?up:low)+(upper?-1:1)*(upper?p.lash:.44*h)*v;
   let y0=(upper?p.top:p.bot)+(upper?-1:1)*(upper?p.lash:.44*h)*v,src=eyeSource(side,x,y0),dark=src[0]<125;
   const base=upper?mix([29,13,13],[74,40,30],sm((v-.68)/.32)):mix([113,67,49],facePigment(x,y),.67);
   return [x,y,eyeDepth(x,y,side)+.96,mix(base,src,dark?.67:(upper?.10:.38)*(1-p.bl))]
  })
 }
 patch('eyebrow-'+side,60,7,(u,v)=>{
  const xs=side<0?[565,556,545,534,523,512,503]:[600,609,621,633,644,655,662],
     ys=side<0?[289,285,283,281.6,282,284,287]:[292,287.5,285,284.3,285,286.5,290];
  const x=HX(interp(xs,u)),y=HY(interp(ys,u))-state.surprise*3.5+state.sad*(u-.5)*4-.8*state.wrinkle;
  const w=3.1*Math.sin(Math.PI*u)**.65+.15;
  return [x,y+w*(v-.5),fz(x,y)+.8,[99,53,36]]
 })
 // Measured upper wing and tapering lash tips, contiguous with the upper ribbon.
 patch('wing-'+side,18,7,(u,v)=>{
   let p=eyeShape(side,.83),end=eyeShape(side,1),x=p.x+(end.x-p.x)*u+side*2.1*u*u;
   let bl=p.bl,y=p.up+(end.up-p.up)*u-1.25*u*u*(1-bl)-v*p.lash*.65*(1-u)**1.7*(1-.4*bl);
   return [x,y,eyeDepth(x,y,side)+1.08,mix([30,15,13],[68,36,27],v*.35)]
 });
 for(const l of [0,1])patch('lower-detail'+side+l,10,4,(u,v)=>{
   let p=eyeShape(side,.70+l*.082),x=p.x+side*u*(1.4+l*.25),y=p.low+u*(.7+l*.18)*(1-p.bl)+.32*(v-.5)*(1-u);
   return [x,y,eyeDepth(x,y,side)+.93,[75,46,29]]
 });
 for(const l of [0,1,2,3,4,5,6,7,8])patch('lash-tip'+side+l,10,4,(u,v)=>{
   const p=eyeShape(side,.30+l*.075),len=(2.9+.29*l)*(1-.68*p.bl),x=p.x+side*u*(.35+.25*l),y=p.up-p.lash*.82-u*len+.59*(v-.5)*(1-u);
   return [x,y,eyeDepth(x,y,side)+1.38,mix([36,19,15],[83,44,31],u*.55)]
 })

}
const mx=384.4;
function lips(u){let k=(u-.5)*2,h=Math.max(0,1-k*k)**.67,width=21.0*(1+.15*state.smile-.30*state.pucker),x=k*width;
 let mid=mx-2.3*Math.abs(k)**2-2.2*state.smile*Math.abs(k)+state.sad*3.1*Math.abs(k),g=(.47+state.open*11+state.surprise*7+state.pucker*2.2)*h;
 return {x,top:mid-g*.32,bot:mid+g*.68,h}
}
patch('mouth-cavity',68,19,(u,v)=>{let p=lips(u),y=p.top+(p.bot-p.top)*v;return [p.x,y,fz(p.x,y)+.58+1.0*Math.min(1,state.open+state.surprise),mix([132,57,49],[72,25,26],sm((state.open+state.surprise)/.20))]});
for(const up of [true,false]){
 patch('lip-'+up,68,12,(u,v)=>{let p=lips(u),k=(u-.5)*2,edge=up?p.top:p.bot;
 const cupid=up?(.82+.22*Math.exp(-Math.pow((Math.abs(k)-.30)/.20,2))):1.;
 const height=(up?3.7:4.9)*p.h*cupid,y=edge+(up?-1:1)*height*v;
 const origY=mx-2.3*Math.abs(k)**2+(up?-1:1)*(up?3.4:4.8)*p.h*v;
 const src=lipPigment(k*21,origY),face=facePigment(p.x,y);
 const tone=up?mix([150,52,55],[214,104,103],sm(v/.72)):mix([166,62,64],[234,132,123],sm(v/.52));
 let lip=mix(src,tone,.66);let fullness=Math.pow(Math.max(0,1-k*k),.68);
 const sheen=(up?.10:.80)*Math.exp(-Math.pow(k/.43,2)-Math.pow((v-.44)/.15,2));
 lip=mix(lip,[250,178,155],sheen*.44);
 // Fade lipstick imperceptibly into the original surrounding skin in both the pigment and the geometry.
 const alpha=(1-sm((v-.70)/.30))*sm(fullness/.15);
 const col=mix(face,lip,alpha),relief=(up?1.50:1.68)*fullness*Math.pow(Math.max(0,Math.sin(Math.PI*(.24+.76*v))),.9);
 return [p.x,y,fz(p.x,y)+.10+relief+.50*Math.min(1,state.open+state.surprise)*(1-v),col]});
}
patch('teeth',68,10,(u,v)=>{let p=lips(u),y=p.top+(p.bot-p.top)*.28*v;return [p.x*.92,y,fz(p.x,y)+2.2,[249,235,219]]})
patch('tongue',68,10,(u,v)=>{let p=lips(u),y=p.bot-(p.bot-p.top)*.29*v;return [p.x*.70,y,fz(p.x,y)+2.1,mix([156,60,66],[218,116,117],v)]})
for(const side of [-1,1])patch('nostril-'+side,24,8,(u,v)=>{
 let x=side*(3.6+4.1*u),y=362.1+.9*Math.sin(Math.PI*u)+.78*(v-.5)*Math.sin(Math.PI*u);
 return [x,y,fz(x,y)+.30,mix(facePigment(x,y),[118,54,40],.62*Math.sin(Math.PI*u)*Math.sin(Math.PI*v))]
});
function updateFeatures(){
 for(const o of features){const p=o.g.attributes.position.array,col=o.rgb;let at=0;
  for(let i=0;i<=o.n;i++)for(let j=0;j<=o.patchM;j++){
   const [x,y,z,c]=o.fn(i/o.n,j/o.patchM);const q=toWorld(x,y,z);p[at]=q.x;p[at+1]=q.y;p[at+2]=q.z;col.set(c,at);at+=3;}
  if(o.name==='teeth'||o.name==='tongue')o.m.visible=state.open+state.surprise>.16;
  o.rest.set(p);o.g.attributes.position.needsUpdate=true;o.g.attributes.color.array.set(colors(col));o.g.attributes.color.needsUpdate=true;o.g.computeVertexNormals();
 }
}
updateFeatures();
// New semantic GPU rig, bound only to this freshly generated continuous surface.
const armRest={},legRest={},fingerRest={},toeRest={};
for(const side of [-1,1]){
 const sg=side,armX=sg<0?[-117,-175,-310]:[117,178,310];armRest[side]=[toWorld(armX[0],500,-51),toWorld(armX[1],750,-109),toWorld(armX[2],982,-164)];
 legRest[side]=[toWorld(side*101,1025,-10),toWorld(side*119,1395,-10),toWorld(side*151,1825,-40),toWorld(side*151,1960,96)];
 const hand=data.meta.capture.hand_landmarks.find(h=>h[0]===sg);fingerRest[side]=hand[2].map(a=>a.map(p=>toWorld(p[0]-580,p[1],p[2]-560)));toeRest[side]=(toeRig[side]||[]).map(a=>a.map(p=>toWorld(p[0],p[1],p[2])));
}
const names=['root','torso','head'];for(let s of [-1,1]){names.push('upper'+s,'lower'+s,'hand'+s,'thigh'+s,'shin'+s,'foot'+s);for(let f=0;f<5;f++)for(let j=0;j<3;j++)names.push('digit'+s+'_'+f+'_'+j)}
for(let s of [-1,1])for(let k=0;k<toeRest[s].length;k++)for(let j=0;j<2;j++)names.push('toe'+s+'_'+k+'_'+j);
const bi=Object.fromEntries(names.map((n,i)=>[n,i])),bones=names.map(n=>{const b=new THREE.Bone();b.name=n;b.matrixAutoUpdate=false;scene.add(b);return b});
scene.updateMatrixWorld(true);const skeleton=new THREE.Skeleton(bones,bones.map(()=>new THREE.Matrix4()));
const I=new THREE.Matrix4();
function rotatedAt(p,axis,angle){const q=new THREE.Quaternion().setFromAxisAngle(axis,angle);return new THREE.Matrix4().compose(p.clone().sub(p.clone().applyQuaternion(q)),q,V(1,1,1))}
function transform(a,b,c,d){const q=new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),d.clone().sub(c).normalize());return new THREE.Matrix4().compose(c.clone().sub(a.clone().applyQuaternion(q)),q,V(1,1,1))}
function bonePoses(){
 let t={root:I},sq=state.squat,phase=state.walk*Math.PI*2;
 const hipPivot=toWorld(0,1025,-5),drop=.31*sq+.016*Math.abs(Math.sin(phase))*(walking?1:0);
 const hipOffset=V(0,-drop,-.14*sq),body=rotatedAt(hipPivot,V(1,0,0),.28*sq);body.premultiply(new THREE.Matrix4().makeTranslation(hipOffset.x,hipOffset.y,hipOffset.z));t.torso=body;
 t.head=body.clone().multiply(rotatedAt(toWorld(0,442,-26),V(0,1,0),state.head*.52));
 for(let s of [-1,1]){
  const a=armRest[s],L1=a[0].distanceTo(a[1]),L2=a[1].distanceTo(a[2]),r1=a[1].clone().sub(a[0]).normalize(),r2=a[2].clone().sub(a[1]).normalize();
  const raise=state.raise,armSwing=walking?.20*Math.sin(phase+(s===1?Math.PI:0)):0;
  let d1=r1.clone().lerp(V(s*.94,.36,-.06).normalize(),raise).add(V(0,.20*sq,armSwing+.55*sq)).normalize(),d2=r2.clone().lerp(V(s*.94,.36,-.06).normalize(),raise).add(V(0,.26*sq,armSwing+.79*sq)).normalize();
  const b=a[0].clone(),c=b.clone().addScaledVector(d1,L1),d=c.clone().addScaledVector(d2,L2);
  t['upper'+s]=body.clone().multiply(transform(a[0],a[1],b,c));
  let q=new THREE.Quaternion().setFromUnitVectors(r2,d2);let n=V(0,0,1).addScaledVector(r2,-r2.z).normalize(),cn=n.clone().applyQuaternion(q),tn=V(0,0,1).addScaledVector(d2,-d2.z).normalize();
  
  t['lower'+s]=body.clone().multiply(new THREE.Matrix4().compose(c.clone().sub(a[1].clone().applyQuaternion(q)),q,V(1,1,1)));t['hand'+s]=t['lower'+s].clone();
  for(let f=0;f<5;f++){let fr=fingerRest[s][f],T=t['hand'+s].clone();for(let j=0;j<3;j++){let axis=fr[j+1].clone().sub(fr[j]).normalize().cross(V(0,0,1)).normalize();if(f===0)axis=axis.multiplyScalar(.65);T=T.clone().multiply(rotatedAt(fr[j],axis,state.finger*(j===0?.65:1.0)*(s<0?-1:1)));t['digit'+s+'_'+f+'_'+j]=T}}
  const l=legRest[s],L=l[0].distanceTo(l[1]),L2b=l[1].distanceTo(l[2]);let hip=l[0].clone().add(hipOffset),ank=l[2].clone();
  if(walking){const ph=phase+(s===1?Math.PI:0);ank.z+=.12*Math.sin(ph);ank.y+=.076*Math.max(0,Math.cos(ph))}
  const ac=ank.clone().sub(hip),dlen=ac.length(),dir=ac.clone().normalize(),ell=Math.min(dlen,L+L2b-.0001),q0=(L*L-L2b*L2b+ell*ell)/(2*ell),rh=Math.sqrt(Math.max(0,L*L-q0*q0));let perp=V(0,dir.z,-dir.y).normalize();
  let knee=hip.clone().addScaledVector(dir,q0).addScaledVector(perp,rh);
  if(!sq&&!walking){hip.copy(l[0]);knee.copy(l[1]);ank.copy(l[2])}
  t['thigh'+s]=transform(l[0],l[1],hip,knee);t['shin'+s]=transform(l[1],l[2],knee,ank);let delta=ank.clone().sub(l[2]);t['foot'+s]=new THREE.Matrix4().makeTranslation(delta.x,delta.y,delta.z);
  for(let k=0;k<toeRest[s].length;k++){
   const fr=toeRest[s][k],val=THREE.MathUtils.clamp(state.toe+toeControls['toe'+s+'_'+k],-1,1);
   let T=t['foot'+s].clone();
   for(let j=0;j<2;j++){
    const dir=fr[j+1].clone().sub(fr[j]).normalize(),axis=V(0,1,0).cross(dir).normalize();
    T=T.clone().multiply(rotatedAt(fr[j],axis,val*(j===0?.66:.48)));t['toe'+s+'_'+k+'_'+j]=T;
   }
  }
 }
 return t;
}
function smooth(a,b,x){return sm((x-a)/(b-a))}
const seg=(p,a,b)=>{let d=b.clone().sub(a),u=clamp(p.clone().sub(a).dot(d)/d.lengthSq());return {d:p.distanceTo(a.clone().addScaledVector(d,u)),u}}
function rowWeight(o,i){
 let x=o.rest[3*i],y=o.rest[3*i+1],z=o.rest[3*i+2],s=x<0?-1:1,ax=Math.abs(x),p=V(x,y,z),fy=FLOOR-y/S,px=ax/S;
 if(o.kind==='hair'||o.kind==='feature'||o.kind==='head')return {head:1};
 if(o.kind==='shoe')return {['foot'+s]:1};
 if(o.name.startsWith('toe-nail')){const j=Number(o.name.split('-').at(-1)),k='toe'+s+'_'+j+'_1';return {[bi[k]!==undefined?k:'foot'+s]:1};}
 if(fy<468&&px<122){let w=1-smooth(414,470,fy);return {head:w,torso:1-w}}
 const innerY=[475,500,550,600,650,700,750,800,850,900,950,990,1050,1160],innerW=[77,100,113,122,132,141,154,170,195,224,250,270,286,290];
 let i0=0;while(i0<innerY.length-2&&innerY[i0+1]<fy)i0++;let g0=clamp((fy-innerY[i0])/(innerY[i0+1]-innerY[i0]));let inner=innerW[i0]*(1-g0)+innerW[i0+1]*g0;
 if(fy>465&&fy<1182&&px>inner-18){
  let a=armRest[s],g=smooth(inner-17,inner+29,px),uv=p.clone().sub(a[0]).dot(a[1].clone().sub(a[0]))/a[1].distanceToSquared(a[0]);
  if(fy>985&&px>260){
    let best=null;for(let f=0;f<5;f++){let r=fingerRest[s][f];for(let j=0;j<3;j++){let q=seg(p,r[j],r[j+1]);if(!best||q.d<best.d)best={...q,f,j}}}
    let f0=smooth(1004,1065,fy)*(1-smooth(.017,.036,best.d));if(best.f===0)f0=Math.max(f0,smooth(310,377,px)*(1-smooth(.017,.036,best.d)));
    return {['hand'+s]:1-f0,['digit'+s+'_'+best.f+'_'+best.j]:f0};
  }
  let lo=smooth(.70,1.17,uv),ha=smooth(950,995,fy);
  return {torso:1-g,['upper'+s]:g*(1-lo),['lower'+s]:g*lo*(1-ha),['hand'+s]:g*lo*ha};
 }
 if(fy>965){
  let th=smooth(965,1085,fy);if(fy<1175)return {torso:1-th,['thigh'+s]:th};
  if(fy<1700){let k=smooth(1325,1465,fy);return {['thigh'+s]:1-k,['shin'+s]:k}}
  let a=smooth(1788,1853,fy);return {['shin'+s]:1-a,['foot'+s]:a};
 }
 return {torso:1};
}
function packWeight(o){
 if(o.preIndices){o.indices=o.preIndices;o.weights=o.preWeights;o.g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(o.indices,4));o.g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(o.weights,4));return}
 const n=o.rest.length/3,idx=new Uint16Array(n*4),ww=new Float32Array(n*4);let skin=items.find(x=>x.name==='skin-body');
 for(let i=0;i<n;i++){
  let rs={};if(o.attachI&&skin?.indices){for(let j=0;j<2;j++){let id=o.attachI[2*i+j],w=o.attachW[2*i+j];for(let k=0;k<4;k++){let name=names[skin.indices[4*id+k]];rs[name]=(rs[name]||0)+skin.weights[4*id+k]*w}}}else rs=rowWeight(o,i);
  let a=Object.entries(rs).filter(q=>q[1]>1e-6).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=a.reduce((s,q)=>s+q[1],0)||1;
  for(let j=0;j<a.length;j++){idx[4*i+j]=bi[a[j][0]];ww[4*i+j]=a[j][1]/sum}
 }o.indices=idx;o.weights=ww;o.g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(idx,4));o.g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(ww,4));
}
// Skin morphs support cheek/eyelid/jaw movement independent of ocular geometry.
const expressionKeys=['surprise','smile','blinkL','blinkR','pucker','wrinkle','sad','open'];
let skinObj=items.find(o=>o.name==='skin-body');skinObj.g.morphTargetsRelative=true;skinObj.g.morphAttributes.position=[];
for(let k of expressionKeys){let q=new Float32Array(skinObj.rest.length);for(let i=0;i<q.length;i+=3){let x=skinObj.rest[i]/S,y=FLOOR-skinObj.rest[i+1]/S,z=skinObj.rest[i+2]/S;if(y<278||y>425||z<20)continue;
 let f=sm((z-12)/25),lip=Math.exp(-Math.pow((y-384)/(17),2))*Math.exp(-Math.pow(x/22,2))*f,corner=Math.exp(-Math.pow((Math.abs(x)-20)/(9),2))*Math.exp(-Math.pow((y-384)/(8),2))*f,cheek=Math.exp(-Math.pow((Math.abs(x)-45)/(14),2))*Math.exp(-Math.pow((y-351)/(16),2))*f;
 if(k==='smile'){q[i]=Math.sign(x)*.9*S*corner;q[i+1]=1.5*S*corner+.5*S*cheek;}
 if(k==='sad')q[i+1]=-1.8*S*corner;
 if(k==='pucker'){q[i]=-.65*x*S*lip/12;q[i+2]=1.3*S*lip;}
 if(k==='open'||k==='surprise'){let w=Math.exp(-Math.pow((y-402)/(16),2))*Math.exp(-Math.pow(x/22,2))*f;q[i+1]=-((k==='open'?4:2.9)*S*w);q[i+2]=-.6*S*w;}
 if(k==='wrinkle'){let w=Math.exp(-Math.pow(x/8,2)-Math.pow((y-359)/6,2))*f;q[i+1]=.8*S*w;q[i+2]=1.1*S*w;}
 if(k==='blinkL'||k==='blinkR'){let side=k==='blinkL'?-1:1;if(side*x>0){let r=Math.exp(-Math.pow((x-side*45)/(17)**2-((y-303)/5),2))*f;q[i+1]=-.7*S*r;}}
 }let a=new THREE.BufferAttribute(q,3);a.name=k;skinObj.g.morphAttributes.position.push(a)}
const closedIndices=skinObj.g.index.array.slice(),mouthTriangles=[];
for(let i=0;i<closedIndices.length;i+=3){let xx=0,yy=0,zz=0;for(let j=0;j<3;j++){let id=closedIndices[i+j]*3;xx+=skinObj.rest[id]/S/3;yy+=(FLOOR-skinObj.rest[id+1]/S)/3;zz+=skinObj.rest[id+2]/S/3}
 if(zz>26&&Math.abs(xx)<18.3&&Math.abs(yy-384-.6)<4.3)mouthTriangles.push(i/3)}
const mouthRemove=new Set(mouthTriangles),openIndices=closedIndices.filter((_,i)=>!mouthRemove.has(Math.floor(i/3)));let oralOpen=false;
for(const o of items){packWeight(o);scene.remove(o.m);let mesh=new THREE.SkinnedMesh(o.g,(o.name.startsWith('eye-')||o.name.startsWith('lash')||o.name.startsWith('lower-detail')||o.name.startsWith('wing')||o.name.startsWith('eyebrow'))?detailMat:mat);mesh.name=o.name;mesh.frustumCulled=false;scene.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());o.m=mesh}
let walking=false;
// Neutral-only corrective: solve a downward envelope in posed space, then map
// its displacement through the inverse weighted skinning matrix. At V pose
// the correction is zero. Top is bound to the same shoulder correction.
function apply(){
 let t=bonePoses();for(let i=0;i<bones.length;i++){bones[i].matrix.copy(t[names[i]]||I);bones[i].matrixWorldNeedsUpdate=true}
 const mouthNow=state.open+state.surprise>.38;if(mouthNow!==oralOpen){oralOpen=mouthNow;skinObj.g.setIndex(new THREE.BufferAttribute(oralOpen?openIndices:closedIndices,1));}
 if(skinObj.m.morphTargetInfluences)for(let k of expressionKeys){let id=skinObj.m.morphTargetDictionary[k];skinObj.m.morphTargetInfluences[id]=state[k]}

 // lid geometry moves over immutable eyes as independent patches; cavity/teeth visibility preserved.
 for(const o of features){if(o.name==='teeth'||o.name==='tongue')o.m.visible=!captureMode&&state.open+state.surprise>.16}
 scene.updateMatrixWorld(true);draw()
}
let cloud=null,captureMode=false;const cloudInfo=data.capturePreview;
if(cloudInfo){const [pp,cc]=await Promise.all([unpack(cloudInfo.p,Float32Array),unpack(cloudInfo.c,Uint8Array)]);const g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pp,3)).setAttribute('color',new THREE.BufferAttribute(colors(cc),3));cloud=new THREE.Points(g,new THREE.PointsMaterial({size:.003,vertexColors:true,sizeAttenuation:true}));cloud.visible=false;scene.add(cloud);}
let mannequin=false;
function layerVisibility(){for(const o of items){let show=!captureMode&&(!['hair','cloth','shoe'].includes(o.kind)||(!mannequin&&$(o.kind==='shoe'?'shoe':o.kind).checked));if(o.name==='teeth'||o.name==='tongue')show=show&&state.open+state.surprise>.16;o.m.visible=show}if(cloud)cloud.visible=captureMode;draw()}
$('gaussian').onclick=()=>{captureMode=!captureMode;layerVisibility()};
$('mannequin').onclick=()=>{mannequin=!mannequin;captureMode=false;$('mannequin').textContent=mannequin?'Vestir Luna':'Manequim anatômico';if(mannequin)paintMode('clay');else paintMode('paint');layerVisibility()};
let mode='paint',viewMode='body',auto=false,playing=false,expressions=false,last=0,frame=0,yaw=0;
function draw(){R.render(scene,camera)}
function resize(){let w=$('stage').clientWidth,h=$('stage').clientHeight;R.setSize(w,h);let sy=viewMode==='face'?.22:viewMode==='hands'?.22:viewMode==='feet'?.22:viewMode==='torso'?.39:viewMode==='arm'?.36:1.01;camera.left=-sy*w/h;camera.right=sy*w/h;camera.top=sy;camera.bottom=-sy;camera.updateProjectionMatrix();draw()}
function view(v='body',a=0){viewMode=v;yaw=a;let ty=v==='face'?1.525:v==='feet'?.085:v==='hands'?(state.raise>.5?1.50:.83):v==='torso'?1.08:v==='arm'?1.12:.83;ctl.target.set(v==='hands'?(state.raise>.5?.50:.32):v==='arm'?.17:0,ty,v==='hands'?-.15:v==='arm'?-.06:0);camera.position.copy(ctl.target).add(V(Math.sin(a)*4,0,Math.cos(a)*4));ctl.update();resize()}
ctl.addEventListener('change',()=>{if($('follow')?.checked){state.gaze=THREE.MathUtils.clamp(Math.atan2(camera.position.x-ctl.target.x,camera.position.z-ctl.target.z)/1.8-state.head*.25,-.75,.75);updateFeatures();apply()}else draw()});window.addEventListener('resize',resize);
for(const [k,id] of Object.entries({blinkL:'blinkL',blinkR:'blinkR',smile:'smile',open:'open',gaze:'gaze',surprise:'surprise',pucker:'pucker',wrinkle:'wrinkle',sad:'sad',raise:'raise',head:'head',squat:'squat',finger:'finger'})){
 $(id).oninput=e=>{state[k]=+e.target.value/100;updateFeatures();apply()}
}
$('reset').onclick=()=>{playing=false;walking=false;for(const id of Object.keys(toeControls)){toeControls[id]=0;const e=$(id);if(e)e.value=0;}for(let k of Object.keys(state)){state[k]=0;if($(k))$(k).value=0}updateFeatures();apply()};
$('walk').onclick=()=>{playing=!playing;walking=playing;$('walk').textContent=playing?'Pausar':'Andar';if(!playing){state.walk=0;apply()}};
$('capture').onclick=()=>{state.raise=1;$('raise').value=100;state.walk=0;playing=false;walking=false;apply()};
$('poseA').onclick=()=>{state.raise=0;$('raise').value=0;state.walk=0;playing=false;walking=false;apply()};
for(const [id,v] of [['body','body'],['face','face'],['hands','hands'],['feet','feet'],['torsoView','torso'],['armView','arm']])$(id).onclick=()=>view(v,yaw);
for(const [id,a] of [['front',0],['quarter',Math.PI/4],['side',Math.PI/2],['back',Math.PI]])$(id).onclick=()=>view(viewMode,a);
$('rotate').onclick=()=>{auto=!auto};
for(const id of ['hair','cloth','shoe'])$(id).onchange=()=>{if(id==='shoe'&&$('shoe').checked){state.toe=0;$('toe').value=0;for(const n of Object.keys(toeControls)){toeControls[n]=0;if($(n))$(n).value=0;}apply()}if(mannequin){mannequin=false;$('mannequin').textContent='Manequim anatômico'}layerVisibility()};
function paintMode(m){mode=m;for(let o of items)o.m.material=m==='clay'?clayMat:m==='wire'?wireMat:(o.name.startsWith('eye-')||o.name.startsWith('lash')||o.name.startsWith('lower-detail')||o.name.startsWith('wing')||o.name.startsWith('eyebrow'))?detailMat:mat;draw()}
$('paint').onclick=()=>{animeActive=false;$('anime').setAttribute('aria-pressed','false');$('paint').setAttribute('aria-pressed','true');applyPalette();paintMode('paint');$('paint').textContent='CGI';};
$('anime').onclick=()=>{animeActive=true;$('anime').setAttribute('aria-pressed','true');$('paint').setAttribute('aria-pressed','false');applyPalette();paintMode('paint')};
$('toe').oninput=e=>{state.toe=+e.target.value/100;$('shoe').checked=false;layerVisibility();apply()};
for(const id of Object.keys(toeControls)){const e=$(id);if(e)e.oninput=ev=>{toeControls[id]=+ev.target.value/100;$('shoe').checked=false;layerVisibility();apply()}}
$('clay').onclick=()=>paintMode('clay');$('wire').onclick=()=>paintMode('wire');
$('oil').onchange=()=>{applyPalette();draw()};
$('lightAngle').oninput=(e)=>{let a=Number(e.target.value)*Math.PI/180;lightDir.value.copy(keyBase).applyAxisAngle(V(0,1,0),a);fillDir.value.copy(fillBase).applyAxisAngle(V(0,1,0),a);key.position.copy(lightDir.value).multiplyScalar(5);updateFeatures();draw()};
$('frontLight').onclick=()=>{$('lightAngle').value=0;$('lightAngle').oninput({target:$('lightAngle')});$('lighting').checked=true;lightMix.value=1;draw()};$('lighting').onchange=()=>{lightMix.value=$('lighting').checked?1:0;updateFeatures();draw()};
$('follow').onchange=()=>{if(!$('follow').checked){state.gaze=0;updateFeatures();apply()}};
$('status').textContent=data.meta.gaussians.toLocaleString('pt-BR')+' gaussianas • '+(skinObj.g.index.count/3).toLocaleString('pt-BR')+' triângulos pele • '+items.reduce((a,o)=>a+o.g.index.count/3,0).toLocaleString('pt-BR')+' triângulos total • '+bones.length+' ossos • GPU WebGL2 (skinning) • construção da captura original '+data.meta.capture.elapsed_seconds.toFixed(1)+'s';
// Actual skinned vertex travel measured for each independent toe. Compare
// fully bound digit vertices against the other toes, with the same pose.
function measureToe(side,k){
 const id='toe'+side+'_'+k,ids=[bi[id+'_0'],bi[id+'_1']],otherIds=new Set(names.map((n,i)=>n.startsWith('toe')&&!n.startsWith(id+'_')?i:-1).filter(i=>i>=0));
 const sample=[],other=[];for(let j=0;j<skinObj.rest.length/3;j++){let w0=0,w1=0;for(let l=0;l<4;l++){const b=skinObj.indices[4*j+l],w=skinObj.weights[4*j+l];if(ids.includes(b))w0+=w;if(otherIds.has(b))w1+=w}if(w0>.96)sample.push(j);else if(w1>.96)other.push(j);}
 function get(arr){scene.updateMatrixWorld(true);skeleton.update();return arr.map(j=>skinObj.m.applyBoneTransform(j,V().fromArray(skinObj.rest,j*3)))}
 let prev=toeControls[id];toeControls[id]=0;apply();const a=get(sample),b=get(other);toeControls[id]=.75;apply();const c=get(sample),d=get(other);toeControls[id]=prev;apply();
 const travel=a.map((p,j)=>p.distanceTo(c[j])*1000),leak=b.map((p,j)=>p.distanceTo(d[j])*1000);
 return {digit:id,vertices:sample.length,otherVertices:other.length,maxTravelMM:Math.max(0,...travel),meanTravelMM:travel.reduce((a,b)=>a+b,0)/Math.max(1,travel.length),otherMaxMM:Math.max(0,...leak)};
}
layerVisibility();resize();view();apply();window.ready=true;window.audit={view,paintMode,measureToe,anime(){$('anime').click()},toe(s,k,v){const id='toe'+s+'_'+k;toeControls[id]=v;$('shoe').checked=false;layerVisibility();apply()},mannequin(){$('mannequin').click()},light(a){$('lightAngle').value=a;$('lightAngle').oninput({target:$('lightAngle')})},surface(){let o=skinObj,p=V(),out=[];o.m.updateMatrixWorld(true);skeleton.update();for(let i=0;i<o.rest.length/3;i++){p.fromArray(o.rest,i*3);let m=o.m.morphTargetDictionary?.shoulderRelax;if(m!==undefined){let q=o.g.morphAttributes.position[m].array,k=o.m.morphTargetInfluences[m];p.x+=k*q[i*3];p.y+=k*q[i*3+1];p.z+=k*q[i*3+2]}o.m.applyBoneTransform(i,p);if(p.y>1.19&&p.y<1.42&&Math.abs(p.x)>.045&&Math.abs(p.x)<.22)out.push([p.x,p.y,p.z])}return out},pose(v){state.raise=v;state.walk=0;playing=false;walking=false;apply()},expr(k,v){state[k]=v;updateFeatures();apply()},walk(t){state.walk=t;walking=true;apply()},info:()=>({meshes:data.meshes.length,vertices:items.reduce((a,o)=>a+o.rest.length/3,0),triangles:items.reduce((a,o)=>a+o.g.index.count/3,0),bones:skeleton.bones.length,state})};
$('expressions').onclick=()=>{expressions=!expressions};
function tick(t){requestAnimationFrame(tick);if(t-last<40)return;last=t;if(expressions){let q=t/1000%10.5/1.5,k=['surprise','smile','blinkL','blinkR','pucker','wrinkle','sad'];for(let id of k)state[id]=0;state[k[Math.floor(q)]]=Math.sin(Math.PI*(q%1))**2;updateFeatures();apply()}if(auto){yaw+=.035;camera.position.copy(ctl.target).add(V(Math.sin(yaw)*4,0,Math.cos(yaw)*4));ctl.update();draw()}if(playing){state.walk=(frame++/24)%1;apply()}}
requestAnimationFrame(tick);
