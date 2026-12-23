const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert/strict');
(async()=>{const cli=(await import('/tmp/browser-install/node_modules/@sparticuz/chromium/build/index.js')).default;const b=await chromium.launch({executablePath:await cli.executablePath(),headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});try{
 for(const [mode,file] of [['old','Kuwahara-anterior-teste.html'],['new','Aventureira-Kuwahara-pele-corrigida.html']]){
 if(!fs.existsSync(path.resolve(__dirname,file))||(process.argv.includes('--new')&&mode==='old'))continue;
 const p=await b.newPage({viewport:{width:1400,height:900},offline:true});let errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto(pathToFileURL(path.resolve(__dirname,file)).href);await p.waitForFunction(()=>typeof window.inspectSkin==='function',{},{timeout:120000});console.log(mode,'READY');
 for(const [name,opts] of [['arm-out',{part:'arm',side:1,yaw:1.51}],['arm-left',{part:'arm',side:-1,yaw:-1.51}],['arm-back',{part:'arm',side:1,yaw:2.30}],['arm-front',{part:'arm',side:1,yaw:.35}],['foot-out',{part:'foot',side:1,yaw:1.57}],['foot-inner',{part:'foot',side:1,yaw:-.75}],['foot-left',{part:'foot',side:-1,yaw:-1.55}]]){
 const a=await p.evaluate(o=>window.inspectSkin(o),opts);assert.equal(a.blankVolume,0);fs.writeFileSync(path.join(__dirname,mode+'-'+name+'.png'),Buffer.from(a.image,'base64'));console.log(mode,name)
 }
 for(const [name,opts] of [['full',{v:'body'}],['face',{v:'face',zoom:1.35}],['blink',{v:'face',manual:{left:1,open:.6}}]]){
 const a=await p.evaluate(o=>window.bodyHDProof({hd:true,style:'paint',...o}),opts);assert.equal(a.blankVolume,0);assert.ok(a.eyeGeometry.every(e=>e.maxVertexDelta===0));if(name==='blink')assert.ok(a.oralVisible);fs.writeFileSync(path.join(__dirname,mode+'-'+name+'.png'),Buffer.from(a.image,'base64'));
 }
 assert.deepEqual(errors,[]);await p.close()
 }
 console.log('PASS')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
