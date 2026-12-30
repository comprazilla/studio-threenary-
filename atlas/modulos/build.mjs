import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
let data={}
for(let f of fs.readdirSync('pecas'))data[f.split('.')[0]]=gzipSync(fs.readFileSync('pecas/'+f)).toString('base64')
let js=(await build({entryPoints:['view.js'],bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync('Atlas.html',fs.readFileSync('index.in','utf8')+'<script>const files='+JSON.stringify(data)+';'+js+'</script>')
