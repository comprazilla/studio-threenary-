import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=file=>readFileSync(file,'utf8')
const js=await build({entryPoints:['ver.mjs'],bundle:true,minify:true,write:false})
const html=read('ana.template').replace('__INK__',()=>read('pontos.b64')).replace('__APP__',()=>js.outputFiles[0].text)
if(/<img\b|iVBORw0KGgo|data:image/i.test(html))throw Error('imagem incorporada')
writeFileSync('Ana.html',html)
