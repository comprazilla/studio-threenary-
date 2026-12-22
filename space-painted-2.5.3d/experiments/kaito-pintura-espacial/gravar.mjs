import {fileURLToPath} from 'node:url'
import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {paintHead,EYE_DEFS} from './rosto-livre.mjs'
import {paintHair} from './penteado.mjs'
import {paintBody} from './traje-livre.mjs'
import {extremos} from './pontas-livres.mjs'

const dir=fileURLToPath(new URL('.',import.meta.url))
process.chdir(dir)
const layers=new Map()
function deposit(name){
 return (x,y,z,r,g,b,pitch,id=name)=>{
   if(!Number.isFinite(x+y+z+r+g+b+pitch)||pitch<=0||pitch>3.98)throw Error('Gota inválida em '+id)
   const group=name==='rosto'&&id==='pele'?'rosto':id
   if(!layers.has(group))layers.set(group,{list:[],n:0})
   const a=layers.get(group),i=a.n++%65536
   if(i===0)a.list.push(Buffer.alloc(65536*10))
   const dst=a.list.at(-1),j=i*10
   dst.writeUInt16LE(Math.round(x*32),j)
   dst.writeUInt16LE(Math.round(y*32),j+2)
   dst.writeInt16LE(Math.round(z*32),j+4)
   dst[j+6]=Math.max(0,Math.min(255,Math.round(r)))
   dst[j+7]=Math.max(0,Math.min(255,Math.round(g)))
   dst[j+8]=Math.max(0,Math.min(255,Math.round(b)))
   dst[j+9]=Math.round(pitch*64)
 }
}
paintHead(deposit('rosto'))
paintHair(deposit('cabelo'))
paintBody(deposit('pele'))
extremos(deposit('pele'))
const buffers=[],counts={}
for(const [key,{n,list}] of layers){
 const raw=Buffer.concat(list,n*10)
 // Byte planes improve compression without dropping samples or RGB precision.
 const dst=Buffer.alloc(raw.length)
 for(let i=0;i<n;i++)for(let j=0;j<10;j++)dst[j*n+i]=raw[10*i+j]
 buffers.push(dst);counts[key]=n
}
const bytes=gzipSync(Buffer.concat(buffers),{level:6})
const {outputFiles}=await build({absWorkingDir:dir,entryPoints:['estudio.mjs'],bundle:true,write:false,minify:true})
const html=(await readFile('estudio.html','utf8'))
 .replace('/*META*/',()=>JSON.stringify({counts,eyes:EYE_DEFS}))
 .replace('/*INK*/',()=>bytes.toString('base64'))
 .replace('/*APP*/',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
if(/data:image|<img\b|<image\b|iVBORw0KGgo/i.test(html))throw Error('Raster na entrega')
await writeFile('Kaito.html',html)
console.log(counts,bytes.length)
