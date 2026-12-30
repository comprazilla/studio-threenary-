import fs from 'node:fs'
const v=fs.readFileSync('Atlas.html','utf8').split('<!-- portraits -->')[0]
if(v.includes('id="portraits"'))throw Error('Execute primeiro node build.mjs')
let html=v.replace('</nav>','<button id="portraits">Rostos</button></nav>')
let code=JSON.stringify(fs.readFileSync('Rostos.html','utf8')).replaceAll('<','\\u003c')
fs.writeFileSync('Atlas.html',html+`<!-- portraits --><div hidden id="room" style="position:fixed;inset:0;z-index:10;background:#f4f2ec"><div style="padding:6px 2%;background:#e5e7e0"><button id="return">← Pés e mãos</button></div><iframe title="Atlas de rostos" style="width:100%;height:calc(100% - 53px);border:0"></iframe></div><script>
(()=>{let box=document.getElementById('room'),frame=box.querySelector('iframe')
document.getElementById('portraits').onclick=()=>{box.hidden=false;if(!frame.srcdoc)frame.srcdoc=${code}}
document.getElementById('return').onclick=()=>box.hidden=true})()
</script>`)
