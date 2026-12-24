// Deterministic quasi-static elastic cloth. Constraints work on the mid-surface;
// the two physical shells share one displacement and preserve measured thickness.
const elasticBindings=[];
for(const name of ['top']){
 const o=Ti.find(x=>x.name===name),b=Ti.find(x=>x.name==='skin'),spec=Le.elasticGarment[name],ids=await ti(spec.ids,Uint32Array),K=spec.count,n=o.rest.length/6,mid=new Float32Array(n*3),thick=new Float32Array(n),neighbors=Array.from({length:n},()=>new Set());
 for(let j=0;j<n;j++){let k=3*j,l=3*(j+n);mid[k]=(o.rest[k]+o.rest[l])*.5;mid[k+1]=(o.rest[k+1]+o.rest[l+1])*.5;mid[k+2]=(o.rest[k+2]+o.rest[l+2])*.5;thick[j]=Math.hypot(o.rest[k]-o.rest[l],o.rest[k+1]-o.rest[l+1],o.rest[k+2]-o.rest[l+2]);}
 const ii=o.g.index.array;
 for(let j=0;j<ii.length;j+=3){let a=ii[j],b=ii[j+1],c=ii[j+2];if(a>=n||b>=n||c>=n)continue;neighbors[a].add(b);neighbors[a].add(c);neighbors[b].add(a);neighbors[b].add(c);neighbors[c].add(a);neighbors[c].add(b);}
 const starts=new Uint32Array(n+1);for(let j=0;j<n;j++)starts[j+1]=starts[j]+neighbors[j].size;
 const nbr=new Uint32Array(starts[n]),edge=new Float32Array(starts[n]);for(let j=0;j<n;j++){let i=starts[j];for(const k of neighbors[j]){nbr[i]=k;edge[i]=Math.hypot(mid[j*3]-mid[k*3],mid[j*3+1]-mid[k*3+1],mid[j*3+2]-mid[k*3+2]);i++;}}
 const refNormal=new Float32Array(n*K*3),refDir=new Float32Array(n*K*3),refDist=new Float32Array(n*K);
 for(let j=0;j<n;j++)for(let k=0;k<K;k++){let t=j*K+k,i=ids[t]*3,x=mid[3*j]-b.rest[i],y=mid[3*j+1]-b.rest[i+1],z=mid[3*j+2]-b.rest[i+2],d=Math.hypot(x,y,z)||1e-8;refDist[t]=d;refDir[t*3]=x/d;refDir[t*3+1]=y/d;refDir[t*3+2]=z/d;refNormal.set(clRestNormals.subarray(i,i+3),t*3);}
 elasticBindings.push({name,o,b,n,K,ids,mid,thick,starts,nbr,edge,refNormal,refDir,refDist, M:new Float32Array(n*3), D:new Float32Array(n*3), B:new Float32Array(n*3), C:new Float32Array(n*3), A:new Float32Array(n*3)});
}
const elasticContactStats={};
// A pose-dependent local broad phase built from actual deformed skin, including
// moving arms/axillae that are distant from the garment in the neutral pose.
const elasticSkin=Ti.find(x=>x.name==='skin');
const elasticContactIds=[];
for(let j=0;j<elasticSkin.rest.length;j+=3){const y=Un-elasticSkin.rest[j+1]/zt;if(y>445&&y<1110)elasticContactIds.push(j/3);}
const elasticCell=.012,elasticNX=100,elasticNY=150,elasticNZ=100;
const elasticHead=new Int32Array(elasticNX*elasticNY*elasticNZ),elasticNext=new Int32Array(elasticSkin.rest.length/3);
function elasticGridBuild(P){
 elasticHead.fill(-1);
 for(const id of elasticContactIds){let k=id*3,x=Math.floor(P[k]/elasticCell)+50,y=Math.floor(P[k+1]/elasticCell)+20,z=Math.floor(P[k+2]/elasticCell)+50;
  if(x<0||x>=elasticNX||y<0||y>=elasticNY||z<0||z>=elasticNZ)continue;
  let q=(y*elasticNZ+z)*elasticNX+x;elasticNext[id]=elasticHead[q];elasticHead[q]=id;
 }
}
function elasticDynamicContact(e,M,out,clearance){
 const P=e.b.g.attributes.position.array,N=e.b.g.attributes.normal.array;
 let hit=0;
 for(let j=0;j<e.n;j++){
  let k=j*3,x=M[k],y=M[k+1],z=M[k+2],ix=Math.floor(x/elasticCell)+50,iy=Math.floor(y/elasticCell)+20,iz=Math.floor(z/elasticCell)+50,best=.018*.018,nearest=-1;
  if(ix<1||ix>=elasticNX-1||iy<1||iy>=elasticNY-1||iz<1||iz>=elasticNZ-1)continue;
  for(let cy=iy-1;cy<=iy+1;cy++)for(let cz=iz-1;cz<=iz+1;cz++)for(let cx=ix-1;cx<=ix+1;cx++){
   let q=(cy*elasticNZ+cz)*elasticNX+cx,id=elasticHead[q];while(id>=0){let o=id*3,dx=x-P[o],dy=y-P[o+1],dz=z-P[o+2],d=dx*dx+dy*dy+dz*dz;if(d<best){best=d;nearest=id;}id=elasticNext[id];}
  }
  if(nearest<0)continue;
  let q=nearest*3,nx=N[q],ny=N[q+1],nz=N[q+2],dx=x-P[q],dy=y-P[q+1],dz=z-P[q+2],gap=dx*nx+dy*ny+dz*nz,depth=Math.min(.022,Math.max(0,clearance-gap));
  if(depth>.00008){out[k]=nx*depth;out[k+1]=ny*depth;out[k+2]=nz*depth;hit++;}
 }
 return hit;
}
function elasticUnitRotate(x,y,z,ux,uy,uz,nx,ny,nz){
 let vx=uy*nz-uz*ny,vy=uz*nx-ux*nz,vz=ux*ny-uy*nx,c=ux*nx+uy*ny+uz*nz,tx=vy*z-vz*y,ty=vz*x-vx*z,tz=vx*y-vy*x,div=Math.max(.06,1+c);
 return [x+tx+(vy*tz-vz*ty)/div,y+ty+(vz*tx-vx*tz)/div,z+tz+(vx*ty-vy*tx)/div];
}
function elasticGarmentPose(){
 if(!(st.raise||st.walk||st.crouch))return;
 const motion=Math.min(1,Math.max(st.raise,st.crouch,st.walk?.65:0));
 if(st.crouch||st.raise||st.walk)elasticGridBuild(elasticSkin.g.attributes.position.array);
 for(const e of elasticBindings){
  let u=e.o.g.attributes.position.array,P=e.b.g.attributes.position.array,N=e.b.g.attributes.normal.array,n=e.n,K=e.K,M=e.M,D=e.D,B=e.B,C=e.C,A=e.A,contact=0,maxPush=0,stretch=0;
  for(let j=0;j<n;j++){let k=j*3,l=(j+n)*3;M[k]=(u[k]+u[l])*.5;M[k+1]=(u[k+1]+u[l+1])*.5;M[k+2]=(u[k+2]+u[l+2])*.5;}
  D.fill(0);C.fill(0);
  // Contact constraints from nearby body points. Rest spacing determines a lower bound;
  // when the pose stretches or compresses the fabric, a small elastic tether follows the body locally.
  function contacts(positions,result,tether){
   for(let j=0;j<n;j++){
    let k=j*3,px=positions[k],py=positions[k+1],pz=positions[k+2],best=Infinity,which=j*K;
    for(let t=j*K;t<j*K+K;t++){let q=e.ids[t]*3,d=(px-P[q])**2+(py-P[q+1])**2+(pz-P[q+2])**2;if(d<best){best=d;which=t;}}
    let q=e.ids[which]*3,t=which*3,rr=e.refDist[which],nx=N[q],ny=N[q+1],nz=N[q+2];
    const r=elasticUnitRotate(e.refDir[t],e.refDir[t+1],e.refDir[t+2],e.refNormal[t],e.refNormal[t+1],e.refNormal[t+2],nx,ny,nz);
    let dl=Math.hypot(...r)||1,dx=r[0]/dl,dy=r[1]/dl,dz=r[2]/dl,x=px-P[q],y=py-P[q+1],z=pz-P[q+2],gap=x*dx+y*dy+z*dz;
    // Outer skin owns the contact, garment owns its finite material thickness and tangent slack.
    let required=Math.min(.0055,Math.max(.0031,rr*.75)),push=Math.min(.038,Math.max(0,required-gap));
    if(push>0){contact++;maxPush=Math.max(maxPush,push);}
    let f=tether?(.025*motion):0;
    let tx=(rr*dx-x)*f,ty=(rr*dy-y)*f,tz=(rr*dz-z)*f,td=Math.hypot(tx,ty,tz),sc=td>.004?.004/td:1;
    result[k]=push*dx+tx*sc;result[k+1]=push*dy+ty*sc;result[k+2]=push*dz+tz*sc;
   }
  }
  contacts(M,C,true);D.set(C);
  // Propagate stress to adjacent yarns, a local membrane relaxation (not expansion of the garment).
  for(let pass=0;pass<3;pass++){
   for(let j=0;j<n;j++){let k=j*3,x=0,y=0,z=0,c=0;for(let h=e.starts[j];h<e.starts[j+1];h++){let i=e.nbr[h]*3,w=1/Math.max(.001,e.edge[h]);x+=D[i]*w;y+=D[i+1]*w;z+=D[i+2]*w;c+=w;}let w=1/Math.max(c,1e-8);B[k]=C[k]*.60+x*w*.40;B[k+1]=C[k+1]*.60+y*w*.40;B[k+2]=C[k+2]*.60+z*w*.40;}
   D.set(B);
  }
  for(let k=0;k<M.length;k++)M[k]+=D[k];
  // Prevent runaway local elongation and collapsed edges. Corrections are symmetric to conserve the fabric center.
  for(let pass=0;pass<2;pass++){
   A.fill(0);
   for(let j=0;j<n;j++){let k=j*3;for(let h=e.starts[j];h<e.starts[j+1];h++){let nb=e.nbr[h];if(nb<=j)continue;let l=nb*3,dx=M[l]-M[k],dy=M[l+1]-M[k+1],dz=M[l+2]-M[k+2],d=Math.hypot(dx,dy,dz)||1e-8,rest=e.edge[h];if(rest<.0004)continue;let q=Math.max(rest*.62,Math.min(rest*1.38,d)),ex=(d-q)*.24/d;if(!ex)continue;stretch++;A[k]+=dx*ex;A[k+1]+=dy*ex;A[k+2]+=dz*ex;A[l]-=dx*ex;A[l+1]-=dy*ex;A[l+2]-=dz*ex;}}
   for(let j=0;j<n;j++){let k=j*3,ax=A[k],ay=A[k+1],az=A[k+2],len=Math.hypot(ax,ay,az),f=len>.0018?.0018/len:1;M[k]+=ax*f;M[k+1]+=ay*f;M[k+2]+=az*f;}
  }
  // Re-project after local tension relaxation so the constraints cannot undo skin clearance.
  contacts(M,C,false);
  for(let k=0;k<M.length;k++)M[k]+=C[k];
  // The contact broad phase handles a limb approaching the cloth from an unrelated
  // rest position. Diffuse the correction over the membrane before re-projecting.
  let dynamicHits=0;
  for(let pass=0;pass<2;pass++){
   C.fill(0);const hit=elasticDynamicContact(e,M,C,.0049);dynamicHits+=hit;if(!hit)break;D.set(C);
   for(let it=0;it<3;it++){
    for(let j=0;j<n;j++){let k=j*3,x=0,y=0,z=0,c=0;for(let h=e.starts[j];h<e.starts[j+1];h++){let i=e.nbr[h]*3;x+=D[i];y+=D[i+1];z+=D[i+2];c++;}let w=1/Math.max(c,1);B[k]=C[k]*.65+x*w*.35;B[k+1]=C[k+1]*.65+y*w*.35;B[k+2]=C[k+2]*.65+z*w*.35;}
    D.set(B);
   }
   for(let k=0;k<M.length;k++)M[k]+=D[k];
  }
  C.fill(0);dynamicHits+=elasticDynamicContact(e,M,C,.0036);for(let k=0;k<M.length;k++)M[k]+=C[k];
  for(let j=0;j<n;j++){let k=j*3,l=(j+n)*3,x=u[k]-u[l],y=u[k+1]-u[l+1],z=u[k+2]-u[l+2],d=Math.hypot(x,y,z)||1e-8,f=.5*e.thick[j]/d;
   u[k]=M[k]+x*f;u[k+1]=M[k+1]+y*f;u[k+2]=M[k+2]+z*f;u[l]=M[k]-x*f;u[l+1]=M[k+1]-y*f;u[l+2]=M[k+2]-z*f;
  }
  e.o.g.attributes.position.needsUpdate=!0;e.o.g.computeVertexNormals();elasticContactStats[e.name]={contact,maxPushMM:maxPush*1000,stretch,dynamicHits,pairedVertices:n};
 }
}
window.elasticStats=()=>elasticContactStats;
