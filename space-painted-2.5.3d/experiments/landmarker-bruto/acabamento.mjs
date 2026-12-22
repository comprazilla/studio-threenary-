import * as T from 'three'
import {eyes} from './eyes.mjs'

// Pigmentos calculados em coordenadas locais da face em repouso.
function pigment(geo){
 const n=1536, px=n/2
 const rgb=new Uint8Array(n*n*4)
 for(let i=0;i<rgb.length;i+=4){rgb[i]=255;rgb[i+1]=218;rgb[i+2]=193;rgb[i+3]=255}
 const p=i=>new T.Vector3().fromBufferAttribute(geo.attributes.position,i)
 function dab({x,y},rx,ry,col,alpha=1,soft=.2){
   x=(1+x)*px;y=(1+y)*px;rx*=px;ry*=px
   if(rx<=0||ry<=0)return
   for(let j=Math.max(0,Math.floor(y-ry));j<=Math.min(n-1,y+ry);j++){
    for(let i=Math.max(0,Math.floor(x-rx));i<=Math.min(n-1,x+rx);i++){
      const d=((i-x)/rx)**2+((j-y)/ry)**2
      if(d>=1)continue
      const a=alpha*Math.min(1,(1-d)/soft)
      const k=4*(j*n+i)
      for(let c=0;c<3;c++)rgb[k+c]=Math.round(rgb[k+c]*(1-a)+col[c]*a)
    }
   }
 }
 function line(points,radii,color,aspect=1){
   const path=new T.CatmullRomCurve3(points,false,'catmullrom',.35)
   const steps=Math.ceil(path.getLength()*px*1.5)
   for(let i=0;i<=steps;i++){
     const t=i/steps,u=t*(radii.length-1),k=Math.min(Math.floor(u),radii.length-2)
     const r=T.MathUtils.lerp(radii[k],radii[k+1],u-k)
     dab(path.getPoint(t),r*aspect,r,color)
   }
 }
 const ink=[46,25,37]
 for(const [side,upper,lower,brow,nostril] of [
   [-1,[33,246,161,160,159,158,157,173,133],[33,7,163,144,145,153,154,155,133],[46,53,52,65,55], [98,60,97]],
   [1,[263,466,388,387,386,385,384,398,362],[263,249,390,373,374,380,381,382,362],[276,283,282,295,285],[327,290,326]]
 ]){
   const move=(v,x,y)=>v.clone().add(new T.Vector3(x*side,y,0))
   const top=upper.map(p),bottom=lower.map(p)
   dab(move(bottom[4],.045,-.09),.26,.125,[245,127,130],.40,1)
   dab(move(top[4],0,.015),.25,.11,[182,85,90],.47,1)
   line(brow.map(p),[0,.012,.021,.023,.009],[83,44,45])
   line(top.slice(1,7).map(v=>move(v,0,.046)),[0,.004,.006,.005,.003,0],[161,78,69])
   line([move(top[0],.065,.048),...top],[0,.017,.021,.022,.020,.016,.012,.008,.005,0],ink)
   line(bottom,[.011,.008,.006,.004,.003,.002,.001,0,0],ink)
   for(const i of [1,2,3])line([top[i],move(top[i],.05-i*.007,.038+i*.002)],[.011,0],ink)
   line(nostril.map(p),[0,.007,0],[145,70,60])
 }
 dab(p(1),.115,.082,[239,135,116],.52,1)
 dab(p(4),.025,.013,[255,244,215],.95,.8)
 const lip=[61,185,40,39,37,0,267,269,270,409,291].map(p)
 const seam=[78,191,80,81,82,13,312,311,310,415,308].map(p)
 const base=[61,146,91,181,84,17,314,405,321,375,291].map(p)
 dab(p(13),.24,.105,[234,117,105],.58,1)
 for(const [edge,col] of [[base,[240,139,123]],[lip,[201,93,94]]]){
   for(let j=0;j<=32;j++)line(seam.map((v,k)=>v.clone().lerp(edge[k],j/32)),[.001,.004,.003,.004,.001],col)
 }
 line(seam,[.004,.007,.005,.007,.004],[94,30,46])
 dab(p(14).lerp(p(17),.56),.044,.008,[255,219,185],.9,.7)
 const map=new T.DataTexture(rgb,n,n,T.RGBAFormat)
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}
export function finish(geo){
 // Suaviza apenas a iluminação. O modo bruto conserva as normais originais.
 const normals=geo.attributes.normal
 const adjacent=Array.from({length:normals.count},()=>new Set())
 const ids=geo.index.array
 for(let i=0;i<ids.length;i+=3){
   for(const a of ids.slice(i,i+3))for(const b of ids.slice(i,i+3))if(a!==b)adjacent[a].add(b)
 }
 const soft=normals.clone()
 for(const [i,neighbors] of adjacent.entries()){
   const sum=new T.Vector3()
   for(const j of neighbors)sum.add(new T.Vector3().fromBufferAttribute(normals,j))
   const v=new T.Vector3().fromBufferAttribute(normals,i).lerp(sum.normalize(),.52).normalize()
   soft.setXYZ(i,v.x,v.y,v.z)
 }
 geo.setAttribute('softNormal',soft)
 const group=eyes(geo)
 const material=new T.ShaderMaterial({
   side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,
   uniforms:{paint:{value:pigment(geo)}},
   vertexShader:`attribute vec3 softNormal;varying vec3 N;varying vec2 coord;
   void main(){coord=.5+.5*position.xy;N=normalMatrix*softNormal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D paint;varying vec3 N;varying vec2 coord;
   void main(){
    vec3 n=normalize(N);
    vec3 c=texture2D(paint,coord).rgb;
    float d=dot(n,normalize(vec3(-.45,.65,.65)));
    float shade=.70*smoothstep(-.45,.78,d)+.30*smoothstep(-.04,.26,d);
    c*=mix(vec3(.87,.68,.70),vec3(1.015,1.,.98),shade);
    c+=vec3(.08,.064,.05)*pow(1.-abs(n.z),3.);
    gl_FragColor=vec4(c,1.);
   }`
 })
 const upper=[78,191,80,81,82,13,312,311,310,415,308]
 const lower=[78,95,88,178,87,14,317,402,318,324,308]
 const points=[],indices=[]
 for(let i=0;i<upper.length;i++){
   for(const k of [upper[i],lower[i]])points.push(new T.Vector3().fromBufferAttribute(geo.attributes.position,k))
   const j=i*2
   if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
 }
 const mouth=new T.BufferGeometry().setFromPoints(points)
 mouth.setIndex(indices)
 group.add(new T.Mesh(mouth,new T.MeshBasicMaterial({color:0x581e31,side:T.DoubleSide})))
 return {material,group}
}
