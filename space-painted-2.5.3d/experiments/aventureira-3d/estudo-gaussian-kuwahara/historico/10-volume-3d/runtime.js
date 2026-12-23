// Spatial RBF pigment volume sampled per fragment, anchored to rest-space.
const bodyHDInfo=JSON.parse(yA('bodyHDField').textContent);yA('bodyHDField').remove();
// Decode the sparse field into a real, fully opaque WebGL2 3D texture.
// Nothing on the rendered skin is allowed to depend on alpha, a mask,
// the old vertex colour or a manually tiled 2D slice.
const bodyDiff=new Uint8Array(await unzip64(bodyHDInfo.data)),BW=bodyHDInfo.width,BH=bodyHDInfo.height;
const [VX,VY,VZ]=bodyHDInfo.n,bodyRGBA=new Uint8Array(VX*VY*VZ*4);
for(let yy=0;yy<BH;yy++){
 let r=0,g=0,b=0;const zy=Math.floor(yy/VY),y=yy%VY;
 for(let xx=0;xx<BW;xx++){
  const i=yy*BW+xx;r=(r+bodyDiff[3*i])&255;g=(g+bodyDiff[3*i+1])&255;b=(b+bodyDiff[3*i+2])&255;
  const z=zy*bodyHDInfo.cols+Math.floor(xx/VX),x=xx%VX;if(z>=VZ)continue;
  const j=((z*VY+y)*VX+x)*4;bodyRGBA[j]=r;bodyRGBA[j+1]=g;bodyRGBA[j+2]=b;bodyRGBA[j+3]=(r|g|b)?255:0;
 }
}
// Extend empty samples by separable linear continuation. Existing sampled pigment
// values are never replaced. All cells are initialized before GPU upload.
function fillLine(base,stride,n){
 let prev=-1;
 for(let k=0;k<n;k++){
  const ix=base+k*stride;
  if(!bodyRGBA[ix+3])continue;
  if(prev<0){
   for(let j=0;j<k;j++){let a=base+j*stride;bodyRGBA[a]=bodyRGBA[ix];bodyRGBA[a+1]=bodyRGBA[ix+1];bodyRGBA[a+2]=bodyRGBA[ix+2];bodyRGBA[a+3]=255;}
  }else if(k>prev+1){
   const lo=base+prev*stride;
   for(let j=prev+1;j<k;j++){
    const a=base+j*stride,t=(j-prev)/(k-prev);
    for(let c=0;c<3;c++)bodyRGBA[a+c]=Math.round(bodyRGBA[lo+c]*(1-t)+bodyRGBA[ix+c]*t);
    bodyRGBA[a+3]=255;
   }
  }
  prev=k;
 }
 if(prev>=0)for(let j=prev+1;j<n;j++){
  let a=base+j*stride,b=base+prev*stride;bodyRGBA[a]=bodyRGBA[b];bodyRGBA[a+1]=bodyRGBA[b+1];bodyRGBA[a+2]=bodyRGBA[b+2];bodyRGBA[a+3]=255;
 }
}
for(let z=0;z<VZ;z++)for(let y=0;y<VY;y++)fillLine((z*VY+y)*VX*4,4,VX);
for(let z=0;z<VZ;z++)for(let x=0;x<VX;x++)fillLine((z*VY*VX+x)*4,VX*4,VY);
for(let y=0;y<VY;y++)for(let x=0;x<VX;x++)fillLine((y*VX+x)*4,VX*VY*4,VZ);
let blankVolume=0;for(let i=3;i<bodyRGBA.length;i+=4){if(bodyRGBA[i]!==255)blankVolume++;}
if(blankVolume)throw Error("Incomplete 3D pigment coverage: "+blankVolume);
const bodyHDTex=new Gi(bodyRGBA,VX,VY,VZ);
bodyHDTex.colorSpace='srgb';bodyHDTex.wrapS=1001;bodyHDTex.wrapT=1001;bodyHDTex.wrapR=1001;bodyHDTex.minFilter=1006;bodyHDTex.magFilter=1006;bodyHDTex.needsUpdate=true;
const bodyHDControl={value:1};
const bodyHDMeshes=[];
const garmentFlags={value:new U(1,1,0)};function refreshGarments(){garmentFlags.value.set(yA("shirtCheck").checked?1:0,yA("shortCheck").checked?1:0,0)};refreshGarments();yA("shirtCheck").addEventListener("change",refreshGarments);yA("shortCheck").addEventListener("change",refreshGarments);
function bindBodyPigment(mesh,rest,cloth=false){
 const a=new Float32Array(rest.length);
 for(let i=0;i<rest.length;i+=3){a[i]=rest[i]/Lg;a[i+1]=1699-rest[i+1]/Lg;a[i+2]=rest[i+2]/Lg}
 mesh.geometry.setAttribute('restPigment',new Bg(a,3));
 const mat=mesh.userData.paint.clone(),old=mesh.userData.paint;const preserveNails=/^(mao|pe)/.test(mesh.name),join=mesh.name==='neck-join',skinBody=mesh.name==='new:body';
 if(cloth){mat.polygonOffset=true;mat.polygonOffsetFactor=mesh.name.includes('Collar')?-4:-2;mat.polygonOffsetUnits=mesh.name.includes('Collar')?-8:-4;}
 if(join){mat.polygonOffset=true;mat.polygonOffsetFactor=1;mat.polygonOffsetUnits=2;}
 mat.onBeforeCompile=s=>{
  s.uniforms.bodyHDOn=bodyHDControl;s.uniforms.garmentFlags=garmentFlags;if(join)s.uniforms.joinFaceAtlas=hdUniform;s.uniforms.bodyPigment={value:bodyHDTex};
  s.uniforms.bodyLow={value:new U(...bodyHDInfo.low)};
  s.uniforms.bodyN={value:new U(...bodyHDInfo.n)};
  s.uniforms.bodyStep={value:bodyHDInfo.step};
  s.uniforms.bodyTile={value:new U(BW,BH,bodyHDInfo.cols)};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 restPigment; varying vec3 vRestPigment;'+(join?'\nattribute vec3 brushCoord; varying vec3 vJoinBrush;':'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvRestPigment=restPigment;'+(join?'\nvJoinBrush=brushCoord;':''));
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float bodyHDOn,bodyStep;uniform highp sampler3D bodyPigment;
uniform vec3 bodyLow,bodyN,bodyTile,garmentFlags;varying vec3 vRestPigment;
${join?'uniform sampler2D joinFaceAtlas; varying vec3 vJoinBrush;':''}
// Cubic reconstruction from a true, continuous, 3D opaque texture.
// 8 hardware trilinear taps: no 2D atlas seam, no alpha-normalization.
vec4 cw(float t){float u=1.-t,t2=t*t,t3=t2*t;return vec4(u*u*u,3.*t3-6.*t2+4.,-3.*t3+3.*t2+3.*t+1.,t3)/6.;}
vec3 volumePaint(vec3 p){
 vec3 k=clamp((p-bodyLow)/bodyStep,vec3(0.),bodyN-1.);
 vec3 base=floor(k),f=fract(k);vec4 wx=cw(f.x),wy=cw(f.y),wz=cw(f.z);
 vec3 g0=vec3(wx.x+wx.y,wy.x+wy.y,wz.x+wz.y),g1=vec3(wx.z+wx.w,wy.z+wy.w,wz.z+wz.w);
 vec3 h0=clamp(base-1.+vec3(wx.y,wy.y,wz.y)/g0,vec3(0.),bodyN-1.);
 vec3 h1=clamp(base+1.+vec3(wx.w,wy.w,wz.w)/g1,vec3(0.),bodyN-1.);
 h0=(h0+.5)/bodyN;h1=(h1+.5)/bodyN;
 return texture(bodyPigment,h0).rgb*g0.x*g0.y*g0.z
 +texture(bodyPigment,vec3(h1.x,h0.y,h0.z)).rgb*g1.x*g0.y*g0.z
 +texture(bodyPigment,vec3(h0.x,h1.y,h0.z)).rgb*g0.x*g1.y*g0.z
 +texture(bodyPigment,vec3(h1.x,h1.y,h0.z)).rgb*g1.x*g1.y*g0.z
 +texture(bodyPigment,vec3(h0.x,h0.y,h1.z)).rgb*g0.x*g0.y*g1.z
 +texture(bodyPigment,vec3(h1.x,h0.y,h1.z)).rgb*g1.x*g0.y*g1.z
 +texture(bodyPigment,vec3(h0.x,h1.y,h1.z)).rgb*g0.x*g1.y*g1.z
 +texture(bodyPigment,h1).rgb*g1.x*g1.y*g1.z;
}
`).replace('#include <color_fragment>',cloth?`#include <color_fragment>
if(bodyHDOn>.5){
 // No periodic weave: it caused striped moire when orbiting at certain zooms.
 // Retain the original fabric palette and broad pigment only.
 vec3 k=vRestPigment;
 float broad=sin(k.x*.025+k.z*.016)*sin(k.y*.033);
 diffuseColor.rgb *= 1.+.012*broad;
}
`:`#include <color_fragment>
${skinBody?`
 // Covered skin is not allowed to compete with the garment in depth.
 // These cuts lie strictly inside the closed torso/sleeve/shorts coverage.
 float ax=abs(vRestPigment.x),yy=vRestPigment.y;
 if(garmentFlags.x>.5 && ((yy>594.&&yy<842.&&ax<108.)||(yy>581.&&yy<678.&&ax>=108.&&ax<175.))) discard;
 if(garmentFlags.y>.5 && yy>865.&&yy<1109.&&ax<132.) discard;
 `:""}
if(bodyHDOn>.5 || ${join?"true":"false"}){
 vec3 c=volumePaint(vRestPigment);
 float protect=${preserveNails?"smoothstep(.37,.53,diffuseColor.g)*smoothstep(.26,.39,diffuseColor.b)":"0."};
 diffuseColor.rgb=mix(c,diffuseColor.rgb,protect*.94);
${join?`
 vec2 uv=vec2((atan(vJoinBrush.x,vJoinBrush.y)+3.14159265)/6.2831853,clamp(vJoinBrush.z,0.,1.));
 vec3 faceInk=texture2D(joinFaceAtlas,uv).rgb;
 float cut=464.+39.*smoothstep(29.,69.,vRestPigment.z);
 float f=1.-smoothstep(cut+1.,min(cut+26.,541.),vRestPigment.y);
 diffuseColor.rgb=mix(diffuseColor.rgb,faceInk,f);
 `:""}

}
`);
 };
 mat.customProgramCacheKey=()=>cloth?'cloth-rest-pigment-v1':'body-rbf-rest-volume-v1-'+(join?'join':preserveNails?'nail':skinBody?'body':'skin');mesh.userData.paint=mat;bodyHDMeshes.push({mesh,old,mat});
}
// Hide the redundant cap edge inside the already overlapping wrist/ankle surface.
// This is a local rest-space taper, not a replacement or a resculpt of the limb.
function tuckCaps(o,name){
 const p=o.rest;
 for(let i=0;i<p.length;i+=3){
  let x=p[i]/Lg,y=1699-p[i+1]/Lg,z=p[i+2]/Lg,sg=x<0?-1:1,ax=Math.abs(x),a=0,cx=0,cz=0;
  if(name==='body'&&ax>210&&y>=942&&y<=954){a=.24*smooth01((y-942)/9.5);cx=sg*(255+.30*(y-942));cz=13.5;}
  else if(name==='body'&&ax>47&&ax<132&&y>=1593&&y<=1604){a=.26*smooth01((y-1593)/9.5);cx=sg*86;cz=-36.2;}
  else if(/^mao/.test(name)&&y<937){a=.23*(1-smooth01((y-926)/11));cx=sg*(253+.26*(y-930));cz=15.2;}
  else if(/^pe/.test(name)&&y<1596){a=.16*(1-smooth01((y-1589)/7));cx=sg*86;cz=-38;}
  if(a>0){p[i]=(cx+(x-cx)*(1-a))*Lg;p[i+2]=(cz+(z-cz)*(1-a))*Lg;}
 }
 const g=o.mesh.geometry;g.attributes.position.array.set(p);g.attributes.position.needsUpdate=true;g.computeVertexNormals();
}
for(const o of bodyMeshes)if(o.kind==='body')tuckCaps(o,'body');
for(const [name,o] of solidBindings)if(/^(mao|pe)/.test(name))tuckCaps(o,name);
for(const o of bodyMeshes)bindBodyPigment(o.mesh,o.rest,o.kind!=='body');
for(const [name,o] of solidBindings)if(name!=='face')bindBodyPigment(o.mesh,o.rest,false);
window.setBodyHD=on=>{bodyHDControl.value=on?1:0;yA('bodyHDMode').value=on?'hd':'old';mQ()};
yA('bodyHDMode').onchange=()=>window.setBodyHD(yA('bodyHDMode').value==='hd');
// Anatomical neck union, extracted only from existing head/body surface geometry.
// Remove the overlapping original shell pieces in the joined region, leaving all facial landmarks intact.
const joinPack=JSON.parse(yA('neckJoinData').textContent);yA('neckJoinData').remove();
const neckJoin_jb=await unzip64(joinPack.data),neckJoin_jnv=joinPack.vertices,neckJoin_jnt=joinPack.triangles;
const neckJoin_jr=new Float32Array(neckJoin_jb,0,neckJoin_jnv*3).slice();for(let i=0;i<neckJoin_jr.length;i++)neckJoin_jr[i]*=Lg;
let offsetJ=neckJoin_jnv*12;const neckJoin_ji=new Uint32Array(neckJoin_jb.slice(offsetJ,offsetJ+neckJoin_jnt*12));offsetJ+=neckJoin_jnt*12;
const neckJoin_jj=new Uint32Array(neckJoin_jb.slice(offsetJ,offsetJ+neckJoin_jnv*16));offsetJ+=neckJoin_jnv*16;
const neckJoin_jw=new Uint8Array(neckJoin_jb,offsetJ,neckJoin_jnv*4);offsetJ+=neckJoin_jnv*4;const neckJoin_jh=new Float32Array(neckJoin_jb.slice(offsetJ));
const neckJoin_jg=new bg();neckJoin_jg.setAttribute('position',new Bg(neckJoin_jr.slice(),3));neckJoin_jg.setIndex(new Bg(neckJoin_ji,1));neckJoin_jg.computeVertexNormals();
const neckJoin_base=new TC({color:0xffffff,side:Rg});
const neckJoin_jm=new tg(neckJoin_jg,neckJoin_base);neckJoin_jm.name='neck-join';neckJoin_jm.userData.paint=neckJoin_base;neckJoin_jm.userData.clay=f9;wB.add(neckJoin_jm);
const joinCoords=new Float32Array(neckJoin_jr.length);
for(let k=0;k<joinCoords.length;k+=3){let x=neckJoin_jr[k]/Lg,y=1699-neckJoin_jr[k+1]/Lg,z=neckJoin_jr[k+2]/Lg,a=Math.atan2(x,z-zCenter(y));joinCoords[k]=Math.sin(a);joinCoords[k+1]=Math.cos(a);joinCoords[k+2]=(y-Cface.ymin)/(Cface.ymax-Cface.ymin)}
neckJoin_jg.setAttribute('brushCoord',new Bg(joinCoords,3));bindBodyPigment(neckJoin_jm,neckJoin_jr,false);

function keepAwayFromJoin(ix,pos,kind){
 const out=[];
 for(let k=0;k<ix.length;k+=3){let a=ix[k]*3,b=ix[k+1]*3,c=ix[k+2]*3;
  const x=(pos[a]+pos[b]+pos[c])/(3*Lg),y=1699-(pos[a+1]+pos[b+1]+pos[c+1])/(3*Lg),z=(pos[a+2]+pos[b+2]+pos[c+2])/(3*Lg);
  const t=Math.max(0,Math.min(1,(z-29)/40)),cut=464+39*t*t*(3-2*t);
  const inside=y>=cut+2.4&&y<=539.8&&Math.abs(x)<74&&z>-83&&z<106;
  if(!inside)out.push(ix[k],ix[k+1],ix[k+2]);
 }
 return new Uint32Array(out);
}
faceSolid.ix=keepAwayFromJoin(faceSolid.ix,faceSolid.rest,'face');faceSolid.openIx=keepAwayFromJoin(faceSolid.openIx,faceSolid.rest,'face');
faceSolid.mesh.geometry.setIndex(new Bg(faceSolid.open?faceSolid.openIx:faceSolid.ix,1));faceSolid.mesh.userData.adjN=null;
const neckJoin_bs=bodyMeshes.find(o=>o.kind==='body');neckJoin_bs.mesh.geometry.setIndex(new Bg(keepAwayFromJoin(neckJoin_bs.mesh.geometry.index.array,neckJoin_bs.rest,'body'),1));neckJoin_bs.mesh.userData.adjN=null;
faceSolid.mesh.geometry.computeVertexNormals();neckJoin_bs.mesh.geometry.computeVertexNormals();
function updateNeckJoin(){
 const arr=neckJoin_jm.geometry.attributes.position.array,fp=faceSolid.mesh.geometry.attributes.position.array,rest=faceSolid.rest;
 const pivot=new U(0,(1699-510)*Lg,-.012),axis=new U(0,1,0),q=new XA(),P=new U(),V=new U();
 for(let k=0;k<neckJoin_jnv;k++){
  let dx=0,dy=0,dz=0,w0=0;
  for(let t=0;t<4;t++){let ix=neckJoin_jj[k*4+t]*3,w=neckJoin_jw[k*4+t];dx+=(fp[ix]-rest[ix])*w;dy+=(fp[ix+1]-rest[ix+1])*w;dz+=(fp[ix+2]-rest[ix+2])*w;w0+=w}
  const i=k*3,Y=1699-neckJoin_jr[i+1]/Lg;let w=neckJoin_jh[k]/Math.max(1,w0);
  P.set(neckJoin_jr[i]+dx*w,neckJoin_jr[i+1]+dy*w,neckJoin_jr[i+2]+dz*w);
  const tw=1-smooth01((Y-503)/37);q.setFromAxisAngle(axis,headYaw*Math.PI/180*tw);P.sub(pivot).applyQuaternion(q).add(pivot);
  arr[i]=P.x;arr[i+1]=P.y;arr[i+2]=P.z;
 }
 neckJoin_jm.geometry.attributes.position.needsUpdate=true;neckJoin_jm.geometry.computeVertexNormals();
}
const firstJoinFace=meshFaceUpdate;meshFaceUpdate=function(q){firstJoinFace(q);updateNeckJoin()};
const firstJoinTurn=turnHead;turnHead=function(d){firstJoinTurn(d);updateNeckJoin()};window.headTurn=turnHead;yA('headTurn').oninput=()=>turnHead(+yA('headTurn').value);
updateNeckJoin();neckJoin_jm.material=neckJoin_jm.userData.paint;

if(Bt){meshExtUpdate();setSolidStyle(solidStyle);}
window.bodyHDProof=async(o={})=>{window.setBodyHD(o.hd!==false);const x=await window.paintAllProof(o);x.bodyHD=bodyHDControl.value;x.fieldSamples=VX*VY*VZ;x.blankVolume=blankVolume;x.sourceSamples=bodyHDInfo.source;return x};
