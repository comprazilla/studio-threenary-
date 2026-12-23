const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{const cli=(await import('/tmp/browser-install/node_modules/@sparticuz/chromium/build/index.js')).default;
const b=await chromium.launch({executablePath:await cli.executablePath(),headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{const p=await b.newPage({viewport:{width:1400,height:900},offline:true});p.on('pageerror',e=>console.log('ERROR',e.message));await p.goto(pathToFileURL(path.resolve(__dirname,'../gaussian-rbf-sem-linhas/Aventureira-RBF-sem-linhas.html')).href);await p.waitForFunction(()=>typeof window.bodyHDProof==='function',{},{timeout:120000});console.log('READY')
for(const [name,yaw,zoom] of [['back',Math.PI,1.13],['front',0,1.13],['34',.65,1.25]]) {
 const a=await p.evaluate(async([yaw,zoom])=>{for(const id of ['shirtCheck','shortCheck']){let el=document.getElementById(id);el.checked=false;el.dispatchEvent(new Event('change'));}return await window.bodyHDProof({hd:true,style:'paint',v:'body',yaw,zoom})},[yaw,zoom]);fs.writeFileSync(path.join(__dirname,'before-'+name+'.png'),Buffer.from(a.image,'base64'));
}
 for(const [name,o] of [['shirtfront',{v:'body',zoom:2.0}],['neckprofile',{v:'face',yaw:1.48,zoom:1.5}]]){
 const a=await p.evaluate(async o=>{for(const id of ['shirtCheck','shortCheck']){let el=document.getElementById(id);el.checked=true;el.dispatchEvent(new Event('change'));}return await window.bodyHDProof({hd:true,style:'paint',...o})},o);fs.writeFileSync(path.join(__dirname,'before-'+name+'.png'),Buffer.from(a.image,'base64'));
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
