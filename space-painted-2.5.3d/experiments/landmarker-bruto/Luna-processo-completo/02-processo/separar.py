from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
def P(a,b):
 global s
 assert s.count(a)==1,(a[:150],s.count(a))
 s=s.replace(a,b,1)
s=s.replace('button:not([data-rig])','button:not([data-rig]):not([data-luna-layer])')
s=s.replace('id="expressao" open','id="expressao"')
P('<details id="expressao"','''<details id="vestuarioLuna" open><summary>Camadas da Luna</summary>
<nav aria-label="Camadas">
<button data-luna-layer="work" aria-pressed="true">Com pintura</button>
<button data-luna-layer="original" aria-pressed="false">Roupa original</button>
<button data-luna-layer="mannequin" aria-pressed="false">Só manequim</button>
<button data-luna-layer="pieces" aria-pressed="false">Só roupa</button>
</nav>
<div id="lunaPinceis">
<label>Blusa <input type="color" data-luna-cor="1" aria-label="Cor da blusa" value="#285b49"></label>
<label>Calça <input type="color" data-luna-cor="2" aria-label="Cor da calça" value="#304759"></label>
<label>Sapatos <input type="color" data-luna-cor="3" aria-label="Cor dos sapatos" value="#285447"></label>
<button data-luna-layer="restore">Usar cores originais</button>
<button data-luna-layer="download">Baixar roupa original (.ply)</button>
</div>
<output id="lunaLayerNote" aria-live="polite"></output>
</details>
<details id="expressao"''')
P('</style>','''
#vestuarioLuna{background:#1b2d3a;border:1px solid #415b69;border-radius:10px;padding:8px 12px;margin:10px 0;color:#eaf3f0}
#vestuarioLuna summary{cursor:pointer;font-weight:700;color:#aee5da}
#vestuarioLuna nav,#lunaPinceis{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:7px 0 4px}
#lunaPinceis label{display:inline-flex;gap:4px;align-items:center;font-size:.86rem;margin-right:7px}
#lunaPinceis input{width:24px;height:23px;padding:0;border:1px solid #83968c;border-radius:3px}
#lunaLayerNote{font-size:.82rem;color:#a9c8cb}
</style>''')
P('function y0(i){','function y0(i,parent=Wa){')
P('Wa.add(new gi(a,Ga)),S0+=t','parent.add(new gi(a,Ga)),S0+=t')
P('function a(o,c,l,h,f,u){','function a(o,c,l,h,f,u,cx,cz,depth){')
P('i(o,c,l,r,g,b,1.06);','i(o,c,l,r,g,b,1.06,f,u,cx,cz,depth);')
P('a(A,o,E,T,M,R)})','''let neck=Math.max(355,360+116*(1-S/98)*T+12*pe(S/65)*(1-T));
a(A,o,E,T,M,R,c,(h+g)*.5,wi((o-neck)/21));})''')
P('a(A,l,T,L,R,I)})','''a(A,l,T,L,R,I,(m+S)*.5,(g+x)*.5,c?wi((1384-l)/16):wi((481-30*M-l)/16));})''')
P('i(_,L,T,rr,gg,bb,1.05)','i(_,L,T,rr,gg,bb,1.05,L<1381?2:L>=R?3:0,.82+.16*reflect,n,13,L<1381?wi((1381-L)/15):wi((L-R)/12))')
# Stable arrays, one immutable pigment stream per original piece. Work clones its own RGB only.
core=r"""
let lunaLayerMode='work', lunaWardrobe, lunaCoatStatus;
const lunaPaintColors=['#285b49','#304759','#285447'];
const lunaOrigColors=[[31,64,54],[36,59,71],[32,67,58]];
function lulaBin(buf,write){
  const v=buf[buf.length-1];if(!v || v.length>=65536*7)buf.push([]);
  buf[buf.length-1].push(...write);
}
function lunaBuildLayers(hair,head){
 const skin=new Ee, fit=new Ee, original=new Ee, work=new Ee;
 skin.name='Pele visível';fit.name='Base de vestuário';original.name='Roupa original preservada';work.name='Roupa · pintura';
 const regions=[[],[],[],[]], foundation=[];
 const clayer=new Ee;
 const savePoint=(x,y,z,r,g,b,d,kind=0,light=.91,cx=x,cz=z,depth=0)=>{
  const a=[x,y,z,r,g,b,d], clad=kind>0;
  lulaBin(regions[kind],a);
  // A base de prova recebe o mesmo campo suave nos pontos de pele e tecido.
  // O limite do decote não entra na forma do manequim.
  const shoe=wi((y-1401)/53), fore=wi((y-281)/109)*(1-wi((y-775)/28));
  const isLeg=y>690&&Math.abs(x-503)<182;
  const middle=Math.max(fore,isLeg?.84*(1-wi((y-1341)/49)):0);
  const width=1-.039*middle-.065*shoe;
  const qx=cx+(x-cx)*width,qz=cz+(z-cz)*width,Y=y-1.9*shoe;
  const C=lunaPele(qx,y,qz), l=(light-.9)*29;
  lulaBin(foundation,[qx,Y,qz,C[0]+l,C[1]+l,C[2]+l,d]);
 };
 nh(savePoint);Zc(savePoint);
 function copyBins(bins,dst){y0(emit=>{for(const ch of bins)for(let j=0;j<ch.length;j+=7)emit(ch[j],ch[j+1],ch[j+2],ch[j+3],ch[j+4],ch[j+5],ch[j+6]);},dst);}
 copyBins(regions[0],skin);copyBins(foundation,fit);
 const coats=[];
 for(let j=1;j<=3;j++){
   const o=new Ee,w=new Ee;o.name=w.name=['','Blusa','Calça','Sapatos'][j];
   copyBins(regions[j],o);
   for(const base of o.children){
     const g=new le(), source=base.geometry;
     g.setAttribute('position',source.attributes.position);
     g.setAttribute('diameter',source.attributes.diameter);
     g.setAttribute('pigment',new Fe(source.attributes.pigment.array.slice(),3,true));
     w.add(new gi(g,Ga));
   }
   original.add(o);work.add(w);coats.push({o,w});
 }
 Wa.add(skin,fit,original,work);
 lunaWardrobe={skin,fit,original,work,coats,hair,head};
 // Display the actual count of unique source deposits instead of counting working copies.
 S0-=fit.children.reduce((a,b)=>a+b.geometry.attributes.position.count,0);
}
function lunaRgb(text){return [1,3,5].map(i=>parseInt(text.slice(i,i+2),16))}
function lunaRepaint(palette,amount=.64){
 lunaWardrobe.coats.forEach(({o,w},i)=>{
   let target=lunaRgb(palette[i]),b0=lunaOrigColors[i];
   w.children.forEach(({geometry},j)=>{
     const src=o.children[j].geometry.attributes.pigment.array;
     const dst=geometry.attributes.pigment;
     for(let k=0;k<src.length;k+=3){
       const R=src[k],G=src[k+1],B=src[k+2];
       const gilding=i===0?wi((R-G-7)/31)*wi((R-61)/39):0;
       const seams=i===2?wi((38-Math.max(R,G,B))/15):0;
       const factor=amount*(1-gilding)*(1-.86*seams);
       const materialValue=Math.max(.32,Math.min(1.5,(R+G+B)/(b0[0]+b0[1]+b0[2])));
       for(let c=0;c<3;c++)dst.array[k+c]=Math.max(0,Math.min(255,Math.round(src[k+c]+(target[c]-b0[c])*factor*materialValue)));
     }
     dst.needsUpdate=true;
   });
 });
}
function lunaDisplayLayers(){
 if(!lunaWardrobe)return;
 const {skin,fit,original,work,hair,head}=lunaWardrobe;
 const showFit=lunaLayerMode==='mannequin', onlyClothes=lunaLayerMode==='pieces';
 original.visible=lunaLayerMode==='original';work.visible=!showFit&&!original.visible;
 skin.visible=!showFit&&!onlyClothes;fit.visible=showFit;
 head.visible=!onlyClothes;hair.visible=!onlyClothes&&!showFit;
}
function lunaSetLayer(which){
 if(!lunaWardrobe||!['work','original','mannequin','pieces'].includes(which))return;
 lunaLayerMode=which;lunaDisplayLayers();
 document.querySelectorAll('#vestuarioLuna nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lunaLayer===which));
 lunaCoatStatus.textContent=({work:'Cópia de trabalho pintada. A original não muda.',original:'Cópia de segurança preservada, sem retoques.',mannequin:'Base de prova sem roupa. As áreas cobertas foram preenchidas a partir do volume existente.',pieces:'Blusa, calça e sapatos sem o corpo.'})[which];
 if(ce.dataset.view!=='body')E0('view','body');if(ce.dataset.mode!=='paint')E0('mode','paint');
 T0();
}
function lunaOriginalPLY(){
 const groups=lunaWardrobe.coats.flatMap(({o})=>o.children);
 const count=groups.reduce((a,{geometry:g})=>a+g.attributes.position.count,0);
 const meta=new TextEncoder().encode('ply\nformat binary_little_endian 1.0\ncomment Luna roupa original, metros, sem PNG\n'+'element vertex '+count+'\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty uchar piece\nend_header\n');
 const body=new ArrayBuffer(count*16), writer=new DataView(body);
 let off=0;
 for(let i=0;i<lunaWardrobe.coats.length;i++)for(const {geometry:g} of lunaWardrobe.coats[i].o.children){
   const p=g.attributes.position.array, rgb=g.attributes.pigment.array;
   for(let k=0;k<p.length;k+=3){
     writer.setFloat32(off,(p[k]-503)*vn,true);writer.setFloat32(off+4,(1512-p[k+1])*vn,true);writer.setFloat32(off+8,p[k+2]*vn,true);
     writer.setUint8(off+12,rgb[k]);writer.setUint8(off+13,rgb[k+1]);writer.setUint8(off+14,rgb[k+2]);writer.setUint8(off+15,i+1);off+=16;
   }
 }
 if(off!==body.byteLength)throw Error('Cópia incompleta');
 return new Blob([meta,body],{type:'application/octet-stream'});
}
function lunaLayerUI(){
 const el=document.querySelector('#vestuarioLuna'), knobs=[...el.querySelectorAll('input')];
 lunaCoatStatus=el.querySelector('output');
 el.addEventListener('click',e=>{
   if(!lunaWardrobe)return; const b=e.target.closest('[data-luna-layer]');if(!b)return;
   const mode=b.dataset.lunaLayer;
   if(mode==='download'){
     const url=URL.createObjectURL(lunaOriginalPLY()), a=document.createElement('a');
     a.href=url;a.download='Luna-roupa-original.ply';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),6000);
   }else if(mode==='restore'){
     knobs.forEach((k,i)=>k.value='#'+lunaOrigColors[i].map(c=>c.toString(16).padStart(2,'0')).join(''));
     lunaRepaint(knobs.map(k=>k.value),0);lunaSetLayer('work');lunaCoatStatus.textContent='A camada pintável foi restaurada a partir da cópia guardada.';
   }else lunaSetLayer(mode);
 });
 let pending=0;
 for(const k of knobs)k.addEventListener('input',()=>{
  if(!lunaWardrobe)return;
  cancelAnimationFrame(pending);
  pending=requestAnimationFrame(()=>{
    lunaRepaint(knobs.map(k=>k.value));lunaSetLayer(lunaLayerMode==='pieces'?'pieces':'work');
  });
 });
 lunaRepaint(lunaPaintColors);lunaSetLayer('work');
 window.lunaCamadas={pose:lunaSetLayer,backup:lunaOriginalPLY,groups:lunaWardrobe};
}
"""
P('async function b2(){',core+'\nasync function b2(){')
P('y0($c),y0(nh),y0(Zc),window.__orbit=[ah,E0,ce,ai],b0=!0,ce.classList.add("ready"),E0("mode",ce.dataset.mode)','''(()=>{const h=new Ee;h.name='Cabelo';Wa.add(h);y0($c,h);lunaBuildLayers(h,l);})(),window.__orbit=[ah,E0,ce,ai],b0=!0,ce.classList.add("ready"),lunaLayerUI(),E0("mode",ce.dataset.mode)''')
P('i==="paint"?S2(!1):ai.render(M0,Ie)','i==="paint"?S2(lunaLayerMode==="mannequin"):ai.render(M0,Ie)')
P("const focus=()=>{if(ce.dataset.view!=='face')", "const focus=()=>{if(lunaLayerMode==='pieces'||lunaLayerMode==='mannequin')lunaSetLayer('work');if(ce.dataset.view!=='face')")
P('<title>Luna expressiva · ','<title>Luna · camadas de roupa · ')
assert not re.search(r'data:image/|<img\b|<image\b',s)
Path(sys.argv[2]).write_text(s)
