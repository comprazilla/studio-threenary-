// Native extracted BufferGeometry animation: no splat renderer fallback during face expressions.
const solidBindings = new Map();
for(const row of p9){
 const mesh=wB.children.find(m=>m.name===row.name),n=row.vertices;
 const raw=Uint8Array.from(atob(row.bind),c=>c.charCodeAt(0));
 const b=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const j=new Uint32Array(b,0,n*5),w=new Uint8Array(b,n*20,n*5),roles=new Uint8Array(b,n*25,n),cuts=new Uint32Array(b.slice(n*26));
 const rest=mesh.geometry.attributes.position.array.slice(),color=mesh.geometry.attributes.color.array.slice(),ix=mesh.geometry.index.array.slice(),cutSet=new Set(cuts);
 const openIx=new Uint32Array((ix.length/3-cuts.length)*3);let k=0;
 for(let a=0;a<ix.length;a+=3)if(!cutSet.has(a/3)){openIx.set(ix.subarray(a,a+3),k);k+=3}
 solidBindings.set(row.name,{mesh,rest,color,j,w,roles,ix,openIx,open:false});
 mesh.userData.clay=f9;
}
const wireMaterial=new TC({color:0x90d5e8,wireframe:true,side:0,transparent:true,opacity:.62});
const oralSurfaces=[];
for(const role of [9,10,11]){
 const grid=new Map(),Uset=new Set(),Vset=new Set(), uv=NE.neutral.uv;
 for(let i=NE.originalCount;i<NE.count;i++)if(NE.neutral.roles[i]===role){
  const u=uv[i*2],v=uv[i*2+1];Uset.add(u);Vset.add(v);grid.set(u+','+v,i);
 }
 const sorted=x=>[...x].sort((a,b)=>a-b),thin=(a,step)=>a.filter((_,i)=>i%step===0||i===a.length-1);
 const us=thin(sorted(Uset),3), vs=thin(sorted(Vset),2),ids=[],index=[],map=new Map();
 for(let x=0;x<us.length;x++)for(let y=0;y<vs.length;y++){
   const si=grid.get(us[x]+','+vs[y]);if(si!==undefined){map.set(x+','+y,ids.length);ids.push(si)}
 }
 for(let x=0;x<us.length-1;x++)for(let y=0;y<vs.length-1;y++){
  const a=map.get(x+','+y),b=map.get(x+','+(y+1)),c=map.get((x+1)+','+y),d=map.get((x+1)+','+(y+1));
  if(a!==undefined&&b!==undefined&&c!==undefined)index.push(a,b,c);
  if(b!==undefined&&c!==undefined&&d!==undefined)index.push(b,d,c);
 }
 const g=new bg();g.setAttribute('position',new Bg(new Float32Array(ids.length*3),3));g.setIndex(new Bg(new Uint32Array(index),1));
 const paint=new TC({color:role===9?0x431b21:role===10?0xeadccd:0xb54c53,side:Rg});
 const clay=new kQ({color:role===9?0x47464b:role===10?0xd7d7da:0x8e8d92,side:Rg,roughness:1});
 const mesh=new tg(g,paint);mesh.name='oral'+role;mesh.userData.paint=paint;mesh.userData.clay=clay;mesh.visible=false;mesh.frustumCulled=false;wB.add(mesh);oralSurfaces.push({mesh,ids,role});
}
let solidStyle='paint';
function setSolidStyle(style){
 solidStyle=style;
 for(const o of wB.children)o.material=style==='wire'?wireMaterial:style==='clay'?(o.userData.clay||f9):o.userData.paint;
 yA('status').textContent='Malha extraída e animada • '+(style==='wire'?'Wireframe real':style==='clay'?'Argila real':'Pintura sólida')+' • 69.598 tris nas regiões + boca';
 mQ();
}
function lin8(x){const z=x/255;return z<=.04045?z/12.92:Math.pow((z+.055)/1.055,2.4)}
function meshFaceUpdate(q){
 const o=NE.evaluate(q),old=NE.neutral.positions,b=solidBindings.get('face'),pos=b.mesh.geometry.attributes.position.array,col=b.mesh.geometry.attributes.color.array;
 const open=(o.pose.open||0)*(1-.72*(o.pose.lipPress||0))>.065;
 for(let k=0;k<b.rest.length/3;k++){
  let dx=0,dy=0,dz=0,ws=0,cr=0,cg=0,cb=0;
  const p0=k*3,role=b.roles[k],X=b.rest[p0]/Lg,Y=1699-b.rest[p0+1]/Lg,side=X<0?0:1;
  const blink=side===0?o.pose.left:o.pose.right;
  for(let z=0;z<5;z++){
   const j=b.j[k*5+z]*3,w=b.w[k*5+z];if(!w)continue;
   dx+=(o.positions[j]-old[j])*w;dy+=(o.positions[j+1]-old[j+1])*w;dz+=(o.positions[j+2]-old[j+2])*w;ws+=w;
  }
  if(ws){dx/=ws;dy/=ws;dz/=ws}
  // On the extracted continuous mesh, cover the aperture with a moving lid
  // rather than dragging the painted iris through triangles. The lid itself uses
  // the same mesh positions and never switches to a billboard/splat.
  const eye=NE.anatomy.eyeCurves[side];let ei=0;while(ei<eye.x.length-1&&eye.x[ei]<X)ei++;
  const top=eye.upper[ei],bottom=eye.lower[ei],qv=(Y-top)/Math.max(1,bottom-top);
  const inLid=blink>.04&&X>=eye.x[0]-.35&&X<=eye.x.at(-1)+.35&&Y>=top-2.3&&Y<=bottom+1.0&&b.rest[p0+2]/Lg>55;
  if(inLid){
    const strength=Math.min(1,Math.max(0,(blink-.30)/.65)),inside=Math.min(1,Math.max(0,(Y-top+2.3)/2.3))*Math.min(1,Math.max(0,(bottom+1-Y)/1));
    if(role===2||role===3){dx*=1-strength;dy=dy*(1-strength)+1.0*strength*Math.sin(Math.PI*Math.max(0,Math.min(1,qv)));dz-=.55*strength}
    else if(role===4||role===5||role===13)dy*=1-.64*strength;
    const shade=.99-.12*Math.max(0,Math.min(1,qv)),lash=Math.exp(-Math.pow((qv-.91)/.075,2)),a=strength*inside;
    const target=[222*shade*(1-.7*lash),153*shade*(1-.73*lash),139*shade*(1-.72*lash)];
    for(let c=0;c<3;c++)col[p0+c]=b.color[p0+c]*(1-a)+lin8(target[c])*a;
  }else{col[p0]=b.color[p0];col[p0+1]=b.color[p0+1];col[p0+2]=b.color[p0+2]}
  pos[p0]=b.rest[p0]+dx*Lg;pos[p0+1]=b.rest[p0+1]-dy*Lg;pos[p0+2]=b.rest[p0+2]+dz*Lg;
 }
 if(b.open!==open){b.open=open;b.mesh.geometry.setIndex(new Bg(open?b.openIx:b.ix,1))}
 b.mesh.geometry.attributes.position.needsUpdate=true;b.mesh.geometry.attributes.color.needsUpdate=true;b.mesh.geometry.computeVertexNormals();b.mesh.geometry.computeBoundingSphere();
 for(const r of oralSurfaces){
  r.mesh.visible=open;
  if(!open)continue;
  const a=r.mesh.geometry.attributes.position.array;
  for(let k=0;k<r.ids.length;k++){const i=r.ids[k]*3;a[k*3]=o.positions[i]*Lg;a[k*3+1]=(1699-o.positions[i+1])*Lg;a[k*3+2]=o.positions[i+2]*Lg}
  r.mesh.geometry.attributes.position.needsUpdate=true;r.mesh.geometry.computeVertexNormals();
 }
 GB.visible=false;
 // Native mesh is the rendered surface; Gaussian face stays hidden.
 mQ();
}
function meshExtUpdate(){
 for(const [name,b] of solidBindings){
  if(!name.startsWith('mao')&&!name.startsWith('pe'))continue;
  const pos=b.mesh.geometry.attributes.position.array;const v0m=new U(),v1m=new U(),v2m=new U(),side=name.endsWith('D')?-1:1,hand=name.startsWith('mao'),bones=gt[side];
  for(let k=0;k<b.rest.length/3;k++){
   let dx=0,dy=0,dz=0,total=0;
   for(let z=0;z<5;z++){const s=sQ[b.j[k*5+z]],w=b.w[k*5+z];if(!w||!s)continue;let [x,y,t]=s.xyz;
    if(s.hand){const c=s.digit?oQ[s.digit-1]:(s.name.includes('tenar')?oQ[0]*.7:0);x+=s.delta[0]*c;y+=s.delta[1]*c;t+=s.delta[2]*c}
    else if(s.digit){const p=Ho[s.side+':'+s.digit],a=Qt*.25*Math.max(0,Math.min(1,(t-p[2])/24)),dy=y-p[1],dz=t-p[2];y=p[1]+dy*Math.cos(a)+dz*Math.sin(a);t=p[2]+dz*Math.cos(a)-dy*Math.sin(a)}
    dx+=(x-s.xyz[0])*w;dy+=(y-s.xyz[1])*w;dz+=(t-s.xyz[2])*w;total+=w;
   }
   const a=k*3;v0m.set(b.rest[a]+dx/Math.max(total,1)*Lg,b.rest[a+1]-dy/Math.max(total,1)*Lg-qQ,b.rest[a+2]+dz/Math.max(total,1)*Lg);const pY=1699-b.rest[a+1]/Lg,blend=hand?TI(928,981,pY):TI(1550,1640,pY),boneA=hand?bones.B:bones.E,boneB=hand?bones.C:bones.F;v1m.copy(v0m).applyQuaternion(dE[boneA]).add(We[boneA]);v2m.copy(v0m).applyQuaternion(dE[boneB]).add(We[boneB]);v1m.lerp(v2m,blend);pos[a]=v1m.x;pos[a+1]=v1m.y+qQ;pos[a+2]=v1m.z;
  }
  b.mesh.geometry.attributes.position.needsUpdate=true;b.mesh.geometry.computeVertexNormals();
 }
 nQ.visible=false;mQ();
}
function enableMesh(style){
 if(nC==='original')O0('dressed');
 DC=false;Bt=true;wB.visible=true;GB.visible=false;nQ.visible=false;meshFaceUpdate(D4);meshExtUpdate();setSolidStyle(style);
}
window.meshProof=async({style='clay',expr=null,manual=null,yaw=0,v='face',t=1,zoom=1}={})=>{
 k0=false;DC=false;cC=v==='mouth'?'face':v;i0(yaw);if(v==='mouth'){xQ.position.y-=.071;Uo.target.y-=.071;xQ.fov*=.34;xQ.updateProjectionMatrix();Uo.update()}else if(zoom!==1){xQ.fov/=zoom;xQ.updateProjectionMatrix()}
 enableMesh(style);E0(manual?{...dg,...manual}:expr?Ct(expr,t):{...dg});
 for(;P0||tQ;) {await new Promise(r=>setTimeout(r,70));if(!P0&&tQ)await It()}
 const f=solidBindings.get('face'),p=f.mesh.geometry.attributes.position.array;
 let moved=0,max=0;for(let j=0;j<p.length;j+=3){const d=Math.hypot(p[j]-f.rest[j],p[j+1]-f.rest[j+1],p[j+2]-f.rest[j+2]);if(d>1e-6)moved++;max=Math.max(max,d)}
 return {image:v0.domElement.toDataURL('image/png').split(',')[1],style:solidStyle,meshVisible:wB.visible,splatFaceVisible:GB.visible,triangles:f.mesh.geometry.index.count/3,moved,max,oralVisible:oralSurfaces.some(o=>o.mesh.visible),wire:f.mesh.material.wireframe||false};
};
yA('paintToggle').onclick=()=>enableMesh('paint');
yA('clayPaint').onclick=()=>enableMesh('clay');
yA('wirePaint').onclick=()=>enableMesh('wire');
