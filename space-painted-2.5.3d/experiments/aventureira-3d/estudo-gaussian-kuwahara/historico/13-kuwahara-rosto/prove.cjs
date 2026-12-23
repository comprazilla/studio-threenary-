const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{const cli=(await import('/tmp/browser-install/node_modules/@sparticuz/chromium/build/index.js')).default;const b=await chromium.launch({executablePath:await cli.executablePath(),headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});try{
 for(const [mode,file] of [['old','../gaussian-kuwahara-pele-corrigida/Aventureira-Kuwahara-pele-corrigida.html'],['new','Aventureira-Kuwahara-rosto-corrigido.html']]){
 if(process.argv.includes('--new')&&mode==='old')continue;
 const p=await b.newPage({viewport:{width:1400,height:900},offline:true});let errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto(pathToFileURL(path.resolve(__dirname,file)).href);await p.waitForFunction(()=>typeof window.bodyHDProof==='function',{},{timeout:120000});console.log(mode,'READY');
 for(const [name,o] of [['front',{v:'face',zoom:1.65}],['34',{v:'face',yaw:.63,zoom:1.38}],['profile',{v:'face',yaw:1.49,zoom:1.32}],['other34',{v:'face',yaw:-.63,zoom:1.38}],['back',{v:'face',yaw:Math.PI,zoom:1.32}],['body',{v:'body'}],['blink',{v:'face',manual:{left:1,open:.6}}],['clay',{v:'face',style:'clay'}]]){
 const a=await p.evaluate(o=>window.bodyHDProof({hd:true,style:'paint',...o}),o);assert.equal(a.blankVolume,0);assert.ok(a.eyeGeometry.every(e=>e.maxVertexDelta===0));if(name==='blink')assert.ok(a.oralVisible);fs.writeFileSync(path.join(__dirname,mode+'-'+name+'.png'),Buffer.from(a.image,'base64'));console.log(mode,name)
 }
 assert.deepEqual(errors,[]);await p.close()
 }
 console.log('PASS')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
