// Aventureira: cabelo espacial separado — referência frontal/perfil, sem projeção.
// Coordinates in source reference pixels; each lock has an actual closed surface.
const hairMeshes=[];
const hairRows=[[285,0,0,0],[291,17,16,-15],[301,30,26,-24],[305,24,34,-24],[313,44,52,-42],[325,59,69,-58],[342,69,82,-70],[360,73.5,89,-77],[378,74.5,93,-80],[390,74,93,-79],[403,73,88,-76],[413,71,87,-72],[424,69.5,89,-68],[436,67,91,-62],[446,64.5,92,-56],[458,60.5,92,-48],[468,56.5,94,-44],[482,48,91,-42],[491,40.5,83,-38]];
function hairRow(y){let k=0;while(k<hairRows.length-2&&hairRows[k+1][0]<y)k++;let a=hairRows[k],b=hairRows[k+1],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));return a.slice(1).map((v,i)=>v+(b[i+1]-v)*t)}
function hairLerp(a,b,t){return a+(b-a)*t}
function hairVec(x,y,z){return new U(x,y,z)}
function hairSurface(y,theta,extra=0){
 let [rx,f,b]=hairRow(y);
 // A dome is inferred from the measured crown and temples, not a bulb at the hair root.
 if(y<342){const q=Math.max(0,Math.min(1,(y-285)/57)),r=Math.sqrt(1-Math.pow(1-q,2));rx=69*r;f=82*r;b=-70*r;}
 const s=Math.sin(theta),c=Math.cos(theta),z=c>=0?f*Math.pow(c,.88):(-b)*c;
 const radial=(8+extra)*Math.min(1,Math.sqrt(Math.max(0,(y-285)/14)));
 return hairVec((rx+radial)*s,y,z+radial*c)
}
function hairColor(pigment,k,t,ridge=0){const variation=.95+.065*Math.sin(k*2.65)+.03*Math.sin(t*11+k*1.1),g=Math.max(0,Math.min(1,pigment));const base=[43,22,14],high=[118,67,40];return base.map((v,i)=>lin8((v+(high[i]-v)*g)*variation+ridge))}
function hairAdd(name,positions,colors,index){const g=new bg();g.setAttribute('position',new Bg(new Float32Array(positions),3));g.setAttribute('color',new Bg(new Float32Array(colors),3));g.setIndex(index);g.computeVertexNormals();const material=new kQ({vertexColors:true,roughness:.86,metalness:0,side:Rg});const mesh=new tg(g,material);mesh.name='hair-'+name;mesh.userData.paint=material;mesh.userData.clay=f9;wB.add(mesh);hairMeshes.push(mesh);return mesh}
function hairPush(p,pos,col,cc){pos.push(p.x*Lg,(1699-p.y)*Lg,p.z*Lg);col.push(...cc)}
// Scalp cap with recessed centre part, longitudinal relief and a carefully curved hairline.
{
 const pos=[],col=[],idx=[],N=96,M=64;
 for(let j=0;j<=M;j++){const t=j/M;for(let i=0;i<=N;i++){const angle=-Math.PI+2*Math.PI*i/N,abs=Math.abs(angle),edge=346+48*Math.pow(Math.sin(Math.min(Math.PI/2,abs*.85)),1.35)+92*Math.pow(Math.max(0,(abs-1.33)/(Math.PI-1.33)),1.3);
   const theta=angle+(angle===0?0:Math.sign(angle)*(.27*(1-t)*Math.sin(abs/2)));
   const y=285+(edge-285)*t;
   const phase=(theta-Math.sign(theta)*.95*Math.pow(t,1.2))*23.8+1.7*Math.sin(t*3.3)*Math.sin(theta);
   const grooves=Math.pow(.5+.5*Math.cos(phase),4),edgeFade=Math.min(1,(1-t)*16),part=Math.exp(-Math.pow(theta/.046,2))*Math.exp(-Math.pow((t-.7)/.42,2));
   const p=hairSurface(y,theta,(1.6*grooves-3.8*part)*edgeFade);
   if(j===0){p.x=0;p.z=0;}
   const shine=.36+.15*Math.cos(phase)+.22*Math.exp(-Math.pow((t-.46)/.28,2))*(.45+.55*Math.cos(phase*.24));
   hairPush(p,pos,col,hairColor(shine*(1-.48*part),i,t));
 }}
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,b,b+1,a+1);}
 hairAdd('scalp-painted',pos,col,idx);
}
function hairCat(points,t){const n=points.length-1,s=t*n,i=Math.min(n-1,Math.floor(s)),u=s-i;const get=j=>points[Math.max(0,Math.min(n,j))],a=get(i-1),b=get(i),c=get(i+1),d=get(i+2),out=[];for(let k=0;k<b.length;k++)out.push(.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u));return out}
function hairLock(name,guides,id,axisType='surface',colorShift=0){
 const pos=[],col=[],idx=[],M=48,N=18;
 for(let j=0;j<=M;j++){const t=j/M,q=hairCat(guides,t),m=hairCat(guides,Math.max(0,t-.004)),n=hairCat(guides,Math.min(1,t+.004)),p=hairVec(...q.slice(0,3)),tan=hairVec(n[0]-m[0],n[1]-m[1],n[2]-m[2]).normalize();
  let normal=axisType==='ribbon'?hairVec(.08*Math.sign(p.x),0,1):hairVec(p.x*.95,Math.min(0,(p.y-375)*.3),p.z-4).normalize();
  normal.addScaledVector(tan,-normal.dot(tan)).normalize();if(normal.lengthSq()<.01)normal=hairVec(0,0,1);
  const lateral=normal.clone().cross(tan).normalize();
  const taper=Math.max(.07,Math.min(1,(1-t)*13)),width=Math.max(.14,q[3])*taper,deep=Math.max(.12,q[4])*taper;
  for(let k=0;k<N;k++){const a=k*2*Math.PI/N,u=Math.cos(a),v=Math.sin(a);
   const wave=1+.055*Math.sin(u*22+t*5+id);
   const b=p.clone().addScaledVector(lateral,u*width).addScaledVector(normal,v*deep*wave);
   // Multiple directional pigment bands across each curved surface; not photographic.
   const highlight=Math.exp(-Math.pow((u-.14-.13*Math.sin(t*7+id))/.43,2));
   const strands=.5+.5*Math.cos(u*17+2*Math.sin(t*4)+id*.9);
   const pigment=.12+.34* Math.max(0,v)+ .33*highlight*Math.max(0,v)+.22*strands*Math.max(0,v)+colorShift-.14*Math.pow(1-Math.abs(v),3);
   hairPush(b,pos,col,hairColor(pigment,id,t));
  }}
 for(let j=0;j<M;j++)for(let k=0;k<N;k++){const a=j*N+k,b=j*N+(k+1)%N,c=a+N,d=b+N;idx.push(a,c,b,b,c,d);}
 idx.push(...Array.from({length:N-2},(_,k)=>[0,k+2,k+1]).flat(),...Array.from({length:N-2},(_,k)=>[M*N,M*N+k+1,M*N+k+2]).flat());
 hairAdd(name,pos,col,idx);
}
// Back length is measured from the profile: extends behind the shoulders to the upper back,
// with bundled overlapping waves rather than one shell. Alternating tips break the silhouette.
for(let k=0;k<13;k++){
 const s=(k-6)/6,ab=Math.abs(s),x=64*s,z=-83+22*ab*ab,w=11+2*Math.cos(k*2),tip=688-35*ab+10*Math.sin(k*1.6);
 hairLock('back-wave-'+k,[[x*.25,309+24*ab,z+32,1,1],[x*.76,365+12*Math.sin(k*.8),z+4,w*.91,7],[x*1.1+4*Math.sin(k*1.6),458+9*Math.sin(k),z-15,w*1.18,9],[x*1.25+8*Math.sin(k*.6),529,z-23-5*Math.sin(k),w*1.13,8],[x*1.1-11*Math.sin(k*.7),587,z-28+5*Math.cos(k),w,8],[x*.91+7*Math.cos(k),635,z-25,w*.76,6],[x*.79+9*Math.sin(k+1),tip,z-20,.7,.6]],k+50,'surface',-.06);
}
// Upper swept sections, their tapered root starts at the centre part. Their angular paths
// curve around the temple then collect behind each ear; this creates the observed half-up twist.
for(const side of [-1,1]){
 for(let j=0;j<8;j++){
  const t=j/7,ys=290+57*t,theta0=side*(.045+.1*t);
  const points=[];
  const vals=[[ys,theta0,.3],[ys+15,side*(.22+.1*t),1.5],[ys+30,side*(.55+.13*t),3],[ys+49,side*(.94+.16*t),4],[ys+67,side*(1.44+.14*t),3],[ys+79,side*(1.99+.13*t),2],[ys+92,side*(2.67+.11*t),.4]];
  vals.forEach(([y,a,e],i)=>{const p=hairSurface(Math.min(y,466),a,e);points.push([p.x,p.y,p.z,[.6,5.2,8,10,9,8,.6][i], [.6,2.2,3.1,3.3,3.4,2.7,.6][i]])});
  hairLock('swept-'+side+'-'+j,points,90+j+side*4,'surface',.035);
 }
 // Sculpted diagonal rear locks combine the crown sweep into the half-up knot.
 for(let j=0;j<4;j++){
 const t=j/3,st=side*(.55+.2*t),points=[];
 [[300+9*t,st,-1],[330+10*t,side*(1.52+.20*t),-2],[360+12*t,side*(2.00+.21*t),0],[393+11*t,side*(2.39+.15*t),4],[419+3*t,side*(2.85+.13*t),7]].forEach(([y,a,e],i)=>{const p=hairSurface(y,a,e);points.push([p.x,p.y,p.z,[1,8,10,10,1][i],[.5,2.4,3,3,1][i]])});
 hairLock('rear-sweep-'+side+'-'+j,points,200+j+side*5,'surface',.02);
 }
 // Behind ears, gathered band across occiput.
 hairLock('half-up-twist-'+side,[[side*76,402,-23,3,3],[side*78,405,-43,7,3],[side*65,413,-69,7,3],[side*43,421,-97,6,3],[side*18,428,-107,6,3],[side*(-9),433,-102,.9,.6]],120+side,'surface',.03);
 // Side silhouette and long loose locks; behind the visible ear, then bend outward toward the shoulder.
 hairLock('side-wave-'+side,[[side*71,401,-45,7,6],[side*81,437,-44,10,8],[side*76,479,-34,11,7],[side*82,520,-4,11,7],[side*94,560,11,10,6],[side*91,592,20,8,4],[side*84,621,55,.7,.9]],140+side,'ribbon',-.025);
 hairLock('side-underwave-'+side,[[side*72,412,-55,8,6],[side*85,461,-54,11,7],[side*93,515,-40,12,7],[side*93,564,-10,10,8],[side*86,611,12,9,6],[side*76,637,41,.7,1]],150+side,'surface',-.06);
 // Small front temple tendrils: kept away from the eye, tapered into cheek level.
 hairLock('temple-'+side,[[side*55,345,64,3,2],[side*66,369,66,6,4],[side*72,392,62,6,4],[side*74,419,49,5,4],[side*72,445,47,4,3],[side*63,473,56,.6,.8]],160+side,'ribbon',.02);
 hairLock('loose-framing-'+side,[[side*73,396,18,5,3],[side*80,442,17,8,5],[side*82,485,28,10,6],[side*76,527,46,12,6],[side*83,565,57,10.5,5],[side*91,598,64,7,4],[side*85,625,61,.7,.8]],170+side,'ribbon',.012);
 hairLock('flyaway-'+side,[[side*73,427,-34,2.5,1.7],[side*86,478,-26,4,2.4],[side*99,516,-14,4,2],[side*106,545,-4,.7,.7]],180+side,'surface',.015);
}
const hairPrevTurn=turnHead;
turnHead=function(d){hairPrevTurn(d);const a=d*Math.PI/180,p=new U(0,(1699-510)*Lg,-.012),q=new XA().setFromAxisAngle(new U(0,1,0),a),tr=p.clone().sub(p.clone().applyQuaternion(q));for(const mesh of hairMeshes){mesh.quaternion.copy(q);mesh.position.copy(tr);mesh.updateMatrixWorld(true)}mQ();};
window.headTurn=turnHead;yA('headTurn').oninput=()=>turnHead(+yA('headTurn').value);
const hairCheckLabel=document.createElement('label');hairCheckLabel.innerHTML='<input id="hairCheck" type="checkbox" checked> Cabelo separado';yA('shirtCheck').closest('label').after(hairCheckLabel);
yA('hairCheck').onchange=()=>{for(const mesh of hairMeshes)mesh.visible=yA('hairCheck').checked;mQ()};
window.hairProof=async({yaw=0,zoom=1,style='paint',head=0,full=false}={})=>{
 await window.bodyHDProof({hd:true,style,v:full?'body':'face',yaw});
 turnHead(head);
 if(!full){const center=new U(0,1.44,-.012),extent=.61/zoom,A=7;xQ.fov=2*Math.atan(extent*.5/A)*180/Math.PI;Uo.target.copy(center);xQ.position.set(center.x+Math.sin(yaw)*A,center.y,center.z+Math.cos(yaw)*A);xQ.updateProjectionMatrix();Uo.update();mQ();}
 for(;P0||tQ;){await new Promise(r=>setTimeout(r,35));if(!P0&&tQ)await It()}
 return {image:v0.domElement.toDataURL('image/png').split(',')[1],meshes:hairMeshes.length,triangles:hairMeshes.reduce((t,m)=>t+m.geometry.index.count/3,0)};
};
if(Bt)setSolidStyle(solidStyle);
