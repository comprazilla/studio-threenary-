import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer } from 'three'
import fs from 'node:fs'
// Conferir a hierarquia e os clipes no Node sem decodificar texturas.
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const data=fs.readFileSync(new URL('Ayla.glb',import.meta.url))
const gl=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
const mixer=new AnimationMixer(gl.scene)
for(const a of gl.animations){
 const action=mixer.clipAction(a).play()
 for(let t=0;t<=1;t+=.125){
  mixer.setTime(a.duration*t);gl.scene.updateMatrixWorld(true)
  gl.scene.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))throw Error(o.name)})
 }
 action.stop();console.log(a.name,a.duration,a.tracks.length)
}
