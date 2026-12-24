const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path');
(async()=>{let b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});let p=await b.newPage({viewport:{width:1160,height:900}}),err=[];p.on('pageerror',e=>err.push(e.message)); await p.goto('file://'+path.resolve(process.argv[2]));await p.waitForFunction(()=>window.ready,{timeout:45000});
let prefix=process.argv[3]||'new';let initial=await p.evaluate(()=>audit.exportMesh('skin-body'));
for(let [v,a] of [['face',0],['face',.785],['face',Math.PI/2],['body',0],['body',Math.PI],['body',Math.PI/2],['hands',0],['feet',0]]){await p.evaluate(([v,a])=>audit.view(v,a),[v,a]);await p.waitForTimeout(140);await p.locator('canvas').screenshot({path:prefix+'-'+v+'-'+Math.round(a*100)+'.png'})}
if(prefix==='measured'){
for(let k of ['blinkL','blinkR','smile','surprise','pucker','wrinkle','sad','gaze']){await p.evaluate(k=>{audit.view('face',.35);audit.expr(k,1)},k);await p.waitForTimeout(100);await p.locator('canvas').screenshot({path:prefix+'-'+k+'.png'});await p.evaluate(k=>audit.expr(k,0),k)}
await p.evaluate(()=>{audit.paintMode('calibrated');audit.view('body',0)});await p.locator('canvas').screenshot({path:prefix+'-calibrated.png'});await p.evaluate(()=>audit.paintMode('oil'));
await p.evaluate(()=>{audit.view('body',.65);audit.squat(1)});await p.locator('canvas').screenshot({path:prefix+'-squat.png'});await p.evaluate(()=>audit.squat(0));
}
console.log(JSON.stringify({err,info:await p.evaluate(()=>audit.info()),neutralByteEqual:initial===await p.evaluate(()=>audit.exportMesh('skin-body'))}));await b.close()})().catch(e=>{console.error(e);process.exit(2)});
