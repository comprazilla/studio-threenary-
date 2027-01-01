import {build} from 'esbuild'
import fs from 'node:fs'
const b=await build({entryPoints:['app.js'],bundle:true,minify:true,write:false})
fs.writeFileSync('Sol-v1.2.html',fs.readFileSync('index.in','utf8')+'<script>'+b.outputFiles[0].text+'</script></html>')
