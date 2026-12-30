import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import fs from 'node:fs'
let count=0
for(let f of fs.readdirSync('pecas')){
 let data=fs.readFileSync('pecas/'+f)
 let o=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')).scene.children[0]
 if(o.morphTargetInfluences.length!==5||o.userData.eixos.length!==5)throw Error(f)
 count++
}
if(count!==12)throw Error(count)
console.log(count,'GLBs')
