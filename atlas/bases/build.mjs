import fs from 'node:fs'
import {build} from 'esbuild'
let js=(await build({entryPoints:['app.js'],bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync('Corpo.html',fs.readFileSync('index.in','utf8')+'<script>'+js+'</script>')

fs.writeFileSync('Atelie.html',fs.readFileSync('index.in','utf8').replace('Atlas · Corpo','Ateliê · Brasa').replace('03 / CORPO','04 / ATELIÊ')+'<script>'+js+'</script>')
fs.writeFileSync('OrFenn.html',fs.readFileSync('Atelie.html','utf8').replace('Ateliê · Brasa','Ateliê · OrFenn'))
// Independent proof: the six archive meshes are excluded from this bundle.
const standalone=await build({entryPoints:['app.js'],bundle:true,write:false,minify:true,plugins:[{
 name:'no-archive',setup(b){b.onLoad({filter:/acervo\.json$/},()=>({contents:'{}',loader:'json'}))}
}]})
fs.writeFileSync('Ametista.html',fs.readFileSync('index.in','utf8').replace('Atlas · Corpo','Ametista modular').replace('03 / CORPO','05 / AMETISTA')+'<script>'+standalone.outputFiles[0].text+'</script>')
