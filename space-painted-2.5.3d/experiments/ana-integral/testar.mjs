import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1064,height:800}})
 const errors=[],requests=[]
 p.on('request',r=>requests.push(r.resourceType()))
 p.on('pageerror',e=>{console.log(e);errors.push(e)})
 await p.goto(new URL('Ana.html',import.meta.url).href)
 await p.waitForFunction(()=>window.ready,null,{timeout:25000})
 mkdirSync('provas',{recursive:true})
 async function shot(key,...actions){
   const png=Buffer.from(await p.evaluate(actions=>{
    for(const id of actions)document.querySelector(id).click()
    return document.querySelector('canvas').toDataURL().split(',')[1]
   },actions),'base64')
   writeFileSync('provas/'+key+'.png',png)
   console.log(key)
   return png
 }
 const angle=a=>'[data-a="'+a+'"]'
 const view=f=>'[data-f="'+f+'"]'
 await shot('corpo')
 const face=await shot('face',view('face'))
 await shot('maos',view('maos'))
 await shot('pes',view('pes'))
 for(const f of ['corpo','face','maos','pes']){
  await shot(f+'45',view(f),angle(45))
  await shot(f+'90',angle(90))
  await shot(f+'180',angle(180))
  if(f==='maos'||f==='pes')await shot(f+'oposto',angle(0),'#other')
  await p.evaluate(()=>document.querySelector('[data-a="0"]').click())
 }
 await shot('argila',view('corpo'),'#clay','#hair','#outfit')
 await shot('base','#clay','#outfit')
 await shot('semcabelo',view('face'))
 await shot('fala','#hair','#vowels button')
 await shot('fala45',angle(45))
 assert(face.equals(await shot('neutro',angle(0),'#reset')))
 await p.click('#play')
 await p.waitForFunction(()=>document.querySelector('#play').textContent==='Demonstrar')
 assert(face.equals(await shot('repouso')))
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(300)
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 assert.deepEqual(requests,['document']);assert.deepEqual(errors,[])
 console.log('OK')
}finally{await b.close()}
