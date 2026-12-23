const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{const cli=(await import('/tmp/browser-install/node_modules/@sparticuz/chromium/build/index.js')).default;const b=await chromium.launch({executablePath:await cli.executablePath(),headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});try{const p=await b.newPage({viewport:{width:1400,height:900},offline:true});let errors=[];p.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)});p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,500))});await p.goto(pathToFileURL(path.resolve(__dirname,'Aventureira-olhos-proporcionais.html')).href);await p.waitForFunction(()=>typeof window.paintAllProof==='function',{},{timeout:120000});console.log('ready')
for(const [n,o] of [['face',{style:'paint',v:'face'}],['face34',{style:'paint',v:'face',yaw:.65}],['perfil',{style:'paint',v:'face',yaw:1.57}],['blink',{style:'paint',v:'face',manual:{left:1}}],['gaze',{style:'paint',v:'face',manual:{gaze:.95}}],['surprise',{style:'paint',v:'face',expr:'SURPRISE'}],['clay',{style:'clay',v:'face'}],['clay34',{style:'clay',v:'face',yaw:.65}],['wire',{style:'wire',v:'face',expr:'SURPRISE'}]]){
 const x=await p.evaluate(o=>window.paintAllProof(o),o);fs.writeFileSync(path.join(__dirname,n+'.png'),Buffer.from(x.image,'base64'));delete x.image;console.log(n,JSON.stringify(x));assert.ok(x.bodyMesh);assert.equal(x.bodyGauss,false);assert.equal(x.splatFaceVisible,false);
}
await p.evaluate(()=>window.paintAllProof({style:'paint',v:'body',yaw:.35}));
await p.locator('#time').evaluate(el=>{el.value='500';el.dispatchEvent(new Event('input',{bubbles:true}))});
await p.waitForTimeout(800);await p.locator('canvas').screenshot({path:path.join(__dirname,'body-mov.png')});
console.log('motion UI',await p.locator('#status').innerText());assert.ok((await p.locator('#status').innerText()).includes('Repintura espacial'));
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
