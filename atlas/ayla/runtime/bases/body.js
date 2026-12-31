import {relevo} from './cobre.js'
import modules from './modulos.json'
import referenceDNA from './dna/Ametista.json'
import {assembly} from './encaixe.js'
import acervo from './acervo.json'
import externa from './externa.json'
import {perfis} from './partes/perfis.js'
import {cache,paintSet} from './partes/conjunto.js'
import * as T from 'three'
import atlasData from './rest.json'
import importedData from './brasa.json'
import {atelier,corte} from './brasa.js'
export const groups=[
 ['Proporções',['idade','Idade',4,90,28],['altura','Estatura',70,225,168],['volume','Volume corporal'],['cabeca','Cabeça'],['pescoco','Pescoço'],['comprimento','Comprimento do pescoço'],['pernas','Comprimento das pernas']],
 ['Postura',['largura','Largura dos ombros'],['arco','Ombros para frente'],['queda','Queda dos ombros'],['postura','Inclinação do tronco']],
 ['Tronco',['torax','Tórax'],['cintura','Cintura'],['abdomen','Abdômen'],['peito','Volume peitoral'],['separacao','Afastamento'],['nivel','Altura peitoral']],
 ['Pelve e pernas',['quadril','Quadril'],['gluteos','Volume dos glúteos'],['elevacao','Altura dos glúteos'],['coxa','Coxas'],['panturrilha','Panturrilhas'],['tornozelo','Tornozelos'],['pe','Tamanho dos pés'],['largPe','Largura dos pés'],['basePernas','Abertura das pernas']],
 ['Braços',['abertura','Abertura dos braços'],['alcance','Altura das mãos'],['braco','Braços'],['antebraco','Antebraços'],['punho','Punhos'],['mao','Tamanho das mãos']]
]
export const fields=groups.flatMap(g=>g.slice(1))
export function defaults(sexo='F'){return {versao:1,definicao:85,sexo,...Object.fromEntries(fields.map(([k,l,a,b,v])=>[k,v??0])),altura:sexo==='F'?168:180}}
export function perfil(k){
 const {nome,...valores}=perfis[k]
 return {...defaults(k<3?'F':'M'),...valores,kit:k,cabelo:true}
}
export function sanitize(input){
 const a=Number.isInteger(input.kit)&&perfis[input.kit]&&!input.origem?perfil(input.kit):defaults(input.sexo==='M'?'M':'F')
 if(['Brasa','OrFenn'].includes(input.origem)){a.origem=input.origem;a.sexo='F';a.roupa=corte(input.roupa);a.definicao=Number.isFinite(input.definicao)?Math.max(0,Math.min(100,input.definicao)):85}
 for(let [key,l,min=-100,max=100] of fields)if(Number.isFinite(input[key]))a[key]=Math.min(max,Math.max(min,input[key]))
 if(!a.origem&&Number.isInteger(input.kit)&&input.kit>=0&&input.kit<6){a.kit=input.kit;a.sexo=a.kit<3?'F':'M';a.cabelo=input.cabelo!==false}
 if(Object.hasOwn(acervo,input.origem)){
  a.origem=input.origem;a.sexo=input.origem==='Dante'?'M':'F'
  if(!Number.isFinite(input.altura))a.altura=acervo[a.origem].altura
 }
 if(Number.isFinite(input.definicao))a.definicao=min(100,max(0,input.definicao))
 if(a.sexo==='F'&&a.kit==null&&a.origem!=='Brasa')a.roupa={...corte(input.roupa),ruivo:false}
 if(!a.origem&&a.kit==null&&Array.isArray(input.campo)&&input.campo.length<=4&&input.campo.every(l=>Array.isArray(l)&&l[0]>=10&&l[1]>=15&&l[1]<=350&&Number.isFinite(l[0])&&Number.isFinite(l[1])&&Array.isArray(l[2])&&l[2].length<=3000&&l[2].every(r=>Array.isArray(r)&&r.length===6&&r.every(t=>Number.isFinite(t)&&abs(t)<3000)))){
  if(input.modulos==="Ametista"&&a.sexo==="F")a.modulos=input.modulos
  a.campo=input.campo
  for(const k of ['rosto','tronco','bracos','pernas'])a['aj_'+k]=Number.isFinite(input['aj_'+k])?max(0,min(100,input['aj_'+k])):100
 }
 if(Object.hasOwn(acervo,input.estudo))a.estudo=input.estudo
 return a
}
const {abs,exp,max,min,sign}=Math
function g(x,r){return exp(-((x/r)**2))}
function sm(a,b,v){let t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
function mix(a,b,t){return a+(b-a)*t}
export const definition=atlasData.bones
// Compact radial basis functions on the common rest coordinates. The same
// field is evaluated at every joint and every vertex, independent of indices.
const fieldCache=new WeakMap()
function field(layers){
 if(!layers)return null
 if(fieldCache.has(layers))return fieldCache.get(layers)
 const bins=layers.map(([step,r,rows])=>{
  const lookup=new Map()
  for(const row of rows){
   const [x,y,z]=row
   for(let i=Math.floor(x/r)-1;i<=Math.floor(x/r)+1;i++)
    for(let j=Math.floor(y/r)-1;j<=Math.floor(y/r)+1;j++)
     for(let k=Math.floor(z/r)-1;k<=Math.floor(z/r)+1;k++){
      const h=i*65536+j*256+k
      if(!lookup.has(h))lookup.set(h,[])
      lookup.get(h).push(row)
     }
  }
  return {step,r,lookup}
 })
 const calc=(x,y,z)=>{
  let dx=0,dy=0,dz=0
  for(const {r,step,lookup} of bins){
   const rows=lookup.get(Math.floor(x/r)*65536+Math.floor(y/r)*256+Math.floor(z/r))
   if(!rows)continue
   let ax=0
   for(const row of rows){
    const d2=(row[0]-x)**2+(row[1]-y)**2+(row[2]-z)**2
    if(d2>=r*r)continue
    const d=Math.sqrt(d2)/r,t=1-d,w=t*t*t*t*(1+4*d)
    ax+=w*row[3];dy+=w*row[4];dz+=w*row[5]
   }
   dx+=ax*min(1,x/(step*.8))
  }
  return [dx,dy,dz]
 }
 fieldCache.set(layers,calc);return calc
}
// Constrain signed projected area against the same DNA before local fitting.
// Distribute the smallest correction along the area gradients of all corners.
function preserveArea(out,reference,idx){
 const a=new Float64Array(3),b=a.slice(),n=a.slice(),g0=a.slice(),g1=a.slice(),g2=a.slice()
 function cross(u,v,r){
  r[0]=u[1]*v[2]-u[2]*v[1];r[1]=u[2]*v[0]-u[0]*v[2];r[2]=u[0]*v[1]-u[1]*v[0]
 }
 const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
 for(let pass=0;pass<5;pass++){
  let changed=0
  for(let i=0;i<idx.length;i+=3){
   const j=3*idx[i],k=3*idx[i+1],l=3*idx[i+2]
   for(let q=0;q<3;q++){a[q]=reference[k+q]-reference[j+q];b[q]=reference[l+q]-reference[j+q]}
   cross(a,b,n)
   for(let q=0;q<3;q++){a[q]=out[k+q]-out[j+q];b[q]=out[l+q]-out[j+q]}
   cross(a,b,g0)
   const gap=.10*dot(n,n)-dot(n,g0)
   if(gap<=0)continue
   changed++
   cross(b,n,g1);cross(n,a,g2)
   for(let q=0;q<3;q++)g0[q]=-g1[q]-g2[q]
   const scale=gap*1.06/(dot(g0,g0)+dot(g1,g1)+dot(g2,g2)+1e-40)
   for(let q=0;q<3;q++){out[j+q]+=g0[q]*scale;out[k+q]+=g1[q]*scale;out[l+q]+=g2[q]*scale}
  }
  if(!changed)break
 }
}
function morph(input){
 const A=sanitize(input),u=Object.fromEntries(fields.map(([k])=>[k,A[k]/100]))
 const warp=field(A.campo)
 const kid=1-sm(4,19,A.idade),old=sm(48,90,A.idade),adult=sm(13,21,A.idade),f=A.sexo==='F'?1:0
 const sex=(f?-1:1)*(1-.91*kid),fat=u.volume,head=1+.445*kid+.115*u.cabeca
 const roll=u.arco*47+old*19,drop=29*u.queda+old*14,bend=old*43+u.postura*63
 const shoulder=sex*14-12*kid+22*u.largura+9*u.torax+6*fat
 const size=A.altura/100/(1779.8125-52)
 const height=(y)=>y-83*u.pernas*sm(408,875,y)*sm(1640,885,y)+(29+31*u.comprimento)*sm(233,353,y)*(1-sm(365,993,y))+(head-1)*(min(y,270)-52)*(1-sm(270,1779.8125,y))*(1-.28*sm(295,520,y))
 function point(X,y,z,arm,leg,out,k){
  const s=sign(X),x=abs(X),tr=1-arm-leg
  const up=sm(810,310,y),h=sm(301,224,y),n=g(y-277,54)*(1-h),sh=sm(46,181,x)*sm(282,357,y)*sm(564,393,y)
  let nx=x,ny=height(y),nz=z
  if(tr>.0001){
   let waist=g(y-663,111),hip=g(y-856,120),rib=g(y-475,139),back=sm(-1,-80,z),front=sm(0,81,z)
   let side=sm(16,108,x), girth=fat*(.14*waist+.115*hip+.06*rib)
   let width=(.207*u.pescoco+.114*sex+.052*fat+.09*kid)*n+(.142*u.torax+.058*sex)*rib+(.235*u.cintura+.055*sex+.195*kid)*waist+(.15*u.quadril-.055*sex-.105*kid)*hip+girth
   let tx=x*(1+width+h*(head-1-.073*f*g(y-238,35)))+sh*(shoulder-8*u.torax-7*sex-5*fat)
   let tz=z*(1+width*.79+h*(head-1))+front*g(y-713,107)*(30*u.abdomen+18*fat+10*kid)
   tz+=roll*sh+up*bend+old*19*g(y-200,120)
   let ty=drop*sh-10*sm(42,147,x)*g(y-346,45)
   if(y>300&&y<650&&z>0){
    if(f){
     // Re-evaluate an asymmetric cap on the native curved rib surface.
     // All three radii change together, leaving the insertion C1 continuous.
     const v=u.peito,scale=1+(v<0?.36:.19)*v
     const cx=65+15*u.separacao,cy=485-29*u.nivel+old*12
     const dx=(x-cx)/(79*scale),dy=(y-cy)/((y<cy?115:76)*scale)
     const r=dx*dx+dy*dy
     const anchor=sm(1,46,z)*sm(159,117,x)*sm(305,368,y)*sm(641,558,y)*adult
     const profile=max(0,1-r)**2
     const ridge=1+(A.definicao/100)*(.31*g(dx,.39)*g(dy,.36)-.14)
     const depth=38*(1+(v<0?.68:.62)*v)
     tz+=anchor*profile*ridge*depth*(1+width*.5)*(.45+.55*sm(0,38,x))
     tx+=anchor*profile*sm(66,110,x)*6*scale
    }else{
     let cy=451-u.nivel*37*adult,cx=74+u.separacao*19*adult
     let v=19*(1+.82*u.peito*adult)*adult+4*(1-adult)
     tz+=v*exp(-.96*(((x-cx)/62)**2+((y-cy)/64)**2)**1.24)*(1-.67*g(x,15))*front
     tx+=side*front*g(x-116,30)*g(y-cy,67)*v*.14
    }
   }
   nx+=(tx-x)*tr;ny+=ty*tr;nz+=(tz-z)*tr
  }
  if(leg>.0001){
   let thigh=g(y-1048,168),calf=g(y-1412,115),ankle=g(y-1632,66)
   let width=(u.coxa*.235+fat*.165-.047*sex)*thigh+(.23*u.panturrilha+fat*.11+sex*.042)*calf+(.21*u.tornozelo+.08*fat)*ankle
   let cx=y<1268?88+(y-887)*.074:116+min(30,(y-1268)*.085)
   let foot=sm(1654,1735,y),fs=(.22*u.pe-.05*f+.04*kid)*foot
   let shift=(17*u.quadril-6*sex+10*fat)*g(y-908,232)+max(0,u.coxa*14+fat*10)*g(y-1060,160)
   nx+=leg*(shift+u.basePernas*92*sm(987,1610,y)+.26*u.largPe*foot*(x-164)+(x-cx)*width+(x-146)*fs)
   nz+=leg*((z+19*calf)*width+(z+15)*fs)
   ny+=leg*(y-1779.8125)*fs*.59
  }
  if(y>690&&y<1150&&z<0){
   let center=886-36*u.elevacao+old*9
   let rump=(.94-.23*sex)*sm(-11,-86,z)*g(x-71,64)
   nz-=rump*((27+22*u.gluteos+10*fat)*g(y-center,80)-14*g(y-886,92))
   ny-=rump*13*u.elevacao*g(y-899,105)
  }
  if(arm>.0001){
   let hand=sm(737,805,y),upper=g(y-493,104),fore=g(y-665,69),wrist=g(y-757,41)
   let width=upper*(.252*u.braco+.126*sex+.13*fat)+fore*(.22*u.antebraco+.08*sex+.11*fat)+wrist*(.196*u.punho+.06*sex+.08*fat)+(.08*fat+.095*sex)*g(y-403,62)
   let cx=y<593?180+.4*(y-393):260+.7*(y-593),cz=y<593?-5:-12+.26*(y-593)
   let scale=(.185*u.mao+.045*sex-.08*kid)*hand
   // Move the limb axis and rotate the transverse section with its tangent.
   const t=min(1,max(0,(y-390)/411)),blend=t*t*(3-2*t),slope=6*t*(1-t)/411
   const dx=78*u.abertura,dy=-140*u.alcance,lean=.4+.3*sm(550,635,y)
   const turn=Math.atan2(lean+slope*dx,1+slope*dy)-Math.atan(lean)
   const radial=(x-cx)/(1+lean*lean)
   const crossX=radial*(Math.cos(turn)-1-lean*Math.sin(turn))
   const crossY=radial*(-Math.sin(turn)-lean*(Math.cos(turn)-1))
   let ax=x+dx*blend+crossX+shoulder+fat*10*g(y-580,150)+(x-cx)*width+(x-390)*scale
   let az=z+roll+bend+(z-cz)*width+(z-37)*scale
   let ay=y+dy*blend+crossY+height(384)-384+drop-10*g(y-346,45)+(y-777)*scale-50*kid*sm(400,780,y)
   nx+=arm*(ax-x);nz+=arm*(az-z);ny+=arm*(ay-height(y))
  }
  if(A.kit!=null&&y>295&&y<510){
   const trapezio=(14+7*u.pescoco+5*u.braco)*g(x-54,68)*sm(295,336,y)
   ny+=(8*sm(114,182,x)-trapezio)*g(y-349,74)
  }
  if(warp){
   const v=warp(x,y,z),body=mix(A.aj_rosto,A.aj_tronco,sm(255,330,y))
   const w=mix(mix(body,A.aj_pernas,sm(810,1020,y)),A.aj_bracos,arm)*.01*1727.8125/1705.6
   nx+=v[0]*w;ny+=v[1]*w;nz+=v[2]*w
  }
  out[k]=nx*s*size;out[k+1]=(1779.8125-ny)*size;out[k+2]=nz*size
 }
 return {point,size}
}
export function create(input,{geometryOnly=false}={}){
 input=sanitize(input)
 const joined=!!input.modulos,item=acervo[input.origem],external=input.origem==='OrFenn',imported=!!item||external||input.origem==='Brasa',kit=input.kit,data=joined?modules:item||(external?externa:imported?importedData:kit==null?atlasData:cache[kit]),definition=data.bones
 const raw=k=>Uint8Array.from(atob(data[k]),c=>c.charCodeAt(0))
const attach=joined?assembly(data,raw,atlasData,referenceDNA,morph,preserveArea):null
const rest=Float32Array.from(new Int16Array(raw('p').buffer),v=>v/16),idx=imported?new Uint16Array(raw('i').buffer):new Uint32Array(raw('i').buffer),region=raw('regions')
for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]]
const weights=Float32Array.from(new Uint16Array(raw('weights').buffer),v=>v/65535),indices=new Uint16Array(raw('ids'))
const shoulderIds=[],shoulderEdges=[]
for(let j=0;j<rest.length;j+=3)if(abs(rest[j])>66&&abs(rest[j])<303&&rest[j+1]>294&&rest[j+1]<580)shoulderIds.push(j/3)
for(let j=0;j<idx.length;j++){
 const v=idx[j]
 if(abs(rest[3*v])>66&&abs(rest[3*v])<303&&rest[v*3+1]>294&&rest[v*3+1]<580)shoulderEdges.push(3*v,3*idx[j%3===2?j-2:j+1])
}
const degree=new Float32Array(rest.length/3)
for(let j=0;j<idx.length;j++)degree[idx[j]]++
function relax(v,buf,steps){
 for(let t=0;t<steps;t++){
  buf.fill(0)
  for(let i=0;i<idx.length;i++){
   let j=3*idx[i],k=3*idx[i%3===2?i-2:i+1]
   for(let c=0;c<3;c++)buf[j+c]+=v[k+c]
  }
  for(let i=0;i<v.length;i+=3){
   let y=rest[i+1],a=(y<283||y>1630||abs(rest[i])>356)?.06:.43
   for(let c=0;c<3;c++)v[i+c]+=a*(buf[i+c]/degree[i/3]-v[i+c])
  }
 }
}

 const src=external?new Float32Array(raw('src').buffer):imported?Float32Array.from(new Int16Array(raw('src').buffer),v=>v/16):null
 const neutral=morph(defaults(input.origem==='Dante'?'M':'F'))
 const tmp=[]
 function adapt(point,size,X,y,z,arm,leg,out,k,source,off){
   point(X,y,z,arm,leg,out,k)
   if(!imported)return
   neutral.point(X,y,z,arm,leg,tmp,0)
   const scale=size*1727.8125/1740
   for(let j=0;j<3;j++){
    let r=source[off+j]
    if(j===1)r=1753-r
    out[k+j]+=(r*scale-tmp[j]*size/neutral.size)
   }
 }

 const geo=new T.BufferGeometry(),N=rest.length/3
 const pos=new T.BufferAttribute(new Float32Array(rest.length),3),colors=new Float32Array(rest.length)
 geo.setIndex(new T.BufferAttribute(idx,1))
 geo.setAttribute('position',pos);geo.setAttribute('skinIndex',new T.BufferAttribute(indices,4));geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
 const back=[0,1].map(()=>new T.BufferAttribute(new Float32Array(rest.length),3))
 back[0].name='Lat_L';back[1].name='Lat_R'
 const correctors=Array.from({length:4},(_,i)=>{
  let a=new T.BufferAttribute(new Float32Array(rest.length),3);a.name=['Shoulder_T_L','Shoulder_T_R','Shoulder_Up_L','Shoulder_Up_R'][i];return a
 })
 geo.morphAttributes.position=[...back,...correctors];geo.morphTargetsRelative=true
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.87})
 const mesh=new T.SkinnedMesh(geo,material);mesh.frustumCulled=false;mesh.name='AtlasBody'
 const bones=definition.map(({name})=>{let b=new T.Bone();b.name=name;return b}),map=Object.fromEntries(bones.map(b=>[b.name,b]))
 definition.forEach(({parent},i)=>(parent<0?mesh:bones[parent]).add(bones[i]))
 const skeleton=new T.Skeleton(bones)
 mesh.normalizeSkinWeights()
 const uv=new Float32Array(N*2)
 for(let j=0;j<N;j++){
  let k=j*3,y=rest[k+1],arm=region[j*2]/255
  uv[j*2]=.1+.8*arm;uv[j*2+1]=1-y/1800
 }
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 material.vertexColors=false
 const wearable=input.sexo==='F'&&kit==null
 let pattern=external?new Float32Array(raw('pattern').buffer):src
 if(wearable&&!imported){
  pattern=rest.slice()
  for(let k=0;k<rest.length;k+=3){
   const y=rest[k+1],a=region[k/3*2]/255
   pattern[k]*=mix(.81+.17*sm(560,855,y),.89,a)
   pattern[k+1]=y-39*sm(50,365,y)+20*g(y-435,90)-56*g(y-875,274)
  }
 }
 const roupa=wearable&&!geometryOnly?atelier(geo,mesh,uv,pattern,idx,map.Head,input.origem!=='Brasa'):null
 material.map=geometryOnly?null:roupa?roupa.skin[0].tex:training()
 let garment=material.map,parts
 const edit=new Float32Array(rest.length)
 const base=new Float32Array(rest)
 relax(base,edit,5)
 if(!roupa)for(let j=0;j<N;j++)uv[j*2+1]=1-base[3*j+1]/1800
 if(kit!=null){
  parts=paintSet(kit,raw,geo,uv,training,map.Head)
  material.vertexColors=true
  material.map=garment=parts.tex
 }
 // Brasa, in source millimetres. Rebuild the local surface in coordinates
 // (width, height, relief above ribs). Integrate a smooth contraction field
 // from rest every time so intermediate settings do not accumulate errors.
 function rebuildChest(spec,k,size){
  const X=abs(src[k]),Y=src[k+1],Z=src[k+2]
  if(X>=148||Y<=310||Y>=586||Z<=12)return
  const adult=sm(13,21,spec.idade),unit=1727.8125/1740
  const h=Y-460,t=h/(h<0?91:61),radial=((X-57)/73)**2+t*t
  const arc=sm(1.53,0,radial)*(1-.31*min(radial,1.53))
  const front=sm(28,83,Z)*sm(134,105,X)*sm(330,381,Y)
  const depth=19*arc*(.42+.58*sm(0,44,X))-1.6*g(X,20)*g(h,54)
  const dy=Y-461.25,dx=X-58.125
  const radius=Math.hypot(dx*.93,dy*(dy<0?.92:1.14))
  const envelope=130.005-.49*(Math.hypot(radius,8)-8)
  const trim=max(0,Z+depth*unit-envelope)*sm(80,43,radius)
  const strength=item?((spec.definicao??85)-85)/85:1
  let x=X,y=Y+strength*adult*front*arc*3.8/unit
  const ribs=(a,b)=>86-.00365*a*a-.00112*(b-456)**2
  let relief=Z+strength*adult*front*(depth-trim*(item?1:(spec.definicao??85)/85))/unit-ribs(x,y)
  const v=spec.peito/100,shift=spec.separacao*.16,lift=spec.nivel*.29
  if(v||shift||lift){
   const steps=8,rate=Math.log(1+v*(v<0?.64:.53))
   for(let i=0;i<steps;i++){
    const w=adult*sm(310,380,y)*sm(586,521,y)*sm(148,117,x)*sm(12,46,relief+ribs(x,y))/steps
    const local=w*sm(-26,19,relief)*sm(156,89,x)*sm(326,407,y)*sm(574,496,y)
    const cx=58+shift*i/steps,cy=464-lift*i/steps
    x+=local*sm(0,40,x)*(shift+(x-cx)*v*(v<0?.41:.17))
    y+=local*(-lift+(y-cy)*v*(v<0?.44:.18))
    relief*=Math.exp(rate*w*sm(-20,8,relief))
   }
  }
  const scale=size*unit
  pos.array[k]+=scale*sign(src[k])*(x-X)
  pos.array[k+1]-=scale*(y-Y)
  pos.array[k+2]+=scale*(ribs(x,y)+relief-Z)
 }
 function fit(spec){
  geo.dispose() // Refresh Three's cached morph texture after each change of proportions.
  const brasa=imported&&!external&&spec.sexo==="F"
  const {point,size}=morph(brasa?{...spec,peito:0,separacao:0,nivel:0}:spec)
  bones.forEach(b=>b.rotation.set(0,0,0))
  for(let j=0;j<N;j++){
   let k=j*3,x=rest[k],y=rest[k+1],z=rest[k+2],a=region[j*2]/255,b=region[j*2+1]/255
   adapt(point,size,x,y,z,a,b,pos.array,k,src,k)
   if(brasa)rebuildChest(spec,k,size)
   if(y>330&&y<694&&z<36){
    let m=size*(1-a)*g(y-490,99)*sm(18,124,abs(x))*sm(36,-76,z)
    let target=back[x>0?0:1]
    target.setXYZ(j,Math.sign(x)*m*19,m*13,-m*13)
   }
  }
  const align=attach?.(spec,pos.array)
  if(!imported&&!joined)relax(pos.array,edit,5)
  if(spec.campo&&!joined){
   const ref=pos.array.slice(),plain=morph({...spec,campo:undefined})
   for(let k=0,j=0;k<ref.length;k+=3,j+=2)plain.point(rest[k],rest[k+1],rest[k+2],region[j]/255,region[j+1]/255,ref,k)
   relax(ref,edit,5);preserveArea(pos.array,ref,idx)
  }
  pos.needsUpdate=true;back.forEach(a=>a.needsUpdate=true)
  geo.computeVertexNormals()
  // Smooth only the normals of the upper trunk, holding the surface fixed.
  const norm=geo.attributes.normal
  for(let pass=0;pass<4;pass++){
   edit.fill(0)
   for(let j=0;j<idx.length;j++){
    const k=idx[j]*3,l=idx[j%3===2?j-2:j+1]*3
    if(rest[k+1]<300||rest[k+1]>650)continue
    for(let r=0;r<3;r++)edit[k+r]+=norm.array[l+r]
   }
   for(let j=0;j<N;j++){
    const k=3*j,x=abs(rest[k]),y=rest[k+1]
    if(x>180||y<305||y>640)continue
    const blend=.42*sm(305,397,y)*sm(640,555,y)*sm(180,142,x)
    for(let r=0;r<3;r++)norm.array[k+r]+=blend*(edit[k+r]/degree[j]-norm.array[k+r])
   }
   geo.normalizeNormals()
  }
  geo.computeBoundingBox();geo.computeBoundingSphere()
  let pts=definition.map(({name,pos:p,source})=>{
   let arm=/_(Shoulder|UpperArm|Forearm|Hand|Twist|Thumb|Index|Middle|Ring|Pinky)/.test(name)
   let leg=/_(Thigh|Shin|Foot|Ball|Toe)/.test(name)
   let q=[];adapt(point,size,...p,+arm,+leg,q,0,source,0);return new T.Vector3(...q)
  })
  align?.(pts)
  if(roupa){

   const scale=size*1727.8125/1740
   roupa.hair.scale.setScalar(scale*(1+.115*spec.cabeca/100+.445*(1-sm(4,19,spec.idade))))
   roupa.hair.position.set(0,220,11).multiplyScalar(roupa.hair.scale.x)
  }
  if(parts){
   const scale=size*(1+.445*(1-sm(4,19,spec.idade))+.115*spec.cabeca/100)
   const offset=[];point(0,172,8,0,0,offset,0)
   parts.root.scale.setScalar(scale)
   parts.root.position.set(...offset).sub(pts[7])
   parts.locks.visible=spec.cabelo!==false
   for(let j=0;j<N;j++)if(j>=data.bodyCount&&j<data.headStop){
    pos.setXYZ(j,rest[3*j]*scale,offset[1]-(rest[3*j+1]-172)*scale,offset[2]+(rest[3*j+2]-8)*scale)
   }
   // The seven welded neck rings interpolate between the rigid skull and the fitted clavicles.
   for(let j=data.headStop;j<data.headStop+560;j++){
    const t=(1+Math.floor((j-data.headStop)/80))/8,k=3*j
    const x=rest[k],y=rest[k+1],z=rest[k+2]
    const alpha=sm(.05,.97,t)
    const top=[x*scale,offset[1]-(y-172)*scale,offset[2]+(z-8)*scale]
    const q=[];point(x,290,z,0,0,q,0)
    q[1]+=(290-y)*size
    for(let c=0;c<3;c++)pos.array[k+c]=mix(q[c],top[c],alpha)
   }
   geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox()
  }
  definition.forEach(({parent},i)=>{bones[i].position.copy(pts[i]);if(parent>=0)bones[i].position.sub(pts[parent])})
  mesh.updateMatrixWorld(true);skeleton.calculateInverses();mesh.bind(skeleton,new T.Matrix4())
  mesh.userData={dna:sanitize(spec)};if(external){mesh.userData.credit=externa.credit;mesh.name="Female_Base_Model"}
  hipY=map.Hips.position.y
  corrective(75,0);corrective(146,2);pose()
  roupa?.draw(corte(spec.roupa),true)
  if(parts?.express)facial=relevo(mesh,parts.coords,parts.mouth,.001)
  else if(roupa?.express)facial=relevo(mesh,i=>[src[i*3],src[i*3+1]-157,src[i*3+2]],63,.001)
 }
 function corrective(angle,offset){
  pose({abrir:angle})
  let current=pos.array.slice(),next=current.slice(),vec=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix4(),inv=new T.Matrix3()
  // Smooth the deformed shoulder in pose space, then move each delta back into bind space.
  const posed=pos.array.slice()
  function blended(j){
   m.elements.fill(0)
   for(let k=j*4;k<j*4+4;k++){
    if(!weights[k])continue
    n.fromArray(skeleton.boneMatrices,indices[k]*16)
    for(let z=0;z<16;z++)m.elements[z]+=weights[k]*n.elements[z]
   }
   return m
  }
  for(let j=0;j<N;j++){
   let x=abs(rest[3*j]),y=rest[3*j+1]
   if(x>40&&x<340&&y>264&&y<620){
    vec.fromBufferAttribute(pos,j).applyMatrix4(blended(j)).toArray(posed,3*j)
   }
  }
  current.set(posed)
  for(let t=0;t<21;t++){
   next.fill(0)
   for(let k=0;k<shoulderEdges.length;k+=2){
    let j=shoulderEdges[k],a=shoulderEdges[k+1]
    next[j]+=current[a];next[j+1]+=current[a+1];next[j+2]+=current[a+2]
   }
   for(let j of shoulderIds)for(let k=j*3;k<j*3+3;k++)current[k]+=.58*(next[k]/degree[j]-current[k])
  }
  for(let j of shoulderIds){
   let k=j*3,x=abs(rest[k]),y=rest[k+1],s=rest[k]>0?0:1
   let weight=sm(85,129,x)*sm(272,217,x)*sm(531,436,y)*sm(297,326,y)
   vec.set(current[k]-posed[k],current[k+1]-posed[k+1],current[k+2]-posed[k+2])
   vec.applyMatrix3(inv.setFromMatrix4(blended(j)).invert()).clampLength(0,.025).multiplyScalar(weight)
   correctors[offset+s].setXYZ(j,...vec)
  }
  for(let a of correctors)a.needsUpdate=true
 }
 let hipY=0,facial=null
 fit(input)
 function pose(p={},dt=0){
  map.Hips.position.y=hipY+(p.salto||0)
  bones.forEach(b=>b.rotation.set(0,0,0))
  const rad=Math.PI/180
  map.Waist.rotation.y=(p.giro||0)*rad*.6;map.Spine.rotation.y=(p.giro||0)*rad*.4
  map.Waist.rotation.x=(p.flexao||0)*rad*.52;map.Spine.rotation.x=(p.flexao||0)*rad*.48
  map.Neck.rotation.y=(p.olhar||0)*rad
  for(let [prefix,s] of [['L_',1],['R_',-1]]){
   let q={...p,...p[prefix[0]]},bone=k=>map[prefix+k]
   let a=q.abrir||0,cl= Math.max(0,a-20)*.215
   bone('Clavicle').rotation.z=s*cl*rad
   bone('Shoulder').rotation.z=s*(a-cl)*rad*.44
   bone('UpperArm').rotation.z=s*(a-cl)*rad*.56
   bone('UpperArm').rotation.x=-(q.frente||0)*rad
   bone('Forearm').rotation.x=-(q.cotovelo||0)*rad
   bone('Twist').rotation.y=s*(q.torcao||0)*rad*.6
   bone('Hand').rotation.y=s*(q.torcao||0)*rad*.4
   bone('Hand').rotation.x=-(q.pulso||0)*rad
   bone('Thigh').rotation.x=-(q.perna||0)*rad
   bone('Shin').rotation.x=(q.joelho||0)*rad
   bone('Foot').rotation.x=(q.pe||0)*rad
   bone('Ball').rotation.x=-(q.apoio||0)*rad
   ;['Thumb','Index','Middle','Ring','Pinky'].forEach((name,i)=>{
    let curl=(q['mao'+i]??q.dedos??0)*.01
    for(let j=1;j<=3;j++){
     let b=bone(name+j),ang=curl*[0,.72,1.06,.63][j],t=[1.49,.66,.41,.22,-.07][i]
     b.setRotationFromAxisAngle(external?new T.Vector3(0,0,s):new T.Vector3(-Math.cos(t),-s*Math.sin(t),0),i?ang:ang*.56)
    }
    for(let j=1;j<=2;j++)bone('Toe'+(i+1)+'_'+j).rotation.x=-(q['pe'+i]??q.artelhos??0)*.01*(j===1?.35:.21)
   })
   let k=s===1?0:1
   mesh.morphTargetInfluences[k]=sm(15,129,a)
   mesh.morphTargetInfluences[k+2]=sm(0,75,a)*(1-sm(75,146,a))
   mesh.morphTargetInfluences[k+4]=sm(75,146,a)
  }
  mesh.updateMatrixWorld(true);skeleton.update();roupa?.cloth.step(dt)
 }
 pose()
 function express({e,nod=0,turn=0,tilt=0}){
  if(!facial)return
  facial(e);(parts?.express||roupa?.express)(e)
  map.Head.rotation.set(nod,turn,tilt)
  mesh.updateMatrixWorld(true)
 }
 return {mesh,fit,pose,bones,map,garment,parts,roupa,express}
}

function training(skin='#d7c6ae'){
 let canvas=document.createElement('canvas');canvas.width=256;canvas.height=1800
 let c=canvas.getContext('2d')
 function band(y,h,color,w=256){c.fillStyle=color;c.fillRect(0,y,w,h)}
 band(0,1800,skin);band(314,216,'#266864');band(520,5,'#7fb4a3')
 band(518,272,'#266864',146);band(313,7,'#14494b')
 band(770,345,'#213741',146);band(770,24,'#142934',146);band(1107,4,'#507071',146)
 const m=new T.CanvasTexture(canvas);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
}
