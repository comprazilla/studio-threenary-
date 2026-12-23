// Oil-like spatial pigment atlas: coordinates belong to the rest surface, never a camera-facing image.
const paintPack=JSON.parse(yA('newPaint').textContent);yA('newPaint').remove();
const Cface=paintPack.face;
async function unzip64(s){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
const tex=new Tg(new Uint8Array(await unzip64(Cface.data)),Cface.width,Cface.height);
tex.colorSpace='srgb';tex.wrapS=1000;tex.wrapT=1001;tex.minFilter=1006;tex.magFilter=1006;tex.needsUpdate=true;
function zCenter(y){const f=Math.max(0,Math.min(Cface.zc.length-1,(y-Cface.ymin)/(Cface.ymax-Cface.ymin)*(Cface.zc.length-1)));const i=Math.floor(f),j=Math.min(Cface.zc.length-1,i+1);return Cface.zc[i]+(Cface.zc[j]-Cface.zc[i])*(f-i)}
const faceSolid=solidBindings.get('face');
function curveAt(xs,ys,v){if(v<=xs[0])return ys[0];if(v>=xs.at(-1))return ys.at(-1);let l=0,r=xs.length-1;while(r-l>1){let m=(l+r)>>1;if(xs[m]<=v)l=m;else r=m}return ys[l]+(ys[r]-ys[l])*(v-xs[l])/(xs[r]-xs[l])}
function smooth01(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
// Correct only the original anatomical orbit. Underlying mesh geometry and separate eye patches
// follow the same measured transformation; this is visible in the clay view.
for(let j=0;j<faceSolid.rest.length;j+=3){
 let x=faceSolid.rest[j]/Lg,y=1699-faceSolid.rest[j+1]/Lg,z=faceSolid.rest[j+2]/Lg;
 if(z<48)continue;
 let k=x<0?0:1,old=Cface.oldEyes[k],ne=Cface.eyes[k],lo=old.x[0],hi=old.x.at(-1),u=(x-lo)/(hi-lo),uc=Math.max(0,Math.min(1,u)),nx=ne.x[0]+u*(ne.x.at(-1)-ne.x[0]),nxc=ne.x[0]+uc*(ne.x.at(-1)-ne.x[0]);
 let ot=curveAt(old.x,old.upper,x),ob=curveAt(old.x,old.lower,x),nt=curveAt(ne.x,ne.upper,nxc),nb=curveAt(ne.x,ne.lower,nxc);
 const h=Math.max(.5,ob-ot),f=Math.max(0,Math.min(1,(y-ot)/h)),ny=y+(nt-ot)*(1-f)+(nb-ob)*f;
 const distX=Math.max(0,lo-x,x-hi),distY=Math.max(0,ot-y,y-ob);
 const w=(1-smooth01(distX/7.0))*(1-smooth01(distY/6.0))*smooth01((z-48)/13);
 const recess=(distX===0&&distY===0)?2.25*Math.sin(Math.PI*uc)*Math.sin(Math.PI*f):0;
 x=x+(nx-x)*w;y=y+(ny-y)*w;z-=recess;
 faceSolid.rest[j]=x*Lg;faceSolid.rest[j+1]=(1699-y)*Lg;faceSolid.rest[j+2]=z*Lg;
}
faceSolid.mesh.geometry.attributes.position.array.set(faceSolid.rest);faceSolid.mesh.geometry.attributes.position.needsUpdate=true;faceSolid.mesh.geometry.computeVertexNormals();
const ac=new Float32Array(faceSolid.rest.length);
for(let j=0;j<ac.length;j+=3){const x=faceSolid.rest[j]/Lg,y=1699-faceSolid.rest[j+1]/Lg,z=faceSolid.rest[j+2]/Lg;let a=Math.atan2(x,z-zCenter(y));ac[j]=Math.sin(a);ac[j+1]=Math.cos(a);ac[j+2]=(y-Cface.ymin)/(Cface.ymax-Cface.ymin)}
faceSolid.mesh.geometry.setAttribute('brushCoord',new Bg(ac,3));
const sharpSkin=new TC({color:0xffffff,side:Rg});
sharpSkin.onBeforeCompile=(s)=>{
 s.uniforms.brushAtlas={value:tex};
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 brushCoord; varying vec3 vBrush;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBrush=brushCoord;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D brushAtlas; varying vec3 vBrush;').replace('#include <color_fragment>','#include <color_fragment>\nvec2 paintUV=vec2((atan(vBrush.x,vBrush.y)+3.14159265359)/6.28318530718,clamp(vBrush.z,0.,1.));diffuseColor.rgb *= texture2D(brushAtlas,paintUV).rgb;');
};sharpSkin.customProgramCacheKey=()=> 'Aventureira-pigmento-espacial-v1';faceSolid.mesh.userData.paint=sharpSkin;
// Entire visible body and garments are extracted from the prior spatial deposit set.
const bodyMeshes=[];
for(const o of paintPack.body){
 const b=await unzip64(o.data),n=o.vertices,t=o.triangles,v=new Float32Array(b,0,n*3).slice(),rgb=new Uint8Array(b,n*12,n*3).slice(),idx=new Uint32Array(b.slice(n*15,n*15+t*12)),ids=new Uint8Array(b,n*15+t*12,n);
 for(let i=0;i<v.length;i++)v[i]*=Lg;
 const g=new bg();g.setAttribute('position',new Bg(v.slice(),3));g.setIndex(new Bg(idx,1));g.computeVertexNormals();
 const colors=new Float32Array(rgb.length),normal=g.attributes.normal.array;
 for(let j=0;j<n;j++){
  const k=j*3;const shade=.81+.23*Math.max(0,normal[k]*-.48+normal[k+1]*.40+normal[k+2]*.72)+.05*Math.max(0,-normal[k+2]);
  for(let c=0;c<3;c++)colors[k+c]=lin8(Math.min(255,rgb[k+c]*shade));
 }
 g.setAttribute('color',new Bg(colors,3));
 const mat=new TC({vertexColors:true,side:Rg}),mesh=new tg(g,mat);mesh.name='new:'+o.name;mesh.userData.paint=mat;mesh.userData.clay=f9;wB.add(mesh);
 const weights=[];for(let j=0;j<n;j++){const k=j*3;weights.push(N9(o.groups[ids[j]],new U(v[k],v[k+1]-qQ,v[k+2])))}
 bodyMeshes.push({mesh,rest:v,weights,kind:o.name==='body'?'body':o.name.startsWith('shirt')||o.name.startsWith('sleeve')?'shirt':'shorts'});
}
function hideBodySplats(){
 if(!Bt)return;fo.mesh.visible=false;po.mesh.visible=false;Ve.mesh.visible=false;Ze.mesh.visible=false;GB.visible=false;nQ.visible=false;
 for(const x of bodyMeshes)x.mesh.visible=x.kind==='body'||(x.kind==='shirt'?yA('shirtCheck').checked:yA('shortCheck').checked);
}
function updateSolidBody(){
 const A=new U(),B=new U(),C=new U();
 for(const r of bodyMeshes){const a=r.mesh.geometry.attributes.position.array;
  for(let j=0;j<r.weights.length;j++){let k=j*3;const [i,h,w,u]=r.weights[j];A.set(r.rest[k],r.rest[k+1]-qQ,r.rest[k+2]);B.copy(A).applyQuaternion(dE[i]).add(We[i]);C.copy(A).applyQuaternion(dE[h]).add(We[h]);B.multiplyScalar(w).addScaledVector(C,u);a[k]=B.x;a[k+1]=B.y+qQ;a[k+2]=B.z}
  r.mesh.geometry.attributes.position.needsUpdate=true;r.mesh.geometry.computeVertexNormals();
 }
 hideBodySplats();mQ();
}
// Semantically separate three-dimensional eye surfaces, with the iris painted mathematically on them.
const paintedEyes=[];
const eyeClay=new kQ({color:0xd1d0ce,roughness:.92,side:Rg});
const lashClay=new kQ({color:0xb7b7bb,roughness:1,side:Rg});
function makeEye(e,side){
 const {nu,nv}=e,grid=e.grid;const p=new Float32Array(grid.length*3),uv=new Float32Array(grid.length*3),ind=[];
 for(let i=0;i<grid.length;i++){let [x,y,z]=grid[i];p[i*3]=x*Lg;p[i*3+1]=(1699-y)*Lg;p[i*3+2]=z*Lg;uv[i*3]=(x-e.iris[0])/e.iris[2];uv[i*3+1]=(y-e.iris[1])/e.iris[3];uv[i*3+2]=(i%nv)/(nv-1)}
 for(let i=0;i<nu-1;i++)for(let j=0;j<nv-1;j++){let a=i*nv+j,b=a+nv;ind.push(a,b,a+1,b,b+1,a+1)}
 const g=new bg();g.setAttribute('position',new Bg(p.slice(),3));g.setAttribute('eyeCoord',new Bg(uv,3));g.setIndex(new Bg(new Uint32Array(ind),1));g.computeVertexNormals();
 const mat=new TC({side:Rg,color:0xffffff});const control={value:new U(0,0,0)};
 mat.onBeforeCompile=(s)=>{
  s.uniforms.eyeShift=control;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 eyeCoord; varying vec3 vEye;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEye=eyeCoord;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 eyeShift; varying vec3 vEye;').replace('#include <color_fragment>',`#include <color_fragment>
 vec2 d=vEye.xy-eyeShift.xy;float r=length(d),a=atan(d.y,d.x);
 float corner=smoothstep(1.30,2.08,abs(vEye.x));
 float upper=pow(1.-vEye.z,3.);
 vec3 white=mix(vec3(.94,.91,.86),vec3(.48,.40,.39),clamp(.65*upper+.38*corner,0.,.88));
 float rays=.5+.5*sin(a*49.+sin(a*13.)*2.5+r*11.);
 float limbal=smoothstep(.79,1.,r);
 vec3 iris=mix(vec3(.025,.12,.16),vec3(.23,.81,.67),clamp(.36+.43*d.y+.12*rays,0.,1.));
 iris=mix(iris,vec3(.009,.045,.052),limbal*.95);
 iris=mix(iris,vec3(.004,.010,.016),1.-smoothstep(.45,.51,r));
 iris*=1.-.32*upper;
 vec3 ink=mix(white,iris,1.-smoothstep(.96,1.01,r));
 float hi1=1.-smoothstep(.12,.18,length(d-vec2(-.28,-.31)));
 float hi2=1.-smoothstep(.05,.08,length(d-vec2(.30,.28)));
 ink=mix(ink,vec3(1.),clamp(hi1+hi2*.9,0.,1.));
 diffuseColor.rgb*=pow(ink,vec3(2.2));`);
 };mat.customProgramCacheKey=()=> 'Aventureira-iris-v2';
 const mesh=new tg(g,mat);mesh.name='eye'+side;mesh.userData.paint=mat;mesh.userData.clay=eyeClay;wB.add(mesh);
 // Lash/lid strokes are triangles over the curved rim, not pigment projected onto the head.
 const lg=new bg();const lp=new Float32Array((nu*4+5*3)*3);const li=[];
 for(let i=0;i<nu-1;i++)for(let j of [0,2]){const a=i*4+j,b=a+4;li.push(a,b,a+1,b,b+1,a+1)}
 for(let j=0;j<5;j++){let k=nu*4+j*3;li.push(k,k+1,k+2)}lg.setAttribute('position',new Bg(lp,3));lg.setIndex(new Bg(new Uint32Array(li),1));
 const lashMat=new TC({color:0x291a1c,side:Rg});const lash=new tg(lg,lashMat);lash.name='lid'+side;lash.userData.paint=lashMat;lash.userData.clay=lashClay;lash.frustumCulled=false;wB.add(lash);
 const rowsL=13;
 function createLid(name){
  const g=new bg(),p=new Float32Array(nu*rowsL*3),bc=new Float32Array(p.length),ix=[];
  for(let i=0;i<nu-1;i++)for(let j=0;j<rowsL-1;j++){const a=i*rowsL+j,b=a+rowsL;ix.push(a,b,a+1,b,b+1,a+1)}
  g.setAttribute('position',new Bg(p,3));g.setAttribute('brushCoord',new Bg(bc,3));g.setIndex(new Bg(new Uint32Array(ix),1));
  const me=new tg(g,sharpSkin);me.name=name+side;me.userData.paint=sharpSkin;me.userData.clay=f9;me.frustumCulled=false;wB.add(me);return me;
 }
 const upper=createLid('palpebra-superior-'),lower=createLid('palpebra-inferior-');
 paintedEyes.push({e,mesh,lash,control,p,grid,side,upper,lower,rowsL,eyeRest:p.slice(),lidRest:null});
}
for(let i=0;i<Cface.eyes.length;i++)makeEye(Cface.eyes[i],i);
// The eye mesh is deliberately immutable. Closing is produced exclusively by two opaque lid meshes.
let gazeMode='camera',gazeFixed=new U(0,1.51,7),lastEyePose={...dg};
function eyeSample(a,i,t){
 const {nv}=a.e,k=Math.max(0,Math.min(nv-1,t*(nv-1))),j=Math.floor(k),h=Math.min(nv-1,j+1),f=k-j;
 const v=a.grid[i*nv+j],w=a.grid[i*nv+h];return [v[0]+(w[0]-v[0])*f,v[1]+(w[1]-v[1])*f,v[2]+(w[2]-v[2])*f];
}
function lidSample(a,i,v){
 const P=eyeSample(a,i,v),A=eyeSample(a,i,0),B=eyeSample(a,i,1),u=i/(a.e.nu-1),envelope=A[2]+(B[2]-A[2])*v;
 // Bridge the concave iris; eyelid slides OUTSIDE the eyeball/eye paint, never into it.
 P[2]=Math.max(P[2]+.55,envelope+.38+.65*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
 return P;
}
function setLidVertex(pos,uv,k,P){
 const [x,y,z]=P;pos[k]=x*Lg;pos[k+1]=(1699-y)*Lg;pos[k+2]=z*Lg;
 const t=Math.atan2(x,z-zCenter(y));uv[k]=Math.sin(t);uv[k+1]=Math.cos(t);uv[k+2]=(y-Cface.ymin)/(Cface.ymax-Cface.ymin);
}
function updateGaze(){
 const e=lastEyePose,mode=gazeMode,target=mode==='fixed'?gazeFixed:xQ.position;
 for(const a of paintedEyes){
  let gx=(e.gaze||0)*.45,gy=-(e.up||0)*.34;
  if(mode!=='manual'){
   // Look-at vector expressed in the same head/world frame as the unchanged eye mesh.
   const px=a.e.iris[0]*Lg,py=(1699-a.e.iris[1])*Lg,pz=eyeSample(a,Math.floor(a.e.nu/2),.5)[2]*Lg;
   const local=a.mesh.worldToLocal(target.clone());const dx=local.x-px,dy=local.y-py,dz=local.z-pz;
   const yaw=Math.atan2(dx,Math.max(.01,dz)),pitch=Math.atan2(dy,Math.max(.05,Math.hypot(dx,dz)));
   gx+=.69*Math.sin(Math.max(-1.1,Math.min(1.1,yaw)));gy-=.48*Math.sin(Math.max(-.65,Math.min(.65,pitch)));
  }
  a.control.value.set(Math.max(-.70,Math.min(.70,gx)),Math.max(-.38,Math.min(.38,gy)),0);
 }
 if(Bt)mQ();
}
function updatePaintedEyes(q){
 const e=NE.evaluate(q).pose;lastEyePose=e;
 for(const a of paintedEyes){
  const {nu,nv}=a.e,la=a.lash.geometry.attributes.position.array,ug=a.upper.geometry,lg=a.lower.geometry,up=ug.attributes.position.array,lo=lg.attributes.position.array,uu=ug.attributes.brushCoord.array,lu=lg.attributes.brushCoord.array,r=a.rowsL;
  const blink=Math.max(0,Math.min(1,a.side===0?e.left:e.right)),side=a.side===0?'L':'R',wide=e['eyeWide'+side]||0,squint=e['eyeSquint'+side]||0;
  for(let i=0;i<nu;i++){
   const f=Math.sin(Math.PI*i/(nu-1)),narrowTop=.14*squint*f*(1-wide),narrowBot=.13*squint*f;
   const close=.73;
   let u0=narrowTop+(close-narrowTop)*blink,d0=1-narrowBot+(close-(1-narrowBot))*blink;
   // A tiny overlap at full closure, to avoid a bright crack. Only lid triangles move.
   if(blink>.94){let v=(blink-.94)/.06;u0+=.018*v;d0-=.018*v}
   u0=Math.max(0,Math.min(1,u0));d0=Math.max(0,Math.min(1,d0));
   for(let j=0;j<r;j++){
    const t=j/(r-1),k=(i*r+j)*3;
    setLidVertex(up,uu,k,lidSample(a,i,u0*t));
    setLidVertex(lo,lu,k,lidSample(a,i,d0+(1-d0)*t));
   }
   const A=lidSample(a,i,u0),B=lidSample(a,i,d0),thick=(.55+2.2*f)*(1-.52*blink),low=.25+.24*f;
   const coords=[[A[0],A[1]-thick,A[2]+.68],[A[0],A[1]+.28,A[2]+.68],[B[0],B[1]-.13,B[2]+.25],[B[0],B[1]+low,B[2]+.25]];
   coords.forEach((p,j)=>{const k=(i*4+j)*3;la[k]=p[0]*Lg;la[k+1]=(1699-p[1])*Lg;la[k+2]=p[2]*Lg});
  }
  for(let j=0;j<5;j++){
   const k0=a.side===0?Math.round(3+j*3.5):nu-1-Math.round(3+j*3.5),i=Math.max(0,Math.min(nu-1,k0)),at=i*4*3;
   const x=la[at]/Lg,y=1699-la[at+1]/Lg,z=la[at+2]/Lg,sgn=a.side===0?-1:1,len=(4.3-.42*j)*(1-.75*blink),w=.72;
   [[x-sgn*w,y+.35,z],[x+sgn*w,y+.15,z],[x+sgn*len*.83,y-len*.72,z+.15]].forEach((v,k)=>{const off=(nu*4+j*3+k)*3;la[off]=v[0]*Lg;la[off+1]=(1699-v[1])*Lg;la[off+2]=v[2]*Lg});
  }
  a.mesh.visible=true;a.lash.visible=true;a.upper.visible=blink>.001||squint>.001;a.lower.visible=blink>.001||squint>.001;
  for(const g of [ug,lg]){g.attributes.position.needsUpdate=true;g.attributes.brushCoord.needsUpdate=true;g.computeVertexNormals()}
  a.lash.geometry.attributes.position.needsUpdate=true;a.lash.geometry.computeVertexNormals();
 }
 updateGaze();
}
let headYaw=0;
function turnHead(degrees){
 headYaw=degrees;const rad=degrees*Math.PI/180,pivot=new U(0,(1699-510)*Lg,-.012),quat=new XA().setFromAxisAngle(new U(0,1,0),rad),pos=pivot.clone().sub(pivot.clone().applyQuaternion(quat));
 for(const mesh of wB.children){
  if(/^(face$|ear|eye|lid|oral|palpebra-)/.test(mesh.name)){mesh.quaternion.copy(quat);mesh.position.copy(pos);mesh.updateMatrixWorld(true)}
 }
 updateGaze();mQ();
}
Uo.addEventListener('change',()=>{if(Bt)updateGaze()});
yA('headTurn').oninput=()=>turnHead(+yA('headTurn').value);window.headTurn=turnHead;

yA('gazeMode').onchange=()=>{gazeMode=yA('gazeMode').value;updateGaze()};
yA('fixTarget').onclick=()=>{gazeFixed.copy(xQ.position);gazeMode='fixed';yA('gazeMode').value='fixed';updateGaze()};
// repaint extremities and ears with coherent body pigments plus distinct nail paint from their original samples.
for(const [name,b] of solidBindings){if(name==='face')continue;
 const g=b.mesh.geometry,a=g.attributes.color.array;
 for(let i=0;i<a.length;i+=3){
  const x=b.rest[i]/Lg,y=1699-b.rest[i+1]/Lg,z=b.rest[i+2]/Lg;
  const f=1+.04*Math.tanh(z/30)-.015*Math.tanh(x/85);
  const skin=[218*f,159*f,131*f];
  if(name.startsWith('ear')){const g0=Math.exp(-Math.pow((Math.abs(x)-80.0)/4.1,2)-Math.pow((y-428)/11.5,2));skin[0]-=32*g0;skin[1]-=42*g0;skin[2]-=34*g0;}

  // keep original nail pigment and subtle grooves, while removing mixed-colour haze
  const pale=a[i+1]>.48&&a[i+2]>.35&&name.startsWith('mao')||a[i+1]>.48&&a[i+2]>.35&&name.startsWith('pe');
  for(let c=0;c<3;c++)a[i+c]=a[i+c]*(pale?.78:.35)+lin8(skin[c])*(pale?.22:.65);
 }
 g.attributes.color.needsUpdate=true;
}
function stabilizeOrbitalSkin(){
 const g=faceSolid.mesh.geometry,pos=g.attributes.position.array,rest=faceSolid.rest;
 for(let j=0;j<faceSolid.roles.length;j++){
  const k=3*j,role=faceSolid.roles[j];if([2,3,4,5,13].includes(role)){
   // The old eye pigment was embedded in the skin. Its motion is now entirely
   // owned by the separate curved eye and eyelid, avoiding folds from double rigging.
   pos[k]=rest[k];pos[k+1]=rest[k+1];pos[k+2]=rest[k+2];
  }
 }
 g.attributes.position.needsUpdate=true;g.computeVertexNormals();
}
const prevFaceUpdate=meshFaceUpdate;meshFaceUpdate=function(q){prevFaceUpdate(q);stabilizeOrbitalSkin();updatePaintedEyes(q);hideBodySplats()};
const prevExtUpdate=meshExtUpdate;meshExtUpdate=function(){prevExtUpdate();updateSolidBody()};
const prevSolidStyle=setSolidStyle;setSolidStyle=function(s){prevSolidStyle(s);yA('status').textContent='Repintura espacial • '+(s==='paint'?'pigmentos opacos, olhos separados':s==='clay'?'argila integral':'wireframe integral')+' • corpo, roupas, cabeça e extremos';hideBodySplats()};
yA('shirtCheck').onchange=yA('shortCheck').onchange=()=>{if(Bt){hideBodySplats();mQ()}else O0('dressed')};
window.paintAllProof=async(o={})=>{
 const x=await window.meshProof(o);x.bodyGauss=fo.mesh.visible||po.mesh.visible||Ve.mesh.visible||Ze.mesh.visible;x.bodyMesh=bodyMeshes[0].mesh.visible;x.headYaw=headYaw;x.eyeCount=paintedEyes.filter(a=>a.mesh.visible).length;x.eyeGeometry=paintedEyes.map(a=>{let d=0;const v=a.mesh.geometry.attributes.position.array;for(let j=0;j<v.length;j++)d=Math.max(d,Math.abs(v[j]-a.eyeRest[j]));return {maxVertexDelta:d,visible:a.mesh.visible,irisShift:[a.control.value.x,a.control.value.y],lidUpper:a.upper.visible,lidLower:a.lower.visible}});return x;
};
yA('lookEye').oninput=()=>{gazeMode='manual';yA('gazeMode').value='manual';k0=false;E0({...dg,gaze:+yA('lookEye').value/100})};
enableMesh('paint');cC='face';i0(0);
window.setGazeMode=(mode)=>{gazeMode=mode;yA('gazeMode').value=mode;if(mode==='fixed')gazeFixed.copy(xQ.position);updateGaze()};
