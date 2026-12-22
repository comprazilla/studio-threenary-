from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
def replace(a,b):
 global s
 assert s.count(a)==1, (a[:90],s.count(a))
 s=s.replace(a,b,1)

# Camada cromática contínua, definida no espaço da personagem. Não desloca os pontos.
paint=r"""
function lunaPele(x,y,z){
  const t=Math.abs(x-508), side=wi((t-27)/63), front=wi((z+20)/57);
  const e=(v)=>Math.exp(-v*v);
  const cheek=e((y-235)/22)*e((t-50)/29)*wi((z+10)/73);
  const temple=e((y-186)/32)*e((t-54)/28)*front;
  const rim=e((y-196)/46)*e((t-34)/37)*wi((z+38)/101);
  const jaw=e((y-280)/26)*wi((t-11)/59)*(.42+.58*front);
  const nape=e((y-287)/23)*(1-front);
  const light=6*rim-11*jaw-9*nape;
  return [249+light+1*cheek,195+1.5*light-15*cheek-5*temple-3*side,169+1.47*light-16*cheek-4*temple-2*side];
}
function lunaRim(geo){
  const p=geo.attributes.position, result=[];
  for(const chain of o2) for(let k=1;k<chain.length;k++){
    const j=chain[k-1],i=chain[k], x=p.getX(j),y=p.getY(j),z=p.getZ(j);
    const X=p.getX(i)-x,Y=p.getY(i)-y,Z=p.getZ(i)-z;
    result.push([x,y,z,X,Y,Z,1/(X*X+Y*Y+Z*Z)]);
  }
  return result;
}
function lunaRimDistance(h,segments){
  let d=Infinity;
  for(const [x,y,z,X,Y,Z,r] of segments){
    const a=h.x-x,b=h.y-y,c=h.z-z,t=Math.max(0,Math.min(1,(a*X+b*Y+c*Z)*r));
    const u=a-t*X,v=b-t*Y,w=c-t*Z;
    d=Math.min(d,u*u+v*v+w*w);
  }
  return Math.sqrt(d);
}
"""
replace('function Wc(i,t,e,n){',paint+'\nfunction Wc(i,t,e,n){let rim=lunaRim(i);')
replace('E=x.index.array','E=x.index.array') if False else None
replace('b=E.map((T,_)=>new N().fromBufferAttribute(S,_)),A=x.index.array;','''b=E.map((T,_)=>new N().fromBufferAttribute(S,_)),A=x.index.array;const ear=x.__earPaint;if(ear)x.computeBoundingBox();const bb=x.boundingBox;''')
start=s.index('(()=>{const B=e.__base,m=e.__lateral.data;')
end=s.index(',a.push(R*51)',start)
s=s[:start]+r"""(()=>{
const [j,k,v]=lunaPele(508+76*h.x,240-76*h.y,31+69*h.z);
let C0=j,C1=k,C2=v;
if(p){
  // No centro, preserva as pinceladas da referência. Na borda, a cor da
  // pele encontra a do crânio, sem a linha da projeção frontal.
  const d=lunaRimDistance(h,rim), rimMix=wi((d-.017)/.19), B=e.__base;
  const iy=Math.max(0,Math.min(c-1,Math.floor((h.y+1)*c/2))),ix=Math.max(0,Math.min(c-1,Math.floor((h.x+1)*c/2))), pix=4*(iy*c+ix);
  const focus=wi((h.z-.08)/.27)*wi((.85-Math.abs(h.x))/.31)*rimMix;
  const feature=Math.min(1,focus*1.42);
  const b0=4*(Math.min(B.width-1,Math.max(0,Math.floor((h.y+1)*B.width*.5)))*B.width+Math.min(B.width-1,Math.max(0,Math.floor((h.x+1)*B.width*.5))));
  const ink=(.13*rimMix)*(1-feature);
  C0=Be(j,B.data[b0],ink); C1=Be(k,B.data[b0+1],ink); C2=Be(v,B.data[b0+2],ink);
  C0=Be(C0,o[pix],feature); C1=Be(C1,o[pix+1],feature); C2=Be(C2,o[pix+2],feature);
  const light=(1-feature)*(.10*W-.041)*rimMix;
  C0+=light*36;C1+=light*51;C2+=light*52;
}else if(ear){
  const side=ear, yy=(h.y-bb.min.y)/(bb.max.y-bb.min.y);
  const zz=(h.z-bb.min.z)/(bb.max.z-bb.min.z);
  const outer=side*h.x, lo=Math.min(side*bb.min.x,side*bb.max.x),hi=Math.max(side*bb.min.x,side*bb.max.x);
  const lateral=.28+.72*wi((outer-lo)/(hi-lo));
  const e=(u)=>Math.exp(-u*u);
  const concha=e((yy-.51)/.29)*e((zz-.67)/.35)*lateral;
  const canal=e((yy-.46)/.15)*e((zz-.78)/.16)*lateral;
  const helix=e((yy-.77)/.15)*e((zz-.48)/.36)*lateral*(.5+.5*W);
  const lobo=e((yy-.18)/.15)*lateral;
  C0+=13*helix+4*lobo-35*concha-34*canal;
  C1+=18*helix+5*lobo-56*concha-37*canal;
  C2+=16*helix+4*lobo-51*concha-30*canal;
}else{
  // Nuca e crânio usam a mesma paleta que as têmporas, em toda a volta.
  const low=(W-.52)*wi((lunaRimDistance(h,rim)-.018)/.20);
  C0+=6*low; C1+=12*low; C2+=13*low;
}
r.push(C0,C1,C2);
})()"""+s[end:]
replace('t.traverse(x=>{x.isMesh&&d(x.geometry,!1)})','t.traverse(x=>{if(x.isMesh){if(x.name.startsWith("Orelha"))x.geometry.__earPaint=x.name.endsWith("esquerda")?1:-1;d(x.geometry,!1)}})')
# A roupa mantém os desenhos pintados na frente. A projeção não recolhe cores fora da peça.
replace('let T=wi((S-124)/56),_=h*(1-A)*(f===0?T:1);','''let T=wi((S-124)/56),skin=T*wi((S-E-11)/20), green=wi((E-S-4)/12),blue=wi((b-S-3)/12),_=h*(1-A)*(f===0?T:1);
if(f!==0){const trim=f===1?wi((S-125)/40)*wi((E-b-9)/24):0;
  _*=Math.max(trim, f===1?green:blue)*(1-.90*skin*(1-trim));}''')
replace('if(f===0){let T=.14*pe((c-304)/27)*wi((l+42)/47);x*=1-T,p*=1-T}i(o,c,l,g,x,p,1.06)',r'''if(f===0){
  const T=.10*pe((c-304)/31)*wi((l+42)/49);x*=1-T;p*=1-T;
  if(c<352&&Math.abs(o-507)<72){
    const fade=(1-wi((c-289)/62))*(1-wi((Math.abs(o-507)-32)/40));
    const base=lunaPele(o,c,l), warm=pe((c-283)/16)*wi((l+41)/53);
    g=Be(g,base[0]-13*warm,.84*fade);
    x=Be(x,base[1]-22*warm,.84*fade);
    p=Be(p,base[2]-25*warm,.84*fade);
  }
}
i(o,c,l,g,x,p,1.06)''')
replace('L,R,I)})}}}}function ih','L,R,I)})}}}}function ih') if False else None
s=s.replace('<title>','<title>Pintura integral · ',1)
replace('Arraste para girar e use a roda para aproximar. Perfil e costas estimados.','Acabamento em toda a volta. Arraste para girar e use a roda para aproximar. Perfil e costas estimados.')
Path(sys.argv[2]).write_text(s)
