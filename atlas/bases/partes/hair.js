import {pigment} from './pincel.js'
import * as T from 'three'

// All construction coordinates use a nominal 76 mm skull radius.
export function hair(p) {
 const group=new T.Group(),i=p.i,W=p.w/76
 group.name='Cabelo'
 let seed=44+i
 function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
 const V=T.Vector3, {sin,cos,abs,PI,max,min,pow}=Math, TAU=PI*2
 const xyz=[],cols=[],faces=[],uv=[];let seq=0
 function vertex(v,c){xyz.push(v.x*W,v.y,v.z);cols.push(c.r,c.g,c.b)}
 function grid(first,n,rows) {
   for(let j=0;j<rows;j++)for(let k=0;k<n;k++) {
    let a=first+j*n+k,b=first+j*n+(k+1)%n
    faces.push(a,b,a+n,b,b+n,a+n)
   }
 }
 function boundary(a) {
   const u=abs(Math.atan2(sin(a),cos(a)))
   const pts=[[0,i===4?55:50],[.32,56],[.68,49],[.90,38],[1.05,30],[1.18,4],[1.29,-11],[1.39,12],[1.62,16],[1.85,3],[2,-25],[2.32,-48],[PI,-60]]
   for(let j=1;j<pts.length;j++)if(u<=pts[j][0]){
    let [x,y]=pts[j-1];return y+(pts[j][1]-y)*(u-x)/(pts[j][0]-x)+2*sin(a*14)
   }
   return -60
 }
 function scalp(a,t,r=0) {
   const theta=t*Math.acos((boundary(a)-20)/106)
   return new V((84+r)*sin(a)*sin(theta),20+(106+r)*cos(theta),-7+(102+r)*cos(a)*sin(theta))
 }
 for(let j=0;j<=28;j++)for(let k=0;k<128;k++){
   let a=k*TAU/128,t=j/27, q=scalp(a,min(1,t),j===28?-13:j===27?-3:0)
   vertex(q,new T.Color(.42,.4,.4));uv.push(.85,.06)
 }
 // reversed polar winding
 grid(0,128,28)
 for(let n=0;n<faces.length;n+=3)[faces[n],faces[n+1]]=[faces[n+1],faces[n]]
 function lock(nodes,width,depth,tone=.43,opt={}) {
   const count=opt.curl?13:Math.max(8,Math.min(nodes.length*2,15)), n=8, tile=(seq++*7+i)%15
   const rails=[[0,1],[.66,.55],[1,0],[.42,-.55],[-.15,-.72],[-.78,-.42],[-1,0],[-.61,.71]]
   let curve=new T.CatmullRomCurve3(nodes.map(a=>a instanceof V?a:new V(...a)))
   let normal,side,first=xyz.length/3, ph=random()*TAU, hue=tone+random()*.09-.045,glint=.27+random()*.32
   for(let j=0;j<=count;j++){
    const t=j/count,c=curve.getPoint(t),d=curve.getTangent(t)
    if(!j){
     normal=opt.normal?new V(...opt.normal):new V(c.x*1.2,c.y-20,c.z+7)
     if(abs(normal.normalize().dot(d))>.96)normal=new V(0,0,1)
     if(abs(normal.dot(d))>.96)normal=new V(1,0,0)
    }
    side=new V().crossVectors(normal,d).normalize()
    normal=new V().crossVectors(d,side).normalize()
    if(opt.twist)normal.applyAxisAngle(d,opt.twist/count)
    let taper=opt.curl?pow(max(.001,sin(PI*t)),.38):pow(max(.001,sin(PI*pow(t,.67))),.61)*(1-.29*t)
    if(j===0||j===count)taper=.003
    let bend=.17*sin(ph+t*4.4)
    c.addScaledVector(side,width*(bend*taper+.37*t*t*sin(ph))).addScaledVector(normal,depth*.11*sin(PI*t))
    for(let k=0;k<n;k++){
      let [u,h]=rails[k]
      if(k===0)u=-.19+.16*sin(t*4+ph)
      let chisel=1+.08*sin(3*t+ph+u*1.7)
      let pos=c.clone().addScaledVector(side,taper*width*u*chisel*(opt.curl?1:1.21)).addScaledVector(normal,taper*depth*h*(opt.curl?.88:.77))
      let value=(.63+.9*hue)*(.73+.28*h+.17*normal.y+.075*u)*(.66+.47*sin(PI*t))
      if(i===5||i===2)value*=.78
      vertex(pos,new T.Color(value,value,value))
      uv.push((tile%4+.5+.484*u)*.25,1-((tile>>2)+.02+t*.96)*.25)
    }
   }
   grid(first,n,count)
   for(let f=faces.length-6*n*count;f<faces.length;f+=3)[faces[f],faces[f+1]]=[faces[f+1],faces[f]]
 }
 function drape(s,length,front,bow,w=15) {
  const z=front
  lock([[s*33,111,5],[s*68,84,z*.66],[s*83,39,z],[s*(81+bow*.18),-12,z+7],[s*(77+bow),-length*.71,z+14],[s*(71+bow*.4),-length,z+22]],w,10,.4,{normal:[s*.72,.35,.72]})
 }
 function curl(pos,r,angle=0,sw=1,tone=.4,depth=.68) {
  let [x,y,z]=pos
  let normal=new V(x,y-37,z+7).normalize()
  let u=new V().crossVectors(normal,new V(0,0,1)).normalize(),v=new V().crossVectors(normal,u)
  let path=[]
  for(let j=0;j<10;j++){
   let t=j/9,a=angle+t*sw*PI*1.64
   path.push(new V(x,y,z).addScaledVector(u,r*cos(a)*(1-.39*t)).addScaledVector(v,r*sin(a)*(1-.39*t)).addScaledVector(normal,r*(.5*sin(PI*t)+t*.37)))
  }
  lock(path,r*.65,r*depth,tone,{normal:normal.toArray(),curl:true,count:15,n:10})
 }
 // Back fall and bob volume
 if(i===0||i===1){
  for(let j=-10;j<=10;j++){
    let a=j*.146,s=sin(a),c=cos(a), L=(i===1?172:70)+random()*30+(i===0?22*s:0)
    let k=7*sin(12*a),b=i===0?1:1.15
    lock([[18*s,113,-34],[62*s,82,-8-82*c],[85*s,21,-8-102*c],[88*s,-32,-6-97*c],[s*(90*b+k),-L*.75,4-91*c],[s*83*b+k,-L,9-74*c]],17,14,.34,{normal:[s,.34,-c]})
  }
  for(let s of [-1,1]){
   for(let j=0;j<4;j++)drape(s,(i===0?64+26*s:149)+j*10,1+10*j,j%2?14:-7,18)
   drape(s,i===0?77+23*s:192,44,6,14)
  }
 }
 if(i===0){
  lock([[-43,88,46],[-20,120,42],[33,132,21],[61,122,-4],[93,126,-9]],12,8,.51)
  lock([[-35,92,55],[-11,94,84],[48,70,92],[87,44,68],[122,37,44],[139,43,35]],13,9,.46,{normal:[0,.5,1]})
  lock([[-33,84,71],[-58,87,65],[-84,61,57],[-99,44,52],[-112,43,46]],8,6,.47)
  lock([[62,30,67],[82,9,54],[88,-42,39],[112,-65,21]],10,6,.39)

  for(let k=0;k<7;k++){
   let t=k/6
   lock([[-40,94,35],[-13,116-39*t,54+21*t],[37,112-68*t,51+41*t],[76,79-66*t,47+23*t],[100-26*t,60-93*t,37+24*t],[122-44*t,66-150*t,24+37*t]],20,12,.44,{normal:[0,.6,1],twist:-.5})
  }
  for(let j=0;j<5;j++)lock([[-28,98,37],[-57,91-6*j,53],[-76,64-9*j,38+5*j],[-92+3*j,44-11*j,25+7*j]],13,9,.4)
  lock([[-33,94,47],[-24,73,79],[1,41,94],[19,15,95]],10,6,.44,{normal:[0,0,1]})
 }
 if(i===1){
  for(let s of [-1,1])for(let j=0;j<4;j++){
   let a=14*j
   lock([[-21,99,49],[-15+s*19,124-a*.13,35-a],[s*43,119-a*.15,19-a],[s*77,82,11-a],[s*88,38,8-a]],18,10,.41,{normal:[0,1,.45],twist:s*.45})
  }
  lock([[-30,96,50],[-21,100,84],[9,76,101],[31,44,97],[59,32,78],[74,-8,66]],12,7,.47,{normal:[0,.5,1]})

  for(let j=0;j<4;j++) {
   let d=j*4
   lock([[-35,98,28],[-29,105-d,67],[-14,85-d,93],[13+d,56,102-d*.6],[58,47-d,75],[75,10-d,54],[63,-34-d,62]],14,8,.43,{normal:[0,.4,1],twist:.6})
  }
  lock([[-31,111,32],[-33,90,83],[-39,57,90],[-65,29,75],[-82,-4,62],[-76,-31,66]],15,9,.43,{normal:[0,.4,1],twist:.5})
  for(let s of [-1,1])for(let j=0;j<6;j++){
   let t=j/5
   lock([[-10,103,29],[-10+s*38,112-41*t,50+29*t],[s*(73-11*t),69-34*t,46+32*t],[s*(90-20*t),17-16*t,42+19*t],[s*(87-16*t),-44,46+14*t],[s*(74+12*t),-94,68+13*t],[s*(84+9*t),-131,70],[s*(103-37*t),-156-42*t,39+54*t]],15,10,.41,{normal:[s*.3,.8,.7]})
  }
 }
 if(i===2||i===4){
  for(let k=-20;k<20;k++){
    let a=PI*k/20, start=scalp(a,.99,-4)
    let end=new V(0,i===2?110:65,-105)
    let knots=[start]
    for(let j=1;j<=5;j++){
     let v=start.clone().lerp(end,j/6),q=new V(v.x/84,(v.y-20)/106,(v.z+7)/102).normalize()
     knots.push(new V(q.x*87,20+q.y*110,-7+q.z*106))
    }
    lock([...knots,end],16,8,.4,{count:21})
  }
  if(i===2){
   for(let j=0;j<40;j++){
    let a=j*2.4,z=1-2*(j+.5)/40,r=Math.sqrt(1-z*z)
    curl([47*r*cos(a)+14,117+39*z,-53+47*r*sin(a)],18+random()*8,a,1,.35)
   }
   for(let j=0;j<24;j++){
    let v=scalp(TAU*j/24,.74,4)
    curl(v.toArray(),14+random()*7,j,1,.37)
   }
   for(let s of [-1,1])lock([[s*51,77,51],[s*72,41,52],[s*67,21,63],[s*62,5,69],[s*73,-11,58],[s*76,-22,49],[s*68,-30,49]],6,5,.44)
  }else{
   for(let j=0;j<15;j++){
    let a=j*TAU/15
    lock([[0,42,-85],[23*cos(a),48+24*sin(a),-127],[31*cos(a),-7,-138+22*sin(a)],[26*cos(a)+14,-67,-127+20*sin(a)],[24*cos(a)-4,-122+random()*42,-103+26*sin(a)]],16,11,.39,{normal:[cos(a),.3,sin(a)]})
   }
   lock([[-32,50,82],[-17,84,88],[30,117,53],[48,100,3],[43,83,-49],[5,63,-90]],20,9,.5,{normal:[0,1,1],twist:.4})
   lock([[12,49,90],[50,65,81],[80,65,39],[84,41,-9],[63,38,-70],[0,44,-99]],15,9,.46,{normal:[0,1,1]})
   lock([[-12,51,87],[-43,86,68],[-60,90,33],[-58,92,-19],[-26,80,-73]],16,10,.49,{normal:[0,1,1]})
   lock([[-41,81,48],[-30,99,77],[-2,87,92],[8,56,99],[-6,26,95]],10,7,.57)
  }
 }
 if(i===3){
  for(let j=-10;j<=10;j++){
   let a=j*.145, s=sin(a),c=cos(a),k=random()
   lock([[40,99,-34],[60*s,89,-12-69*c],[80*s,48,-9-96*c],[82*s,5,-9-97*c],[77*s,-38+27*abs(s),-6-89*c],[74*s,-79+48*abs(s)+k*19,-6-80*c]],17,12,.34,{normal:[s,.4,-c]})
  }
  for(let s of [-1,1])for(let j=0;j<6;j++){
    lock([[s*27,106,31],[s*70,82,35-j*11],[s*86,46-j*5,11-j*8],[s*(103-4*j),40-j*11,-23-j*7],[s*(113-5*j),55-j*16,-48-j*9]],19,13,.35)
  }
  for(let j=0;j<9;j++){
    let t=j/8, u=12*sin(j*3.71)
    lock([[56,80,5],[37,121-46*t,12+64*t],[-6+u,141-94*t,4+87*t],[-58+u,123-92*t,15+62*t],[-86+u,105-89*t,20+32*t],[-97+u*1.5,111-78*t+u,10+27*t]],24,14,.42,{normal:[0,.63,1],twist:.9})
  }
  lock([[52,69,46],[14,85,90],[-31,84,106],[-72,64,84],[-94,46,46],[-125,63,17]],19,11,.4,{normal:[0,.2,1],twist:-.55})
  lock([[30,71,68],[7,55,98],[-32,39,104],[-63,38,91],[-72,5,63]],13,8,.43,{normal:[0,.2,1]})
  lock([[48,79,42],[17,110,74],[-16,117,84],[-68,111,65],[-91,123,36]],14,12,.41,{normal:[0,.2,1]})
  lock([[37,83,50],[23,63,86],[0,40,99],[-7,19,97],[-3,5,93]],10,6,.45)
  lock([[44,78,51],[58,74,75],[71,49,62],[69,14,51]],12,8,.44)
 }
 if(i===5){
  for(let j=0;j<6;j++)for(let k=0;k<12;k++){
    let a=1.94+.214*k+.09*(j%2),v=scalp(a,.34+j*.117,4)
    curl(v.toArray(),13+random()*4,a+j*.9,k%2?1:-1,.39,.57)
  }

  for(let j=0;j<6;j++){
   const n=[5,10,16,20,24,28][j]
   for(let k=0;k<n;k++){
    let a=TAU*(k+.42*j)/n, v=scalp(a,.08+.166*j,1)
    curl(v.toArray(),10+random()*5,a+k,k%2?1:-1,.33,.53)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 g.setIndex(faces);g.computeVertexNormals()
 group.add(new T.Mesh(g,new T.MeshStandardMaterial({map:pigment(i),vertexColors:true,side:T.DoubleSide,roughness:1,flatShading:true})))
 return group
}
