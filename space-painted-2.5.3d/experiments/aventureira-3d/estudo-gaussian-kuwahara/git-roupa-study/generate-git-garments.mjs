import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildRoupa} from '../../roupa.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));const output=[];
buildRoupa((name,pos,col,rows,cols,tri)=>{
 if(!name.startsWith('saia.')&&!name.startsWith('shorts.'))return;
 const n=pos.length/3;if(!tri){tri=new Uint16Array((rows-1)*(cols-1)*6);let j=0;for(let i=0;i<rows-1;i++)for(let k=0;k<cols-1;k++){const a=i*cols+k,b=a+cols;tri.set([a,b,a+1,a+1,b,b+1],j);j+=6;}}
 const arr=Buffer.alloc(n*9+tri.length*2);
 for(let i=0;i<n;i++){let k=i*3;arr.writeInt16LE(Math.round(pos[k]*10),k*2);arr.writeInt16LE(Math.round((1699-pos[k+1])*10),k*2+2);arr.writeInt16LE(Math.round(pos[k+2]*10),k*2+4);for(let c=0;c<3;c++)arr[n*6+k+c]=Math.max(0,Math.min(255,Math.round(col[k+c])));}
 for(let i=0;i<tri.length;i++)arr.writeUInt16LE(tri[i],n*9+i*2);
 const layer=name.startsWith('shorts.')?'shorts':name==='saia.abaBege'?'innerSkirt':'panels';
 const group=name.startsWith('shorts.')?(name.includes('.L')?'shorts-1':'shorts1'):'bodyTorso';
 output.push({name:'Git '+name,layer,group,fabric:true,vertices:n,triangles:tri.length/3,data:zlib.gzipSync(arr,{level:9}).toString('base64')});
});
fs.writeFileSync(path.join(here,'git-lower-garments.json'),JSON.stringify(output));
console.log(output.map(o=>[o.name,o.vertices,o.triangles]),'total',output.reduce((s,o)=>s+o.triangles,0));
