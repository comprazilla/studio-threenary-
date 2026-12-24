// Export actual deformed geometry of a trusted viewer without changing its
// original HTML. Browser instrumentation adds one read-only accessor.
const fs=require('fs'), path=require('path');
const {chromium}=require('playwright'), ch=require('../sora-cranio/node_modules/@sparticuz/chromium');
(async()=>{
 const source=path.resolve(process.argv[2]), out=path.resolve(process.argv[3]);fs.mkdirSync(out,{recursive:true});
 const original=fs.readFileSync(source,'utf8');
 const needle='window.ready=!0;requestAnimationFrame(Bh);';
 if(!original.includes(needle))throw Error('Viewer adapter missing');
 const instrumented=original.replace(needle,`window.audit.exportMesh=(name)=>{let a=Ti.find(t=>t.name===name);if(!a)throw Error(name);a.m.updateWorldMatrix(!0,!1);let p=a.g.attributes.position,ind=a.g.index.array,mat=a.m.matrixWorld.elements;let data=new ArrayBuffer(4+ind.length*12),dv=new DataView(data);dv.setUint32(0,ind.length/3,true);for(let i=0;i<ind.length;i++){let k=ind[i],x=p.getX(k),y=p.getY(k),z=p.getZ(k);dv.setFloat32(4+i*12,(mat[0]*x+mat[4]*y+mat[8]*z+mat[12])*1000,true);dv.setFloat32(8+i*12,(mat[1]*x+mat[5]*y+mat[9]*z+mat[13])*1000,true);dv.setFloat32(12+i*12,(mat[2]*x+mat[6]*y+mat[10]*z+mat[14])*1000,true)};let bytes=new Uint8Array(data),strings=[];for(let i=0;i<bytes.length;i+=0x8000)strings.push(String.fromCharCode(...bytes.subarray(i,i+0x8000)));return btoa(strings.join(''))};`+needle);
 const html=path.join(out,'audit-instrumented.html');fs.writeFileSync(html,instrumented);
 let b=await chromium.launch({headless:true,executablePath:await (ch.default||ch).executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:800}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('file://'+html,{waitUntil:'load',timeout:120000});await p.waitForFunction(()=>window.ready,{timeout:120000});
 const cases=[['neutral',0,0,0],['raise25',.25,0,0],['raise50',.5,0,0],['raise75',.75,0,0],['raise100',1,0,0],['crouch125',0,.125,0],['crouch25',0,.25,0],['crouch375',0,.375,0],['crouch50',0,.5,0],['crouch625',0,.625,0],['crouch75',0,.75,0],['crouch875',0,.875,0],['crouch100',0,1,0],['walk1',0,0,1],['walk2',0,0,2],['walk3',0,0,3]];
 for(const [label,raise,crouch,walk] of cases){if(process.env.POSES&&!process.env.POSES.split(',').includes(label))continue;
 await p.evaluate(([r,c,w])=>{audit.layer('vestida');audit.paintMode('clay');audit.set('raise',r);audit.set('crouch',c);audit.set('walk',w)},[raise,crouch,walk]);
 for(const name of ['skin','top','shorts']){
  const encoded=await p.evaluate(name=>audit.exportMesh(name),name);fs.writeFileSync(path.join(out,label+'-'+name+'.bin'),Buffer.from(encoded,'base64'));
 }
 console.log(label);
 }
 if(errors.length)throw Error(JSON.stringify(errors));
 }finally{await b.close();fs.rmSync(html,{force:true})}
})().catch(e=>{console.error(e);process.exit(1)})
