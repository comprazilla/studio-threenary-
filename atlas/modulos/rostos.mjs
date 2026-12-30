import fs from 'node:fs'
import {build} from 'esbuild'
let js=(await build({entryPoints:['faces.js'],bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync('Rostos.html',fs.readFileSync('faces.in','utf8')+'<script>'+js+'</script>')
