import {cenaCobre} from './runtime/bases/cobre.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {group,parts,expression,pose,dress,updateDNA,preset,joints} from './model.js'
const $=id=>document.getElementById(id),r=new T.WebGLRenderer({canvas:$('stage'),antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setPixelRatio(Math.min(2,devicePixelRatio))
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,15000),controls=new OrbitControls(camera,r.domElement)
controls.minZoom=.48;controls.maxZoom=14
scene.add(group,new T.HemisphereLight(0xfff4eb,0xe9c4c0,1.5))
function light(x,y,z,p,c){let l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
light(3,4,3,2.17,0xffefd6);light(-3,2,-3,2.8,0xc4dcff)
let mode=0,anim=0,face=0,hair=true,outfit=true,t=0,last=0,run=false
function resize(){
 let w=r.domElement.clientWidth,h=r.domElement.clientHeight
 r.setSize(w,h,false)
 let s=Math.max(970,555*h/w);camera.top=s;camera.bottom=-s;camera.right=s*w/h;camera.left=-camera.right;camera.updateProjectionMatrix()
}
function view(k){
 mode=k
 const [x,y,span,yaw]=[[0,880,1970,0],[0,880,1970,.72],[0,880,1970,Math.PI],[15,1550,500,0],[0,1100,830,.4],[396,923,390,.2],[0,230,560,.48],[0,880,1970,Math.PI/2],[-198,1224,485,-.95],[176,1280,390,.97]][k]
 controls.target.set(x,y,0);camera.position.set(x+4300*Math.sin(yaw),y-(k>=8?3300:0),4300*Math.cos(yaw));camera.zoom=camera.top*2/Math.max(span,(k===3?470:k===0?1120:span*.72)*camera.top/camera.right)
 controls.update();camera.updateProjectionMatrix();draw()
}
function draw(){r.render(scene,camera)}
resize();view(0);controls.addEventListener('change',draw);window.onresize=()=>{resize();view(mode)}
let raf=0,start=0
function perform(now,dt=0){
 pose(anim,t,dt)
 if(face===7){
  const seconds=(now-start)/1000,{turn,nod,tilt}=cenaCobre(seconds)
  joints.Head.rotation.set(nod,turn,tilt)
  expression(face,seconds)
 }
 draw()
}
function tick(now){
 if(!run)return
 const dt=Math.min(.05,(now-last)/1000);last=now;t+=dt
 perform(now,dt);raf=requestAnimationFrame(tick)
}
function play(a){
 cancelAnimationFrame(raf);anim=a;run=a!==0||face===7
 $('anim').selectedIndex=a;last=performance.now()
 perform(last);if(run)raf=requestAnimationFrame(tick)
}
$('anim').onchange=e=>play(e.target.selectedIndex)
$('view').onchange=e=>view(e.target.selectedIndex)
$('face').onchange=e=>{face=+e.target.value;start=performance.now();expression(face,0);play(anim)}
$('hair').onclick=()=>{parts.Cachos.visible=hair=!hair;$('hair').classList.toggle('off',!hair);draw()}
$('look').onclick=()=>{dress(outfit=!outfit);$('look').textContent=outfit?'Treino':'Aventura';draw()}
const clayMat=new T.MeshStandardMaterial({color:0xbdb4a9,side:2})
let wire=false,clay=false
function modeMaterial(){
 group.traverse(o=>{if(!o.isMesh)return
 o.original??=o.material
 o.material=clay?clayMat:o.original
 for(const m of [].concat(o.material))m.wireframe=wire
 })
 draw()
}
$('mesh').onclick=()=>{wire=!wire;modeMaterial()}
$('clay').onclick=()=>{clay=!clay;modeMaterial()}
$('save').onclick=async()=>{run=false;pose(0,0);$('anim').selectedIndex=0;draw();group.scale.setScalar(.001);group.updateMatrixWorld(true);let data;try{data=await new GLTFExporter().parseAsync(group,{binary:true,animations:clips()})}finally{group.scale.setScalar(1);group.updateMatrixWorld(true);draw()}let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='Ayla.glb';a.click()}
window.test={sceneAt:t=>{face=7;perform(start+t*1000)},updateDNA,view,draw,group,pose,expression}
function clips(){
 const result=[]
 for(const [id,name,seconds] of [[1,'Caminhar',Math.PI/2],[2,'Acenar',2*Math.PI/7]]){
 const keys=Object.keys(joints), data=keys.map(()=>[]),times=[]
 for(let i=0;i<=48;i++){let t=seconds*i/48;times.push(t);pose(id,t);keys.forEach((k,j)=>data[j].push(...joints[k].quaternion.toArray()))}
 const tracks=keys.flatMap((k,j)=>{
 if(!/Thigh|Shin|Foot|Waist|UpperArm|Forearm|Hand/.test(k)&&!(id===2&&k==='Head'))return []
 const arr=data[j]
 if(arr.every((v,i)=>Math.abs(v-(i%4===3?1:0))<.00001))return []
 arr.splice(-4,4,...arr.slice(0,4))
 return [new T.QuaternionKeyframeTrack(joints[k].name+'.quaternion',times,arr)]
 })
 result.push(new T.AnimationClip(name,seconds,tracks))
 }
 pose(0,0);return result
}
const panel=$('dna'),values={}
$('toggleDNA').onclick=()=>panel.hidden=!panel.hidden
function refit(){
 updateDNA(values);pose(anim,t);draw()
}
for(const [k,label,min,max] of [['largura','Ombros',-60,2],['torax','Tórax',-55,15],['cintura','Cintura',-32,55],['quadril','Quadril',-60,5]]){
 const el=document.createElement('label')
 el.innerHTML=label+'<output>'+preset[k]+'</output><input type=range id="dna_'+k+'" min="'+min+'" max="'+max+'" value="'+preset[k]+'">'
 panel.insertBefore(el,$('original'))
 const slider=el.lastChild
 slider.oninput=()=>el.querySelector('output').value=slider.value
 slider.onchange=()=>{values[k]=+slider.value;refit()}
}
$('original').onclick=()=>{
 for(const k of Object.keys(values)){const el=$('dna_'+k);el.value=preset[k];el.oninput();delete values[k]}
 refit()
}

$('gear').onclick=()=>{parts.Arco.visible=parts.Aljava.visible=!parts.Arco.visible;draw()}
