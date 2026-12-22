import * as T from 'three'
import {contours} from '../maya-identidade/contour.js'
import {olhos} from '../ana-frente-unica/olhos.mjs'
import {boca} from '../ana-frente-unica/boca.mjs'
import curvas from './dados.json'
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,6),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
const canvas=renderer.domElement
document.querySelector('main').append(canvas)
renderer.setPixelRatio(Math.min(2,Math.max(1.4,devicePixelRatio)))
renderer.setClearColor(0x19202a)
cam.position.z=2
const unit=1.70/1757
const $=id=>document.getElementById(id)
const controls=[...document.querySelectorAll('input')]
async function start(){
 const compressed=atob($('ink').textContent)
 $('ink').remove()
 const bytes=new Uint8Array(compressed.length)
 for(let j=0;j<bytes.length;j++)bytes[j]=compressed.charCodeAt(j)
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=new Uint8Array(await new Response(stream).arrayBuffer())
 const uniforms={detail:{value:0},size:{value:1},dots:{value:false},clay:{value:false}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`attribute vec3 pigment;attribute float pitch;varying vec3 ink;uniform float size;uniform bool dots;uniform float detail;
 void main(){ink=pigment;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 if((detail==-1.&&position.y>705.&&position.x<705.)||(detail==-2.&&position.y>1000.&&position.x<514.)||(detail==1.&&position.y>705.&&position.x>319.)||(detail==2.&&position.y>1000.&&position.x>510.)||(dots&&gl_VertexID%23!=0))gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=dots?1.42:max(1.48,pitch*size*1.84+.52);}`,
 fragmentShader:`varying vec3 ink;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(ink,1.);}`})
 const model=new T.Group(),root=new T.Group()
 scene.add(model);model.add(root)
 root.scale.set(unit,-unit,unit)
 function add(xyz,color,pitch=new Float32Array(xyz.length/3).fill(.5)){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(xyz,3))
   geo.setAttribute('pigment',new T.BufferAttribute(color,3,true))
   geo.setAttribute('pitch',new T.BufferAttribute(pitch,1))
   const p=new T.Points(geo,mat)
   root.add(p);return p
 }
 const layers={}
 let offset=0,eyes,mouth,skin,hair
 for(const [name,n] of Object.entries(curvas.camadas)){
   const src=data.subarray(offset,offset+10*n)
   offset+=10*n
   const pos=new Float32Array(n*3),rgb=new Uint8Array(n*3),pitch=new Float32Array(n)
   for(let i=0;i<n;i++){
    for(let k=0;k<3;k++){
      const q=src[i+2*k*n]+256*src[i+(2*k+1)*n]
      pos[3*i+k]=(k===2? (q<<16>>16):q)/32
      rgb[3*i+k]=src[i+(k+6)*n]
    }
    pitch[i]=src[i+9*n]/64
   }
   if(name==='face'){
     for(let i=0;i<pos.length;i+=3)pos[i]-=356
     const head=new T.Group();root.add(head);head.position.x=356
     const face=(p,c,d)=>{const points=add(p,c,d);head.add(points);return points}
     skin=face(pos,rgb,pitch)
     eyes=olhos(pos,rgb,curvas,face)
     mouth=boca(pos,rgb,curvas,face)
   }else{
     const p=add(pos,rgb,pitch);layers[name]=p
     if(name==='cabelo')hair=p
   }
 }
 if(offset!==data.length)throw Error('Dados incompletos')
 const values=()=>Object.fromEntries(controls.map(el=>[el.id,+el.value/100]))
 const ink=contours(renderer,scene,cam)
 function draw(){if(uniforms.dots.value)renderer.render(scene,cam);else ink(uniforms.clay.value)}
 function pose(params){
   eyes(params);mouth(params)
   skin.geometry.attributes.position.needsUpdate=true
   draw()
 }
 const views={corpo:[512,896,903,377],face:[512,156,155,132],maos:[242,956,112,99],pes:[345,1681,123,158]}
 let focus='corpo',other=false
 function resize(){
   const [x,y,radius,halfWidth]=views[focus]
   uniforms.detail.value=focus==='maos'?1:focus==='pes'?2:0
   root.position.set(-(other?1024-x:x)*unit,y*unit,focus==='pes'?-88*unit:0)
   if(other)uniforms.detail.value*=-1
   $('other').hidden=!['pes','maos'].includes(focus)
   const w=canvas.clientWidth,h=canvas.clientHeight
   const s=unit*Math.max(radius*h/Math.max(1,h-92),halfWidth*h/w)
   renderer.setSize(w,h,false);Object.assign(cam,{top:s,bottom:-s,left:-s*w/h,right:s*w/h})
   cam.updateProjectionMatrix();uniforms.size.value=canvas.height*unit*cam.zoom/(2*s)
   for(const b of document.querySelectorAll('[data-f]'))b.setAttribute('aria-pressed',b.dataset.f===focus)
   draw()
 }
 for(const b of document.querySelectorAll('[data-f]'))b.onclick=()=>{focus=b.dataset.f;other=false;cam.zoom=1;resize()}
 $('other').onclick=()=>{other=!other;resize()}
 canvas.onwheel=e=>{e.preventDefault();cam.zoom=T.MathUtils.clamp(cam.zoom*Math.exp(-e.deltaY*.001),.5,4);resize()}
 $('outfit').onclick=()=>{
   const show=!layers.top.visible
   layers.top.visible=layers.jeans.visible=show
   $('outfit').setAttribute('aria-pressed',show);draw()
 }
 $('outfit').setAttribute('aria-pressed',true)
 $('hair').onclick=()=>{hair.visible=!hair.visible;$('hair').setAttribute('aria-pressed',hair.visible);draw()}
 $('hair').setAttribute('aria-pressed',true)
 window.onresize=resize
 function angle(rad){
   model.rotation.y=rad
   for(const b of document.querySelectorAll('[data-a]'))b.setAttribute('aria-pressed',Math.abs(+b.dataset.a+rad*180/Math.PI)<.1)
   draw()
 }
 for(const b of document.querySelectorAll('[data-a]'))b.onclick=()=>{model.rotation.x=0;angle(-Number(b.dataset.a)*Math.PI/180)}
 for(const id of ['dots','clay'])$(id).onclick=e=>{const f=uniforms[id];f.value=!f.value;e.target.setAttribute('aria-pressed',f.value);draw()}
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){model.rotation.x=T.MathUtils.clamp(model.rotation.x+e.movementY*.009,-1.45,1.45);angle(model.rotation.y+e.movementX*.012)}}
 let handle
 function stop(){cancelAnimationFrame(handle);handle=0;$('play').textContent='Demonstrar'}
 function set(q){for(const el of controls)if(el.id in q)el.value=Math.round(q[el.id]*100);pose(values())}
 const forms={A:[.96,.04,.07],E:[.43,.02,.55],I:[.24,0,.76],O:[.79,.93,0],U:[.32,1,0],M:[0,0,0]}
 for(const [key,[open,round,smile]] of Object.entries(forms)){
   const b=document.createElement('button');b.textContent=key;b.onclick=()=>{stop();set({open,round,smile})}
   $('vowels').append(b)
 }
 for(const el of controls)el.oninput=()=>{stop();pose(values())}
 $('reset').onclick=()=>{stop();for(const el of controls)el.value=0;pose(values())}
 function run(blinkOnly){
   if(focus!=='face'){focus='face';other=false;cam.zoom=1;resize()}
   if(handle){stop();pose(values());return}
   const base=values(),start=performance.now()
   $('play').textContent='Parar'
   const keys=[[0,0,0,0,0,0],[.48,-.8,.24,0,0,.1],[1,-.74,.2,0,0,.3],[1.55,.68,.11,.08,0,.75],[2,.5,0,0,0,.46],[2.4,.1,0,.83,.86,0],[2.74,0,.06,.19,0,.78],[3.07,0,0,0,0,.03],[3.46,0,0,.93,0,.23],[3.83,0,0,.21,.91,0],[4.15,0,0,.36,0,.46],[4.63,0,0,0,0,.86],[5.2,0,0,0,0,0]]
   const blink=t=>Math.max(0,1-Math.abs(t)/.17)**1.24
   function tick(now){
     const t=(now-start)/1000
     if(t>=(blinkOnly?.4:5.2)){stop();pose(base);return}
     if(blinkOnly)pose({...base,left:blink(t-.17),right:blink(t-.18)})
     else{
       const i=keys.findIndex(k=>k[0]>t),a=keys[i-1],b=keys[i]
       const m=T.MathUtils.smoothstep(t,a[0],b[0])
       const [,gaze,up,open,round,smile]=a.map((v,j)=>T.MathUtils.lerp(v,b[j],m))
       pose({left:blink(t-1.23)+blink(t-4.42),right:blink(t-1.24)+blink(t-4.43),gaze,up,open,round,smile})
     }
     handle=requestAnimationFrame(tick)
   }
   handle=requestAnimationFrame(tick)
 }
 $('play').onclick=()=>run(false);$('blink').onclick=()=>run(true)
 resize();angle(0);pose(values());window.ready=true
}
start()
