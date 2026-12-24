import sys,re
from pathlib import Path
data=Path(sys.argv[1]).read_text()
original=Path(sys.argv[2]).read_text()
s=re.search(r'<script type="module">(.*?)</script>',original,re.S).group(1)
needle='if(p&&E<543&&R<.999){let A=$e(S*126,481,-15),P=st.raise*1.48*S,F=e?Math.sin(e)*.29*S:0;De.sub(A).applyAxisAngle(Vg,P*R).applyAxisAngle(yl,F*R).add(A)}else{let A=Yt((E-673)/48);Mi.copy(De).applyMatrix4(s[S][0]),Qn.copy(De).applyMatrix4(s[S][1]),Mi.lerp(Qn,A),De.lerp(Mi,R)}'
assert needle in s
s=s.replace(needle,'''{let A=$e(S*126,481,-15),P=st.raise*1.48*S,F=e?Math.sin(e)*.29*S:0;
if(E<650){De.sub(A).applyAxisAngle(Vg,P*R).applyAxisAngle(yl,F*R).add(A)}
else{let Q=Yt((E-673)/48);Mi.copy(De).applyMatrix4(s[S][0]),Qn.copy(De).applyMatrix4(s[S][1]),Mi.lerp(Qn,Q),De.lerp(Mi,R)}}''')
# Correct all upper shoulder vertices with same rotation; no jump at y=543.
# For elbow/forearm, weights already equal 1, interpolation continuous at y650.
needle='var _l=!1;function os()'
assert needle in s
bind='''var clothBindings=[],clothSkin=Ti.find(a=>a.name==="skin"),clRestNormals=clothSkin.g.attributes.normal.array.slice();
for(const name of ["top","shorts"]){let spec=Le.clothSkinBind[name],cloth=Ti.find(a=>a.name===name),ids=await ti(spec.ids,Uint32Array),weights=await ti(spec.weights,Float32Array),k=spec.k,rest=clothSkin.rest,offset=new Float32Array(cloth.rest.length),normal=new Float32Array(offset.length);
for(let i=0;i<cloth.rest.length;i+=3){let px=0,py=0,pz=0,nx=0,ny=0,nz=0,base=i/3*k;for(let j=0;j<k;j++){let a=ids[base+j]*3,w=weights[base+j];px+=w*rest[a];py+=w*rest[a+1];pz+=w*rest[a+2];nx+=w*clRestNormals[a];ny+=w*clRestNormals[a+1];nz+=w*clRestNormals[a+2]}let len=Math.hypot(nx,ny,nz)||1;offset[i]=cloth.rest[i]-px;offset[i+1]=cloth.rest[i+1]-py;offset[i+2]=cloth.rest[i+2]-pz;normal[i]=nx/len;normal[i+1]=ny/len;normal[i+2]=nz/len}
clothBindings.push({name,cloth,ids,weights,k,offset,normal})}
function deformGarmentLayers(){if(!st.raise&&!st.walk&&!st.crouch)return;let body=clothSkin.g.attributes.position.array,norms=clothSkin.g.attributes.normal.array;
for(let b of clothBindings){if(b.name==="shorts")continue;let out=b.cloth.g.attributes.position.array,k=b.k;
for(let i=0;i<out.length;i+=3){let px=0,py=0,pz=0,nx=0,ny=0,nz=0,base=i/3*k;for(let j=0;j<k;j++){let a=b.ids[base+j]*3,w=b.weights[base+j];px+=w*body[a];py+=w*body[a+1];pz+=w*body[a+2];nx+=w*norms[a];ny+=w*norms[a+1];nz+=w*norms[a+2]}let len=Math.hypot(nx,ny,nz)||1;nx/=len;ny/=len;nz/=len;
let ux=b.normal[i],uy=b.normal[i+1],uz=b.normal[i+2],vx=uy*nz-uz*ny,vy=uz*nx-ux*nz,vz=ux*ny-uy*nx,cos=ux*nx+uy*ny+uz*nz;
let x=b.offset[i],y=b.offset[i+1],z=b.offset[i+2],tx=vy*z-vz*y,ty=vz*x-vx*z,tz=vx*y-vy*x,div=Math.max(.05,1+cos);
let rx=x+tx+(vy*tz-vz*ty)/div,ry=y+ty+(vz*tx-vx*tz)/div,rz=z+tz+(vx*ty-vy*tx)/div;
out[i]=px+rx;out[i+1]=py+ry;out[i+2]=pz+rz;
}b.cloth.g.attributes.position.needsUpdate=!0;b.cloth.g.computeVertexNormals()}}
'''
bind += '''var skinLegWeights=Le.skinLegWeights?await ti(Le.skinLegWeights,Float32Array):null;var shortRigWeights=Le.shortsRigWeights?await ti(Le.shortsRigWeights,Float32Array):null;var shortPoseOffsets=[null];if(Le.shortsPoseCorrectives){for(const key of ["crouch25","crouch50","crouch75","crouch100"])shortPoseOffsets.push(await ti(Le.shortsPoseCorrectives[key],Float32Array))}
function applyShortPoseCorrective(){if(!st.crouch||shortPoseOffsets.length!==5)return;let h=Ti.find(a=>a.name==="shorts"),u=h.g.attributes.position.array,v=Math.min(4,st.crouch*4),a=Math.floor(v),b=Math.min(4,a+1),f=v-a,p=shortPoseOffsets[a],q=shortPoseOffsets[b];for(let i=0;i<u.length;i++)u[i]+=(p?p[i]:0)*(1-f)+(q?q[i]:0)*f;h.g.attributes.position.needsUpdate=!0;h.g.computeVertexNormals()}'''
s=s.replace(needle,bind+'var _l=!1;function os()')
# Pose corrective for front/side thigh fabric, instead of attaching the
# central shorts to whichever leg is nearest (discontinuous near crotch).
needle='De.add(n),(p||h.name==="shorts"||y)&&E>895&&(!p||Gs[m/3]<90)'
assert needle in s
s=s.replace(needle,'''De.add(n),(h.name==="shorts"&&shortRigWeights||p&&skinLegWeights&&E<1000&&E>808&&Gs[m/3]<70)?(function(){let weights=p?skinLegWeights:shortRigWeights,wL=weights[m/3*2],wR=weights[m/3*2+1],w0=Math.max(0,1-wL-wR);Mi.copy(Be).applyMatrix4(r[-1][0]);Qn.copy(Be).applyMatrix4(r[1][0]);De.multiplyScalar(w0).addScaledVector(Mi,wL).addScaledVector(Qn,wR)})():(p||h.name==="shorts"||y)&&E>895&&(!p||Gs[m/3]<90)''')
needle='De.toArray(u,m)}}h.g.attributes.position.needsUpdate'
assert needle in s
s=s.replace(needle,
"""if(p&&st.raise&&E>430&&E<650&&Math.abs(d)>75){let X=Math.abs(De.x/zt);let W=Math.exp(-(((X-160)/36)**2))*Yt((X-110)/20)*Yt((225-X)/35)*Yt((E-430)/25)*Yt((650-E)/45);De.y+=zt*10.5*W*st.raise*st.raise;}if(h.name==="shorts"&&st.crouch&&!shortRigWeights){let gain=st.crouch*st.crouch*Yt((E-860)/42)*Yt((1015-E)/45),front=Yt((T+25)/55);if(gain>0){let nx=(d-S*63)*.70,nz=T+4;Qn.set(nx,0,nz).normalize().transformDirection(r[S][0]);De.addScaledVector(Qn,zt*gain*(3+15*front));}}De.toArray(u,m)}}h.g.attributes.position.needsUpdate""")
needle='}}_l=i}var Uh='
assert needle in s
s=s.replace(needle,'}}deformGarmentLayers();applyShortPoseCorrective();_l=i}var Uh=')
html=re.sub(r'(<script id="asset" type="text/plain">).*?(</script>)',lambda m:m[1]+data+m[2],original,flags=re.S)
html=re.sub(r'(<script type="module">).*?(</script>)',lambda m:m[1]+s+m[2],html,flags=re.S)
Path(sys.argv[3]).write_text(html)
