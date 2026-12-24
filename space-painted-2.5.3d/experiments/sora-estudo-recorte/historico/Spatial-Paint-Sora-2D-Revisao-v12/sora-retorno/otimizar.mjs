import fs from 'node:fs';import zlib from 'node:zlib';import {MeshoptSimplifier as S} from '../reducao-eliana/npm/node_modules/meshoptimizer/index.js';await S.ready;
const [src,dst]=process.argv.slice(2),d=JSON.parse(fs.readFileSync(src,'utf8'));
function dec(s,T){let b=zlib.gunzipSync(Buffer.from(s,'base64'));return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function enc(a){return zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:7}).toString('base64')}
function normals(p,f,n=p.length/3){let a=new Float32Array(n*3);for(let j=0;j<f.length;j+=3){let x=f[j]*3,y=f[j+1]*3,z=f[j+2]*3,u=[p[y]-p[x],p[y+1]-p[x+1],p[y+2]-p[x+2]],v=[p[z]-p[x],p[z+1]-p[x+1],p[z+2]-p[x+2]],nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(let k of [x,y,z])for(let l=0;l<3;l++)a[k+l]+=nn[l]}for(let j=0;j<a.length;j+=3){let l=Math.hypot(a[j],a[j+1],a[j+2])||1;for(let k=0;k<3;k++)a[j+k]/=l}return a}
function subset(a,ids,k){let b=new a.constructor(ids.length*k);for(let j=0;j<ids.length;j++)for(let l=0;l<k;l++)b[j*k+l]=a[ids[j]*k+l];return b}
let report={};
for(let m of d.meshes){
 let p=dec(m.p,Float32Array),c=dec(m.c,Uint8Array),ix=dec(m.i,Uint32Array),n=p.length/3,t0=ix.length/3,skin=m.name==='skin-body',cloth=m.kind==='cloth',hair=m.kind==='hair';
 let L=cloth?n/2:n,outer=[],rim=[];if(cloth){for(let j=0;j<ix.length;j+=3){let q=[ix[j],ix[j+1],ix[j+2]];if(q.every(x=>x<L))outer.push(...q);else if(q.some(x=>x<L))rim.push(...q)}}else outer=Array.from(ix);
 let f=Uint32Array.from(outer),locks=new Uint8Array(L),grad=new Float32Array(L);
 for(let j=0;j<f.length;j+=3)for(let k=0;k<3;k++){let a=f[j+k],b=f[j+(k+1)%3],v=Math.max(...[0,1,2].map(i=>Math.abs(c[a*3+i]-c[b*3+i])));grad[a]=Math.max(grad[a],v);grad[b]=Math.max(grad[b],v)}
 for(let j of rim)locks[j%L]=1;
 let bins=new Map();for(let j=0;j<L;j++){
  let q=j*3,x=p[q]/d.scale,y=d.floor-p[q+1]/d.scale,z=p[q+2]/d.scale,step=0;
  if(skin){if(y<310)step=4.1;if(y>1110)step=2.3;if(Math.abs(x)>185&&y>535&&y<680)step=2.1;if(y>625&&y<670)step=3.5;}
  if(hair&&grad[j]>5)step=3.0;if(cloth&&grad[j]>7)step=2.5;
  if(step){let k=[step,Math.floor(x/step),Math.floor(y/step),Math.floor(z/step)].join(':');if(!bins.has(k)||grad[j]>grad[bins.get(k)])bins.set(k,j)}
 }
 for(let j of bins.values())locks[j]=1;
 let nrm=normals(p,f,L),attr=new Float32Array(L*6);for(let j=0;j<L;j++)for(let k=0;k<3;k++){attr[j*6+k]=nrm[j*3+k];attr[j*6+3+k]=c[j*3+k]/255}
 let pos=cloth?Float32Array.from(p.slice(0,L*3),(x,j)=>(x+p[j+L*3])*.5):p;
 let target=skin?100000:hair?38000:cloth?(m.name==='top'?20000:24000):2200;
 let targetOuter=cloth?Math.floor((target-rim.length/3)/2):target;
 let [newf,error]=S.simplifyWithAttributes(f,pos,3,attr,6,cloth?[.35,.35,.35,1.8,1.8,1.8]:[.29,.29,.29,.28,.28,.28],locks,Math.max(3,Math.min(f.length,targetOuter*3)),skin?.004:hair?.005:.006,['ErrorAbsolute','LockBorder','RegularizeLight']);
 let keep=[...new Set([...newf,...rim.map(x=>x%L)])].sort((a,b)=>a-b),map=new Int32Array(L).fill(-1);for(let j=0;j<keep.length;j++)map[keep[j]]=j;let k=keep.length,fi=[];
 if(cloth){for(let j=0;j<newf.length;j+=3){let a=map[newf[j]],b=map[newf[j+1]],cc=map[newf[j+2]];fi.push(a,b,cc)}for(let j=0;j<newf.length;j+=3){let a=map[newf[j]],b=map[newf[j+1]],cc=map[newf[j+2]];fi.push(cc+k,b+k,a+k)}for(let j of rim)fi.push(map[j%L]+(j>=L?k:0));keep=[...keep,...keep.map(x=>x+L)];}
 else fi=Array.from(newf,x=>map[x]);
 m.p=enc(subset(p,keep,3));m.c=enc(subset(c,keep,3));m.i=enc(Uint32Array.from(fi));m.vertices=keep.length;m.triangles=fi.length/3;
 report[m.name]={from:t0,to:fi.length/3,vertices:keep.length,locked:locks.reduce((a,b)=>a+b,0),error};console.log(m.name,report[m.name]);
}
delete d.armLegWeights;delete d.clothBind;fs.writeFileSync(dst,JSON.stringify(d));fs.writeFileSync(dst+'.report.json',JSON.stringify(report,null,2));
