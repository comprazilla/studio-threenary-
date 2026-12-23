// Spatial skin pigment layer. No geometry, rig, or clothing changes.
// Palette calibrated from the accepted frontal arm and face, with native 3D
// pigment granulation and anatomical light/colour transitions on the real surface.
const skinPaintOn={value:1},skinStats=[];
function skinRestNormals(g,rest){
 const tmp=new bg();tmp.setAttribute('position',new Bg(Float32Array.from(rest),3));tmp.setIndex(new Bg(new Uint32Array(g.index.array),1));tmp.computeVertexNormals();
 const a=tmp.attributes.normal.array.slice(),idx=tmp.index.array;
 let vol=0;
 for(let k=0;k<idx.length;k+=3){const i=idx[k]*3,j=idx[k+1]*3,l=idx[k+2]*3;vol+=rest[i]*(rest[j+1]*rest[l+2]-rest[j+2]*rest[l+1])+rest[i+1]*(rest[j+2]*rest[l]-rest[j]*rest[l+2])+rest[i+2]*(rest[j]*rest[l+1]-rest[j+1]*rest[l]);}
 if(vol<0)for(let i=0;i<a.length;i++)a[i]=-a[i];
 const ad=Array.from({length:a.length/3},()=>new Set());for(let k=0;k<idx.length;k+=3){let i=idx[k],j=idx[k+1],l=idx[k+2];ad[i].add(j);ad[i].add(l);ad[j].add(i);ad[j].add(l);ad[l].add(i);ad[l].add(j);}
 const b=new Float32Array(a.length);
 for(let t=0;t<4;t++){for(let i=0;i<ad.length;i++){let x=0,y=0,z=0;for(let j of ad[i]){x+=a[j*3];y+=a[j*3+1];z+=a[j*3+2]}const k=i*3,n=Math.max(1,ad[i].size);x=.52*a[k]+.48*x/n;y=.52*a[k+1]+.48*y/n;z=.52*a[k+2]+.48*z/n;let l=Math.hypot(x,y,z)||1;b[k]=x/l;b[k+1]=y/l;b[k+2]=z/l;}a.set(b);}
 tmp.dispose();return {norm:a,vol};
}
function skinApply(mesh,rest,kind){
 const mat=mesh.userData.paint,g=mesh.geometry;const nn=skinRestNormals(g,rest);
 g.setAttribute('skinRestN',new Bg(nn.norm,3));skinStats.push({name:mesh.name,vertices:rest.length/3,signedVolume:nn.vol,kind});
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.onBeforeCompile=function(sh){
  prev.call(this,sh);
  sh.uniforms.skinPaintOn=skinPaintOn;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 skinRestN;varying vec3 vSkinN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSkinN=skinRestN;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float skinPaintOn;varying vec3 vSkinN;
vec3 skinLin(vec3 s){s/=255.;return mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(vec3(.04045),s));}
vec3 skinSRGB(vec3 a){a=clamp(a,0.,1.);return 255.*mix(a*12.92,1.055*pow(a,vec3(1./2.4))-.055,step(vec3(.0031308),a));}
float skinHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float skinNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(skinHash(i),skinHash(i+vec3(1,0,0)),f.x),mix(skinHash(i+vec3(0,1,0)),skinHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(skinHash(i+vec3(0,0,1)),skinHash(i+vec3(1,0,1)),f.x),mix(skinHash(i+vec3(0,1,1)),skinHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float skinG(float x,float c,float w){float t=(x-c)/w;return exp(-t*t);}
float skinBand(float y,float a,float b,float w){return smoothstep(a-w,a+w,y)*(1.-smoothstep(b-w,b+w,y));}
float skinGrain(vec3 p){
 vec3 fine=p*2.7,mid=p*.68;float aa=1.-smoothstep(.45,1.5,max(length(dFdx(fine)),length(dFdy(fine))));
 float am=1.-smoothstep(.6,1.9,max(length(dFdx(mid)),length(dFdy(mid))));
 vec3 f=fract(fine)-.5;float pore=exp(-dot(f,f)*22.)*skinHash(floor(fine));
 return .042*am*(skinNoise(mid)-.5)+aa*(.045*(skinHash(floor(fine))-.5)-.052*pore);
}
vec3 skinBrush(vec3 p,vec3 n,vec3 capture,float kind){
 float x=p.x,y=p.y,z=p.z,ax=abs(x);
 n=normalize(n);if(length(n)<.1)n=vec3(0,0,1);
 // A soft painted wrap light on the real rest surface, readable from the
 // back as well as the front. Same palette everywhere, not a projected mask.
 float nz=abs(n.z);float radial=.34+.36*nz+.23*n.y-.23*abs(n.x);
 float broad=.11*skinNoise(p*.025)+.05*skinNoise(p*.071)-.08;
 float tone=radial+broad;
 float arm=smoothstep(107.,160.,ax)*skinBand(y,565.,960.,24.);
 float leg=skinBand(y,1010.,1605.,30.)*(1.-arm);
 float torso=skinBand(y,540.,1010.,35.)*(1.-arm);
 float back=1.-smoothstep(-10.,34.,z);
 // Anatomical broad pigment deposits, not contour strokes: scapula and
 // latissimus, lumbar hollow, soft knee/calf and elbow/wrist transitions.
 float spine=skinG(x,0.,24.)*skinBand(y,575.,875.,38.)*back*torso;
 float scap=skinG(ax,54.,39.)*skinG(y,632.,64.)*back*torso;
 float lumbar=skinG(ax,40.,40.)*skinG(y,828.,66.)*back*torso;
 float flank=skinG(ax,99.,23.)*skinG(y,766.,110.)*torso;
 tone+=.25*scap+.14*lumbar-.19*spine-.17*flank;
 float shoulder=skinG(ax,84.,32.)*skinG(y,574.,41.)*torso;
 float lowerback=skinG(ax,48.,45.)*skinG(y,921.,70.)*torso*back;
 tone+=.10*shoulder+.12*lowerback;
 // A wide feathered brush over the deltoid junction removes a thin highlight
 // caused by the original shoulder transition, without changing the shape.
 float shoulderJoin=skinG(ax,100.,26.)*skinBand(y,553.,698.,23.)*back;
 float shoulderTone=.61+.07*skinG(y,580.,62.)-.035*skinG(y,680.,50.);
 tone=mix(tone,shoulderTone,shoulderJoin*.96);
 float knee=skinG(y,1240.,39.)*leg,calf=skinG(y,1386.,94.)*leg;
 float elbow=skinG(y,747.,27.)*arm,wrist=skinG(y,949.,30.)*arm;
 tone+=.13*calf-.105*knee-.09*elbow-.045*wrist;
 float warm=.13*knee+.12*elbow+.06*wrist;
 float ext=kind==1.?smoothstep(955.,982.,y):kind==2.?smoothstep(1596.,1620.,y):0.;
 if(kind==1.){tone=mix(tone,.53+.16*n.y+.17*nz-.10*abs(n.x),ext*.48);tone+=ext*.055;warm+=ext*.065;}
 if(kind==2.){tone=mix(tone,.51+.17*n.y+.14*nz-.07*abs(n.x),ext*.58);tone+=ext*.10;warm+=ext*.075;}
 // Palette measured from the original facial and frontal arm pigment.
 vec3 dark=skinLin(vec3(167.,103.,82.));
 vec3 mid=skinLin(vec3(218.,165.,139.));
 vec3 light=skinLin(vec3(241.,192.,166.));
 vec3 painted=mix(dark,mid,smoothstep(.06,.53,tone));
 painted=mix(painted,light,smoothstep(.54,.87,tone));
 painted=mix(painted,skinLin(vec3(211.,139.,114.)),warm);
 // Keep useful captured color from the front arm and knee. In previously
 // unobserved areas, let the new coherent 3D deposits supply the contrast.
 float front= smoothstep(-.15,.73,n.z);
 float strength=.80-.47*front;
 strength=mix(strength,.035+.10*(1.-front),arm*front);
 strength=mix(strength,.86,torso*back);strength=mix(strength,.99,shoulderJoin);
 strength=mix(strength,.74-.57*front,leg);
 if(kind>0.)strength=mix(strength,.87,ext);
 // At mating wrist/ankle surfaces use the exact same capture pigment.
 float wristJoin=skinG(y,949.,7.2)*smoothstep(200.,235.,ax);
 float ankleJoin=skinG(y,1598.,13.0)*skinBand(ax,44.,135.,12.);
 strength*=1.-.94*max(wristJoin,ankleJoin);
 // Never impose a new neck color at the original face/pigment join.
 strength*=smoothstep(539.,586.,y);
 // Match the mean pigment tone of the observed frontal arm while retaining
 // the captured knees, ankle and foot color contrast. Calibrated offsets
 // are broad, smoothly feathered, and identical across each joint.
 float legLift=skinBand(y,1010.,1710.,28.)*(.55+.45*front);
 float handLift=kind==1.?ext:0.;
 float footLift=kind==2.?ext:0.;
 vec3 calibrated=skinLin(clamp(skinSRGB(capture)+vec3(12.,17.,18.)*legLift+vec3(7.,10.,11.)*handLift+vec3(3.,4.,4.)*footLift,0.,255.));
 vec3 c=mix(calibrated,painted,strength);
 // Smooth, anti-aliased spatial pigment granulation visible only at zoom.
 return c*(1.+skinGrain(p));
}
`);
  const needle='diffuseColor.rgb=mix(c,diffuseColor.rgb,protect*.94);';
  if(!sh.fragmentShader.includes(needle))throw Error('Body pigment binding not found '+mesh.name);
  sh.fragmentShader=sh.fragmentShader.replace(needle,`if(skinPaintOn>.5){vec3 sp=skinBrush(vRestPigment,vSkinN,c,${Number(kind).toFixed(1)});c=sp;}diffuseColor.rgb=mix(c,diffuseColor.rgb,protect*.94);`);
 };
 mat.customProgramCacheKey=()=>key+'-uniform-skin-'+kind;mat.needsUpdate=true;
}
const skinB=bodyMeshes.find(o=>o.kind==='body');skinApply(skinB.mesh,skinB.rest,0);
for(const [name,o] of solidBindings)if(/^mao/.test(name))skinApply(o.mesh,o.rest,1);else if(/^pe/.test(name))skinApply(o.mesh,o.rest,2);
const skinLabel=document.createElement('label');skinLabel.innerHTML='<input id="skinUniform" type="checkbox" checked> Pintura integral da pele';yA('bodyHDMode').closest('label').after(skinLabel);
yA('skinUniform').onchange=()=>{skinPaintOn.value=yA('skinUniform').checked?1:0;mQ()};
window.uniformSkinStats=()=>skinStats;
