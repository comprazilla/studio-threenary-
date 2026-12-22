import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {contours} from '../maya-identidade/contour.js'
import {bind,vowels} from './expressao.mjs'
const $=id=>document.getElementById(id),stage=document.querySelector('section')
const unit=1.78/1354
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,12)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(2,Math.max(1.5,devicePixelRatio)))
renderer.setClearColor(0x22222c)
stage.append(renderer.domElement)
const control=new OrbitControls(cam,renderer.domElement),draw=contours(renderer,scene,cam)
control.minZoom=.55;control.maxZoom=10
const parts={},model=new T.Group()
scene.add(model)
model.scale.set(unit,-unit,unit)
model.position.set(-512*unit,1458*unit,0)
let view='face',mode='paint',hair=true,rig,action=0,angle=0
const layers=['camisa','calca','tenis']
const density={value:1},raw={value:false}
function paint(){
 return new T.ShaderMaterial({
  uniforms:{density,raw,colorScale:{value:new T.Vector3(1,1,1)}},
  vertexShader:`uniform float density;uniform bool raw;uniform vec3 colorScale;
    attribute vec3 pigment;attribute float diameter;varying vec3 rgb;
    void main(){
      if(raw&&gl_VertexID%17!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
      rgb=pigment*colorScale;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=raw?max(1.25,diameter*density*.87):max(1.75,diameter*density*1.88+.66);
    }`,
  fragmentShader:`varying vec3 rgb;
    void main(){vec2 p=gl_PointCoord-.5;if(dot(p,p)>.25)discard;gl_FragColor=vec4(rgb,1.);}`})
}
async function unpack(){
 const compressed=Uint8Array.from(atob($('data').textContent),c=>c.charCodeAt(0))
 $('data').remove()
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
 let offset=0
 for(const [key,n] of Object.entries(window.meta.counts)){
   const xyz=new Float32Array(n*3),rgb=new Uint8Array(n*3),size=new Float32Array(n)
   const src=bytes.subarray(offset,offset+10*n)
   for(let i=0;i<n;i++){
     xyz[3*i]=(src[i]+256*src[n+i])/32
     xyz[3*i+1]=(src[2*n+i]+256*src[3*n+i])/32
     xyz[3*i+2]=((src[4*n+i]+256*src[5*n+i])<<16>>16)/32
     for(let j=0;j<3;j++)rgb[3*i+j]=src[(6+j)*n+i]
     size[i]=src[9*n+i]/64
   }
   offset+=10*n
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(xyz,3))
   g.setAttribute('pigment',new T.BufferAttribute(rgb,3,true))
   g.setAttribute('diameter',new T.BufferAttribute(size,1))
   const points=new T.Points(g,paint())
   parts[key]=points;points.name=key;model.add(points)
 }
 if(offset!==bytes.length)throw Error('Contagem de gotas incompatível')
 rig=bind(parts,window.meta.eyes,paint())
}
function render(){
 if(!rig)return
 density.value=unit*renderer.domElement.height*cam.zoom/(cam.top-cam.bottom)
 raw.value=mode==='dots'
 if(raw.value)renderer.render(scene,cam)
 else draw(mode==='clay')
}
function state(){
 let n=0
 const layer=$('layer').value
 for(const [name,p] of Object.entries(parts)){
   const head=['rosto','olho','palpebra','cabelo'].includes(name)
   const repainted=name.startsWith('nova_')
   const modes={
     all:head||name==='base'||repainted,
     base:head||name==='base',
     head,clothes:repainted,cut:layers.includes(name),
     original:head||name==='pele'||layers.includes(name)
   }
   p.visible=modes[layer]&&(name!=='cabelo'||hair)
   if(repainted){
     const input=$(name.slice(5))
     const rgb=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16))
     const src=rgb(input.defaultValue)
     const dst=rgb(input.value)
     p.material.uniforms.colorScale.value.fromArray(dst.map((v,i)=>v/src[i]))
   }
   if(p.visible)n+=p.geometry.attributes.position.count
 }
 $('status').textContent=mode==='dots'?'Amostra 1 em 17':n.toLocaleString('pt-BR')+' gotas'
 for(const b of document.querySelectorAll('button[data-view],button[data-mode],button[data-angle]')){
   const [key,v]=Object.entries(b.dataset)[0]
   b.setAttribute('aria-pressed',v===String({mode,view,angle}[key]))
 }
 $('hair').setAttribute('aria-pressed',hair)
 render()
}
function frame(){
 const w=stage.clientWidth,h=stage.clientHeight
 renderer.setSize(w,h)
 const size=unit*(view==='face'?Math.max(154,128*h/w):Math.max(795,432*h/w))
 Object.assign(cam,{top:size,bottom:-size,left:-size*w/h,right:size*w/h})
 cam.updateProjectionMatrix();render()
}
function align(deg){
 angle=deg
 const a=angle*Math.PI/180
 control.target.set(0,(1458-(view==='face'?222:781))*unit,0)
 cam.position.set(4*Math.sin(a),0,4*Math.cos(a)).add(control.target)
 cam.zoom=1;cam.updateProjectionMatrix();control.update();frame();state()
}
const sliders=[...document.querySelectorAll('input[type=range]')]
function pose(){
 rig(Object.fromEntries(sliders.map(el=>[el.id,+el.value*.01])))
 render()
}
function vowel(vals){
 for(const [i,id] of ['open','round','smile'].entries())$(id).value=Math.round(vals[i]*100)
}
function stop(){cancelAnimationFrame(action);$('speak').setAttribute('aria-pressed',false)}
function play(blink){
 stop()
 const start=performance.now(),sequence='MAEIOMUAM'
 if(!blink)$('speak').setAttribute('aria-pressed',true)
 function tick(now){
   const t=(now-start)/(blink?410:320)
   if(blink){
     $('left').value=$('right').value=t>=1?0:100*Math.sin(Math.PI*t)**2
   }else{
     const i=Math.min(sequence.length-2,Math.floor(t))
     const a=vowels[sequence[i]],b=vowels[sequence[i+1]]
     vowel(a.map((v,k)=>T.MathUtils.lerp(v,b[k],T.MathUtils.smoothstep(t-i,0,1))))
   }
   pose()
   if(t<(blink?1:sequence.length-1))action=requestAnimationFrame(tick)
   else stop()
 }
 action=requestAnimationFrame(tick)
}
function exportPLY(){
 const visible=[]
 model.traverseVisible(p=>{if(p.isPoints)visible.push(p)})
 const count=visible.reduce((n,p)=>n+p.geometry.attributes.position.count,0)
 const header='ply\nformat binary_little_endian 1.0\nelement vertex '+count+'\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float spacing\nend_header\n'
 const data=new DataView(new ArrayBuffer(count*19))
 let off=0
 for(const p of visible){
   const {position,pigment,diameter}=p.geometry.attributes
   const s=p.material.uniforms.colorScale.value.toArray()
   for(let i=0;i<position.count;i++){
     data.setFloat32(off,(position.getX(i)-512)*unit,true)
     data.setFloat32(off+4,(1458-position.getY(i))*unit,true)
     data.setFloat32(off+8,position.getZ(i)*unit,true)
     for(let k=0;k<3;k++)data.setUint8(off+12+k,Math.min(255,Math.round(pigment.array[i*3+k]*s[k])))
     data.setFloat32(off+15,diameter.getX(i)*unit,true);off+=19
   }
 }
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([header,data.buffer]))
 link.download='Kaito-'+$('layer').value+'.ply';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
unpack().then(()=>{
 for(const b of document.querySelectorAll('button[data-view]'))b.onclick=()=>{view=b.dataset.view;align(angle)}
 for(const b of document.querySelectorAll('button[data-angle]'))b.onclick=()=>align(+b.dataset.angle)
 for(const b of document.querySelectorAll('button[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;state()}
 for(const [key,v] of Object.entries(vowels)){
   const b=document.createElement('button');b.textContent=key
   b.onclick=()=>{stop();vowel(v);pose()};$('vowels').append(b)
 }
 sliders.forEach(el=>el.oninput=()=>{stop();pose()})
 $('blink').onclick=()=>play(true)
 $('speak').onclick=()=>play(false)
 $('reset').onclick=()=>{stop();sliders.forEach(el=>el.value=0);pose()}
 $('layer').onchange=()=>{view=$('layer').value==='head'?'face':'body';align(angle)}
 $('hair').onclick=()=>{hair=!hair;state()}
 for(const id of layers)$(id).oninput=()=>{
   if(['base','original','head','cut'].includes($('layer').value))$('layer').value='all'
   state()
 }
 $('restore').onclick=()=>{for(const id of layers){$(id).value=$(id).defaultValue;parts['nova_'+id].material.uniforms.colorScale.value.set(1,1,1)}render()}
 $('save').onclick=exportPLY
 new ResizeObserver(frame).observe(stage)
 control.addEventListener('change',render)
 pose();align(0)
 window.__READY=true
}).catch(e=>{console.error(e);$('status').textContent=e.message})
