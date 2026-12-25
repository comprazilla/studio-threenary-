from pathlib import Path
p=Path('viewer.mjs');s=p.read_text()
def rep(a,b):
 global s
 if a not in s:raise RuntimeError('Missing '+a[:100])
 s=s.replace(a,b,1)
rep("lightCoef={value:new THREE.Vector3(...LF.coeff)};","lightCoef={value:new THREE.Vector3(...LF.coeff)},styleMix={value:0};")
rep("shader.uniforms.uLightMix=lightMix;","shader.uniforms.uLightMix=lightMix;shader.uniforms.uStyle=styleMix;")
rep("uniform float uLightMix;')","uniform float uLightMix;uniform float uStyle;')")
rep("outgoingLight*=mix(vec3(1.0),sh,uLightMix*${detail?'0.15':'1.00'});","""// In anime mode the physical 3D normal drives soft two-tone cel bands.
   // No shadow is stuck to a texture, and moving the light changes the bands.
   float cell=.63+.21*smoothstep(.02,.19,d)+.20*smoothstep(.51,.68,d);
   float shadeMix=1.0-smoothstep(.05,.51,d);
   vec3 animeLight=vec3(cell)*mix(vec3(1.0),vec3(1.05,.92,.985),shadeMix*.46);
   outgoingLight*=mix(vec3(1.0),mix(sh,animeLight,uStyle),uLightMix*${detail?'0.15':'1.00'});""")
rep("if(a.cBeforeOil)o.baseRGB=await unpack(a.cBeforeOil,Uint8Array);","if(a.cBeforeOil)o.baseRGB=await unpack(a.cBeforeOil,Uint8Array);if(a.cAnime)o.animeRGB=await unpack(a.cAnime,Uint8Array);")
# actual painted colors per vertex on all visible layers; variant does not replace original
rep("const fg=data.faceGrid","""let animeActive=false;
function animeLayer(o){
 if(o.animeRGB)return o.animeRGB;
 if(o.kind==='feature')return o.rgb;
 const a=o.rgb.slice();
 for(let i=0;i<a.length;i+=3){
  const r=a[i],g=a[i+1],b=a[i+2];
  if(o.kind==='hair'){a[i]=Math.min(255,r*.81+45);a[i+1]=Math.min(255,g*.81+36);a[i+2]=Math.min(255,b*.81+20)}
  else if(o.kind==='cloth'){a[i]=Math.min(255,r*.78+8);a[i+1]=Math.min(255,g*.78+10);a[i+2]=Math.min(255,b*.78+15)}
  else if(o.kind==='shoe'){a[i]=Math.min(255,r*.78+52);a[i+1]=Math.min(255,g*.78+51);a[i+2]=Math.min(255,b*.78+51)}
 }
 return a
}
function applyPalette(){styleMix.value=animeActive?1:0;for(const o of items){if(o.kind==='feature')continue;const a=animeActive?animeLayer(o):($('oil').checked?o.rgb:(o.baseRGB||o.rgb));o.g.attributes.color.array.set(colors(a));o.g.attributes.color.needsUpdate=true}}
// mode selects a genuinely different vertex-pigment palette and material response.
const fg=data.faceGrid""")
rep("let state={blinkL:0","let state={toe:0,blinkL:0")
# append toe states after base state declaration. metadata available after asset.
rep("function patch(name,n,m,fn){","""const toeRig=data.meta.toeRig||{};
const toeControls={};for(let s of [-1,1])for(let k=0;k<5;k++){const id='toe'+s+'_'+k;toeControls[id]=0;}
function patch(name,n,m,fn){""")
rep("const armRest={},legRest={},fingerRest={};","const armRest={},legRest={},fingerRest={},toeRest={};")
rep("fingerRest[side]=hand[2].map(a=>a.map(p=>toWorld(p[0]-580,p[1],p[2]-560)));","fingerRest[side]=hand[2].map(a=>a.map(p=>toWorld(p[0]-580,p[1],p[2]-560)));toeRest[side]=(toeRig[side]||[]).map(a=>a.map(p=>toWorld(p[0],p[1],p[2])));")
rep("const bi=Object.fromEntries(names.map((n,i)=>[n,i])),bones=", "for(let s of [-1,1])for(let k=0;k<toeRest[s].length;k++)for(let j=0;j<2;j++)names.push('toe'+s+'_'+k+'_'+j);\nconst bi=Object.fromEntries(names.map((n,i)=>[n,i])),bones=")
rep("t['foot'+s]=new THREE.Matrix4().makeTranslation(delta.x,delta.y,delta.z);", """t['foot'+s]=new THREE.Matrix4().makeTranslation(delta.x,delta.y,delta.z);
  for(let k=0;k<toeRest[s].length;k++){
   const fr=toeRest[s][k],val=THREE.MathUtils.clamp(state.toe+toeControls['toe'+s+'_'+k],-1,1);
   let T=t['foot'+s].clone();
   for(let j=0;j<2;j++){
    const dir=fr[j+1].clone().sub(fr[j]).normalize(),axis=V(0,1,0).cross(dir).normalize();
    T=T.clone().multiply(rotatedAt(fr[j],axis,val*(j===0?.66:.48)));t['toe'+s+'_'+k+'_'+j]=T;
   }
  }""")
rep("if(o.kind==='shoe'||o.name.startsWith('toe-nail'))return {['foot'+s]:1};","""if(o.kind==='shoe')return {['foot'+s]:1};
 if(o.name.startsWith('toe-nail')){const j=Number(o.name.split('-').at(-1)),k='toe'+s+'_'+j+'_1';return {[bi[k]!==undefined?k:'foot'+s]:1};}""")
# Fix eye-refine lighting redraw if updated by collaborator's shader
rep("$('reset').onclick=()=>{playing=false;walking=false;","$('reset').onclick=()=>{playing=false;walking=false;for(const id of Object.keys(toeControls)){toeControls[id]=0;const e=$(id);if(e)e.value=0;}")
rep("$('paint').onclick=()=>paintMode('paint');","""$('paint').onclick=()=>{animeActive=false;applyPalette();paintMode('paint');$('paint').textContent='CGI';};
$('anime').onclick=()=>{animeActive=true;applyPalette();paintMode('paint')};
$('toe').oninput=e=>{state.toe=+e.target.value/100;$('shoe').checked=false;layerVisibility();apply()};
for(const id of Object.keys(toeControls)){const e=$(id);if(e)e.oninput=ev=>{toeControls[id]=+ev.target.value/100;$('shoe').checked=false;layerVisibility();apply()}}
""")
rep("$('oil').onchange=()=>{for(let o of items)if(o.baseRGB){o.g.attributes.color.array.set(colors($('oil').checked?o.rgb:o.baseRGB));o.g.attributes.color.needsUpdate=true}draw()};","$('oil').onchange=()=>{applyPalette();draw()};")
# prevent posed bare toes from clipping fitted shoes when toggled on again
rep("for(const id of ['hair','cloth','shoe'])$(id).onchange=()=>{if(mannequin)","for(const id of ['hair','cloth','shoe'])$(id).onchange=()=>{if(id==='shoe'&&$('shoe').checked){state.toe=0;$('toe').value=0;for(const n of Object.keys(toeControls)){toeControls[n]=0;if($(n))$(n).value=0;}apply()}if(mannequin)")
rep("+' triângulos total • 45 ossos • GPU WebGL2 (skinning) • construção da captura original '","+' triângulos total • '+bones.length+' ossos • GPU WebGL2 (skinning) • construção da captura original '")
rep("window.audit={view,paintMode,","window.audit={view,paintMode,anime(){$('anime').click()},toe(s,k,v){const id='toe'+s+'_'+k;toeControls[id]=v;$('shoe').checked=false;layerVisibility();apply()},")
p.write_text(s)
p=Path('template.html');s=p.read_text().replace('Luna CGI · anatomia refinada','Luna · showroom CGI / anime').replace('Luna CGI · manequim refinado','Luna · showroom CGI e anime')
s=s.replace('<button id="paint">Tinta</button>','<button id="paint">CGI</button><button id="anime">Anime 2D</button>')
s=s.replace('<label>Fechar mãos','<details><summary>Rig dos dedos dos pés</summary><small>Flexão descalça, cada dedo independente.</small><label>Todos os dedos<input type="range" min="-100" max="100" value="0" id="toe"></label>'+''.join('<label>'+('E' if side<0 else 'D')+' · '+str(k+1)+'<input type="range" min="-100" max="100" value="0" id="toe'+str(side)+'_'+str(k)+'"></label>'for side in [-1,1] for k in range(5))+'</details><label>Fechar mãos')
s=s.replace('Anatomia refinada antes de roupa e tênis; pés com cinco dedos reconstruídos sob o calçado.','CGI e anime em pigmento espacial 3D. Rig de dedos dos pés; roupas sobre a anatomia.')
p.write_text(s)
