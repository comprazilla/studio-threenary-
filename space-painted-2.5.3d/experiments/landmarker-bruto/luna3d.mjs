import {alignMask} from './alinhar.mjs'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {subjects,triangles} from './dados.json'
import {skull} from './skull.mjs'
import {finish} from './acabamento.mjs'
import {depositHead} from './gotas.mjs'
import {extremos} from './extremos.mjs'
import {coque} from './coque.mjs'
import {guias3d} from './guias3d.mjs'
import {paintBody} from './silhueta.mjs'
import {contours} from '../maya-identidade/contour.js'
const fig=document.querySelector('figure'),note=document.querySelector('#note')
const unit=1.7/1380
const model=new T.Group()
model.scale.set(unit,-unit,unit)
model.position.set(-503*unit,1512*unit,0)
const field=new T.Group()
model.add(field)
const scene=new T.Scene()
scene.add(model)
const cam=new T.OrthographicCamera(-1,1,1,-1,.01,10)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.setPixelRatio(Math.min(2,Math.max(1.5,devicePixelRatio)))
renderer.setClearColor(0x20303f)
fig.append(renderer.domElement)
const control=new OrbitControls(cam,renderer.domElement)
control.enablePan=true
control.minZoom=.65
control.maxZoom=8
const draw=contours(renderer,scene,cam)
const ink=new T.ShaderMaterial({
 uniforms:{density:{value:1},raw:{value:false}},
 vertexShader:`attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
 uniform float density;uniform bool raw;
 void main(){
   rgb=pigment;
   if(raw && gl_VertexID%17!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   gl_PointSize=raw?max(1.2,diameter*density*.98):max(1.7,diameter*density*1.93+.68);
 }`,
 fragmentShader:`varying vec3 rgb;
 void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;gl_FragColor=vec4(rgb,1.);}`
})
let guide,total=0,ready=false
function strokes(painter){
 let n=0
 const xyz=new Float32Array(3*65536),rgb=new Uint8ClampedArray(xyz.length),width=new Float32Array(65536)
 function flush(){
   if(!n)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(xyz.slice(0,3*n),3))
   g.setAttribute('pigment',new T.BufferAttribute(new Uint8Array(rgb.slice(0,3*n).buffer),3,true))
   g.setAttribute('diameter',new T.BufferAttribute(width.slice(0,n),1))
   field.add(new T.Points(g,ink))
   total+=n;n=0
 }
 painter((x,y,z,r,g,b,size)=>{
   if(!Number.isFinite(x+y+z+r+g+b+size)||size<=0)throw Error('Depósito inválido')
   const j=n*3
   xyz[j]=x;xyz[j+1]=y;xyz[j+2]=z
   rgb[j]=r;rgb[j+1]=g;rgb[j+2]=b
   width[n++]=size
   if(n===width.length)flush()
 })
 flush()
}
async function paint(){
 const source=new Image()
 source.src=fig.querySelector('image').getAttribute('href')
 await source.decode()
 const ctx=new OffscreenCanvas(source.width,source.height).getContext('2d')
 ctx.drawImage(source,0,0)
 const pixels=ctx.getImageData(0,0,source.width,source.height).data
 const geo=new T.BufferGeometry().setFromPoints(subjects.Luna.front.points.slice(0,468).map(([x,y,z])=>new T.Vector3(x,-y,-z)))
 geo.setIndex(triangles.flat());geo.center()
 const factor=1.62/Math.max(...geo.boundingBox.getSize(new T.Vector3()).toArray())
 geo.scale(factor,factor,factor)
 alignMask(geo)
 guide=guias3d(geo)
 model.add(guide)
 const face=finish(geo)
 const shell=skull(geo,new T.MeshBasicMaterial())
 const dots=depositHead(geo,shell,face.material.uniforms.paint.value,ink)
 total+=dots.geometry.attributes.position.count
 const size=dots.geometry.attributes.diameter
 for(let i=0;i<size.count;i++)size.setX(i,size.getX(i)*76/51)
 const head=new T.Group()
 head.add(dots,face.group)
 head.position.set(508,240,31)
 head.scale.set(76,-76,69)
 field.add(head)
 face.material.uniforms.paint.value.dispose()
 face.material.dispose()
 await new Promise(requestAnimationFrame)
 strokes(coque)
 strokes(dot=>paintBody(dot,pixels))
 strokes(dot=>extremos((x,y,z,r,g,b,size)=>{
   // Blend the wrist and fingertips into the same skin palette as the arms.
   if(y<990&&z>2){
     const i=4*(Math.round(x)+1024*Math.round(y))
     const weight=T.MathUtils.smoothstep(z,2,20)*(pixels[i]>130?.72:0)
     r+=(pixels[i]-r)*weight;g+=(pixels[i+1]-g)*weight;b+=(pixels[i+2]-b)*weight
   }
   dot(x,y,z,r,g,b,size)
 }))
 ready=true
 fig.classList.add('ready')
 select('mode',fig.dataset.mode)
}
function render(){
 if(!ready||fig.dataset.space==='2d')return
 const mode=fig.dataset.mode
 ink.uniforms.density.value=unit*renderer.domElement.height*cam.zoom/(cam.top-cam.bottom)
 ink.uniforms.raw.value=mode==='dots'
 field.visible=mode!=='lines'
 guide.visible=mode==='lines'||mode==='overlay'
 guide.getObjectByName('corpo').visible=fig.dataset.view==='body'
 if(mode==='paint')draw(false)
 else renderer.render(scene,cam)
}
function frame(){
 const w=fig.clientWidth,h=fig.clientHeight
 if(!w||!h)return
 renderer.setSize(w,h)
 const face=fig.dataset.view==='face'
 const target=new T.Vector3(face?5*unit:0,(1512-(face?238:822))*unit,0)
 cam.position.add(target).sub(control.target)
 control.target.copy(target)
 const height=unit*Math.max(face?143:745,(face?151:433)*h/w)
 cam.top=height;cam.bottom=-height;cam.right=height*w/h;cam.left=-cam.right
 cam.updateProjectionMatrix()
 control.update()
 render()
}
function turn(angle){
 const y=fig.dataset.view==='face'?238:822
 control.target.set(fig.dataset.view==='face'?5*unit:0,(1512-y)*unit,0)
 cam.position.set(4*Math.sin(angle),0,4*Math.cos(angle)).add(control.target)
 cam.zoom=1;cam.updateProjectionMatrix();control.update();render()
}
function select(key,value){
 fig.dataset[key]=value
 if(fig.dataset.space==='2d'&&fig.dataset.mode==='dots')fig.dataset.mode='paint'
 const flat=fig.dataset.space==='2d',face=fig.dataset.view==='face'
 for(const b of document.querySelectorAll('button')){
   const k=Object.keys(b.dataset)[0]
   if(k!=='angle')b.setAttribute('aria-pressed',b.dataset[k]===fig.dataset[k])
   b.disabled=flat&&(k==='angle'||b.dataset.mode==='dots')
 }
 fig.querySelector('svg').setAttribute('viewBox',face?(fig.dataset.mode==='lines'?'345 82 550 290':'310 97 396 268'):'0 0 1024 1536')
 note.textContent=flat?'Prancha frontal · 8,1 cabeças. O perfil de construção é estimado.':ready?
 total.toLocaleString('pt-BR')+' gotas · '+(fig.dataset.mode==='dots'?'Amostra de 1 em 17. ':'')+'Arraste para girar e use a roda para aproximar. Perfil e costas estimados.':'Preparando os pigmentos…'
 if(key==='view'||key==='space')cam.zoom=1
 frame()
}
for(const b of document.querySelectorAll('button'))b.onclick=()=>b.dataset.angle!==undefined?turn(Number(b.dataset.angle)*Math.PI/180):select(...Object.entries(b.dataset)[0])
control.addEventListener('change',render)
new ResizeObserver(frame).observe(fig)
turn(0)
select('space','3d')
paint().catch(error=>{console.error(error);note.textContent=error.message})
