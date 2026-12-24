// Preserve original paired physical garment shell, rim connectivity, native pigment and rig.
// Usage: node otimizar-roupa.mjs INPUT.json OUTPUT.json
import fs from 'node:fs';
import zlib from 'node:zlib';
import {MeshoptSimplifier as S} from './npm/node_modules/meshoptimizer/index.js';
await S.ready;
let [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Uso: INPUT OUTPUT');
const d=JSON.parse(fs.readFileSync(input,'utf8'));
function unpack(s,T){let b=zlib.gunzipSync(Buffer.from(s,'base64'));return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function pack(x){return zlib.gzipSync(Buffer.from(x.buffer,x.byteOffset,x.byteLength),{level:6}).toString('base64');}
function subset(a,ids,k){if(a.length%k)throw Error('stride invalid');let b=new a.constructor(ids.length*k);for(let j=0;j<ids.length;j++)for(let i=0;i<k;i++)b[j*k+i]=a[ids[j]*k+i];return b;}
function normals(p,ix,n){let N=new Float32Array(n*3);for(let q=0;q<ix.length;q+=3){let a=ix[q]*3,b=ix[q+1]*3,c=ix[q+2]*3;
 let x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];let nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
 for(let j of [a,b,c]){N[j]+=nx;N[j+1]+=ny;N[j+2]+=nz;}}
 for(let j=0;j<n*3;j+=3){let l=Math.hypot(N[j],N[j+1],N[j+2])||1;N[j]/=l;N[j+1]/=l;N[j+2]/=l;}return N;
}
const report={};
for(const name of ['top','shorts']){
 const m=d.meshes.find(o=>o.name===name),n=m.vertices/2,p=unpack(m.p,Float32Array),c=unpack(m.c,Uint8Array),pc=unpack(m.pc,Uint8Array),ix=unpack(m.i,Uint32Array),out=[],inner=[],rim=[],lock=new Uint8Array(n);
 for(let j=0;j<ix.length;j+=3){
  let t=[ix[j],ix[j+1],ix[j+2]];if(t.every(x=>x<n))out.push(...t);else if(t.every(x=>x>=n))inner.push(...t);else{rim.push(...t);for(let x of t)lock[x%n]=1;}
 }
 if(out.length!==inner.length)throw Error('cascas sem correspondência '+name);
 for(let j=0;j<out.length;j+=3)if(out[j]!==inner[j+2]-n||out[j+1]!==inner[j+1]-n||out[j+2]!==inner[j]-n)throw Error('ordem não pareada '+name);
 // Lock strong native-pigment gradients (stitched hems/pocket/fly), not image UVs.
 const edgeContrast=new Float32Array(n);
 for(let j=0;j<out.length;j+=3){for(let k=0;k<3;k++){let a=out[j+k],b=out[j+(k+1)%3],delta=0;for(let i=0;i<3;i++)delta+=Math.abs(c[a*3+i]-c[b*3+i])/3;edgeContrast[a]=Math.max(edgeContrast[a],delta);edgeContrast[b]=Math.max(edgeContrast[b],delta);}}
 let threshold=name==='top'?Number(process.env.TOP_LOCK||4):Number(process.env.SHORT_LOCK||12);
 for(let j=0;j<n;j++)if(edgeContrast[j]>threshold)lock[j]=1;
 const op=new Uint32Array(out),mid=new Float32Array(n*3),nor=normals(p,op,n);
 // The two preserved surfaces are addressed in pairs. Optimizing the centerline avoids
 // favoring the outer shell at the expense of the inner physical thickness.
 for(let j=0;j<n*3;j++)mid[j]=(p[j]+p[j+n*3])*.5;
 const rw=name==='shorts'?unpack(d.shortsRigWeights,Float32Array):null;
 let A=new Float32Array(n*13);
 for(let j=0;j<n;j++){
  let k=j*13,t=j*3;
  for(let i=0;i<3;i++){A[k+i]=c[t+i]/255;A[k+3+i]=c[t+i+n*3]/255;A[k+6+i]=nor[t+i];}
  A[k+9]=pc[j]/255;A[k+10]=pc[j+n]/255;A[k+11]=rw?rw[j*2]:0;A[k+12]=rw?rw[j*2+1]:0;
 }
 // Safe target allows the expensive preserved opening rim to remain exactly intact.
 const frac=Number(process.env.CLOTH_FRACTION||.155),maxError=Number(process.env.CLOTH_ERROR||.02);
 let target=Math.max(3,Math.floor((m.triangles*frac-rim.length/3)/2)*3);
 const [newOut,error]=S.simplifyWithAttributes(op,mid,3,A,13,[2.6,2.6,2.6,.75,.75,.75,.30,.30,.30,.15,.15,.38,.38],lock,target,maxError,['LockBorder','RegularizeLight']);
 const used=new Set(newOut);for(const v of rim)used.add(v%n);
 const ids=Uint32Array.from([...used].sort((a,b)=>a-b)),N=ids.length,remap=new Int32Array(n).fill(-1);for(let j=0;j<N;j++)remap[ids[j]]=j;
 let newix=new Uint32Array(newOut.length*2+rim.length);
 for(let j=0;j<newOut.length;j+=3){let a=remap[newOut[j]],b=remap[newOut[j+1]],c=remap[newOut[j+2]];newix.set([a,b,c],j);newix.set([c+N,b+N,a+N],newOut.length+j);}
 for(let j=0;j<rim.length;j++){let v=rim[j],mapped=remap[v%n]+(v>=n?N:0);if(remap[v%n]<0)throw Error('rim perdido');newix[2*newOut.length+j]=mapped;}
 let pairs=new Uint32Array(N*2);pairs.set(ids);for(let j=0;j<N;j++)pairs[N+j]=ids[j]+n;
 // Ensure all edges belong to two faces and every rim vertex remains in the simplified outer.
 const edgeCount=new Map();for(let j=0;j<newix.length;j+=3){let t=[newix[j],newix[j+1],newix[j+2]];if(new Set(t).size!==3)throw Error('face degenerada');for(let k=0;k<3;k++){let a=t[k],b=t[(k+1)%3],lo=Math.min(a,b),hi=Math.max(a,b),key=lo*2*N+hi;edgeCount.set(key,(edgeCount.get(key)||0)+1);}}
 let open=[...edgeCount.values()].filter(x=>x!==2).length;
 if(name==='top'){
  let old=d.clothSkinBind?.top;if(old){old.ids=pack(subset(unpack(old.ids,Uint32Array),pairs,old.k));old.weights=pack(subset(unpack(old.weights,Float32Array),pairs,old.k));}
  let e=d.elasticGarment?.top;if(e)e.ids=pack(subset(unpack(e.ids,Uint32Array),ids,e.count));
 }else if(rw){d.shortsRigWeights=pack(subset(rw,pairs,2));}
 const oldVertices=m.vertices,oldTriangles=m.triangles;
 m.p=pack(subset(p,pairs,3));m.c=pack(subset(c,pairs,3));m.pc=pack(subset(pc,pairs,1));m.i=pack(newix);m.vertices=2*N;m.triangles=newix.length/3;
 // Preserve original rim and all retained per-vertex channels exactly.
 report[name]={oldVertices,newVertices:m.vertices,oldTriangles,newTriangles:m.triangles,percent:m.triangles/oldTriangles*100,outerTriangles:newOut.length/3,rimTriangles:rim.length/3,lockedPairs:lock.reduce((a,b)=>a+b,0),nonManifoldEdges:open,appearanceError:error,extent:S.getScale(mid,3)};
 console.log(name,JSON.stringify(report[name]));
}
fs.writeFileSync(output,JSON.stringify(d));
fs.writeFileSync(output+'.cloth-report.json',JSON.stringify(report,null,2));
