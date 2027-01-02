import dna from './DNA.json'
const [py,ini,slope,end,scale]=dna.rig,[amount,sy,ss,se]=dna.sombra
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
const $=s=>document.getElementById(s),r=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,alpha:true,preserveDrawingBuffer:true})
r.setPixelRatio(Math.min(2,devicePixelRatio))
const cam=new T.OrthographicCamera(-1,1,1,-1,1,5000),scene=new T.Scene(),orbit=new OrbitControls(cam,r.domElement)
const key=new T.DirectionalLight(0xfffbf7,1.88),fill=new T.HemisphereLight(0xffffff,0xead8d5,1.75),rim=new T.DirectionalLight(0xe7eaff,1.15)
key.position.set(3,3,6);rim.position.set(-4,2,-3);scene.add(key,fill,rim)
import D from './forma.json'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {tinta} from './tinta.js'
const g=new T.BufferGeometry(),v=D.v.map(([x,y,z])=>[x,384-y,z])
g.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));g.setIndex(D.f.flat());g.computeVertexNormals()
g.setAttribute('color',new T.Float32BufferAttribute(D.v.flatMap(([x,y,z])=>{let c=1-amount*T.MathUtils.smoothstep(y,sy+Math.max(0,z)*ss,se);return [c,c,c]}),3))
let G=g.toNonIndexed(),tex=tinta(),uv=[],skin=[],weights=[]
D.f.forEach((f,i)=>f.forEach(j=>{
 let [x,y,z]=D.v[j];uv.push(...tex.uv(...D.uv[j],D.m[i]))
 let k=T.MathUtils.smoothstep(y,ini+Math.max(0,z)*slope,end)
 skin.push(0,1,0,0);weights.push(k,1-k,0,0)
}))
G.setAttribute('uv',new T.Float32BufferAttribute(uv,2));G.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));G.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
import {morfes,facial} from "./facial.js"
morfes(G,D)
G=mergeVertices(G,1e-5)
if(D.morfes)G.morphAttributes.position.forEach((a,i)=>a.name=Object.keys(D.morfes)[i])
const paint=new T.MeshStandardMaterial({map:tex.map,vertexColors:true,roughness:1}),clay=new T.MeshStandardMaterial({color:0xbfb6a9,roughness:1}),flat=clay.clone();flat.flatShading=true
const head=new T.SkinnedMesh(G,paint),neck=new T.Bone(),pivot=new T.Bone()
neck.name='Pescoço';pivot.name='Cabeça';head.name='Iris';neck.add(pivot);pivot.position.y=384-py;head.add(neck);head.bind(new T.Skeleton([neck,pivot]));scene.add(head)
const wire=new T.LineSegments(new T.WireframeGeometry(g),new T.LineBasicMaterial({color:0x312920,transparent:true,opacity:.5}));scene.add(wire)
const B=[...document.querySelectorAll('button')];let moving=false,mode=0
import {cabelo} from './cabelo.js'
const mechas=cabelo(D);pivot.add(mechas);let show=true;B[11].classList.add("on")
if(!dna.cabelo)B[11].hidden=true
let exporting=false
function draw(){if(!exporting&&mode!==3)window.focarCamera?.(cam);r.render(scene,cam)}
const faceMode=facial(D,head,pivot,py,tex,clay,draw)
function style(i){faceMode(i);mode=i;mechas.visible=i===0&&show;head.material=[paint,clay,flat,clay][i];wire.visible=i===3;B.slice(0,4).forEach((b,j)=>b.classList.toggle('on',i===j));if(i===3)move(false);draw()}
function move(on){if(on&&mode===3)style(1);moving=on;B[9].classList.toggle('on',on);if(!on){pivot.rotation.set(0,0,0);draw()}}
function view(a){cam.position.set(1050*Math.sin(a),0,1050*Math.cos(a));orbit.target.set(0,0,0);cam.zoom=1;cam.updateProjectionMatrix();orbit.update();draw()}
function resize(){let [a,b,c]=dna.camera||[468,306,378];let w=innerWidth,h=innerHeight,s=Math.max(a,b*h/w,c*h/Math.max(50,h-170));cam.top=s;cam.bottom=-s;cam.left=-s*w/h;cam.right=-cam.left;cam.updateProjectionMatrix();r.setSize(w,h);draw()}
async function save(){
 exporting=true;mechas.parar();move(false);faceMode(-1);style(0);let group=new T.Group();group.scale.setScalar(scale);group.add(head);let data=await new GLTFExporter().parseAsync(group,{binary:true});scene.add(head);exporting=false;draw()
 let copy=await new GLTFLoader().parseAsync(data,'');window.restore=()=>{scene.remove(head);copy.scene.scale.setScalar(1/scale);scene.add(copy.scene);view(-.72)}
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='Iris.glb';a.click()
}
B.forEach((b,i)=>b.onclick=()=>{if(i<4)style(i);else if(i<8)view([0,-.68,Math.PI/2,Math.PI][i-4]);else if(i===8){key.position.x*=-1;draw()}else if(i===9)move(!moving);else if(i===10)save();else{show=!show;B[11].classList.toggle("on",show);style(0)}})
r.setAnimationLoop(t=>{window.seguir(t,cam);if(mechas.tick(t)&&mechas.visible)draw();if(moving){if(mechas.visible)mechas.impulso(4*Math.sin(t*.0015),1.7*Math.cos(t*.002));pivot.rotation.set(.105*Math.sin(t*.002),.39*Math.sin(t*.0015),0);draw()}})
orbit.addEventListener('change',draw);window.onresize=resize;resize();view(0);style(0)
window.test=(m,a)=>{style(m);view(a)}
let prev=null
r.domElement.addEventListener('pointermove',e=>{
 if(prev&&mechas.visible)mechas.impulso(e.clientX-prev.x,e.clientY-prev.y)
 prev={x:e.clientX,y:e.clientY}
})
r.domElement.addEventListener('pointerleave',()=>prev=null)
window.balanco=()=>mechas.children.slice(2).map(o=>[...o.morphTargetInfluences])
$('topo').onclick=()=>{
 orbit.target.set(0,0,0)
 cam.position.set(0,1050,.01)
 cam.zoom=1;cam.updateProjectionMatrix();orbit.update();draw()
}
window.inteira=(a=0)=>{
 orbit.target.set(0,-320,0);cam.position.set(1400*Math.sin(a),-320,1400*Math.cos(a))
 cam.zoom=cam.top/Math.max(810,600*innerHeight/innerWidth,706*innerHeight/Math.max(50,innerHeight-156));cam.updateProjectionMatrix();orbit.update();draw()
}
$('longa').onclick=()=>inteira(orbit.getAzimuthalAngle())
