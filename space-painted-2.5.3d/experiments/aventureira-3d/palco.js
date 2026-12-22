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

// Esqueleto anatômico de 17 ossos (medidas exatas de marcos.json em pixels da folha 1080x1920)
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
junta('Quadril',null,0,940,-10)
junta('Tronco','Quadril',0,800,2)
junta('Peito','Tronco',0,660,0)
junta('Pescoco','Peito',0,545,-10)
junta('Cabeca','Pescoco',0,480,-8)
for(const s of [-1,1]){
 junta('Braco'+s,'Peito',128*s,590,-10)
 junta('Cotovelo'+s,'Braco'+s,194*s,785,-36)
 junta('Pulso'+s,'Cotovelo'+s,262*s,956,-18)
 junta('Coxa'+s,'Quadril',78*s,1020,-6)
 junta('Joelho'+s,'Coxa'+s,78*s,1308,-14)
 junta('Pe'+s,'Joelho'+s,86*s,1595,-38)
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
   a='Cabeca';b='Peito';t=0.22*smooth(y,525,655)
  }else if(zona==='colo'){
   if(y<515){a='Cabeca';b='Pescoco';t=smooth(y,470,515)}
   else{a='Pescoco';b='Peito';t=smooth(y,515,585)}
  }else if(['ombro','braco','faixas','mao'].includes(zona)){
   if(y<690){a='Peito';b='Braco'+s;t=smooth(y,558,632)}
   else if(y<865){a='Braco'+s;b='Cotovelo'+s;t=smooth(y,750,822)}
   else{a='Cotovelo'+s;b='Pulso'+s;t=smooth(y,922,974)}
  }else if(['perna','coxaBase','shorts','saia','pe'].includes(zona)){
   if(y<1165){
    b='Coxa'+s
    t=smooth(y,935,1055)*smooth(Math.abs(x)+Math.max(0,y-1020),0,56)
   }else if(y<1455){a='Coxa'+s;b='Joelho'+s;t=smooth(y,1260,1350)}
   else{a='Joelho'+s;b='Pe'+s;t=smooth(y,1560,1625)}
  }else if(zona==='cinto'){
   a='Quadril';b='Tronco';t=1-smooth(y,795,920)
  }else if(y>740){
   b='Tronco';t=1-smooth(y,740,885)
  }else{
   a='Tronco';b='Peito';t=1-smooth(y,600,740)
  }
  idx[4*i]=map[a].idRig;idx[4*i+1]=map[b].idRig
  val[4*i]=1-t;val[4*i+1]=t
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(idx,4))
 g.setAttribute('skinWeight',new T.BufferAttribute(val,4))
}

// Material de pintura 3D com iluminação escultórica Pixar (quente na luz, suave na sombra + rim de estúdio)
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
 // Descompacta os canais RGB adicionais dos demais modos de captura pictórica (3B/vértice)
 for(let pi=1;pi<paletas.length;pi++){
  const pName=paletas[pi]
  for(const e of entries){
   const arr=new Float32Array(e.n*3)
   for(let i=0;i<arr.length;i++,j++)arr[i]=lin[dv.getUint8(j)]
   e.palMap[pName]=arr
  }
 }
 if(j!==dv.byteLength)throw Error('Cursor não coincide com o fim do lote')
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
 if(folha===1)return !['tunica','shorts','saia','cinto','faixas','cabelo'].includes(z)
 return !['tronco','coxaBase'].includes(z)
}

function animate(){
 const wave=tempo*Math.PI*1.5,walk=acao==='andar'?1:0,arms=acao==='bracos'?1:0
 const f={
  piscar:Math.exp(-(((tempo%3.8-1.15)/.082)**2)),
  vestir:folha-1,
  falar:acao==='falar'?.14+.86*Math.sin(tempo*6.4)**2:0,
  fechar:arms*(.5-.5*Math.cos(tempo*3.0)),
 }
 map.Quadril.position.y=(SY-940)*E-walk*.030*Math.sin(wave)**2
 map.Quadril.rotation.y=.065*Math.sin(wave)*walk
 map.Peito.rotation.y=-.115*Math.sin(wave)*walk
 map.Cabeca.rotation.y=(acao==='falar'?.12*Math.sin(tempo*1.85):0)+.040*Math.sin(wave)*walk
 map.Cabeca.rotation.x=acao==='falar'?.035*Math.sin(tempo*3.7):0
 for(const s of [-1,1]){
  const a=s*Math.sin(wave)
  // Aventureira está em A-pose: abaixa levemente os braços no andar e levanta/abre no modo braços
  const armDrop=walk*-.16*s
  const armLift=arms*s*(.48-.44*Math.cos(tempo*2.1))
  map['Braco'+s].rotation.set(walk*.34*a,0,armDrop+armLift)
  map['Cotovelo'+s].rotation.x=-.20*walk-.54*arms
  map['Coxa'+s].rotation.x=-.32*walk*a
  map['Joelho'+s].rotation.x=walk*(.08+.60*Math.max(0,-s*Math.cos(wave))**2)
  map['Pe'+s].rotation.x=-(map['Coxa'+s].rotation.x+map['Joelho'+s].rotation.x)*.82
 }
 for(const {m,poses} of entries)for(let i=0;i<poses.length;i++)m.morphTargetInfluences[i]=f[poses[i]]
}

function clips(){
 const current=acao,clock=tempo
 const result=[]
 for(const [key,duration] of [['andar',8/3],['falar',3.8],['bracos',2*Math.PI/2.1]]){
  const times=Array.from({length:91},(_,i)=>duration*i/90)
  const moves=entries.filter(e=>e.m.visible&&e.poses.length)
  const rotations=os.map(()=>[]),values=moves.map(()=>[]),hip=[]
  acao=key
  for(tempo of times){
   animate()
   os.forEach((b,i)=>rotations[i].push(...b.quaternion.toArray()))
   hip.push(...map.Quadril.position.toArray())
   moves.forEach(({m},i)=>values[i].push(...m.morphTargetInfluences))
  }
  const tracks=os.map((b,i)=>new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,rotations[i]))
  tracks.push(new T.VectorKeyframeTrack('Quadril.position',times,hip))
  moves.forEach(({m},i)=>tracks.push(new T.NumberKeyframeTrack(m.name+'.morphTargetInfluences',times,values[i])))
  result.push(new T.AnimationClip(key,duration,tracks))
 }
 acao=current;tempo=clock;animate()
 return result
}

const css=`
*{box-sizing:border-box}
body{margin:0;font:13px/1.35 system-ui,-apple-system,sans-serif;color:#dbe4ee;background:#111822;overflow:hidden}
#stage{position:absolute;inset:0 0 0 236px;background:radial-gradient(ellipse at 52% 38%,#253345,#18212d 72%,#111822)}
canvas{display:block;cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}
aside{position:absolute;inset:0 auto 0 0;width:236px;padding:22px 17px;background:#101721;overflow:auto;border-right:1px solid #ffffff14}
header{font:700 10px ui-monospace,monospace;letter-spacing:1.8px;color:#52b8ac}
h1{font-size:21px;font-weight:700;margin:6px 0 18px;letter-spacing:-.5px;color:#f3f7fb}
h2{font-size:10px;font-weight:700;text-transform:uppercase;color:#7e92a8;letter-spacing:1.1px;margin:18px 0 7px}
section{display:flex;gap:5px;flex-wrap:wrap}
button{flex:1 0 auto;font:500 12px system-ui,sans-serif;padding:8px 8px;cursor:pointer;border:1px solid #ffffff1a;color:#cfdbe8;border-radius:7px;background:#182230;transition:background .15s,border-color .15s}
button:hover{background:#223044;border-color:#ffffff30}
button.on{background:#2c7e74;border-color:#52b8ac;color:#fff}
#folhas button.on{background:#348d82;border-color:#6ed0c4;color:#fff}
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
  <header>ESTUDO 3D / CAPTURA PICTÓRICA</header><h1>Aventureira</h1>
  <section id="folhas"></section>
  <h2>Captura Pictórica (Comparar)</h2><section id="pinturas"></section>
  <h2>Superfície</h2><section id="materiais"></section>
  <h2>Câmera</h2><section id="vistas"></section>
  <h2>Movimento</h2><section id="acoes"></section>
  <section id="tools"><button id="giro">Girar 360°</button><button id="play">Pausar</button></section>
  <div id="info"></div><section><button id="save">Baixar GLB</button></section>
 </aside>`

 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const gl=renderer.getContext()
 const dbg=gl.getExtension('WEBGL_debug_renderer_info')
 const gpuName=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)):''
 const isSoftwareGl=/swiftshader|llvmpipe|software|mesa offscreen/i.test(gpuName)

 const host=$('#stage'),cam=new T.OrthographicCamera(-1,1,1,-1,.01,12)
 host.append(renderer.domElement)
 const orbit=new OrbitControls(cam,renderer.domElement)
 orbit.minZoom=.32;orbit.maxZoom=12

 const targets={
  corpo:[0,.845,0,1.94],
  perfil:[0,.845,0,1.94],
  costas:[0,.845,0,1.94],
  rosto:[0,1.522,.015,.36],
  mao:[-.315,.81,-.015,.28],
  pe:[0,.082,.012,.38],
  topo:[0,.845,0,.86],
 }
 function resize(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight)
  const cap=isSoftwareGl?1:Math.min(devicePixelRatio||1,1.75,1920/Math.max(w,h))
  renderer.setPixelRatio(cap)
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
 buttons('folhas',completo?{1:'01 · Base Careca',2:'02 · Final com Cabelo'}:{1:'01 · Base Careca'},v=>{folha=Number(v)})
 buttons('pinturas',{
  kuwahara:'1 · Kuwahara Óleo',
  fortiche:'2 · Fortiche Guache',
  gotas:'3 · Gotas 3D (RBF)',
  procedural:'4 · Procedural Manual',
 },v=>{aplicarPintura(v)})
 buttons('materiais',{cor:'Cor',nuvem:'Pigmentos',argila:'Argila'},v=>modo=v)
 buttons('vistas',{corpo:'Frente',perfil:'Perfil',costas:'Costas',rosto:'Rosto',mao:'Mão',pe:'Pés',topo:'Topo'},v=>{vista=v;giro=false;camera()})
 buttons('acoes',{repouso:'Repouso',andar:'Andar',falar:'Falar',bracos:'Braços e dedos'},v=>{acao=v;tempo=0;pausa=false})
 $('#play').onclick=()=>{pausa=!pausa;update()}
 $('#giro').onclick=()=>{giro=!giro;update()}
 $('#save').onclick=async()=>{
  const button=$('#save');button.disabled=true;button.textContent='Exportando…'
  const prev=modo;modo='cor';update()
  try{
   const animations=clips()
   const bin=await new GLTFExporter().parseAsync(humano,{binary:true,onlyVisible:true,animations})
   const link=document.createElement('a')
   link.download='Aventureira3D-0'+folha+'.glb'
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
  if(isSoftwareGl)setTimeout(()=>requestAnimationFrame(frame),32)
  else requestAnimationFrame(frame)
 }
 if(location.hash==='#qa'){
  window.estudo=(f=2,v='corpo',a='repouso',t=0,mat='cor',yaw)=>{
   folha=f;vista=v;acao=a;tempo=t;modo=mat;camera(yaw);update()
   return [renderer.info.render.triangles,renderer.info.render.points]
  }
 }else requestAnimationFrame(frame)
 document.body.dataset.ready='1'
}
start().catch(e=>{console.error(e);document.body.textContent=e.message})
