import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const {partes,paletas=['kuwahara'],escala:E,unit:U,completo,soleY:SY}=JSON.parse($('#meta').textContent)
const bytes=Uint8Array.from(atob($('#pigmentos').textContent),c=>c.charCodeAt(0))
$('#pigmentos').remove()
const smooth=T.MathUtils.smoothstep

let folha=completo?2:1,modo='cor',pintura=paletas[0]||'kuwahara',acao='repouso',vista='corpo',tempo=0,giro=false,pausa=false
const humano=new T.Group(),nuvem=new T.Group(),scene=new T.Scene()
scene.add(humano,nuvem)

// Esqueleto anatômico de 17 ossos (medidas exatas da Luna 1000x1800)
const os=[],map={}
function junta(nome,pai,x,y,z){
 const b=new T.Bone()
 b.name=nome
 b.position.set(x*E,(SY-y)*E,z*E)
 if(pai)b.position.sub(map[pai].getWorldPosition(new T.Vector3()))
 ;(map[pai]||humano).add(b)
 b.idRig=os.length
 map[nome]=b;os.push(b)
}
junta('Quadril',null,0,890,-4)
junta('Tronco','Quadril',0,700,8)
junta('Peito','Tronco',0,530,8)
junta('Pescoco','Peito',0,368,-8)
junta('Cabeca','Pescoco',0,308,-8)
for(const s of [-1,1]){
 junta('Braco'+s,'Peito',134*s,404,-14)
 junta('Cotovelo'+s,'Braco'+s,204*s,680,-40)
 junta('Pulso'+s,'Cotovelo'+s,268*s,906,-8)
 junta('Coxa'+s,'Quadril',96*s,940,-6)
 junta('Joelho'+s,'Coxa'+s,102*s,1272,-2)
 junta('Pe'+s,'Joelho'+s,124*s,1648,-10)
}
humano.updateMatrixWorld(true)
const rig=new T.Skeleton(os)

function pesos(g,zona){
 const p=g.attributes.position,idx=new Uint16Array(p.count*4),val=new Float32Array(idx.length)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/E,y=SY-p.getY(i)/E,s=x<0?-1:1
  let a='Quadril',b=a,t=0
  if(zona==='cabeca'){
   a='Cabeca'
  }else if(zona==='cabelo'){
   a='Cabeca';b='Peito';t=0.14*smooth(y,400,620)
  }else if(zona==='colo'||zona==='colar'){
   if(y<336){a='Cabeca';b='Pescoco';t=smooth(y,298,336)}
   else if(y<416){a='Pescoco';b='Peito';t=smooth(y,336,416)}
   else if(y<640){a='Peito';b='Tronco';t=smooth(y,560,640)}
   else{a='Tronco';b='Quadril';t=smooth(y,680,820)}
  }else if(['braco','mao'].includes(zona)){
   if(y<520){a='Peito';b='Braco'+s;t=smooth(y,390,460)}
   else if(y<780){a='Braco'+s;b='Cotovelo'+s;t=smooth(y,640,720)}
   else{a='Cotovelo'+s;b='Pulso'+s;t=smooth(y,870,916)}
  }else if(['perna','shorts','tenis'].includes(zona)){
   if(y<1080){
    b='Coxa'+s
    t=smooth(y,860,960)*smooth(Math.abs(x)+Math.max(0,y-940),0,56)
   }else if(y<1460){a='Coxa'+s;b='Joelho'+s;t=smooth(y,1220,1320)}
   else{a='Joelho'+s;b='Pe'+s;t=smooth(y,1590,1665)}
  }else{
   a='Peito';b='Tronco';t=smooth(y,520,640)
  }
  idx[4*i]=map[a].idRig;idx[4*i+1]=map[b].idRig
  val[4*i]=1-t;val[4*i+1]=t
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(idx,4))
 g.setAttribute('skinWeight',new T.BufferAttribute(val,4))
}

const tinta=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
tinta.onBeforeCompile=sh=>{
 sh.vertexShader='varying vec3 plano;\n'+sh.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\nplano=transformedNormal;')
 sh.fragmentShader='varying vec3 plano;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  vec3 n=normalize(plano);
  if(n.z<0.) n=-n;
  float v=dot(n,normalize(vec3(-.38,.56,.74)));
  diffuseColor.rgb*=mix(vec3(.82,.77,.80),vec3(1.06,1.045,1.03),smoothstep(-.48,.58,v));
  float rim=pow(1.-clamp(n.z,0.,1.),2.4);
  diffuseColor.rgb+=vec3(.028,.046,.064)*rim;
 `)
}
const clay=new T.MeshStandardMaterial({side:T.DoubleSide,color:0xc8baa8,roughness:.76,metalness:.02})
const sol=new T.DirectionalLight(0xfff4e4,2.15)
sol.position.set(-2.6,3.8,3.2)
const fill=new T.DirectionalLight(0x9ec0e8,0.85)
fill.position.set(2.8,1.5,-2.2)
scene.add(sol,fill,new T.HemisphereLight(0xdde8f8,0x3c4554,1.15))

const pixels={value:1}
const spray=new T.ShaderMaterial({uniforms:{pixels},vertexColors:true,
 vertexShader:`
 #include <common>
 #include <morphtarget_pars_vertex>
 #include <skinning_pars_vertex>
 attribute float diameter;
 uniform float pixels;
 varying vec3 ink;
 void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  ink=color;
  gl_PointSize=max(1.,diameter*pixels+.58);
 }`,fragmentShader:`
 varying vec3 ink;
 void main(){
  vec2 d=gl_PointCoord-.5;
  if(dot(d,d)>.25)discard;
  gl_FragColor=vec4(ink,1.);
  #include <colorspace_fragment>
 }`})

const entries=[]
function ler(buffer){
 const dv=new DataView(buffer)
 let j=0
 const lin=Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
 for(const {nome,n,w,indices,poses} of partes){
  const zona=nome.split('.')[0],g=new T.BufferGeometry()
  const p=new Float32Array(n*3),c=new Float32Array(n*3),d=new Float32Array(n)
  for(let i=0;i<n;i++,j+=10){
   for(let k=0;k<3;k++){p[i*3+k]=dv.getInt16(j+2*k,true)*U/16;c[i*3+k]=lin[dv.getUint8(j+6+k)]}
   d[i]=dv.getUint8(j+9)*U/100
  }
  const idx=new Uint32Array(indices)
  if(!w)for(let i=0;i<indices;i++,j+=4)idx[i]=dv.getUint32(j,true)
  else for(let k=0,l=0;k<n-w;k++)if(k%w!==w-1){
   idx[l++]=k;idx[l++]=k+w;idx[l++]=k+1
   idx[l++]=k+1;idx[l++]=k+w;idx[l++]=k+w+1
  }
  g.setIndex(new T.BufferAttribute(idx,1))
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3))
  g.computeVertexNormals()
  g.morphTargetsRelative=true
  for(const key of poses){
   const shift=new Float32Array(3*n)
   for(let i=0;i<shift.length;i++,j+=2)shift[i]=dv.getInt16(j,true)*E/64
   const attr=new T.BufferAttribute(shift,3)
   attr.name=key
   ;(g.morphAttributes.position??=[]).push(attr)
  }
  pesos(g,zona)
  const m=new T.SkinnedMesh(g,tinta)
  m.bind(rig,new T.Matrix4());m.name=nome.replaceAll('.','_');m.frustumCulled=false
  humano.add(m)
  const cloud=new T.BufferGeometry()
  for(const key of ['position','color','skinIndex','skinWeight'])cloud.setAttribute(key,g.attributes[key])
  cloud.setAttribute('diameter',new T.BufferAttribute(d,1))
  cloud.morphAttributes=g.morphAttributes;cloud.morphTargetsRelative=true
  const pontos=new T.Points(cloud,spray)
  Object.assign(pontos,{isSkinnedMesh:true,skeleton:rig,bindMatrix:m.bindMatrix,bindMatrixInverse:m.bindMatrixInverse,frustumCulled:false,morphTargetInfluences:m.morphTargetInfluences})
  nuvem.add(pontos)
  const palMap={[paletas[0]]:new Float32Array(c)}
  entries.push({m,pontos,zona,poses,n,palMap})
 }
 for(let pi=1;pi<paletas.length;pi++){
  const pName=paletas[pi]
  for(const e of entries){
   const arr=new Float32Array(e.n*3)
   for(let i=0;i<arr.length;i++,j++)arr[i]=lin[dv.getUint8(j)]
   e.palMap[pName]=arr
  }
 }
 if(j!==dv.byteLength)throw Error('Cursor não coincide com o fim do lote: '+j+' != '+dv.byteLength)
}

function aplicarPintura(nome){
 pintura=nome
 for(const e of entries){
  const src=e.palMap[nome]
  if(!src)continue
  const attr=e.m.geometry.attributes.color
  attr.array.set(src)
  attr.needsUpdate=true
 }
}

function visible(z){
 if(folha===1)return z!=='cabelo'
 return true
}

function animate(){
 const wave=tempo*Math.PI*1.5,walk=acao==='andar'?1:0,arms=acao==='bracos'?1:0
 const f={
  piscar:Math.exp(-(((tempo%3.8-1.15)/.082)**2)),
  falar:acao==='falar'?.14+.86*Math.sin(tempo*6.4)**2:0,
  fechar:arms*(.5-.5*Math.cos(tempo*3.0)),
 }
 map.Quadril.position.y=(SY-890)*E-walk*.028*Math.sin(wave)**2
 map.Quadril.rotation.y=.065*Math.sin(wave)*walk
 map.Peito.rotation.y=-.110*Math.sin(wave)*walk
 map.Cabeca.rotation.y=(acao==='falar'?.12*Math.sin(tempo*1.85):0)+.040*Math.sin(wave)*walk
 map.Cabeca.rotation.x=acao==='falar'?.035*Math.sin(tempo*3.7):0
 for(const s of [-1,1]){
  const a=s*Math.sin(wave)
  const armDrop=walk*-.16*s
  const armLift=arms*s*(.48-.44*Math.cos(tempo*2.1))
  map['Braco'+s].rotation.set(walk*.32*a,0,armDrop+armLift)
  map['Cotovelo'+s].rotation.x=-.20*walk-.52*arms
  map['Coxa'+s].rotation.x=-.32*walk*a
  map['Joelho'+s].rotation.x=walk*(.08+.58*Math.max(0,-s*Math.cos(wave))**2)
  map['Pe'+s].rotation.x=-(map['Coxa'+s].rotation.x+map['Joelho'+s].rotation.x)*.82
 }
 for(const {m,poses} of entries)for(let i=0;i<poses.length;i++)m.morphTargetInfluences[i]=f[poses[i]]??0
}

const css=`
*{box-sizing:border-box}
body{margin:0;font:13px/1.35 system-ui,-apple-system,sans-serif;color:#dbe4ee;background:#111822;overflow:hidden}
#stage{position:absolute;inset:0 0 0 236px;background:radial-gradient(ellipse at 52% 38%,#2a394b,#19232f 72%,#111822)}
canvas{display:block;cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}
aside{position:absolute;inset:0 auto 0 0;width:236px;padding:22px 17px;background:#101721;overflow:auto;border-right:1px solid #ffffff14}
header{font:700 10px ui-monospace,monospace;letter-spacing:1.8px;color:#eab654}
h1{font-size:21px;font-weight:700;margin:6px 0 18px;letter-spacing:-.5px;color:#f3f7fb}
h2{font-size:10px;font-weight:700;text-transform:uppercase;color:#7e92a8;letter-spacing:1.1px;margin:18px 0 7px}
section{display:flex;gap:5px;flex-wrap:wrap}
button{flex:1 0 auto;font:500 12px system-ui,sans-serif;padding:8px 8px;cursor:pointer;border:1px solid #ffffff1a;color:#cfdbe8;border-radius:7px;background:#182230;transition:background .15s,border-color .15s}
button:hover{background:#223044;border-color:#ffffff30}
button.on{background:#a57622;border-color:#eab654;color:#fff}
#folhas button.on{background:#b78328;border-color:#f5c96e;color:#fff}
#info{font:11px ui-monospace,monospace;color:#8ba0b7;margin:18px 0 9px}
#tools{margin-top:16px}
@media(max-width:720px){
 aside{inset:auto 0 0;width:100%;height:190px;padding:8px;display:flex;gap:4px;align-content:flex-start;flex-wrap:wrap;border-right:0;border-top:1px solid #ffffff14}
 section{flex:1 1 auto}section#folhas{flex-grow:2}section#tools{margin:0}button{padding:6px;font-size:11px}header,h1,h2,#info{display:none}
 #stage{inset:0 0 190px}
}
`

async function start(){
 const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 ler(buffer)
 document.body.innerHTML=`<style>${css}</style><div id="stage"></div><aside>
  <header>ESTUDO 3D / CAPTURA PICTÓRICA</header><h1>Luna</h1>
  <section id="folhas"></section>
  <h2>Captura Pictórica (Comparar)</h2><section id="pinturas"></section>
  <h2>Superfície</h2><section id="materiais"></section>
  <h2>Câmera</h2><section id="vistas"></section>
  <h2>Movimento</h2><section id="acoes"></section>
  <section id="tools"><button id="giro">Girar 360°</button><button id="play">Pausar</button></section>
  <div id="info"></div><section><button id="save">Baixar GLB</button></section>
 </aside>`

 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const host=$('#stage'),cam=new T.OrthographicCamera(-1,1,1,-1,.01,12)
 host.append(renderer.domElement)
 const orbit=new OrbitControls(cam,renderer.domElement)
 orbit.minZoom=.32;orbit.maxZoom=12

 const targets={
  corpo:[0,.86,0,1.90],
  perfil:[0,.86,0,1.90],
  costas:[0,.86,0,1.90],
  rosto:[0,1.52,.015,.38],
  mao:[-.31,.82,-.01,.28],
  pe:[0,.095,.02,.40],
  topo:[0,1.52,-.02,.52],
 }
 function resize(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight)
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75))
  renderer.setSize(w,h)
  const height=targets[vista][3]*Math.max(1,(vista==='corpo'||vista==='costas'||vista==='perfil'?.44:.84)*h/w)
  cam.top=height/2;cam.bottom=-cam.top;cam.right=cam.top*w/h;cam.left=-cam.right;cam.updateProjectionMatrix()
 }
 function camera(yaw){
  resize()
  const [x,y,z]=targets[vista]
  cam.zoom=1;cam.updateProjectionMatrix()
  orbit.target.set(x,y,z)
  const defaultYaw={perfil:-Math.PI/2,costas:Math.PI,pe:.38,mao:-.35}[vista]||0
  cam.position.copy(orbit.target).add(
   new T.Vector3(0,vista==='topo'?3:vista==='pe'?.85:0,vista==='topo'?.001:3)
    .applyAxisAngle(T.Object3D.DEFAULT_UP,yaw??defaultYaw)
  )
  orbit.update()
 }
 function draw(){
  animate()
  pixels.value=renderer.domElement.height*cam.zoom/(cam.top-cam.bottom)
  renderer.render(scene,cam)
 }
 function update(){
  let total=0
  for(const {m,pontos,zona,n} of entries){
   const show=visible(zona)
   if(show)total+=n
   m.visible=show&&modo!=='nuvem';pontos.visible=show&&!m.visible
   m.material=modo==='argila'?clay:tinta
  }
  $('#info').textContent=total.toLocaleString('pt-BR')+' pigmentos 3D ativos'
  for(const b of all('button[data-id]'))b.classList.toggle('on',b.dataset.id===String(({folhas:folha,pinturas:pintura,materiais:modo,vistas:vista,acoes:acao})[b.parentNode.id]))
  $('#play').textContent=pausa?'Reproduzir':'Pausar'
  $('#giro').classList.toggle('on',giro)
  draw()
 }
 function buttons(id,items,change){
  for(const [key,label] of Object.entries(items)){
   const b=document.createElement('button');b.dataset.id=key;b.textContent=label
   b.onclick=()=>{change(key);update()};$('#'+id).append(b)
  }
 }
 buttons('folhas',{1:'01 · Base Careca',2:'02 · Final com Cabelo'},v=>{folha=Number(v)})
 buttons('pinturas',{
  kuwahara:'1 · Kuwahara Óleo',
  fortiche:'2 · Fortiche Guache',
  gotas:'3 · Gotas 3D (RBF)',
  procedural:'4 · Procedural Manual',
 },v=>{aplicarPintura(v)})
 buttons('materiais',{cor:'Cor',nuvem:'Pigmentos',argila:'Argila'},v=>modo=v)
 buttons('vistas',{corpo:'Frente',perfil:'Perfil',costas:'Costas',rosto:'Rosto',mao:'Mão',pe:'Tênis',topo:'Topo'},v=>{vista=v;giro=false;camera()})
 buttons('acoes',{repouso:'Repouso',andar:'Andar',falar:'Falar',bracos:'Braços e dedos'},v=>{acao=v;tempo=0;pausa=false})
 $('#play').onclick=()=>{pausa=!pausa;update()}
 $('#giro').onclick=()=>{giro=!giro;update()}
 $('#save').onclick=async()=>{
  const button=$('#save');button.disabled=true;button.textContent='Exportando…'
  const prev=modo;modo='cor';update()
  try{
   const bin=await new GLTFExporter().parseAsync(humano,{binary:true,onlyVisible:true})
   const link=document.createElement('a')
   link.download='Luna3D-0'+folha+'.glb'
   link.href=URL.createObjectURL(new Blob([bin],{type:'model/gltf-binary'}));link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }finally{modo=prev;update();button.disabled=false;button.textContent='Baixar GLB'}
 }
 orbit.addEventListener('change',()=>{if(pausa)draw()})
 orbit.addEventListener('start',()=>{giro=false;$('#giro').classList.remove('on')})
 window.onresize=()=>{resize();draw()}
 camera();update()

 let last=performance.now()
 function frame(now){
  const dt=Math.min(.08,(now-last)/1000);last=now
  if(!pausa)tempo+=dt
  if(giro){cam.position.sub(orbit.target).applyAxisAngle(T.Object3D.DEFAULT_UP,.62*dt).add(orbit.target);orbit.update()}
  if(!pausa||giro)draw()
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
 document.body.dataset.ready='1'
}
start().catch(e=>{console.error(e);document.body.textContent=e.message})
