import {build} from 'esbuild'
import fs from 'node:fs'
const r=await build({entryPoints:['view.js'],bundle:true,minify:true,write:false,metafile:true,plugins:[{
 name:'atlas-modular',setup(b){
  b.onLoad({filter:/[/]bases[/](acervo|externa|brasa|partes[/]banco)\.json$/},()=>({contents:'{}',loader:'json'}))
 }
}]})
fs.writeFileSync('Nara.html',fs.readFileSync('index.in','utf8')+'<script>'+r.outputFiles[0].text+'</script></html>')
fs.writeFileSync('dependencias.json',JSON.stringify(Object.keys(r.metafile.inputs).filter(p=>!p.includes('node_modules')),null,2))
