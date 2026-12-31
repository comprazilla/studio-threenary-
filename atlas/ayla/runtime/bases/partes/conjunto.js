import {interpretar} from '../cobre.js'
import banco from './banco.json'
import {cast,buildHead} from './heads.js'
import * as T from 'three'
export const cache=[]
export async function load(i){
 if(!cache[i]){
 let bytes=Uint8Array.from(atob(banco[i]),c=>c.charCodeAt(0))
 cache[i]=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 }
}
export function paintSet(i,raw,geo,uv,training,bone){
 const p={...cast[i]},{root,locks,update}=buildHead(p)
 root.remove(root.getObjectByName('Pescoço'))
 const face=root.getObjectByName('Rosto')
 root.remove(face);bone.add(root)
 const c=document.createElement('canvas');c.width=1456;c.height=1800
 const ctx=c.getContext('2d')
 ctx.fillStyle=p.skin;ctx.fillRect(0,0,c.width,c.height)
 ctx.drawImage(training(p.skin).image,0,0)
 ctx.drawImage(face.material.map.image,256,0)
 const q=new Uint16Array(raw('uv').buffer)
 for(let j=0;j<uv.length;j+=2){
 if(q[j]||q[j+1]){
 uv[j]=(256+1200*q[j]/65535)/1456
 uv[j+1]=1-(1-q[j+1]/65535)*1300/1800
 }else uv[j]*=256/1456
 }
 geo.setAttribute('color',new T.BufferAttribute(Float32Array.from(raw('color'),v=>v/128),3))
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
 function express(e){
  interpretar(p,e);update()
  ctx.drawImage(face.material.map.image,256,0);tex.needsUpdate=true
 }
 const coords=j=>q[j]||q[j+1]?[240*q[j]/65535-120,260*(1-q[j+1]/65535)-130,geo.attributes.position.getZ(j/2)*1000]:[0,0,0]
 return {tex,locks,root,mouth:p.mouth,coords:i=>coords(i*2),express:i<3?express:null}
}
