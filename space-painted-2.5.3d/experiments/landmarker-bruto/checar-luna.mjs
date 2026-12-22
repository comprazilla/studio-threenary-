import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1200,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(new URL('viewer.html',import.meta.url).href)
 await p.waitForSelector('figure.ready',{timeout:20000}).catch(e=>{throw Error(errors.join(' ')||e.message)})
 console.log(await p.locator('#note').innerText())
 for(const [i,steps] of [[],['¾'],['Perfil'],['Costas'],['Rosto','Frente'],['¾'],['Perfil'],['Costas'],['Loomis','¾'],['Sobreposição'],['Gotas'],['Corpo inteiro','Loomis','Frente'],['Prancha 2D','Rosto']].entries()){
   for(const name of steps)await p.getByRole('button',{name,exact:true}).click({timeout:9000})
   await p.locator('figure').screenshot({path:'/tmp/luna-prova-'+i+'.png',timeout:10000})
 }
 await p.setViewportSize({width:390,height:844})
 await p.getByRole('button',{name:'Estudo 3D'}).click()
 await p.getByRole('button',{name:'Pintura'}).click()
 await p.getByRole('button',{name:'Corpo inteiro'}).click()
 await p.screenshot({path:'/tmp/luna-movel.png'})
 if(await p.evaluate(()=>document.body.scrollWidth>innerWidth))throw Error('Corte horizontal')
 if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
