import * as T from 'three'
const V=(x,y,z)=>new T.Vector3(x,490-y,z)
export function joia(){
 let g=new T.Group(),m=new T.MeshStandardMaterial({color:0xffbd51,metalness:.52,roughness:.23})
 function line(p,w){g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(a=>V(...a))),20,w,7),m))}
 line([[168,475,-9],[168,476,1],[168,492,-3],[168,497,-17],[168,485,-28]],1.7)
 line([[168,495,-5],[165,501,-4],[168,505,-3],[171,500,-5],[168,495,-5]],1.2)
 for(let s of [-1,0,1])line([[168,503,-4],[168+4*s,514,-3],[168+5*s,526,-6],[168,541,-3]],s?1.3:2)
 for(let i=0;i<4;i++)line([[168,511+i*5,-1],[173,519+i*5,-4],[174,525+i*4,-8]],.9)
 return g
}
export function cabelo(){
 let g=new T.Group(),c=document.createElement('canvas');c.width=512;c.height=512
 let ctx=c.getContext('2d'),seed=23,rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 let grad=ctx.createLinearGradient(0,0,0,512)
 for(let [t,k] of [[0,'#da9249'],[.29,'#ffe0a3'],[.51,'#ffedbc'],[.72,'#ffce85'],[1,'#bd7537']])grad.addColorStop(t,k)
 ctx.fillStyle=grad;ctx.fillRect(0,0,512,512)
 for(let i=0;i<720;i++){ctx.fillStyle=rand()<.6?'#8e451317':'#ffffef42';ctx.fillRect(rand()*512,0,rand()*3,512)}
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 let mat=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.69,side:T.DoubleSide})
 function lock(p,w,d,n=[0,0,1]){
 let path=new T.CatmullRomCurve3(p.map(a=>V(...a))),normal=new T.Vector3(...n).normalize(),P=[],U=[],C=[],F=[],a,offset=rand()*.3
 for(let i=0;i<=28;i++){
 let t=i/28,v=path.getPoint(t),b=path.getTangent(t),h=b.clone().cross(normal).normalize()
 if(a){if(h.dot(a)<0)h.negate();h.lerp(a,.55).projectOnPlane(b).normalize()}
 a=h
 let k=h.clone().cross(b).normalize(),r=.002+Math.pow(Math.sin(Math.PI*Math.pow(t,.76)),.73)
 for(let j=0;j<=16;j++){
 let q=j*Math.PI/8,x=Math.sin(q),z=Math.cos(q),l=.67+.33*Math.abs(z)
 P.push(...v.clone().addScaledVector(h,w*x*r).addScaledVector(k,d*z*r).toArray())
 C.push(l,l,l);U.push(offset+.31*(x+1),t)
 let u=17*i+j;if(i*j)F.push(u-18,u-17,u,u-18,u,u-1)
 }}
 let geo=new T.BufferGeometry()
 for(let [name,arr,size] of [['position',P,3],['color',C,3],['uv',U,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
 geo.setIndex(F);geo.computeVertexNormals();g.add(new T.Mesh(geo,mat))
 }
 for(let i=0;i<26;i++){
 let a=i*2*Math.PI/26,x=Math.sin(a),z=Math.cos(a),f=Math.max(0,z),h=468-195*f-107*Math.abs(x)
 lock([[40,116,18],[108*x,133,132*z-13],[174*x,218,209*z-18],[182*x,290,229*z-21],[162*x,h-43,198*z-24],[170*x,h+rand()*48,171*z-26]],54,26,[x,0,z])
 }
 for(let s of [-1,1]){
 for(let i=0;i<6;i++){
 let z=85-40*i
 lock([[54,134,50],[95*s,102,30+z*.5],[167*s,153,z],[190*s,231+i*14,z-30],[s*(201+rand()*38),217+i*24+rand()*37,z-130]],43,19,[s,.4,.2])
 }
 for(let i=0;i<4;i++)lock([[80*s,197,155],[148*s,275,143],[160*s,364,96-i*18],[148*s,437,74-i*20],[(135+rand()*26)*s,495+rand()*95,64-i*20]],25,16,[s,0,.6])
 }
 lock([[94,176,151],[50,104,97],[-78,105,92],[-180,178,76],[-224,211,39]],51,27,[0,1,1])
 lock([[101,176,135],[70,115,111],[-19,82,60],[-134,117,19]],28,18,[0,1,1])
 for(let i=0;i<4;i++)lock([[85,180,149],[138,204,151-i*16],[169,271,117-i*13],[183,314,93-i*15],[201+i*9,332-i*14,44-i*23]],34,18)
 lock([[96,156,129],[116,229,179],[65,321,230],[-32,395,232]],40,20)
 lock([[89,165,139],[88,242,207],[27,310,239],[-85,357,223]],43,21)
 lock([[99,175,158],[10,191,215],[-93,280,215],[-149,358,157],[-205,405,93]],56,26)
 lock([[91,171,161],[24,204,233],[-53,286,249],[-143,346,191]],41,18)
 lock([[92,176,157],[16,145,174],[-111,205,172],[-172,284,138],[-228,308,77]],42,19)
 lock([[92,177,164],[13,148,196],[-92,205,211],[-175,227,138]],24,12)
 for(let i=0;i<16;i++){
 let a=1.34+i*.24,x=Math.sin(a),z=Math.cos(a),q=rand()
 lock([[44,130,42],[140*x,156,172*z-30],[181*x,258,239*z-24],[189*x,320,242*z-31],[x*(184+49*q),349+q*86,z*(224+q*36)-67]],31+rand()*14,17,[x,0,z])
 }
 for(let i=0;i<8;i++){
 let j=i*19
 lock([[94,180,139],[47,119,100-j],[-31,85+rand()*14,74-j],[-110,106,54-j],[-172-rand()*34,118+rand()*60,48-j]],23,15,[0,1,.4])
 }
 lock([[88,177,172],[59,99,125],[0,63,89],[-30,61,46]],8,6,[0,1,1])
 lock([[94,158,174],[144,191,162],[184,251,128],[215,272,61]],26,11)
 lock([[96,174,169],[140,224,173],[161,282,136],[192,333,92]],26,10)
 lock([[93,173,175],[47,181,214],[-46,254,244],[-140,305,200]],13,7)
 return g
}
