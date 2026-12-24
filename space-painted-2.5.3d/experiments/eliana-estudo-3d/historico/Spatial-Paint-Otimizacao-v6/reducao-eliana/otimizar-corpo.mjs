import fs from 'node:fs';import zlib from 'node:zlib';import {MeshoptSimplifier as S} from './npm/node_modules/meshoptimizer/index.js';
await S.ready;
const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const dest=process.argv[3];
function dec(s,Type){let b=zlib.gunzipSync(Buffer.from(s,'base64'));return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function enc(a){return zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9,mtime:0}).toString('base64')}
function normals(p,f){let n=new Float32Array(p.length);for(let i=0;i<f.length;i+=3){let a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(let j of[a,b,c]){n[j]+=x;n[j+1]+=y;n[j+2]+=z;}}
for(let i=0;i<n.length;i+=3){let l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;}return n}
const subset=(a,keep,stride)=>{let b=new a.constructor(keep.length*stride);for(let j=0;j<keep.length;j++)for(let k=0;k<stride;k++)b[j*stride+k]=a[keep[j]*stride+k];return b};
let aw=dec(d.armWeights,Uint8Array),lw=dec(d.skinLegWeights,Float32Array);
let report={};
for(const m of d.meshes){
 if(['top','shorts'].includes(m.name))continue;
 let p=dec(m.p,Float32Array),f=dec(m.i,Uint32Array),c=dec(m.c,Uint8Array),pc=m.pc?dec(m.pc,Uint8Array):null,n=normals(p,f),len=p.length/3;
 let skin=m.name==='skin',stride=skin?10:7,attr=new Float32Array(len*stride),weights=skin?[.18,.18,.18,.13,.13,.13,.07,.30,.30,.30]:[.12,.12,.12,.16,.16,.16,.05];
 let locks=new Uint8Array(len),bins=new Map(),detailBins=new Map(),lockCount=0;let edgeGrad=new Float32Array(len);
 if(skin)for(let i=0;i<f.length;i+=3){for(let j=0;j<3;j++){let a=f[i+j],b=f[i+(j+1)%3],k=a*3,l=b*3,v=Math.max(Math.abs(c[k]-c[l]),Math.abs(c[k+1]-c[l+1]),Math.abs(c[k+2]-c[l+2]));edgeGrad[a]=Math.max(edgeGrad[a],v);edgeGrad[b]=Math.max(edgeGrad[b],v)}}
 for(let j=0;j<len;j++){let i=j*3,q=j*stride;for(let k=0;k<3;k++){attr[q+k]=n[i+k];attr[q+3+k]=c[i+k]/255;}attr[q+6]=(pc?pc[j]/255:.75);if(skin){attr[q+7]=aw[j]/255;attr[q+8]=lw[j*2];attr[q+9]=lw[j*2+1];
  const x=p[i]/d.scale,y=d.floor-p[i+1]/d.scale,z=p[i+2]/d.scale;
  // Preserve distinctive 3D contours: orbit/nose/lips/ear, wrist/digits.
  // Sample representative anchors at different spacing, not a global vertex quota.
  let spacing=0;
  if(y<400)spacing=(z>45&&y>245&&y<375)?3.4:5.2;
  if(Math.abs(x)>140&&y>904&&y<1052)spacing=2.0;
  if(y>937&&y<987&&Math.abs(x)<155)spacing=spacing||3.2;
  if(spacing){let key=[spacing,Math.floor(x/spacing),Math.floor(y/spacing),Math.floor(z/spacing)].join(':');if(!bins.has(key)||edgeGrad[j]>edgeGrad[bins.get(key)])bins.set(key,j);}
  let ds=0;
  if(y>246&&y<390&&z>35&&edgeGrad[j]>4.0)ds=1.8;
  if(Math.abs(x)>140&&y>904&&y<1052&&edgeGrad[j]>3.5)ds=1.5;
  if(y>937&&y<987&&Math.abs(x)<155&&edgeGrad[j]>3.5)ds=1.9;
  if(ds){let key=[ds,Math.floor(x/ds),Math.floor(y/ds),Math.floor(z/ds)].join(':');if(!detailBins.has(key)||edgeGrad[j]>edgeGrad[detailBins.get(key)])detailBins.set(key,j);}
 }}
 for(let j of [...bins.values(),...detailBins.values()]){if(!locks[j]){locks[j]=1;lockCount++}}
 let target=skin?82000:m.name==='shoes'?8000:m.name.startsWith('laces')?2400:2200;
 // Error bounded in the model's physical scale. Attribute colors/weights guide simplification.
 let error=skin?.0045:.0030;
 let [ix,err]=S.simplifyWithAttributes(f,p,3,attr,stride,weights,skin?locks:null,Math.floor(Math.min(target*3,f.length)/3)*3,error,['ErrorAbsolute','LockBorder','RegularizeLight']);
 let keep=Array.from(new Set(ix)).sort((a,b)=>a-b),map=new Int32Array(len).fill(-1);for(let j=0;j<keep.length;j++)map[keep[j]]=j;
 let fi=new Uint32Array(ix.length);for(let j=0;j<ix.length;j++)fi[j]=map[ix[j]];
 report[m.name]={before:f.length/3,after:fi.length/3,verticesBefore:len,verticesAfter:keep.length,attributeError:err,locked:lockCount,target};
 m.p=enc(subset(p,keep,3));m.c=enc(subset(c,keep,3));m.i=enc(fi);if(pc)m.pc=enc(subset(pc,keep,1));m.vertices=keep.length;m.triangles=fi.length/3;
 if(skin){d.armWeights=enc(subset(aw,keep,1));d.skinLegWeights=enc(subset(lw,keep,2));}
 // Preserve original smooth shading at retained vertices; normals are rotated
 // with the new geometric normals at render time, not used as collision geometry.
 if(skin||m.name==="shoes"){const a=subset(n,keep,3);m.nn=enc(Int8Array.from(a,v=>Math.round(Math.max(-1,Math.min(1,v))*127)));}
 console.log(m.name,report[m.name]);
}
fs.writeFileSync(dest,JSON.stringify(d));fs.writeFileSync(dest+'.report.json',JSON.stringify(report,null,2));
