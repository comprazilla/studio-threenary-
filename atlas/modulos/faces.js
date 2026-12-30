import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {buildHead,cast} from './heads.js'
const $=s=>document.querySelector(s),cv=$('canvas'),r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true})
r.setPixelRatio(Math.min(2,devicePixelRatio))
const cam=new T.OrthographicCamera(-1,1,1,-1,.01,10),clay=new T.MeshStandardMaterial({color:0xd3c8b8,side:T.DoubleSide}),wire=new T.MeshBasicMaterial({color:0x1a443d,wireframe:true})
let state=[0,0,0,0],items=[],cache={},focus=0,yaw=0,pitch=0,x=0,y=0,zoom=1
function model(p){
 let obj=buildHead(p),scene=new T.Scene(),pivot=new T.Group()
 scene.add(pivot);pivot.add(obj.root);obj.root.position.y=.002
 let light=new T.DirectionalLight(0xffefd9,1.9);light.position.set(-4,6,6)
 let rim=new T.DirectionalLight(0xffeadb,2.15);rim.position.set(4,4,-5)
 scene.add(light,rim,new T.HemisphereLight(0xfff9fa,0xefd2c0,1.65))
 obj.root.traverse(m=>{if(m.isMesh)m.base=m.material})
 return {...obj,p,scene,pivot,expression:0}
}
let groups=['sex','cut','mat','feel']
groups.forEach((id,i)=>[...$('#'+id).children].forEach((b,j)=>b.onclick=()=>{state[i]=j;refresh()}))
function refresh(){
 let [m,h,k,e]=state
 groups.forEach((id,i)=>[...$('#'+id).children].forEach((b,j)=>b.classList.toggle('on',state[i]===j)))
 let list=cast.slice(m*3,m*3+3)
 $('#focus').innerHTML=['Comparar 3',...list.map(p=>p.name)].map(s=>'<option>'+s+'</option>').join('')
 $('#focus').selectedIndex=focus
 items=(focus?[list[focus-1]]:list).map(p=>cache[p.i]??=model(p))
 let sec=$('section');sec.style.gridTemplateColumns='repeat('+items.length+',1fr)';sec.innerHTML=''
 for(let obj of items){
  let {p,locks,root,update}=obj
  if(obj.expression!==e){Object.assign(p,{blink:+(e===2),smile:+(e===1),gaze:+(e===3)});update();obj.expression=e}
  locks.visible=!h
  root.traverse(m=>{if(m.isMesh)m.material=k===1?clay:k===2?wire:m.base})
  let el=document.createElement('article');el.innerHTML='<h2>'+p.name+'</h2><button>'+(focus?'Comparar 3':'0'+(p.i%3+1)+'　↗')+'</button>'
  el.lastChild.onclick=()=>{focus=focus?0:p.i%3+1;reset();refresh()};sec.append(el)
 }
 draw()
}
function draw(){
 let w=cv.clientWidth,h=cv.clientHeight,n=items.length;if(!n||!w||!h)return
 if(cv.width!==Math.floor(w*r.getPixelRatio())||cv.height!==Math.floor(h*r.getPixelRatio()))r.setSize(w,h,false)
 r.setScissorTest(false);r.clear();r.setScissorTest(true)
 let span=Math.max(.315*h/(w/n),.393*h/(h-122))/zoom
 Object.assign(cam,{left:-span*w/n/h/2,right:span*w/n/h/2,top:span/2,bottom:-span/2});cam.updateProjectionMatrix();cam.position.z=2
 items.forEach(({scene,pivot},i)=>{
 pivot.rotation.set(pitch,-yaw,0,'XYZ');pivot.position.set(x*span,y*span,0)
 r.setViewport(i*w/n,0,w/n,h);r.setScissor(i*w/n,0,w/n,h);r.render(scene,cam)
 })
}
function reset(){x=y=pitch=0;zoom=1;yaw=[0,.72,Math.PI/2,Math.PI,-Math.PI/2][$('#angle').selectedIndex];draw()}
$('#angle').onchange=$('#reset').onclick=reset;$('#focus').onchange=e=>{focus=e.target.selectedIndex;reset();refresh()}
cv.oncontextmenu=e=>e.preventDefault();cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId)
cv.onpointermove=e=>{if(!cv.hasPointerCapture(e.pointerId))return;if(e.buttons===2||e.shiftKey){x+=e.movementX/cv.clientHeight;y-=e.movementY/cv.clientHeight}else{yaw-=e.movementX*.009;pitch+=e.movementY*.009}draw()}
cv.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.35,8);draw()}
window.onresize=draw
async function glb(){
 let group=new T.Group()
 items.forEach(({root,p},i)=>{let copy=root.clone();copy.name=p.name;copy.position.set((i-(items.length-1)/2)*.34,0,0);group.add(copy)})
 return await new GLTFExporter().parseAsync(group,{binary:true,onlyVisible:true})
}
$('#save').onclick=async()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await glb()]));a.download=(focus?items[0].p.name:'Rostos-'+(state[0]?'M':'F'))+(state[1]?'-base':'')+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
window.show=(m,h,k,a,e=0,f=0)=>{state=[m,h,k,e];focus=f;$('#angle').selectedIndex=a;refresh();reset()}
refresh()
