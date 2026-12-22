import * as T from 'three'

// Mesmas unidades da prancha 1024 × 1536. O visualizador converte o conjunto
// para metros e inverte Y. Cada cor vira uma única chamada de desenho por parte.
export function guias3d(geo){
 const root=new T.Group()
 const palette={ink:[0x68f1dc,1],gold:[0xffbc6a,.98],aux:[0xb0e9ff,.6],far:[0x7aafbf,.47]}
 const batches=new Map()
 function part(name){
   const g=new T.Group()
   g.name=name
   root.add(g)
   const lines={}
   batches.set(g,lines)
   return (key,pts,shape='line')=>{
     const out=lines[key]??=[]
     const sample=shape==='arc'||shape==='loop'
       ?new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),shape==='loop').getPoints(8*pts.length).map(p=>p.toArray())
       :pts
     for(let i=1;i<sample.length;i++)out.push(...sample[i-1],...sample[i])
   }
 }
 const face=part('rosto'),body=part('corpo')
 const pos=geo.attributes.position
 const landmark=i=>[508+76*pos.getX(i),240-76*pos.getY(i),31+69*pos.getZ(i)]
 const path=(ids,style='arc',color='ink')=>face(color,ids.map(landmark),style)
 for(const ids of [
  [127,234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454,356],
  [70,63,105,66,107],[336,296,334,293,300],
  [98,60,97,2,326,290,327],
  [61,185,40,39,37,0,267,269,270,409,291],
  [61,146,91,181,84,17,314,405,321,375,291]
 ])path(ids)
 for(const eye of [[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],
 [263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249]]){
   path(eye,'loop')
   const a=landmark(eye[4]),b=landmark(eye[12])
   const [x,y,z]=a.map((u,i)=>(u+b[i])/2)
   const r=(b[1]-a[1])*.47
   face('ink',[[x-r,y,z],[x,y-r,z+2],[x+r,y,z+1],[x,y+r,z]],'loop')
 }
 path([10,151,9,8,168,6,197,195,5,4,1,19,2,164,0,13,14,17,18,200,199,175,152],'arc','gold')
 face('gold',[[508,115,0],[508,132,0],[507,143,42],[507,164,63],landmark(10)],'arc')
 face('ink',[[508,132,0],[508,141,-44],[508,170,-72],[508,204,-81],[508,240,-74],[508,268,-51],[508,281,-21],landmark(152)],'arc')
 for(const s of [-1,1]){
   const p=(x,y,z)=>[508+s*x,y,z]
   face('ink',[p(0,132,0),p(37,141,-2),p(61,169,-4),p(69,206,-5),p(62,241,-7),landmark(s<0?58:288)],'arc')
   face('gold',[p(59,167,-5),p(55,181,28),p(51,212,40),p(54,242,23),p(57,257,-7),p(60,240,-40),p(63,210,-49),p(62,180,-34)],'loop')
   face('gold',[p(59,167,-5),p(57,257,-7),landmark(s<0?172:397)])
   face('gold',[p(0,212,65),p(32,212,61),p(51,212,40),p(61,212,-4),p(63,212,-49),p(35,212,-73),p(0,212,-81)],'arc')
   face('far',[p(27,283,-5),p(27,319,-10),p(38,338,-10),p(71,354,-9)],'arc')
 }
 for(const y of [167,212,257,302]){
   face('aux',[[410,y,73],[601,y,73]])
   face('aux',[[417,y,73],[417,y,-82]])
 }
 face('aux',[[417,167,73],[417,302,73]])
 for(let i=0;i<3;i++){
   const y=189.5+i*45
   face('gold',[[414,y-3,73],[420,y+3,73]])
 }
 // Articulações e contornos. As profundidades laterais seguem a pose neutra.
 body('aux',[[157,132,0],[157,1492,0]])
 for(let i=0;i<=8;i++){
   const y=132+i*170
   body('aux',[[139,y,0],[207,y,0]])
   for(let x=215;x<850;x+=30)body('far',[[x,y,0],[x+14,y,0]])
   const seg=[[0,0],[15,0],[15,16],[15,32],[0,32],[0,16]]
   for(const k of ['012345','12','01436','01236','1256','02356','023456','012','0123456'][i]){
     const [a,b]=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[5,2]][k]
     body('gold',[a,b].map(j=>[107+seg[j][0],y+seg[j][1]-16,0]))
   }
 }
 body('gold',[[139,1512,0],[859,1512,0]])
 body('gold',[[354,400,-12],[476,374,51],[504,387,66],[538,374,51],[652,400,-12]])
 body('gold',[[504,387,66],[504,480,89],[503,598,62],[502,735,84],[502,812,17]],'arc')
 body('far',[[507,287,-35],[504,400,-62],[504,500,-79],[503,609,-47],[502,746,-85],[502,812,17]],'arc')
 for(const s of [-1,1]){
   const side=s<0?0:1
   const shoulder=[354+side*298,400,-12],elbow=[328+side*346,596,-15],wrist=[253+side*488,791,15]
   const hip=[423+side*157,747,0],knee=[431+side*141,1049,12],ankle=[411+side*180,1371,-16]
   const map=pts=>pts.map(([x,y,z])=>[502+s*x,y,z])
   const curve=(pts,color='ink')=>body(color,map(pts),'arc')
   body('gold',[shoulder,elbow,wrist])
   body('gold',[hip,knee,ankle])
   for(const [x,y,z] of [shoulder,elbow,wrist,hip,knee,ankle]){
     body('gold',[[x-11,y,z],[x,y-11,z+3],[x+11,y,z],[x,y+11,z-3]],'loop')
   }
   curve([[28,295,-7],[44,340,-10],[138,369,-16],[176,438,-13],[202,585,-18],[226,652,-5],[254,779,14],[266,853,18],[264,900,28],[246,932,37],[243,890,47],[240,850,45],[234,799,16],[171,662,-4],[148,583,-15],[115,463,-11]])
   curve([[118,463,-15],[111,520,-8],[78,610,4],[87,644,0],[138,739,-6],[148,815,-8],[112,1027,10],[135,1190,-10],[113,1368,-16],[143,1469,89],[123,1510,115],[70,1493,70],[71,1381,-15],[44,1201,-8],[32,1051,11],[5,814,3]])
   curve([[144,403,-12],[149,503,25],[174,596,-15],[204,668,42],[246,791,35],[249,927,39]],'far')
   curve([[79,747,84],[71,881,81],[71,1050,58],[78,1199,28],[91,1371,15],[103,1490,123]],'far')
   curve([[79,747,-93],[71,884,-80],[71,1050,-29],[78,1199,-65],[91,1371,-46],[91,1475,-51],[103,1504,115]],'far')
   curve([[0,419,70],[109,451,8],[95,529,6],[0,598,62]],'gold')
   body('gold',map([[0,645,73],[87,644,0],[135,760,-3],[0,812,17]]))
 }
 for(const [parent,lines] of batches){
   for(const [key,vertices] of Object.entries(lines)){
     const [color,opacity]=palette[key]
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
     const obj=new T.LineSegments(g,new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false,depthTest:false}))
     obj.name=key
     obj.renderOrder=key==='ink'?22:key==='gold'?21:20
     parent.add(obj)
   }
 }
 return root
}
