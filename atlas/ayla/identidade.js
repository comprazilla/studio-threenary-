// Pontos em pixels do retrato frontal. Y cresce para baixo.
export function medir(ref){
 const {centro,queixo,olhos}=ref,k=103/(queixo[1]-centro[1])
 const local=([x,y])=>[(x-centro[0])*k,(y-centro[1]+.073*(x-centro[0]))*k]
 const lados=olhos.map((o,i)=>{
  const transfer=p=>{const [x,y]=local(p);return [x*(i?1:-1),y]}
  const [a,b,c,d]=o.contorno.map(transfer)
  return {a,b,c,d,iris:transfer(o.iris),sobrancelha:o.sobrancelha.map(transfer)}
 })
 const mean=f=>lados.reduce((n,l)=>n+f(l)/2,0)
 return {lados,eye:mean(l=>l.iris[0]),ew:mean(l=>(l.c[0]-l.a[0])/2),eh:mean(l=>(l.d[1]-l.b[1])/2),tilt:mean(l=>(l.a[1]-l.c[1])/2),nose:local(ref.nariz)[1],mouth:local(ref.boca)[1],mw:ref.larguraBoca*k/2}
}
export function olhar(g,p,s,q,b){
 const {a,c,b:top,d,iris,sobrancelha:br}=p.lados[s<0?0:1]
 const [x,y]=a,[r,t]=c,[m,h]=top,[n,j]=d,w=r-x
 const fill=(col,path)=>{g.fillStyle=col;g.fill(path)}
 const stroke=(col,path,size)=>{g.strokeStyle=col;g.lineWidth=size;g.stroke(path)}
 function shape(points){let path=new Path2D();for(let [u,v] of points)path.lineTo(u,v);path.closePath();return path}
 g.save()
 g.translate(0,-4*q.wow-s*4*q.skew-2*q.joy+q.angry*2)
 fill('#935734',shape(br))
 fill('#704221',shape([br[0],br[1],br[2],[br[3][0]-3,br[3][1]+1],br[4],br[5]]))
 for(let i=0;i<12;i++){
  let u=br[0][0]+1+i*1.6,v=br[0][1]-i*.72
  fill(i%3?'#65351a9c':'#ae956a8a',shape([[u,v],[u+2,v-5],[u+1,v-1],[u+5,v-6]]))
 }
 g.restore()
 const open=(1-b)*(1+.43*q.wow-.16*q.joy-.24*q.angry)
 const mid=(j+h)/2+b*3-q.joy*1.5,up=mid-open*(j-h)*.5,down=mid+open*(j-h)*.5
 const upper='M'+x+' '+y+' Q'+(x+3)+' '+up+' '+m+' '+up+' Q'+(r-5)+' '+up+' '+r+' '+t
 const edge=new Path2D(upper)
 const eye=new Path2D(upper+' Q'+(r-4)+' '+down+' '+n+' '+down+' Q'+(x+6)+' '+down+' '+x+' '+y)
 const circ=(u,v,R,col)=>{let z=new Path2D();z.arc(u,v,R,0,Math.PI*2);fill(col,z)}
 if(open>.09){
  fill('#fff2d9',eye)
  g.save();g.clip(eye)
  const u=iris[0]+s*(q.look||0)*5.5,v=iris[1]-1.4,R=w*.275
  circ(u,v,R,'#26300b');circ(u,v,R*.84,'#679217')
  for(let i=0;i<34;i++){let A=i*.1848,U=Math.cos(A),V=Math.sin(A)
   fill(i%2?'#bcef41b5':'#344706b0',shape([[u+U*2,v+V*2],[u+U*R*.86,v+V*R*.86],[u+U*R*.7-.45*V,v+V*R*.7+.45*U]]))}
  circ(u,v,R*.43,'#131810')
  fill('#211d1e99',shape([[x,up-2],[r,up-2],[r,t+2],[m,up+4],[x,y]]))
  circ(u-s*4,v-3,1.85,'#faf6dc');circ(u+s*4,v+1,.44,'#ffffff')
  g.restore();stroke('#3b2f26',eye,1.1)
 }
 stroke('#241f1d',edge,1.9)
 const lash=new Path2D(upper+' L'+(r+9)+' '+(t-4)+' Q'+(m-7)+' '+(up-5)+' '+x+' '+y)
 fill('#171614',lash)
 const lower=new Path2D('M'+(n-3)+' '+(down+.7)+' Q'+(r-5)+' '+(down+2)+' '+(r+1)+' '+t)
 stroke('#292423',lower,1.4)
 stroke('#231b197c',new Path2D('M'+(x+3)+' '+(y-5)+' Q'+(m-2)+' '+(up-6)+' '+(r-3)+' '+(t-4)),.7)
}
