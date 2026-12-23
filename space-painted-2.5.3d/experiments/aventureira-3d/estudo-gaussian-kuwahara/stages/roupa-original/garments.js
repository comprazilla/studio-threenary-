// Independent adventurer wardrobe; uses the existing neutral body rig, not projected source plates.
const advWardrobe=[];
const wardrobeLayers={
under:'Camisa interna creme',teal:'Colete verde',wrap:'Trespasse bege',sash:'Faixa de cintura',belt:'Cintos e fivela',innerSkirt:'Saia interna',panels:'Painéis externos',shorts:'Shorts',pouch:'Bolsa de couro',wrists:'Faixas de pulso'
};
const wardrobeSwitches={};
const wardrobeUI=document.createElement('details');wardrobeUI.open=false;wardrobeUI.style.cssText='max-width:290px;padding:4px;color:inherit;border:1px solid #56636c;border-radius:6px';
const wardrobeSummary=document.createElement('summary');wardrobeSummary.textContent='Roupa original · 10 camadas';wardrobeUI.append(wardrobeSummary);
for(const [layer,label] of Object.entries(wardrobeLayers)){
 const l=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';cb.checked=true;cb.id='wardrobe-'+layer;wardrobeSwitches[layer]=cb;l.style.display='block';l.append(cb,document.createTextNode(label));wardrobeUI.append(l);
}
yA('shortCheck').parentElement.insertAdjacentElement('afterend',wardrobeUI);
const oldGarmentMeshes=new Set(bodyMeshes.filter(o=>o.kind==='shirt'||o.kind==='shorts'));
for(const o of JSON.parse(document.getElementById('aventureiraGarments').textContent)){
 const b=await unzip64(o.data),n=o.vertices,t=o.triangles,v=Float32Array.from(new Int16Array(b,0,n*3),a=>a*.1),rgb=new Uint8Array(b,n*6,n*3),idx=new Uint16Array(b.slice(n*9,n*9+t*6));
 for(let i=0;i<v.length;i++)v[i]*=Lg;
 const g=new bg();g.setAttribute('position',new Bg(v.slice(),3));g.setIndex(new Bg(idx,1));g.computeVertexNormals();
 const colors=new Float32Array(rgb.length);for(let k=0;k<rgb.length;k++)colors[k]=lin8(rgb[k]);
 g.setAttribute('color',new Bg(colors,3));
 const mat=new TC({vertexColors:true,side:Rg});
 // Fine yarn/pigment detail is generated per fragment from undeformed three-dimensional coordinates.
 // It remains attached to each garment through deformation, with anti-aliasing at a distance.
 const gc=Float32Array.from(v,a=>a/Lg);g.setAttribute('garmentCoord',new Bg(gc,3));
 mat.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 garmentCoord;varying vec3 fabricCoord;').replace('#include <begin_vertex>','#include <begin_vertex>\nfabricCoord=garmentCoord;');
  const pigment=o.fabric? 'vec3 f=fabricCoord; float a=dot(f,vec3(2.7,.11,1.23));float b=dot(f,vec3(.17,3.1,.14));float aa=1.-smoothstep(.4,2.1,max(fwidth(a),fwidth(b)));float yarn=sin(a)*sin(b)*.038+sin(a+b*.5)*.022;diffuseColor.rgb*=1.+aa*yarn;' : 'vec3 f=fabricCoord;float a=dot(f,vec3(2.1,.67,1.1));float b=dot(f,vec3(-1.15,1.6,.79));float aa=1.-smoothstep(.4,2.2,max(fwidth(a),fwidth(b)));diffuseColor.rgb*=1.+aa*.032*sin(a)*sin(b);';
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 fabricCoord;').replace('#include <color_fragment>','#include <color_fragment>\n'+pigment);
 };mat.customProgramCacheKey=()=>o.fabric?'adv-woven-v2':'adv-leather-v2';
 const mesh=new tg(g,mat);mesh.name='wardrobe:'+o.name;mesh.userData.paint=mat;mesh.userData.clay=f9;wB.add(mesh);
 const weights=[];for(let j=0;j<n;j++){let k=j*3;weights.push(N9(o.group,new U(v[k],v[k+1]-qQ,v[k+2])))}
 const r={mesh,rest:v,weights,kind:'wardrobe',layer:o.layer};bodyMeshes.push(r);advWardrobe.push(r);
}
const wardrobeHidePrev=hideBodySplats;hideBodySplats=function(){
 wardrobeHidePrev();
 if(!Bt)return;
 for(const r of oldGarmentMeshes)r.mesh.visible=false;
 garmentFlags.value.set(0,0,0);
 for(const r of advWardrobe)r.mesh.visible=wardrobeSwitches[r.layer].checked&&( ['shorts','panels','innerSkirt','pouch'].includes(r.layer)?yA('shortCheck').checked:yA('shirtCheck').checked);
};
function wardrobeRefresh(){if(Bt){hideBodySplats();mQ();}}
for(const cb of Object.values(wardrobeSwitches))cb.addEventListener('change',wardrobeRefresh);
yA('shirtCheck').addEventListener('change',wardrobeRefresh);yA('shortCheck').addEventListener('change',wardrobeRefresh);
window.wardrobeLayers=()=>Object.fromEntries(Object.keys(wardrobeLayers).map(k=>[k,advWardrobe.filter(r=>r.layer===k).map(r=>({visible:r.mesh.visible,vertices:r.rest.length/3,triangles:r.mesh.geometry.index.count/3,weights:r.weights.length}))]));
window.setWardrobeLayer=(layer,on)=>{wardrobeSwitches[layer].checked=on;wardrobeRefresh();};
if(Bt){meshExtUpdate();setSolidStyle(solidStyle);wardrobeRefresh();}
