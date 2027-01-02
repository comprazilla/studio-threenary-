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
   return [s*x+a.x*rx,py-y+a.y*ry,z+a.z*rz+k*s*a.x*rx]
  }
  for(let i=0;i<pos.count;i++){
   const p=project(i,0,0)
   pos.setXYZ(i,...p)
   uv.setXY(i,...tex.uv(p[0],py-p[1],p[2],1))
  }
  geom.computeVertexNormals()
  geom.morphTargetsRelative=true
  geom.morphAttributes.position=[['left',.21,0],['right',-.21,0],['up',0,-.21],['down',0,.21]].map(([name,yaw,pitch])=>{
   const arr=pos.clone();arr.name=name
   for(let i=0;i<pos.count;i++){
    const q=project(i,yaw,pitch),p=project(i,0,0)
    arr.setXYZ(i,...q.map((v,j)=>v-p[j]))
   }
   return arr
  })
  const mat=new T.MeshStandardMaterial({map:tex.map,roughness:.58})
  const eye=new T.Mesh(geom,mat);eye.name=s>0?'Olho_L':'Olho_R'
  eyes.push({eye,mat});pivot.add(eye)
 }
 const panel=document.createElement('details')
 panel.style.cssText='position:fixed;left:12px;top:24%;background:#fffdf7ed;border-radius:12px;padding:12px;font:13px system-ui;max-height:50vh;overflow:auto'
 panel.innerHTML='<summary style="cursor:pointer">Expressões</summary>'
 document.querySelector('footer').append(panel)
 const sliders={}
 function set(name,value){
  if(name==='Olhar'||name==='Altura'){
   let names=name==='Olhar'?['left','right']:['up','down']
   for(const {eye} of eyes)names.forEach((k,i)=>eye.morphTargetInfluences[eye.morphTargetDictionary[k]]=Math.max(0,i?-value:value))
  }else head.morphTargetInfluences[head.morphTargetDictionary[name]]=value
  sliders[name].value=value
  draw()
 }
 const labels={blink_L:'Piscar E',blink_R:'Piscar D'}
 for(const name of ['Olhar','Altura',...Object.keys(head.morphTargetDictionary)]){
  const label=document.createElement('label')
  label.style.cssText='display:grid;margin-top:7px'
  label.textContent=labels[name]||name
  const inp=document.createElement('input');inp.type='range';inp.min=name==='Olhar'||name==='Altura'?-1:0;inp.max=1;inp.step=.01;inp.value=0
  sliders[name]=inp;inp.oninput=()=>set(name,+inp.value)
  label.append(inp);panel.append(label)
 }
 const reset=()=>Object.keys(sliders).filter(n=>+sliders[n].value!==0).forEach(n=>set(n,0))
 let btn=document.createElement('button');btn.textContent='Neutro';btn.onclick=reset;panel.append(btn)
 window.poseFacial=set;window.controles=sliders;window.neutro=reset
 return mode=>{
  if(mode===3||mode===-1)reset()
  panel.hidden=mode===3
  for(const {eye,mat} of eyes)eye.material=mode>0?clay:mat
 }
}
