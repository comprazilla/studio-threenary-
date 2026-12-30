import * as T from 'three'
const $=s=>document.querySelector(s),cv=$('canvas'),r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true}),cam=new T.OrthographicCamera(-1,1,1,-1,.01,10)
r.setPixelRatio(Math.min(devicePixelRatio,2))
let H=0,M=0,K=0,F=0,D=0,A=0,play=false,zoom=1,x=0,y=0,yaw=0,pitch=0,items=[],version=0
const cache={},clay=new T.MeshStandardMaterial({color:0xd4cec2,roughness:.94}),skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.88}),wire=new T.MeshBasicMaterial({color:0x22453e,wireframe:true})
async function load(key){
 if(cache[key])return cache[key]
 let buf=await new Response(new Blob([Uint8Array.from(atob(files[key]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let len=new DataView(buf).getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),prim=j.meshes[0].primitives[0]
 function read(n){let a=j.accessors[n],v=j.bufferViews[a.bufferView];return new T.BufferAttribute(new (a.componentType===5125?Uint32Array:Float32Array)(buf,28+len+v.byteOffset,v.byteLength/4),a.type==='VEC3'?3:1)}
 let g=new T.BufferGeometry();g.setAttribute('position',read(0));g.setAttribute('color',read(1));g.setIndex(read(2));g.computeVertexNormals()
 g.morphTargetsRelative=true;g.morphAttributes.position=prim.targets.map(t=>read(t.POSITION))
 g.morphAttributes.normal=g.morphAttributes.position.map(a=>{let h=g.clone();h.morphAttributes={};let b=h.attributes.position;for(let i=0;i<b.array.length;i++)b.array[i]+=a.array[i];h.computeVertexNormals();let n=h.attributes.normal;for(let i=0;i<n.array.length;i++)n.array[i]-=g.attributes.normal.array[i];return n})
 let scene=new T.Scene(),mesh=new T.Mesh(g,skin)
 let sun=new T.DirectionalLight(0xfff6e9,2.06);sun.position.set(-3,6,5)
 let rim=new T.DirectionalLight(0xe1efff,1.42);rim.position.set(3,2,-5)
 scene.add(mesh,sun,rim,new T.HemisphereLight(0xfffaff,0xd0c1bd,1.48))
 let box=new T.Box3().setFromBufferAttribute(g.attributes.position);mesh.position.copy(box.getCenter(new T.Vector3())).negate()
 return cache[key]={mesh,scene,buf,key,meta:j.nodes[0].extras,size:box.getSize(new T.Vector3())}
}
const groups=['part','sex','mat']
groups.forEach((g,i)=>[...$('#'+g).children].forEach((b,j)=>b.onclick=()=>{if(i===0){H=j;A=0;D=0;$('#amount').value=0}if(i===1)M=j;if(i===2)K=j;refresh(i!==2)}))
function preset(){
 ;[yaw,pitch]=(H?[[.53,.2],[0,0],[Math.PI,0],[1.57,0],[-1.57,0]]:[[.78,.59],[0,0],[1.57,0],[0,1.57],[0,-1.57],[3.14,0],[-1.57,0]])[A];x=y=0;zoom=1;draw()
}
function options(id,list,v){$(id).innerHTML=list.map(s=>'<option>'+s+'</option>').join('');$(id).selectedIndex=v}
async function refresh(reset=true){
 let ver=++version
 groups.forEach((g,i)=>[...$('#'+g).children].forEach((b,j)=>b.classList.toggle('on',[H,M,K][i]===j)))
 let next=await Promise.all((F?[F]:[1,2,3]).map(i=>load((H?'Mao':'Pe')+(M?'-MD':'-FE')+i)))
 if(ver!==version)return;items=next
 options('#angle',H?['Três quartos','Palma','Dorso','Perfil direito','Perfil esquerdo']:['Três quartos','Frente','Perfil direito','Dorso','Sola','Calcanhar','Perfil esquerdo'],A)
 options('#digit',['Todos os dedos',...items[0].meta.dedos],D)
 $('#focus').selectedIndex=F
 let sec=$('section');sec.style.gridTemplateColumns='repeat('+items.length+',1fr)';sec.innerHTML=''
 items.forEach(({key,size})=>{let i=+key.at(-1),el=document.createElement('article');el.innerHTML='<div><small>'+key.toUpperCase()+'</small><h2>'+(H?['Longilínea','Aberta','Compacta']:['Egípcio','Grego','Romano'])[i-1]+'</h2></div><button>'+(F?'Comparar 3':'0'+i+'　↗')+'</button>';el.querySelector('button').onclick=()=>{F=F?0:i;refresh()};sec.append(el)})
 if(reset)preset();else draw()
}
function draw(t=0){
 let w=cv.clientWidth,h=cv.clientHeight,n=items.length;if(!n)return
 r.setSize(w,h,false);r.setScissorTest(false);r.clear();r.setScissorTest(true)
 let span=Math.max((H?.30:.344)*h/(w/n), (H?.30:.344)*h/Math.max(h-148,100))/zoom
 Object.assign(cam,{left:-span*w/n/h/2,right:span*w/n/h/2,top:span/2,bottom:-span/2});cam.updateProjectionMatrix()
 items.forEach(({scene,mesh},i)=>{
 mesh.material=[skin,clay,wire][K];mesh.morphTargetInfluences.forEach((_,j)=>mesh.morphTargetInfluences[j]=D&&D!==j+1?0:play?.5-.5*Math.cos(t*.003-j*.45):+$('#amount').value/100)
 scene.rotation.set(pitch,-yaw,0,'XYZ');scene.position.set(x*span,y*span-.012*span,0);cam.position.z=2
 r.setViewport(i*w/n,0,w/n,h);r.setScissor(i*w/n,0,w/n,h);r.render(scene,cam)
 })
}
$('#focus').onchange=e=>{F=e.target.selectedIndex;refresh()};$('#digit').onchange=e=>{D=e.target.selectedIndex;draw()};$('#angle').onchange=e=>{A=e.target.selectedIndex;preset()};$('#reset').onclick=preset
function tick(t){if(play){draw(t);requestAnimationFrame(tick)}}
$('#play').onclick=()=>{play=!play;$('#play').textContent=play?'Parar':'Animar';if(play)tick(0);else draw()}
$('#amount').oninput=()=>{if(play)$('#play').click();draw()}
cv.oncontextmenu=e=>e.preventDefault();cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId)
cv.onpointermove=e=>{if(!cv.hasPointerCapture(e.pointerId))return;if(e.buttons===2||e.shiftKey){x+=e.movementX/cv.clientHeight;y-=e.movementY/cv.clientHeight}else{yaw-=e.movementX*.009;pitch+=e.movementY*.009}draw()}
cv.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.35,8);draw()}
$('#save').onclick=()=>items.forEach(({buf,key})=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf]));a.download=key+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
window.onresize=()=>draw()
window.show=async(h,m,k,a,f=0)=>{H=h;M=m;K=k;A=a;F=f;await refresh()}
refresh()
