import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1100,height:790}})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(new URL('estudo-anterior.html',import.meta.url).href)
 await p.waitForSelector('canvas',{timeout:15000})
 for(const [i,steps] of [[],['¾'],['Perfil'],['Cabeça','Frente'],['¾'],['Perfil'],['Costas'],['Corpo','Sora','Frente'],['Ana'],['Máscara','Luna']].entries()){
   for(const name of steps)await p.getByRole('button',{name}).click({timeout:8000})
   await p.locator('canvas').screenshot({path:i===9?fileURLToPath(new URL('pintura.png',import.meta.url)):'/tmp/lmface'+i+'.png',timeout:5000})
 }
 await p.getByText('Corpo',{exact:true}).click()
 for(const [i,value] of [100,-100].entries()){
   await p.locator('input').evaluateAll((list,value)=>list.forEach(el=>{el.value=value;el.dispatchEvent(new Event('input'))}),value)
   for(const [j,name] of ['Frente','Perfil','Costas'].entries()){
     await p.getByRole('button',{name}).click()
     await p.locator('canvas').screenshot({path:'/tmp/var'+(3*i+j)+'.png'})
   }
 }
 const read=()=>p.locator('input').evaluateAll(list=>list.map(el=>Number(el.value)))
 await p.getByText('Ana',{exact:true}).click()
 if((await read()).some(Boolean))throw Error('Ajuste transferido')
 await p.getByText('Luna',{exact:true}).click()
 if((await read())[1]!==-100)throw Error('Ajuste perdido')
 await p.getByText('Restaurar proporções').click()
 if((await read()).some(Boolean))throw Error('Falha ao restaurar')
 await p.getByText('Frente',{exact:true}).click()
 await p.getByText('Sora',{exact:true}).click()
 await p.screenshot({path:fileURLToPath(new URL('corpo.png',import.meta.url))})
 await p.getByText('Ver gotas',{exact:true}).click()
 await p.locator('canvas').screenshot({path:fileURLToPath(new URL('gotas.png',import.meta.url))})
 await p.getByText('Ver gotas',{exact:true}).click()
 await p.getByText('Wireframe').click()
 await p.getByText('Máscara',{exact:true}).click(); await p.getByText('Ver bruto').click()
 if(errors.length)throw Error(errors.join("\n"))
}finally{await b.close()}
