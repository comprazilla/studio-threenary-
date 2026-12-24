// Sora's own measured bones and continuous regional weights. No Eliana geometry.
const skinObj=items.find(a=>a.name==='skin-body');
const armLeg=Uint16Array.from(await unpack(data.armLegWeights,Uint16Array));
const skinRest=skinObj.rest,restNormal=skinObj.g.attributes.normal.array.slice(),cloths=[];
for(let o of items.filter(a=>a.kind==='cloth')){
 const b=data.clothBind[o.name],ids=await unpack(b.ids,Uint32Array),ws=await unpack(b.w,Uint16Array),k=b.k;
 const offset=new Float32Array(o.rest.length),normal=new Float32Array(o.rest.length);
 for(let i=0;i<o.rest.length;i+=3){let ix=0,iy=0,iz=0,nx=0,ny=0,nz=0,sum=0;for(let j=0;j<k;j++){let a=ids[i/3*k+j]*3,w=ws[i/3*k+j]/65535;sum+=w;ix+=skinRest[a]*w;iy+=skinRest[a+1]*w;iz+=skinRest[a+2]*w;nx+=restNormal[a]*w;ny+=restNormal[a+1]*w;nz+=restNormal[a+2]*w}
  let l=Math.hypot(nx,ny,nz)||1;offset[i]=o.rest[i]-ix/sum;offset[i+1]=o.rest[i+1]-iy/sum;offset[i+2]=o.rest[i+2]-iz/sum;normal.set([nx/l,ny/l,nz/l],i);if(o.name==='top'){let E=FLOOR-o.rest[i+1]/S,margin=.0017*sm((329-E)/14);offset[i]+=nx/l*margin;offset[i+1]+=ny/l*margin;offset[i+2]+=nz/l*margin;}
 }
 cloths.push({o,ids,ws,k,offset,normal})
}
const X=V(1,0,0),Y=V(0,1,0),ZZ=V(0,0,1),tmp=V(),tmp2=V(),tmp3=V(),qv=V(),p1=V(),p2=V();
const pelvis=toWorld(0,617,0),headPivot=toWorld(0,290,3);
function transform(a,b,c,d){const q=new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(),d.clone().sub(c).normalize());return new THREE.Matrix4().compose(c.clone().sub(a.clone().applyQuaternion(q)),q,V(1,1,1))}
const armRest={},armCaptured={},legRest={};
for(let s of [-1,1]){
 armRest[s]=data.armA[String(s)].map(q=>toWorld(...q));armCaptured[s]=data.armV[String(s)].map(q=>toWorld(...q));
 legRest[s]=[toWorld(s*47,620,-5),toWorld(s*38,845,-3),toWorld(s*37,1080,-17)];
}
function poses(){
 const c=state.crouch||0,walk=state.walk||0,phi=walk*Math.PI*2;
 const root=V(walk?.004*Math.sin(phi):0,-.285*c-(walk?.006*(1-.6*Math.cos(2*phi)):0),-.155*c);
 const tilt=.50*c+(walk?.035:0),yaw=walk?.045*Math.sin(phi):0;
 let t={root,tilt,yaw};
 for(let s of [-1,1]){
  const a=armRest[s],v=armCaptured[s],len1=a[0].distanceTo(a[1]),len2=a[1].distanceTo(a[2]),p=state.raise;
  let d1=a[1].clone().sub(a[0]).normalize().lerp(v[1].clone().sub(v[0]).normalize(),p).normalize();
  let d2=a[2].clone().sub(a[1]).normalize().lerp(v[2].clone().sub(v[1]).normalize(),p).normalize();
  if(walk){let swing=.26*Math.sin(phi)*s;d1.applyAxisAngle(X,-swing);d2.applyAxisAngle(X,-swing-.16*Math.max(0,s*Math.sin(phi)))}
  if(c){d1.applyAxisAngle(X,-1.48*c);d2.applyAxisAngle(X,-1.68*c)}
  let b=a[0].clone(),cc=b.clone().addScaledVector(d1,len1),dd=cc.clone().addScaledVector(d2,len2);
  t['upper'+s]=transform(a[0],a[1],b,cc);t['lower'+s]=transform(a[1],a[2],cc,dd);
  let l=legRest[s],L1=l[0].distanceTo(l[1]),L2=l[1].distanceTo(l[2]),phase=phi+(s>0?Math.PI:0);
  let hip=l[0].clone().add(root),foot=l[2].clone();
  if(walk){foot.z+=.115*Math.sin(phase);foot.y+=.055*Math.max(0,-Math.cos(phase));}
  let axis=foot.clone().sub(hip),len=Math.min(axis.length(),L1+L2-.00005);axis.normalize();foot.copy(hip).addScaledVector(axis,len);
  let along=(L1*L1-L2*L2+len*len)/(2*len),h=Math.sqrt(Math.max(0,L1*L1-along*along)),bend=V(s*.095*c,0,1);bend.addScaledVector(axis,-bend.dot(axis)).normalize();let knee=hip.clone().addScaledVector(axis,along).addScaledVector(bend,h);
  if(!walk&&!c){hip.copy(l[0]);knee.copy(l[1]);foot.copy(l[2])}
  t['thigh'+s]=transform(l[0],l[1],hip,knee);t['shin'+s]=transform(l[1],l[2],knee,foot);
  let angle=walk?.13*Math.sin(phase):0,quat=new THREE.Quaternion().setFromAxisAngle(X,angle);
  t['foot'+s]=new THREE.Matrix4().compose(foot.clone().sub(l[2].clone().applyQuaternion(quat)),quat,V(1,1,1));
 }
 let q=new THREE.Quaternion().setFromAxisAngle(Y,state.head*.5);t.head=new THREE.Matrix4().compose(headPivot.clone().sub(headPivot.clone().applyQuaternion(q)),q,V(1,1,1));return t
}
function torso(p,t,r=1,head=false){if(head&&state.crouch)p.sub(headPivot).applyAxisAngle(X,-.40*state.crouch).add(headPivot);return p.sub(pelvis).applyAxisAngle(Y,t.yaw*r).applyAxisAngle(X,t.tilt*r).add(pelvis).add(t.root)}
// Grip is evaluated in Sora's own local A-pose hand axis, before arm articulation.
const handAxis={};
for(let s of [-1,1]){
 let a=armRest[s],d=a[2].clone().sub(a[1]).normalize(),e=V().crossVectors(d,ZZ).normalize().multiplyScalar(s),n=V().crossVectors(e,d).normalize();if(n.z<0)n.negate();handAxis[s]={w:a[2],d,e,n}
}
function handGrip(p,s){
 let g=state.grip||0;if(!g)return p;let H=handAxis[s],r=p.clone().sub(H.w),u=r.dot(H.d)/S,v=r.dot(H.e)/S;
 if(u<20||u>82||Math.abs(v)>37)return p;
 // Bend from the knuckle with a smooth proximal-to-distal gradient. Thumb has its own shorter base.
 let thumb=v<-19,base=thumb?12:23,k=sm((u-base)/(thumb?29:43));if(k<=0)return p;
 let axis=H.e,ang=-g*k*(thumb?.62:1.34),pivot=H.w.clone().addScaledVector(H.d,base*S).addScaledVector(H.e,v*S);
 p.sub(pivot).applyAxisAngle(axis,ang).add(pivot);return p
}
const legQ={};
function applyClothes(){
 const pose=skinObj.g.attributes.position.array,nrm=skinObj.g.attributes.normal.array;
 for(const b of cloths){
  const out=b.o.g.attributes.position.array;
  for(let i=0;i<out.length;i+=3){let px=0,py=0,pz=0,nx=0,ny=0,nz=0,sum=0;
    for(let j=0;j<b.k;j++){let at=b.ids[i/3*b.k+j]*3,w=b.ws[i/3*b.k+j]/65535;sum+=w;px+=pose[at]*w;py+=pose[at+1]*w;pz+=pose[at+2]*w;nx+=nrm[at]*w;ny+=nrm[at+1]*w;nz+=nrm[at+2]*w}
    let L=Math.hypot(nx,ny,nz)||1;nx/=L;ny/=L;nz/=L;let ux=b.normal[i],uy=b.normal[i+1],uz=b.normal[i+2],vx=uy*nz-uz*ny,vy=uz*nx-ux*nz,vz=ux*ny-uy*nx,dot=ux*nx+uy*ny+uz*nz;
    let x=b.offset[i],y=b.offset[i+1],z=b.offset[i+2],tx=vy*z-vz*y,ty=vz*x-vx*z,tz=vx*y-vy*x,div=Math.max(.05,1+dot);
    let xx=x+tx+(vy*tz-vz*ty)/div,yy=y+ty+(vz*tx-vx*tz)/div,zz=z+tz+(vx*ty-vy*tx)/div;
    out[i]=px/sum+xx;out[i+1]=py/sum+yy;out[i+2]=pz/sum+zz
  }
  b.o.g.attributes.position.needsUpdate=true;b.o.g.computeVertexNormals()
 }
}
// Local collision contact, evaluated against the actual posed Sora skin.
// Each paired shell vertex receives the same displacement; fabric thickness stays intact.
function resolveClothContact(){
 const p=skinObj.g.attributes.position.array,n=skinObj.g.attributes.normal.array,cs=.013,grid=new Map();
 const key=(x,y,z)=>((x+128)*65536+(y+128)*256+(z+128));
 for(let i=0;i<p.length;i+=3){const oy=FLOOR-skinRest[i+1]/S;if(oy<292||oy>760)continue;let k=key(Math.floor(p[i]/cs),Math.floor(p[i+1]/cs),Math.floor(p[i+2]/cs));let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push(i)}
 for(const b of cloths){
  let arr=b.o.g.attributes.position.array,L=arr.length/6;
  let pairOffset=L*3;
  for(let pass=0;pass<6;pass++){
   let maxPush=0;
   for(let i=0;i<pairOffset;i+=3){
    let j=i+pairOffset,x=arr[j],y=arr[j+1],z=arr[j+2],ix=Math.floor(x/cs),iy=Math.floor(y/cs),iz=Math.floor(z/cs),best=-1,dist=.00028;
    for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)for(let d=-1;d<=1;d++){let list=grid.get(key(ix+a,iy+c,iz+d));if(!list)continue;for(let k of list){let dx=x-p[k],dy=y-p[k+1],dz=z-p[k+2],q=dx*dx+dy*dy+dz*dz;if(q<dist){dist=q;best=k}}}
    if(best<0)continue;
    let nx=n[best],ny=n[best+1],nz=n[best+2],signed=(x-p[best])*nx+(y-p[best+1])*ny+(z-p[best+2])*nz;
    // Small minimum clearance; no clipping or skin masking.
    let push=Math.min(.012,Math.max(0,(b.o.name==='top'?.0037:.0022)-signed));if(push<.00005)continue;
    arr[i]+=nx*push;arr[i+1]+=ny*push;arr[i+2]+=nz*push;arr[j]+=nx*push;arr[j+1]+=ny*push;arr[j+2]+=nz*push;maxPush=Math.max(maxPush,push)
   }
   if(maxPush<.00015)break
  }
  if(b.o.name==='top'){
   const fi=skinObj.g.index.array, tg=new Map(),tc=.018,tk=(x,y,z)=>(x+128)*65536+(y+128)*256+z+128;
   for(let j=0;j<fi.length;j+=3){let A=fi[j]*3,B=fi[j+1]*3,C=fi[j+2]*3;
    let E=(FLOOR-skinRest[A+1]/S+FLOOR-skinRest[B+1]/S+FLOOR-skinRest[C+1]/S)/3;if(E<285||E>395)continue;
    let min=[0,1,2].map(k=>Math.floor(Math.min(p[A+k],p[B+k],p[C+k])/tc)),max=[0,1,2].map(k=>Math.floor(Math.max(p[A+k],p[B+k],p[C+k])/tc));
    for(let x=min[0];x<=max[0];x++)for(let y=min[1];y<=max[1];y++)for(let z=min[2];z<=max[2];z++){let key=tk(x,y,z),v=tg.get(key);if(!v)tg.set(key,v=[]);v.push(j)}
   }
   const tri=new THREE.Triangle(),pt=V(),closest=V(),bestN=V(),bestPt=V(),nn=V(),seen=new Set();
   for(let pass=0;pass<3;pass++)for(let i=0;i<pairOffset;i+=3){
    let E=FLOOR-b.o.rest[i+1]/S;if(E>382)continue;let j=i+pairOffset;pt.fromArray(arr,j);let ix=Math.floor(pt.x/tc),iy=Math.floor(pt.y/tc),iz=Math.floor(pt.z/tc),best=.00032;seen.clear();
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){let ls=tg.get(tk(ix+x,iy+y,iz+z));if(!ls)continue;for(let k of ls){if(seen.has(k))continue;seen.add(k);tri.a.fromArray(p,fi[k]*3);tri.b.fromArray(p,fi[k+1]*3);tri.c.fromArray(p,fi[k+2]*3);tri.closestPointToPoint(pt,closest);let dd=closest.distanceToSquared(pt);if(dd<best){best=dd;bestPt.copy(closest);tri.getNormal(bestN)}}}
    if(best>=.00032)continue;let signed=nn.copy(pt).sub(bestPt).dot(bestN);let push=Math.min(.010,Math.max(0,.0030+.0025*(state.crouch||0)-signed));if(push<.00005)continue;
    for(let k of [i,j]){arr[k]+=bestN.x*push;arr[k+1]+=bestN.y*push;arr[k+2]+=bestN.z*push}
   }
  }
  b.o.g.attributes.position.needsUpdate=true;b.o.g.computeVertexNormals()
 }
}
function apply(){
 const t=poses(),movement=!!(state.walk||state.crouch||state.raise||state.head||state.grip),rest=skinObj.rest,out=skinObj.g.attributes.position.array;
 let c=state.crouch||0;for(let s of [-1,1]){
  let a=legRest[s];legQ[s]=[new THREE.Quaternion().setFromRotationMatrix(t['thigh'+s]),new THREE.Quaternion().setFromRotationMatrix(t['shin'+s]),a[1].clone().applyMatrix4(t['thigh'+s])]
 }
 for(let i=0;i<out.length;i+=3){
  qv.fromArray(rest,i);let xp=qv.x/S,yp=FLOOR-qv.y/S,zp=qv.z/S,s=xp<0?-1:1;
  p1.copy(qv);let au=armLeg[i/3*4]/65535,al=armLeg[i/3*4+1]/65535,tw=armLeg[i/3*4+2]/65535,sw=armLeg[i/3*4+3]/65535,aw=au+al;
  if(state.wrinkle&&yp<280&&zp>30){let w=Math.exp(-((xp/9)**2)-((yp-236)/8)**2)*state.wrinkle;p1.z+=w*1.5*S;p1.y+=w*.8*S}
  if(aw>.0001){
   tmp.copy(p1).applyMatrix4(t['upper'+s]);tmp2.copy(p1);if(state.grip)handGrip(tmp2,s);tmp2.applyMatrix4(t['lower'+s]);tmp.multiplyScalar(au).addScaledVector(tmp2,al);p1.multiplyScalar(1-aw).add(tmp);
  }
  if(state.head){let nw=sm((317-yp)/30);if(nw>0)p1.lerp(tmp.copy(p1).applyMatrix4(t.head),nw)}
  if(state.walk||c){
   let R=Math.max(aw,sm((648-yp)/72));torso(p1,t,R,yp<315);
   let leg=tw+sw;if(leg>.0001){tmp.copy(qv).applyMatrix4(t['thigh'+s]);tmp2.copy(qv).applyMatrix4(t['shin'+s]);let fo=sm((yp-1058)/37);tmp2.lerp(tmp3.copy(qv).applyMatrix4(t['foot'+s]),fo);
    if(c&&tw>.0001&&sw>.0001){let Q=legQ[s];let u=sw/leg;tmp.copy(qv).sub(legRest[s][1]).applyQuaternion(Q[0].clone().slerp(Q[1],u)).add(Q[2]);p1.lerp(tmp,leg)}
    else{tmp.multiplyScalar(tw).addScaledVector(tmp2,sw);p1.multiplyScalar(1-leg).add(tmp)}
   }
   // Monotonic hip/pelvis fold: common angular field avoids the sharp step from pelvis to thigh.
   if(c&&yp>485&&yp<795&&aw<.1){
    const hy=pelvis.y,hz=pelvis.z,dy=qv.y-hy,dz=qv.z-hz,rho=Math.hypot(dy,dz),phi=Math.atan2(dz,dy);
    const vv=tmp3.set(0,1,0).transformDirection(t['thigh'+s]),fold=Math.atan2(vv.z,vv.y),tt=Math.abs(phi)/Math.PI,elastic=tt-.32*Math.sin(Math.PI*2*tt)/(Math.PI*2),ang=t.tilt+(fold-t.tilt)*elastic;
    const blend=sm((yp-485)/88)*sm((795-yp)/158);
    tmp3.set(p1.x,hy+t.root.y+rho*Math.cos(phi+ang),hz+t.root.z+rho*Math.sin(phi+ang));p1.lerp(tmp3,blend)
   }
  }
  p1.toArray(out,i)
 }
 skinObj.g.attributes.position.needsUpdate=true;skinObj.g.computeVertexNormals();
 applyClothes();
 resolveClothContact();
 for(const o of items){if(o===skinObj||o.kind==='cloth')continue;let a=o.g.attributes.position.array;
  for(let i=0;i<a.length;i+=3){qv.fromArray(o.rest,i);qv.applyMatrix4(t.head);if(state.walk||c)torso(qv,t,1,true);qv.toArray(a,i)}o.g.attributes.position.needsUpdate=true;o.g.computeVertexNormals()
 }
 draw()
}
