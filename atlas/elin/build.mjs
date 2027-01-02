import {build} from 'esbuild'
import fs from 'node:fs'
fs.writeFileSync('app.js',fs.readFileSync('main.js','utf8')+fs.readFileSync('viewer.in','utf8'))
const b=await build({entryPoints:['app.js'],bundle:true,minify:true,write:false})
fs.writeFileSync('Elin.html',fs.readFileSync('index.in','utf8')+'<script>'+b.outputFiles[0].text+'</script></html>')
