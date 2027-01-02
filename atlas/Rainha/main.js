import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {pintar,map} from './tinta.js'
import {cabelo} from './cabelo.js'
const canvas=document.querySelector('canvas'),ren=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.001,6)
cam.position.z=2
const geo=new T.BufferGeometry(),attr=(k,a,n)=>geo.setAttribute(k,new T.Float32BufferAttribute(a,n))
attr('position',D.v.flatMap(([x,y,z])=>[x,490-y,z]),3)
attr('uv',D.v.flatMap(([x,y,z])=>[.5+x/1024,1-(z<0&&Math.abs(x)<204?T.MathUtils.lerp(y,245,Math.min(1,-z/87,(204-Math.abs(x))/24)):y)/1024]),2)
geo.setIndex(D.f.flat());geo.computeVertexNormals()
attr('skinWeight',D.v.flatMap(([x,y,z])=>{let w=T.MathUtils.smoothstep(y,822,965);return [w,1-w,0,0]}),4)
geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(D.v.flatMap(()=>[0,1,0,0]),4))
pintar()
let skin=new T.MeshStandardMaterial({map,roughness:.87}),clay=new T.MeshStandardMaterial({color:0xe5cabc}),mesh=new T.SkinnedMesh(geo,skin),head=new T.Bone(),neck=new T.Bone(),hair=cabelo(D),base=new T.Group()
mesh.name='Rainha';head.name='Head';neck.name='Neck';mesh.add(neck);neck.add(head);head.position.y=-328;mesh.bind(new T.Skeleton([neck,head]));head.add(hair);hair.position.y=328
base.add(mesh);base.scale.setScalar(.00034);scene.add(base)
let a=.0,b=0,span=527,px=0,py=-38,spin=false,fix=true,last=0
const sun=new T.DirectionalLight(0xfff6de,1.63),rim=new T.DirectionalLight(0xffefd8,2.45)
sun.position.set(-3,5,5);rim.position.set(4,2,-4)
scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffdbdc,1.78))
function draw(){
 const h=span*.00034,w=h*innerWidth/innerHeight
 Object.assign(cam,{left:-w,right:w,top:h,bottom:-h});cam.updateProjectionMatrix()
 base.position.set(px*.00034,py*.00034,0);base.rotation.set(b,a,0,'YXZ');ren.render(scene,cam)
}
onresize=()=>{ren.setSize(innerWidth,innerHeight);draw()};onresize()
window.vista=(x=0,y=0,h=527,v=-38)=>{a=x;b=y;span=h;py=v;px=0;head.rotation.y=0;pintar();draw()}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
 const x=e.movementX,y=e.movementY
 if(canvas.hasPointerCapture(e.pointerId)){
 if(e.buttons===2){px+=x*span*2/innerHeight;py-=y*span*2/innerHeight}else{a+=x*.008;b=T.MathUtils.clamp(b+y*.008,-1.57,1.57)}
 }
 hair.impulso?.(x,y)
 let g=Math.round(fix?-16*Math.sin(a):22*(e.clientX/innerWidth-.5))
 if(last!==g){pintar(g);last=g}draw()
}
canvas.onwheel=e=>{span=T.MathUtils.clamp(span*Math.exp(e.deltaY*.001),175,1700);draw()}
document.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
 if(i<3)vista([0,-.62,-Math.PI/2][i])
 if(i===3)vista(0,0,1080,520)
 if(i===4)hair.visible=!hair.visible
 if(i===5)mesh.material=mesh.material===skin?clay:skin
 if(i===6){mesh.material.wireframe=!mesh.material.wireframe;hair.traverse(o=>{if(o.material)o.material.wireframe=mesh.material.wireframe})}
 if(i===7)spin=!spin
 if(i===8){fix=!fix;btn.textContent=fix?'Foco':'Mouse'}
 if(i>3&&i<8)btn.classList.toggle('on')
 draw()
})
ren.setAnimationLoop(t=>{let dirty=hair.tick?.(t);if(spin&&fix&&hair.tick){let g=Math.round(-16*Math.sin(a+head.rotation.y));if(last!==g){pintar(g);last=g}}if(spin||dirty||head.rotation.y){head.rotation.y=spin?.38*Math.sin(t*.002):0;draw()}})
window.provar=()=>{let m=hair.getObjectByName("Pontas");hair.impulso(84,21);hair.tick(100);hair.tick(132);let dx=m.morphTargetInfluences[0];for(let i=1;i<160;i++)hair.tick(132+i*20);return [dx,m.morphTargetInfluences[0]]}
window.exportar=async()=>{
 vista();hair.parar()
 const bytes=await new GLTFExporter().parseAsync(base,{binary:true})
 window.glb=new Uint8Array(bytes)
 const obj=await new GLTFLoader().parseAsync(bytes,'')
 scene.remove(base);base=obj.scene.children[0];scene.add(base);mesh=base.getObjectByName('Rainha');head=base.getObjectByName('Head');hair=head.children[0];skin=mesh.material
 if(!mesh.isSkinnedMesh||mesh.skeleton.bones.length!==2)throw Error('Rig')
 for(let n of ['Coroa','Franja','Pontas']){
 let g=base.getObjectByName(n).geometry
 for(let attr of g.morphAttributes.position)for(let i=0;i<attr.count;i++)if(i%175<49&&attr.getX(i))throw Error('Raiz')
 }
 draw();return bytes.byteLength
}
