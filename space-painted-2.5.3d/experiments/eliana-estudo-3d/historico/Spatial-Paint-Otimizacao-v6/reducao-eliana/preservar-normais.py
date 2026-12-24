"""Retain original surface normals at surviving samples for shading.
Actual positions/collision and geometric normals remain unchanged until render;
the detail is carried over by the local normal rotation. No texture projection."""
import sys,re
from pathlib import Path
s=Path(sys.argv[1]).read_text()
old='Ch(i.name,t,e,n,!1,s)}var Se='
new='''let a=Ch(i.name,t,e,n,!1,s);if(i.nn){let q=await ti(i.nn,Int8Array),ref=a.g.attributes.normal.array.slice(),detail=new Float32Array(q.length);for(let j=0;j<q.length;j+=3){let l=Math.hypot(q[j],q[j+1],q[j+2])||1;detail[j]=q[j]/l;detail[j+1]=q[j+1]/l;detail[j+2]=q[j+2]/l;}a.detailNormals=detail;a.referenceNormals=ref;a.shadedNormalVersion=-1;}}var Se='''
assert s.count(old)==1;s=s.replace(old,new)
needle='function Ke(){mostrarCamada();Ue.render(Wa,qt);if(metricsLive)metricsRefresh()}'
assert s.count(needle)==1
new='''function applyRetainedNormals(){if(Ws==="wire")return;for(const a of Ti){if(!a.detailNormals)continue;let attr=a.g.attributes.normal;if(a.shadedNormalVersion===attr.version)continue;let n=attr.array,r=a.referenceNormals,h=a.detailNormals;for(let i=0;i<n.length;i+=3){let nx=n[i],ny=n[i+1],nz=n[i+2],ux=r[i],uy=r[i+1],uz=r[i+2],c=ux*nx+uy*ny+uz*nz;if(c<-.9)continue;let vx=uy*nz-uz*ny,vy=uz*nx-ux*nz,vz=ux*ny-uy*nx,x=h[i],y=h[i+1],z=h[i+2],tx=vy*z-vz*y,ty=vz*x-vx*z,tz=vx*y-vy*x,div=Math.max(.1,1+c);let X=x+tx+(vy*tz-vz*ty)/div,Y=y+ty+(vz*tx-vx*tz)/div,Z=z+tz+(vx*ty-vy*tx)/div,L=Math.hypot(X,Y,Z)||1;n[i]=X/L;n[i+1]=Y/L;n[i+2]=Z/L}attr.needsUpdate=true;a.shadedNormalVersion=attr.version;}}
function Ke(){mostrarCamada();applyRetainedNormals();Ue.render(Wa,qt);if(metricsLive)metricsRefresh()}'''
s=s.replace(needle,new)
old='l[u]/zt<-143&&l[f]/zt<-143&&l[p]/zt<-143&&Un-l[u+1]/zt>848&&Un-l[f+1]/zt>848&&Un-l[p+1]/zt>848';new='l[u]/zt<-126&&l[f]/zt<-126&&l[p]/zt<-126&&Un-l[u+1]/zt>810&&Un-l[f+1]/zt>810&&Un-l[p+1]/zt>810';assert s.count(old)==1;s=s.replace(old,new)
# include the retained normal fields in the measured geometry buffers
old="add(a.handIndex?.array);add(a.rest)}";new="add(a.handIndex?.array);add(a.rest);add(a.detailNormals);add(a.referenceNormals)}"
assert s.count(old)==1;s=s.replace(old,new)
s=re.sub(r'Number\("\d{10}"\)',f'Number("{len(s.encode()):010d}")',s,count=1);Path(sys.argv[2]).write_text(s)
