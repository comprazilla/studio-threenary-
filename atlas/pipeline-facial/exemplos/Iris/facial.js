import * as T from 'three'
export function morfes(G,D){
 if(!D.morfes)return
 G.morphTargetsRelative=true
 G.morphAttributes.position=Object.entries(D.morfes).map(([name,v])=>{
  const a=new T.Float32BufferAttribute(D.f.flatMap(f=>f.flatMap(i=>[v[i][0],-v[i][1],v[i][2]])),3)
  a.name=name
  return a
 })
}
export function facial(D,head,pivot,py,tex,clay,draw){
 if(!D.globo)return ()=>{}
 const [x,y,z,rx,ry,rz,k]=D.globo
 const eyes=[]
 for(const s of [-1,1]){
  const geom=new T.SphereGeometry(1,80,56),unit=geom.attributes.position.clone()
  const pos=geom.attributes.position,uv=geom.attributes.uv
  function project(i,yaw,pitch){
   const a=new T.Vector3().fromBufferAttribute(unit,i).applyEuler(new T.Euler(pitch,yaw,0))
   // Bacia central côncava, com transição suave para o globo oculto.
   const fundo=rz-7.5+8*(a.x*a.x+a.y*a.y)
   const cap=a.z*rz
   const altura=Math.min(cap,fundo)-.75*Math.max(0,1-Math.abs(cap-fundo)/3)**2
   return [s*x+a.x*rx,py-y+a.y*ry,z+altura+k*s*a.x*rx]
  }
  for(let i=0;i<pos.count;i++){
   const p=project(i,0,0)
   pos.setXYZ(i,...p)
   uv.setXY(i,...tex.uv(p[0],py-p[1],p[2],1))
  }
  const occlusion=[]
  for(let i=0;i<pos.count;i++){
   const u=unit.getX(i),v=unit.getY(i)
   const light=1-.43*T.MathUtils.smoothstep(Math.abs(u),.29,.87)-.34*T.MathUtils.smoothstep(v,.04,.57)
   occlusion.push(light,light,light)
  }
  geom.setAttribute('color',new T.Float32BufferAttribute(occlusion,3))
  geom.computeVertexNormals()
  geom.morphTargetsRelative=true
  geom.morphAttributes.position=[['left',.24,0],['right',-.24,0],['up',0,-.21],['down',0,.21]].map(([name,yaw,pitch])=>{
   const arr=pos.clone();arr.name=name
   for(let i=0;i<pos.count;i++){
    const q=project(i,yaw,pitch),p=project(i,0,0)
    arr.setXYZ(i,...q.map((v,j)=>v-p[j]))
   }
   return arr
  })
  const mat=new T.MeshStandardMaterial({map:tex.map,vertexColors:true,roughness:1})
  const eye=new T.Mesh(geom,mat);eye.name=s>0?'Olho_L':'Olho_R'
  eyes.push({eye,mat});pivot.add(eye)
 }
 const panel=document.createElement('details')
 panel.style.cssText='position:fixed;left:12px;top:24%;background:#fffdf7ed;border-radius:12px;padding:12px;font:13px system-ui;max-height:50vh;overflow:auto'
 panel.innerHTML='<summary style="cursor:pointer">Expressões</summary>'
 document.querySelector('footer').append(panel)
 const sliders={}
 function set(name,value,quiet=false){
  if(name==='Olhar'||name==='Altura'){
   let names=name==='Olhar'?['left','right']:['up','down']
   for(const {eye} of eyes)names.forEach((k,i)=>eye.morphTargetInfluences[eye.morphTargetDictionary[k]]=Math.max(0,i?-value:value))
  }else head.morphTargetInfluences[head.morphTargetDictionary[name]]=value
  sliders[name].value=value
  if(!quiet)draw()
 }
 const labels={blink_L:'Piscar E',blink_R:'Piscar D'}
 for(const name of ['Olhar','Altura',...Object.keys(head.morphTargetDictionary)]){
  const label=document.createElement('label')
  label.style.cssText='display:grid;margin-top:7px'
  label.textContent=labels[name]||name
  const inp=document.createElement('input');inp.type='range';inp.min=name==='Olhar'||name==='Altura'?-1:0;inp.max=1;inp.step=.01;inp.value=0
  sliders[name]=inp;inp.oninput=()=>{if(name==='Olhar'||name==='Altura')fixar(false);set(name,+inp.value)}
  label.append(inp);panel.append(label)
 }
 const reset=()=>Object.keys(sliders).filter(n=>+sliders[n].value!==0).forEach(n=>set(n,0))
 let btn=document.createElement('button');btn.textContent='Neutro';btn.onclick=reset;panel.append(btn)
 const toggle=document.createElement('button')
 toggle.id='foco'
 document.querySelector('header').lastElementChild.append(toggle)
 let follow=false, manual=false,active=false, goalX=0,goalY=0,px=0,py2=0,prev=0
 function label(){
  toggle.textContent=manual?'Olhar · Manual':follow?'Olhar · Mouse':'Olhar · Câmera'
  toggle.title=follow||manual?'F · Olhar para a câmera':'F · Seguir o ponteiro'
  toggle.setAttribute('aria-pressed',String(!manual&&!follow))
 }
 function fixar(){manual=true;follow=false;active=false;label()}
 function switchMode(){
  follow=!manual&&!follow;manual=false;active=false;label()
  set('Olhar',0,true);set('Altura',0)
 }
 label();toggle.onclick=switchMode
 window.addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)switchMode()})
 const dir=new T.Vector3(),inverse=new T.Quaternion()
 window.focarCamera=cam=>{
  if(follow||manual)return
  // Câmera ortográfica: a direção dos raios independe da posição da cabeça.
  pivot.getWorldQuaternion(inverse).invert()
  cam.getWorldDirection(dir).negate().applyQuaternion(inverse)
  const visible=T.MathUtils.smoothstep(dir.z,-.32,.05)
  const yaw=Math.atan2(dir.x,Math.max(.01,dir.z))
  const pitch=Math.asin(T.MathUtils.clamp(dir.y,-1,1))
  const ax=Math.tanh(yaw*2.55),ay=Math.tanh(pitch*3.1)
  const scale=visible/Math.max(1,Math.hypot(ax,ay))
  set('Olhar',scale*ax,true);set('Altura',scale*ay,true)
 }
 const screen=document.querySelector('canvas')
 screen.addEventListener('pointermove',e=>{
  if(!follow||e.buttons||e.pointerType==='touch')return
  px=e.clientX;py2=e.clientY;active=true
 })
 screen.addEventListener('pointerdown',()=>active=false)
 const read=()=>[...eyes[0].eye.morphTargetInfluences]
 window.estadoOlhar=read
 window.seguir=(t,cam)=>{
  const dt=Math.min(80,t-prev);prev=t
  if(!active||!follow)return
  const c=new T.Vector3(0,py-y,z+rz).applyMatrix4(pivot.matrixWorld).project(cam)
  const dx=px/innerWidth*2-1-c.x,dy=1-py2/innerHeight*2-c.y
  const side=new T.Vector3(1,0,0).transformDirection(pivot.matrixWorld).transformDirection(cam.matrixWorldInverse)
  goalX=.94*Math.tanh(1.6*dx)*side.x
  goalY=.88*Math.tanh(1.65*dy)
  const [l,r,u,d]=read(),gx=l-r,gy=u-d
  if(Math.abs(goalX-gx)+Math.abs(goalY-gy)<.002)return
  const a=1-Math.exp(-dt/68)
  set('Olhar',gx+a*(goalX-gx),true);set('Altura',gy+a*(goalY-gy))
 }
 btn.onclick=()=>{manual=false;active=false;reset();label();draw()}
 window.poseFacial=(name,value)=>{if(name==='Olhar'||name==='Altura')fixar();set(name,value)};window.controles=sliders;window.neutro=reset
 return mode=>{
  if(mode===3||mode===-1){active=false;reset()}
  panel.hidden=mode===3
  for(const {eye,mat} of eyes)eye.material=mode>0?clay:mat
 }
}
