// Eliana wardrobe extension: independently posed native meshes. Base arrays unchanged.
const elianaAccessories=[];
let accessoryPoseKey="";
let elianaWardrobe='casual', elianaHairEnabled=true, elianaCrownEnabled=true;
function addAccessory(name,positions,rgb,indices,opts={}){
 const a=Ch(name,Float32Array.from(positions),Uint8Array.from(rgb),Uint32Array.from(indices));
 Ti.pop(); a.accessory=true;a.opts=opts;
 a.paintMaterial=opts.material||new Cs({vertexColors:true,side:Je,roughness:opts.category==='dress'?.7:.48,metalness:0});
 a.m.material=a.paintMaterial;elianaAccessories.push(a);return a
}
function poseElianaAccessories(){
 if(!elianaAccessories.length)return;
 const key=[elianaWardrobe,st.walk,st.crouch,st.raise,st.head].join("|");if(key===accessoryPoseKey)return;accessoryPoseKey=key;
 const e=st.walk,c=st.crouch,head=st.head;
 const n=me((e?Math.sin(e)*4.2:0)*zt,(-(e?4.5+2.1*Math.cos(2*e):0)-285*c)*zt,-155*c*zt);
 const armMats={[-1]:Mh(-1),1:Mh(1)},legMats={[-1]:Th(-1,n),1:Th(1,n)},pivot=$e(0,395,2);
 const torso=(p,r=1)=>p.sub(bh).applyAxisAngle(Eh,e?.045*Math.sin(e)*r:0).applyAxisAngle(yl,(.54*c+(e?.035:0))*r).add(bh).add(n);
 const headPose=(p)=>{if(head)p.sub(pivot).applyAxisAngle(Eh,.52*head).add(pivot);if(c)p.sub(pivot).applyAxisAngle(yl,-.41*c).add(pivot);return torso(p)};
 // Shared continuous collision-aware drape field for skirt, overskirt and gold piping.
 // Rings stay outside the moving leg envelope; use the real deformed skin, not a static cylinder.
 const skin=Ti.find(a=>a.name==='skin'),dressMoving=elianaWardrobe==='princess'&&(c||e);
 let skirtField=null,handField=null;
 if(elianaWardrobe==='princess'){
   const body=skin.g.attributes.position.array,rest=skin.rest,B=59,N=32,lo=.09,hi=1.10,step=(hi-lo)/(B-1);
   // Planes bounding both leg cross-sections, in many directions rather than a bulky rectangle.
   const arms=[new Map(),new Map()],cell=.018;
   for(let i=0;i<body.length;i+=3){let E=Un-rest[i+1]/zt;if(E<735||Gs[i/3]<160)continue;let x=body[i],y=body[i+1],z=body[i+2],si=x<0?0:1,key=Math.round(y/cell)+","+Math.round(z/cell);let old=arms[si].get(key);arms[si].set(key,Math.min(old??Infinity,Math.abs(x)))}
   handField=(p)=>{let si=p.x<0?0:1,k=Math.round(p.y/cell),l=Math.round(p.z/cell),a=arms[si],ax=Math.abs(p.x),corr=0;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){let q=a.get((k+j)+","+(l+i));if(q==null)continue;let dy=p.y-(k+j)*cell,dz=p.z-(l+i)*cell,r=Math.hypot(dy,dz);if(r<.066){let w=Yt(1-r/.066);corr=Math.max(corr,Math.max(0,ax-q+.008)*w)}}return corr};
   const supports=new Float32Array(B*N).fill(-Infinity),dirs=Array.from({length:N},(_,k)=>[Math.sin(k*Math.PI*2/N),Math.cos(k*Math.PI*2/N)]);
   for(let i=0;i<body.length;i+=3){
      const E=Un-rest[i+1]/zt;if(E<745||Gs[i/3]>65)continue;
      const x=body[i],y=body[i+1],z=body[i+2],k=Math.round((y-lo)/step);if(k<0||k>=B)continue;
      for(let l=0;l<N;l++){const d=dirs[l],v=x*d[0]+z*d[1];for(let j=Math.max(0,k-2);j<=Math.min(B-1,k+2);j++){let a=j*N+l;supports[a]=Math.max(supports[a],v)}}
   }
   // Below a bent knee, carry the cloth outward into a continuous hanging curtain.
   if(c>.01)for(let j=B-2;j>=0;j--)for(let l=0;l<N;l++){
     const k=j*N+l,b=supports[k+N]-step*(.28+.38*Math.abs(dirs[l][0]));
     if(j*step+lo<.65&&dirs[l][1]>.20)supports[k]=Math.max(supports[k],b)
   }
   const sample=(y,cx,cz,ux,uz)=>{
     let t=Math.max(0,Math.min(B-1.001,(y-lo)/step)),k=Math.floor(t),f=t-k,rr=Infinity;
     for(let l=0;l<N;l++){let d=dirs[l],dot=ux*d[0]+uz*d[1];if(dot<.10)continue;
      let a=supports[k*N+l],b=supports[(k+1)*N+l];if(!Number.isFinite(a))a=b;if(!Number.isFinite(b))b=a;if(!Number.isFinite(a))continue;
      let extent=a+(b-a)*f+.010+.005*c-cx*d[0]-cz*d[1];rr=Math.min(rr,extent/dot);
     }
     return Number.isFinite(rr)?Math.max(0,rr):0
   };
   skirtField={sample};
 }
  const ctx={st,zt,Un,armMats,legMats,n,pivot,Yt,$e,torso,headPose,skin:Ti.find(a=>a.name==='skin')};
 for(const a of elianaAccessories){
   if(a.opts.category!=='crown' && a.opts.category!=='dress' && a.opts.category!=='hair-'+elianaWardrobe)continue;
   let out=a.g.attributes.position.array; if(a.opts.pose){a.opts.pose(a,ctx);a.g.attributes.position.needsUpdate=true;a.g.computeVertexNormals();continue}
   const p=me(),q=me(),v=me();
   for(let j=0;j<out.length;j+=3){
     p.fromArray(a.rest,j);q.copy(p);let x=p.x/zt,E=Un-p.y/zt,z=p.z/zt,s=x<0?-1:1, motion=a.opts.motion;
     if(motion==='head'){headPose(p)}
     else if(motion==='hair'){
       headPose(p); let blend=Yt((E-385)/260);torso(q,1);p.lerp(q,blend*.91);
       const ends=Yt((E-475)/360);if(e){p.x+=zt*ends*(6*Math.sin(e-.8*ends));p.z+=zt*ends*(4*Math.sin(e*2-ends))}
       if(c){p.z-=zt*ends*10*c;p.y+=zt*ends*9*c}
       if(st.raise&&z<15){p.z-=zt*ends*st.raise*13}
     }else if(motion==='sleeve'){
       const A=$e(s*126,481,-15),w=Yt((Math.abs(x)-98)/32);
       v.copy(p).sub(A).applyAxisAngle(Vg,(st.raise*1.48+.12*c)*s*w).applyAxisAngle(yl,((e?Math.sin(e)*.29*s:0)-1.02*c)*w).add(A);
       p.copy(v);torso(p,1);
     }else if(motion==='skirt'){
       if(skirtField){
        const f=Math.max(0,Math.min(1,(E-730)/865)),blend=Yt((E-780)/150);
        // Waist follows the bodice. The lower cloth hangs toward the floor and keeps hems level.
        if(dressMoving){
          torso(q,1);p.y-=zt*285*c*(1-f);p.y+=n.y+zt*285*c;
          p.x+=n.x*(1-f);p.z+=n.z*(1-f);
          p.x+=zt*(e?Math.sin(e)*4*f:0);p.z+=zt*(e?Math.sin(e)*5*f*Math.tanh(x/28):0);
          p.lerp(q,1-blend);
        }
        const origCenterZ=(.020*(1-f)-.008*f),cx=n.x*(1-f),cz=origCenterZ+n.z*(1-f)*blend;
        let dx=p.x-cx,dz=p.z-cz,rr=Math.hypot(dx,dz),ux=dx/(rr||1),uz=dz/(rr||1);
        let required=skirtField.sample(p.y,cx,cz,ux,uz);
        // Common additive field preserves the thickness of the fabric and embroidery.
        let rx=.105+.132*f,rz=.092+.109*f;
        let envelope=1/Math.sqrt((ux/rx)**2+(uz/rz)**2)-(.005+.018*f);
        // Use one displacement field, including inner and outer shells, to retain thickness.
        let commonPush=Math.max(0,required+.005-envelope);
        let oldEnvelope=(.110+.125*f)*(1-.09*Math.abs(uz));
        let topPush=Math.max(0,required-oldEnvelope)*Yt((E-755)/110);topPush=Math.max(topPush,required+.004-rr);
        let weight=Yt((E-825)/155)*(.25+.15*c),push=topPush+(commonPush-topPush)*weight;
        if(E<760)push*=Yt((E-722)/38);
        p.x+=ux*push;p.z+=uz*push;p.y=Math.max(p.y,.105);
        // Forearms and hands brush the side skirt without entering the cloth. Local smooth inward yield.
        if(E>740&&E<1170){let correction=Math.min(.048,handField(p))*Yt((E-740)/50)*Yt((1170-E)/110);p.x-=Math.tanh(p.x/.015)*correction;}
       }
     }else torso(p,1);
     p.toArray(out,j)
   }
   a.g.attributes.position.needsUpdate=true;a.g.computeVertexNormals();
 }
}
function showElianaAccessories(){
 const princess=elianaWardrobe==='princess',body=camadaAtual==='vestida',dressOnly=camadaAtual==='roupa'&&princess;
 if(body||dressOnly){for(const a of Ti)if(['top','shorts'].includes(a.name))a.m.visible=(!princess)&&Lh!=='handDetail';}
 for(const a of elianaAccessories){
   const cat=a.opts.category;
   a.m.material=Ws==='paint'?a.paintMaterial:Dg[Ws];
   a.m.visible=Lh!=='handDetail'&&((cat==='dress'&&princess&&(body||dressOnly))||(body&&elianaHairEnabled&&cat==='hair-'+elianaWardrobe)||(body&&princess&&elianaCrownEnabled&&cat==='crown'));
 }
}
function selectElianaWardrobe(mode){
 elianaWardrobe=mode;
 document.getElementById('outfitCasual').setAttribute('aria-pressed',String(mode==='casual'));
 document.getElementById('outfitPrincess').setAttribute('aria-pressed',String(mode==='princess'));
 document.getElementById('outfitCrown').style.display=mode==='princess'?'':'none';
 for(const b of document.querySelectorAll('[data-layer=top],[data-layer=shorts]'))b.style.display=mode==='princess'?'none':'';
 if(camadaAtual!=='vestida')selecionarCamada('vestida');
 poseElianaAccessories();Ke();if(metricsLive)metricsRefresh(true);
}
function initElianaWardrobe(){
 de('outfitCasual').onclick=()=>selectElianaWardrobe('casual');
 de('outfitPrincess').onclick=()=>selectElianaWardrobe('princess');
 de('outfitHair').onclick=()=>{elianaHairEnabled=!elianaHairEnabled;de('outfitHair').setAttribute('aria-pressed',String(elianaHairEnabled));Ke()};
 de('outfitCrown').onclick=()=>{elianaCrownEnabled=!elianaCrownEnabled;de('outfitCrown').setAttribute('aria-pressed',String(elianaCrownEnabled));Ke()};
 window.audit.wardrobe=selectElianaWardrobe;
 window.audit.exportMesh=(name)=>{
 const a=[...Ti,...elianaAccessories].find(t=>t.name===name);if(!a)return null;
 let p=a.g.attributes.position.array,idx=a.g.index.array,b=new ArrayBuffer(4+idx.length*12),dv=new DataView(b);
 dv.setUint32(0,idx.length/3,true);for(let i=0;i<idx.length;i++){let k=idx[i]*3;dv.setFloat32(4+i*12,p[k]*1000,true);dv.setFloat32(8+i*12,p[k+1]*1000,true);dv.setFloat32(12+i*12,p[k+2]*1000,true)}
 let v=new Uint8Array(b),chunks=[];for(let k=0;k<v.length;k+=32768)chunks.push(String.fromCharCode(...v.subarray(k,k+32768)));return btoa(chunks.join(''));
 };
 window.audit.getAccessoryPose=()=>elianaAccessories.filter(a=>a.m.visible).map(a=>({name:a.name,category:a.opts.category,p:Array.from(a.g.attributes.position.array),i:Array.from(a.g.index.array)}));
 window.audit.accessories=()=>elianaAccessories.map(a=>({name:a.name,category:a.opts.category,visible:a.m.visible,triangles:a.g.index.count/3,vertices:a.g.attributes.position.count}));
}
