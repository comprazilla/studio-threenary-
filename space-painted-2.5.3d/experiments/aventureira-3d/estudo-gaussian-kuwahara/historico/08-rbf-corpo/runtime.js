// Spatial RBF pigment volume sampled per fragment, anchored to rest-space.
const bodyHDInfo=JSON.parse(yA('bodyHDField').textContent);yA('bodyHDField').remove();
const bodyDiff=new Uint8Array(await unzip64(bodyHDInfo.data)),BW=bodyHDInfo.width,BH=bodyHDInfo.height;
const bodyRGBA=new Uint8Array(BW*BH*4);
for(let yy=0;yy<BH;yy++){let r=0,g=0,b=0;for(let xx=0;xx<BW;xx++){const i=yy*BW+xx;r=(r+bodyDiff[3*i])&255;g=(g+bodyDiff[3*i+1])&255;b=(b+bodyDiff[3*i+2])&255;bodyRGBA[4*i]=r;bodyRGBA[4*i+1]=g;bodyRGBA[4*i+2]=b;bodyRGBA[4*i+3]=(r|g|b)?255:0}}
const bodyHDTex=new Tg(bodyRGBA,BW,BH);bodyHDTex.colorSpace='srgb';bodyHDTex.wrapS=1001;bodyHDTex.wrapT=1001;bodyHDTex.minFilter=1006;bodyHDTex.magFilter=1006;bodyHDTex.needsUpdate=true;
const bodyHDControl={value:1};
const bodyHDMeshes=[];
function bindBodyPigment(mesh,rest,cloth=false){
 const a=new Float32Array(rest.length);
 for(let i=0;i<rest.length;i+=3){a[i]=rest[i]/Lg;a[i+1]=1699-rest[i+1]/Lg;a[i+2]=rest[i+2]/Lg}
 mesh.geometry.setAttribute('restPigment',new Bg(a,3));
 const mat=mesh.userData.paint.clone(),old=mesh.userData.paint;const preserveNails=/^(mao|pe)/.test(mesh.name);
 mat.onBeforeCompile=s=>{
  s.uniforms.bodyHDOn=bodyHDControl;s.uniforms.bodyPigment={value:bodyHDTex};
  s.uniforms.bodyLow={value:new U(...bodyHDInfo.low)};
  s.uniforms.bodyN={value:new U(...bodyHDInfo.n)};
  s.uniforms.bodyStep={value:bodyHDInfo.step};
  s.uniforms.bodyTile={value:new U(BW,BH,bodyHDInfo.cols)};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 restPigment; varying vec3 vRestPigment;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRestPigment=restPigment;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float bodyHDOn,bodyStep;uniform sampler2D bodyPigment;
uniform vec3 bodyLow,bodyN,bodyTile;varying vec3 vRestPigment;
vec4 slicePaint(vec2 p,float z){
 vec2 o=vec2(mod(z,bodyTile.z),floor(z/bodyTile.z))*bodyN.xy;
 vec2 uv=(o+clamp(p,vec2(0.),bodyN.xy-1.)+.5)/bodyTile.xy;
 return texture2D(bodyPigment,uv);
}
vec4 volumePaint(vec3 p){
 vec3 k=clamp((p-bodyLow)/bodyStep,vec3(0.),bodyN-1.);
 float z=floor(k.z);return mix(slicePaint(k.xy,z),slicePaint(k.xy,min(z+1.,bodyN.z-1.)),fract(k.z));
}
`).replace('#include <color_fragment>',cloth?`#include <color_fragment>
if(bodyHDOn>.5){
 // Independent garment material: subtle antialiased fibers, no foreign costume paint.
 vec3 k=vRestPigment;float wx=sin(k.x*5.2+k.z*1.8),wy=sin(k.y*5.5);
 float atten=1.-smoothstep(.25,1.25,max(fwidth(k.x),fwidth(k.y)));
 float broad=sin(k.x*.11+k.z*.035)*sin(k.y*.15);
 diffuseColor.rgb *= 1.+.055*wx*wy*atten+.020*broad;
}
`:`#include <color_fragment>
if(bodyHDOn>.5){
 vec4 c=volumePaint(vRestPigment);
 float protect=${preserveNails?"smoothstep(.37,.53,diffuseColor.g)*smoothstep(.26,.39,diffuseColor.b)":"0."};
 diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb/max(c.a,.0001),smoothstep(.5,.97,c.a)*(1.-protect*.94));
}
`);
 };
 mat.customProgramCacheKey=()=>cloth?'cloth-rest-pigment-v1':'body-rbf-rest-volume-v1-'+(preserveNails?'nail':'skin');mesh.userData.paint=mat;bodyHDMeshes.push({mesh,old,mat});
}
for(const o of bodyMeshes)bindBodyPigment(o.mesh,o.rest,o.kind!=='body');
for(const [name,o] of solidBindings)if(name!=='face')bindBodyPigment(o.mesh,o.rest,false);
window.setBodyHD=on=>{bodyHDControl.value=on?1:0;yA('bodyHDMode').value=on?'hd':'old';mQ()};
yA('bodyHDMode').onchange=()=>window.setBodyHD(yA('bodyHDMode').value==='hd');
if(Bt)setSolidStyle(solidStyle);
window.bodyHDProof=async(o={})=>{window.setBodyHD(o.hd!==false);const x=await window.paintAllProof(o);x.bodyHD=bodyHDControl.value;x.fieldSamples=bodyHDInfo.count;x.sourceSamples=bodyHDInfo.source;return x};
