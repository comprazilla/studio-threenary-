import refined from './dna/Ametista.json'
import medidas from './medidas.json'
import {load,cache} from './partes/conjunto.js'
let request=0
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {create,defaults,perfil,groups,sanitize} from './body.js'
const $=s=>document.getElementById(s),cv=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setPixelRatio(Math.min(devicePixelRatio,1.75))
const initial=document.title.includes('OrFenn')?'OrFenn':document.title.includes('Ateliê')||location.hash==='#brasa'?'Brasa':undefined
const standalone=document.title.includes('Ametista modular')
let dna=sanitize(standalone?refined:initial?{origem:initial,altura:174}:defaults()),pose={},model=create(dna),{mesh,map}=model
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,18)
scene.add(mesh)
let sun=new T.DirectionalLight(0xfff5e8,2.18);sun.position.set(-3,6,4)
let rim=new T.DirectionalLight(0xffefdb,1.85);rim.position.set(3,3,-5)
scene.add(sun,rim,new T.HemisphereLight(0xf9f8fe,0xe3d5c9,1.52))
let lines=new T.SkeletonHelper(mesh);lines.material.depthTest=false;lines.renderOrder=3;lines.visible=false;lines.setColors(new T.Color('#ff5900'),new T.Color('#763300'));scene.add(lines)
let joints=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(model.bones.length*3),3)),new T.PointsMaterial({color:0xe55217,size:4,sizeAttenuation:false,depthTest:false}));joints.visible=false;joints.renderOrder=4;scene.add(joints)
let fixed=false,view=0,yaw=0,pitch=0,zoom=1,dx=0,dy=0,mode=0,playing=false,raf=0
function frame(){
 const mm=model.roupa?.cloth.mesh?.userData.movimentoMM
 if(mm)$('motion').textContent='Deslocamento · busto '+mm.busto.toFixed(1)+' mm · barra '+mm.barra.toFixed(1)+' mm'
 let w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return
 const height=dna.altura/100
 let target=new T.Vector3(0,height*.5,0),span=height,pad=116
 if(view<=3){
  let ceiling=height,extent=0
  for(let side of ['L_','R_'])for(let tip of ['Index3','Middle3','Pinky3','Thumb3']){
   let p=map[side+tip].getWorldPosition(new T.Vector3())
   ceiling=Math.max(ceiling,p.y+.032*height)
   extent=Math.max(extent,Math.abs(p.x)+.044*height)
  }
  target.y=ceiling/2
  span=Math.max(ceiling*(model.roupa?1.13:model.parts?1.09:1),2*extent*(h-116)/w)
 }
 if(view>3){
  map[['UpperChest','Chest','L_Hand','L_Ball','Chest','Chest','Chest','Head'][view-4]].getWorldPosition(target)
  if(view===7)target.y+=height*.008; if(view===11)target.y+=height*.025; if(view===6){let v=map.L_Middle2.getWorldPosition(new T.Vector3());target.lerp(v,.66)}
  span=height*[.48,.48,.191,.284,.385,.385,.385,.225][view-4]
 }
 if(view<4&&pose.salto!=null){target.y=height*.58;span=height*1.32}
 if(fixed&&view<4){target.y=1.18;span=2.42}
 let lens=span*Math.max(h/Math.max(100,h-pad),h/w*(view<4?.48:1))/zoom
 const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 let right=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),up=dir.clone().cross(right)
 target.addScaledVector(right,dx*lens).addScaledVector(up,dy*lens)
 camera.position.copy(target).addScaledVector(dir,6);camera.up.copy(up);camera.lookAt(target)
 Object.assign(camera,{left:-lens*w/h/2,right:lens*w/h/2,top:lens/2,bottom:-lens/2});camera.updateProjectionMatrix()
 if(lines.visible){
  let a=joints.geometry.attributes.position
  model.bones.forEach((b,i)=>a.setXYZ(i,...b.getWorldPosition(new T.Vector3())))
  a.needsUpdate=true;joints.frustumCulled=false
 }
 r.render(scene,camera)
}
function resize(){r.setSize(cv.clientWidth,cv.clientHeight,false);frame()}
function setView(i){$('camera').selectedIndex=view=i;dx=dy=0;zoom=1;yaw=[0,.68,Math.PI/2,Math.PI,0,Math.PI,0,.85,0,Math.PI/2,.77,.22][i];pitch=i===4?1.53:i===7?.51:0;frame()}
function select(id,i){[...$(id).children].forEach((b,k)=>b.classList.toggle('on',i===k))}
function surface(i){
 mode=i;if(model.roupa){model.roupa.surface(i);select('surface',i);$('bones').classList.toggle('on',lines.visible);frame();return}let m=mesh.material;m.vertexColors=!!model.parts&&!i;model.parts?.root.traverse(o=>{if(o.material){o.material.wireframe=i===2;o.material.map=o.userData.map??=o.material.map;if(i)o.material.map=null;o.material.needsUpdate=true}});m.map=i?null:model.garment;m.wireframe=i===2;m.color.set([0xffffff,0xcec9be,0x22483e][i]);m.needsUpdate=true
 ;[...$('surface').children].slice(0,3).forEach((b,k)=>b.classList.toggle('on',i===k));frame()
}
function skeleton(on){lines.visible=joints.visible=on;$('bones').classList.toggle('on',on);frame()}
const poseGroups=[
 ['Postura e membros',['abrir','Elevar de lado',-12,154],['frente','Braços à frente',-25,110],['cotovelo','Cotovelos',0,116],['torcao','Girar antebraços',-71,71],['pulso','Flexionar punhos',-42,42],['giro','Girar cintura',-54,54],['flexao','Inclinar cintura',-22,51],['olhar','Girar pescoço',-62,62],['perna','Quadris',-25,73],['joelho','Joelhos',0,106],['pe','Tornozelos',-23,37],['apoio','Ante pé',-11,24]],
 ['Dedos das mãos',...['Polegar','Indicador','Médio','Anelar','Mínimo'].map((n,i)=>['mao'+i,n,0,100])],
 ['Dedos dos pés',...['Hálux','Segundo','Terceiro','Quarto','Mínimo'].map((n,i)=>['pe'+i,n,-55,100])]]
function controls(dest,list,isPose){
 for(let [label,...params] of list){
  let d=document.createElement('details');d.open=dest.children.length===0;d.innerHTML='<summary>'+label+'</summary>';dest.append(d)
  for(let [k,title,min=-100,max=100] of params){
   let el=document.createElement('label');el.innerHTML='<span>'+title+'</span><output></output><input type=range min="'+min+'" max="'+max+'" data-k="'+k+'">';d.append(el)
   let input=el.lastChild
   input.oninput=()=>{
    if(isPose){stop();pose[k]=+input.value;manual();sync()}
    else {dna[k]=+input.value;sync();cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)}
   }
   el.firstChild.ondblclick=()=>{input.value=isPose?0:(dna.kit==null?defaults(dna.sexo):perfil(dna.kit))[k];input.oninput()}
  }
 }
}
$('definicao').oninput=()=>{dna.definicao=+$('definicao').value;sync();cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)}
$('mag').oninput=()=>{dna.roupa.ima=+$('mag').value;model.roupa.cloth.set(dna.roupa);sync()}
$('gap').oninput=()=>{dna.roupa.folga=+$('gap').value;model.roupa.cloth.set(dna.roupa);model.roupa.cloth.step(0);sync();frame()}
const names=['Blusa','Calca','Cinto','Braceletes']
function showPieces(list){model.roupa.cloth.show(list);sync();frame()}
$('solo').onclick=()=>showPieces(model.roupa.cloth.visible.has('Corpo')?names:['Corpo',...names])
$('bodyOnly').onclick=()=>showPieces(['Corpo'])
$('all').onclick=()=>showPieces(['Corpo',...names])
for(const name of names){
 const toggle=document.createElement('button'),alone=document.createElement('button')
 toggle.id='show'+name;alone.id='only'+name
 toggle.onclick=()=>{
  const set=model.roupa.cloth.visible
  if(!set.delete(name))set.add(name)
  if(!['Corpo',...model.roupa.pieces.keys()].some(n=>set.has(n)))set.add('Corpo')
  showPieces(set)
 }
 alone.onclick=()=>showPieces([name])
 $('pieces').append(toggle,alone)
}
$('jump').onclick=()=>{
 if(playing&&$('poses').selectedIndex===6){stop();pose={};model.pose();frame();return}
 stop();$('poses').selectedIndex=6;$('play').click()
}
function dress(changes){
 Object.assign(dna.roupa,changes)
 model.roupa.draw(dna.roupa)
 sync();if(mode)surface(0);else frame()
}
for(let [k,label] of [['barra','Shorts → Calça'],['blusa','Top → Regata'],['alca','Largura das alças'],['gola','Profundidade do decote']]){
 const el=document.createElement('label')
 el.innerHTML='<span>'+label+'</span><output></output><input type=range min=0 max=100 id="'+k+'">'
 $('cuts').append(el)
 let pending
 $(k).oninput=()=>{cancelAnimationFrame(pending);const value=+$(k).value,active=dna;pending=requestAnimationFrame(()=>{if(active===dna)dress({[k]:value})})}
}
for(let j of [0,1]){
 $('styles').children[j].onclick=()=>dress(j?{aventura:true,blusa:100,barra:100,v:true,gola:80,alca:65}:{aventura:false,blusa:0,barra:4,v:false,gola:42,alca:22})
 $('neck').children[j].onclick=()=>dress({v:!!j})
}
$('neck').children[2].onclick=()=>dress({ruivo:!dna.roupa.ruivo})
if(standalone)$('acervo').parentElement.style.display='none'
for(const [k,label] of Object.entries({rosto:'Pescoço',tronco:'Tronco',bracos:'Braços',pernas:'Pernas'})){
 const el=document.createElement('label')
 el.innerHTML='<span>'+label+'</span><output></output><input type=range min=0 max=100 id="aj_'+k+'">'
 $('mixes').append(el)
 const slider=el.lastChild
 slider.oninput=()=>{dna[slider.id]=+slider.value;sync();cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)}
}
function version(fine){
 const d=fine?refined:{...refined,aj_rosto:0,aj_tronco:0,aj_bracos:0,aj_pernas:0}
 return apply({...d,estudo:'Ametista',roupa:dna.roupa},pose)
}
$('rough').onclick=()=>version(false)
$('tuned').onclick=()=>version(true)
for(const n of Object.keys(medidas))$('acervo').add(new Option(n,n))
function choose(original){
 const n=$('acervo').value
 if(!n)return apply(defaults())
 if(!original&&n==="Ametista")return version(true)
 const d=medidas[n].dna
 return apply(original?{origem:n,sexo:d.sexo,altura:d.altura,roupa:dna.roupa}:{...d,estudo:n,roupa:dna.roupa},pose)
}
$('acervo').onchange=$('fonte').onclick=()=>choose(true)
$('clone').onclick=()=>choose(false)
function sync(){
 const n=dna.modulos||dna.estudo|| (medidas[dna.origem]?dna.origem:'')
 $('acervo').value=n
 const fine=!!dna.campo
 $('modular').style.display=(standalone||n==='Ametista'||fine)?'flex':'none'
 const activeMix=fine&&['aj_rosto','aj_tronco','aj_bracos','aj_pernas'].some(k=>dna[k]>0)
 $('rough').classList.toggle('on',fine&&!activeMix)
 $('tuned').classList.toggle('on',activeMix)
 $('correcoes').style.display=fine?'block':'none'
 for(const el of $('mixes').querySelectorAll('input')){el.value=dna[el.id]??100;el.previousSibling.value=el.value+'%'}
 $('fonte').disabled=$('clone').disabled=!n
 $('fonte').classList.toggle('on',!!n&&!dna.estudo)
 $('clone').classList.toggle('on',!!dna.estudo)
 $('nota').textContent=dna.modulos?'Corpo Atlas · cabeça, mãos e pés da Ametista':fine?'Atlas · DNA refinado · '+(dna.campo.reduce((s,l)=>s+l[2].length,0))+' controles espaciais':n?n+' · '+(dna.estudo?'Atlas por medidas':'Malha de origem')+' · erro médio do DNA inicial em 22 medidas: '+medidas[n].erro+' mm':''

 if(dna.roupa){
  $('definicao').value=dna.definicao;$('defval').value=dna.definicao+'%'
  const active=model.roupa.cloth.visible
  const labels=[dna.roupa.blusa<22?'Top':'Blusa',dna.roupa.barra<28?'Shorts':'Calça','Cinto','Braceletes']
  names.forEach((name,i)=>{
   const btn=$('show'+name),alone=$('only'+name)
   btn.hidden=alone.hidden=!model.roupa.pieces.has(name)
   btn.textContent=(active.has(name)?'✓ ':'○ ')+labels[i];btn.classList.toggle('on',active.has(name))
   alone.textContent='Só '+labels[i].toLowerCase()
  })
  $('all').classList.toggle('on',active.has('Corpo')&&names.every(n=>active.has(n)))
  $('solo').classList.toggle('on',!active.has('Corpo'))
  $('bodyOnly').classList.toggle('on',active.size===1&&active.has('Corpo'))
  $('mag').value=dna.roupa.ima;$('magout').value=dna.roupa.ima+'%'
  $('gap').value=dna.roupa.folga;$('gapout').value=dna.roupa.folga+' mm'
  select('styles',+dna.roupa.aventura);select('neck',+dna.roupa.v)
  $('neck').children[2].classList.toggle('on',dna.roupa.ruivo)
  for(let el of $('cuts').querySelectorAll('input')){el.value=dna.roupa[el.id];el.previousSibling.value=el.value+'%'}
 }
 $('kit').selectedIndex=(dna.kit??-1)+1
 $('hair').disabled=!model.parts
 $('hair').classList.toggle('on',!!dna.cabelo)
 for(let [dest,p] of [['form',dna],['controls',pose]])for(let el of $(dest).querySelectorAll('input')){
  let k=el.dataset.k;el.value=p[k]??0;el.previousSibling.value=el.value+(k==='idade'?' anos':k==='altura'?' cm':'')
  el.disabled=dest==='form'&&dna.idade<14&&['peito','separacao','nivel'].includes(k)
 }
 const ext=dna.origem==='OrFenn'
 $('credit').hidden=!ext
 $('definicao').parentElement.hidden=ext
 $('definicao').parentElement.style.display=ext?'none':'grid'
 $('neck').children[2].hidden=dna.origem!=='Brasa'
 $('who').textContent=ext?'Female Base Model · Proporções':(dna.origem||'Feminina')+' · Proporções'
 $('pieceTitle').textContent=ext?'Tecido · OrFenn':'Tecido · '+(dna.origem||'Feminina')
 $('comparar').hidden=!model.roupa
 select('sex',dna.origem==='OrFenn'?3:dna.origem==='Brasa'?2:medidas[dna.origem]?-1:+(dna.sexo==='M'))
 $('status').textContent=dna.altura+' cm   ·   '+dna.idade+' anos   ·   79 ossos'
}
function fit(){model.fit(dna);model.pose(pose);frame()}
async function apply(a,p={}){
 const token=++request
 a=sanitize(a)
 if(a.kit!=null&&!cache[a.kit]){await load(a.kit);if(token!==request)return}
 stop();let switchModel=dna.modulos!==a.modulos||dna.sexo!==a.sexo||dna.origem!==a.origem||dna.kit!==a.kit
 dna=sanitize(a);pose=structuredClone(p)
 if(switchModel){
  const bare=model.roupa?.cloth.visible.size===1&&model.roupa.cloth.visible.has("Corpo")
  scene.remove(lines,mesh);lines.dispose();model.parts?.root.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})
  mesh.geometry.dispose();disposeMaterials(model);mesh.skeleton.dispose()
  model=create(dna);mesh=model.mesh;map=model.map;scene.add(mesh)
  lines=new T.SkeletonHelper(mesh);lines.material.depthTest=false;lines.renderOrder=3;lines.visible=joints.visible;lines.setColors(new T.Color('#ff5900'),new T.Color('#763300'));scene.add(lines)
  if(bare&&model.roupa)model.roupa.cloth.show(["Corpo"])
  model.pose(pose);surface(mode)
 }else fit()
 sync()
}
function tab(i){select('tabs',i);$('form').hidden=!!i;$('rig').hidden=!i}
function gesture(i,t){
 if(i===6){
  const u=(t/3.6)%1, wave=x=>Math.sin(Math.PI*Math.max(0,Math.min(1,x)))**2
  const squat=wave((u-.04)/.29)+.84*wave((u-.65)/.26)
  const f=Math.max(0,Math.min(1,(u-.33)/.32)),air=4*f*(1-f)
  const angle=32*squat+11*air
  return {salto:(.294*air-.12*squat)*dna.altura/174,perna:angle,joelho:2*angle,pe:-angle+22*air,flexao:14*squat,frente:39*air-15*squat,abrir:14*air,cotovelo:23*air}
 }
 let f=(1-Math.cos(t))/2,s=Math.sin(t)
 const foot=v=>({perna:26*v,joelho:38*max0(-v),frente:-23*v})
 return [{},{abrir:150*f},{abrir:68*f},{giro:48*s,abrir:18},{...Object.fromEntries(Array.from({length:5},(_,j)=>[['mao'+j,80*f],['pe'+j,80*f]]).flat())},{L:foot(s),R:foot(-s)}][i]
}
const max0=x=>Math.max(0,x)
let prev=0,elapsed=0,loopId=0,lastChange=0
function manual(){
 const now=performance.now()
 model.pose(pose,Math.min(.05,Math.max(1/120,(now-lastChange)/1000)))
 lastChange=now;frame()
 if(!model.roupa)return
 let from=now
 function settle(time){
  if(playing||!model.roupa)return
  model.roupa.cloth.step(Math.min(.05,(time-from)/1000))
  from=time;frame()
  if(time-lastChange<650)loopId=requestAnimationFrame(settle)
 }
 loopId=requestAnimationFrame(settle)
}
function stop(){cancelAnimationFrame(loopId);playing=false;$('play').textContent='Animar';$('jump').textContent='Pular'}
function advance(i,dt){
 elapsed+=dt;pose=gesture(i,elapsed*1.6);model.pose(pose,dt)
}
function tick(now){
 if(!playing)return
 let dt=Math.max(0,Math.min(.15,(now-prev)*.001));prev=now
 const count=Math.max(1,Math.ceil(dt*40))
 for(let i=0;i<count;i++)advance($('poses').selectedIndex,dt/count)
 frame();loopId=requestAnimationFrame(tick)
}
$('play').onclick=()=>{if(playing){stop();sync();return}if(!$('poses').selectedIndex)$('poses').selectedIndex=1;playing=true;$('play').textContent='Pausar';$('jump').textContent=$('poses').selectedIndex===6?'Parar':'Pular';elapsed=0;tick(prev=performance.now())}
$('poses').onchange=()=>{stop();let i=$('poses').selectedIndex;pose=gesture(i,i===3||i===5?1.57:Math.PI);sync();manual()}
for(let i=0;i<2;i++){
 $('tabs').children[i].onclick=()=>tab(i)
 $('sex').children[i].onclick=()=>apply(dna.kit!=null||dna.estudo||dna.origem?defaults(i?'M':'F'):{...dna,kit:undefined,origem:undefined,sexo:i?'M':'F',altura:dna.altura===defaults(dna.sexo).altura?(i?180:168):dna.altura},pose)
}
function compareBase(origem){
 const roupa=dna.roupa?{...dna.roupa,ruivo:origem==='Brasa'}:undefined
 apply({...defaults('F'),origem,altura:174,roupa},pose)
}
$('sex').children[2].onclick=()=>compareBase('Brasa')
$('sex').children[3].onclick=()=>compareBase('OrFenn')
$('original').onclick=()=>dna.modulos?version(true):apply({origem:dna.origem,altura:medidas[dna.origem]?.dna.altura??(dna.origem?174:168),definicao:dna.definicao,roupa:dna.roupa},pose)
$('ajuste').onclick=()=>dna.modulos?apply({...dna,torax:8,cintura:21,peito:19,volume:-50},pose):apply({origem:dna.origem,altura:medidas[dna.origem]?.dna.altura??(dna.origem?174:168),definicao:dna.definicao,roupa:dna.roupa,volume:32,arco:-24,torax:15,peito:37,separacao:28,nivel:-29,quadril:20,coxa:21,panturrilha:31,braco:27,cintura:26},pose)
for(let i=0;i<3;i++)$('surface').children[i].onclick=()=>surface(i)
$('bones').onclick=()=>skeleton(!lines.visible)
$('metric').onclick=()=>{fixed=!fixed;$('metric').classList.toggle('on',fixed);frame()}
$('camera').onchange=()=>setView($('camera').selectedIndex)
$('resetView').onclick=()=>setView(view)
$('undo').onclick=()=>{apply(dna.kit!=null?perfil(dna.kit):dna.campo?{...refined,estudo:'Ametista'}:dna.estudo?{...medidas[dna.estudo].dna,estudo:dna.estudo}:dna.origem?{origem:dna.origem,altura:medidas[dna.origem]?.dna.altura??174}:defaults(dna.sexo));$('poses').selectedIndex=0;setView(0)}
function download(name,blob){let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6000)}
$('save').onclick=()=>download('DNA-'+(dna.origem||dna.sexo)+'.json',new Blob([JSON.stringify(dna,null,2)]))
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{try{let o=JSON.parse(await e.target.files[0].text());if(o.versao!==1||!['F','M'].includes(o.sexo))throw Error();apply(o);$('error').textContent=''}catch{$('error').textContent='Confira a versão do DNA.'}e.target.value=''}
function disposeMaterials(o){
 if(o.roupa){
  o.roupa.cloth.dispose();o.roupa.skin.forEach(l=>l.tex.dispose());o.roupa.layers.forEach(l=>l.tex.dispose())
  o.roupa.hair.material?.map?.dispose();o.roupa.hair.material?.dispose();o.roupa.hair.geometry?.dispose()
  o.mesh.material.forEach(m=>m.dispose())
 }else{o.garment.dispose();o.mesh.material.dispose()}
}
async function saveGLB(){
 const o=create(dna)
 const buf=await new GLTFExporter().parseAsync(o.mesh,{binary:true})
 o.mesh.geometry.dispose();disposeMaterials(o);o.mesh.skeleton.dispose()
 download('Atlas-'+(dna.origem||dna.sexo)+'.glb',new Blob([buf]))
}
$('glb').onclick=()=>saveGLB().catch(e=>$('error').textContent=e.message)
cv.oncontextmenu=e=>e.preventDefault();cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId)
cv.onpointermove=e=>{if(!cv.hasPointerCapture(e.pointerId))return;if(e.buttons===2||e.shiftKey){dx-=e.movementX/cv.clientHeight;dy+=e.movementY/cv.clientHeight}else{yaw-=e.movementX*.009;pitch=T.MathUtils.clamp(pitch+e.movementY*.009,-1.57,1.57)}frame()}
cv.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.35,12);frame()}
controls($('form'),groups,false);controls($('controls'),poseGroups,true)
window.atlas={restart:()=>{stop();elapsed=0;pose={};model.pose(pose);frame()},advance,frame,fields:groups,defaults,perfil,apply,pose:p=>{stop();pose=p;manual()},getDNA:()=>({...dna}),setView,surface,skeleton,saveGLB,get model(){return model}}
window.onresize=resize;sync();tab(0);resize();surface(0);if(standalone){$('correcoes').open=true;showPieces(['Corpo']);surface(1)}

$('kit').onchange=()=>{let k=$('kit').selectedIndex-1;apply(k<0?defaults(dna.sexo):perfil(k),pose)}
$('hair').onclick=()=>{if(model.parts){dna.cabelo=!dna.cabelo;model.parts.locks.visible=dna.cabelo;sync();frame()}}
