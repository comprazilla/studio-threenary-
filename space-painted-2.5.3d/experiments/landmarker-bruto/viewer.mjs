import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {subjects, triangles} from './dados.json'
const stage=document.querySelector('main')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true})

renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene()
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enablePan=false
controls.minZoom=.6
controls.maxZoom=9
function render(){
 if(!full)return
 full.scale(renderer.domElement.height*camera.zoom/(camera.top-camera.bottom))
 if(view==='mask'||inspect||wire.visible)renderer.render(scene,camera)
 else draw(false)
}
controls.addEventListener('change',render)
const sun=new T.DirectionalLight(0xfff2dc,2.4)
sun.position.set(-2,3,3)
scene.add(sun,new T.HemisphereLight(0xffffff,0xb2a099,1.65))
const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({
 color:0xeadbcb,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1
}))
const wire=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x15435a}))
scene.add(mesh,wire)
import {studio,labels} from './corpo.mjs'
import {skull} from './skull.mjs'
import {contours} from '../maya-identidade/contour.js'
import {unit} from '../sora-manequim/body.js'
let full,active,view='body',floorY=0,shape=0,shell
import {depositHead} from './gotas.mjs'
let deposits
let inspect=false,showHair=true
const head=new T.Group()
head.add(mesh,wire)
scene.add(head)
const draw=contours(renderer,scene,camera)
const state={}
const inputs={}
function defaults(){return Object.fromEntries(Object.keys(labels).map(k=>[k,0]))}
for(const [k,label] of Object.entries(labels)){
 const wrap=document.createElement('label')
 wrap.innerHTML=label+'<output>0</output><input type="range" min="'+(k==='young'?0:-100)+'" max="100" value="0">'
 const slider=inputs[k]=wrap.querySelector('input')
 slider.oninput=()=>{state[active][k]=Number(slider.value)/100;reshape()}
 document.querySelector('#ranges').append(wrap)
}
document.querySelector('#reset').onclick=()=>{state[active]=defaults();reshape()}
function reshape(){
 for(const [k,input] of Object.entries(inputs)){
   input.value=Math.round(state[active][k]*100)
   input.previousElementSibling.value=input.value
 }
 floorY=full.update(state[active],shape)
 frame()
}
function frame(){
 const w=stage.clientWidth,h=stage.clientHeight
 const range=view==='body'?(1.72-floorY)*.538:view==='head'?.211:1
 const width=view==='body'?.438:range
 const size=Math.max(range,width*h/w)
 camera.right=size*w/h
 camera.left=-camera.right
 camera.top=size
 camera.bottom=-size
 camera.updateProjectionMatrix()
 const center=new T.Vector3(0,view==='body'?(1.71+floorY)/2:view==='head'?1.523:0,0)
 camera.position.add(center).sub(controls.target)
 controls.target.copy(center)
 controls.update()
 render()
}
function selectView(key){
 view=key
 camera.zoom=1
 full.assembly.visible=key!=='mask'
 head.scale.set(1,1,.88).multiplyScalar(unit*51)
 if(key==='mask')head.scale.setScalar(1)
 head.position.set(0,key==='mask'?0:unit*637,key==='mask'?0:unit*20)
 applyMode()
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===key)
 frame()
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>selectView(b.dataset.view)
import {finish} from './acabamento.mjs'
const raw=mesh.material
let painted,enabled=true
const mode=document.querySelector('#paint')
function applyMode(){
 const mask=view==='mask'
 head.visible=mask||active!=='Sora'
 mesh.visible=mask
 deposits.visible=!mask
 document.querySelector('#drops').disabled=mask
 document.querySelector('#hair').disabled=mask
 const count=full.display(active==='Sora',showHair,wire.visible,inspect)
 document.querySelector('#count').textContent=mask?'Máscara Landmarker':(count+(head.visible?deposits.geometry.attributes.position.count:0)).toLocaleString('pt-BR')+' gotas de pele após o recorte da roupa.'+(inspect?' Inspeção de 1 em cada 13 gotas.':'')
 mode.hidden=!mask
 mesh.material=enabled||!mask?painted.material:raw
 painted.group.visible=enabled||!mask
 mode.setAttribute('aria-pressed',enabled)
 mode.textContent=enabled?'Ver bruto':'Ver pintado'
 render()
}
mode.onclick=()=>{enabled=!enabled;applyMode()}
function choose(name){
 const {points,width,height}=subjects[name].front
 const geo=new T.BufferGeometry().setFromPoints(points.slice(0,468).map(([x,y,z])=>new T.Vector3(x,-y*height/width,-z)))
 geo.setIndex(triangles.flat())
 geo.center()
 const scale=1.62/Math.max(...geo.boundingBox.getSize(new T.Vector3()).toArray())
 geo.scale(scale,scale,scale)
 geo.computeVertexNormals()
 mesh.geometry.dispose()
 wire.geometry.dispose()
 if(painted){
   head.remove(painted.group)
   painted.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
   painted.material.uniforms.paint.value.dispose()
   painted.material.dispose()
 }
 if(shell){
   head.remove(deposits)
   deposits.geometry.dispose()
   shell.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 }
 painted=finish(geo)
 shell=skull(geo,new T.MeshStandardMaterial({color:0xffdfcf,side:T.DoubleSide}))
 deposits=depositHead(geo,shell,painted.material.uniforms.paint.value,full.pointMat)
 head.add(deposits)
 const pos=geo.attributes.position
 const ratio=(pos.getX(454)-pos.getX(234))/(pos.getY(10)-pos.getY(152))
 shape=name==='Sora'?0:T.MathUtils.clamp((ratio-.94)*.7,-.07,.07)
 active=name
 state[name]??=defaults()
 scene.add(full.assembly)

 head.add(painted.group)
 mesh.geometry=geo
 wire.geometry=new T.WireframeGeometry(geo)
 applyMode()
 reshape()
 selectView(view)
 for(const btn of document.querySelectorAll('[data-face]'))btn.setAttribute('aria-pressed',btn.dataset.face===name)
 applyMode()
}
function turn(deg){
 const a=deg*Math.PI/180
 camera.position.set(4*Math.sin(a),0,4*Math.cos(a)).add(controls.target)
 camera.zoom=1
 camera.updateProjectionMatrix()
 controls.update()
 render()
}
new ResizeObserver(()=>{
 const w=stage.clientWidth,h=stage.clientHeight
 renderer.setSize(w,h)
 frame()
}).observe(stage)
document.querySelectorAll('[data-face]').forEach(b=>b.onclick=()=>choose(b.dataset.face))
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>turn(+b.dataset.angle))
const toggle=document.querySelector('#wire')
toggle.onclick=()=>{
 wire.visible=!wire.visible
 applyMode()
 toggle.setAttribute('aria-pressed',wire.visible)
 render()
}
wire.visible=false
for(const id of ['drops','hair']){
 const btn=document.getElementById(id)
 btn.onclick=()=>{
   if(id==='drops')inspect=!inspect
   else showHair=!showHair
   btn.setAttribute('aria-pressed',id==='drops'?inspect:showHair)
   applyMode()
 }
}
studio().then(result=>{
 full=result
 stage.replaceChildren(renderer.domElement)
 renderer.setSize(stage.clientWidth,stage.clientHeight)
 turn(0)
 choose('Sora')
}).catch(e=>{stage.textContent=e.message;console.error(e)})
