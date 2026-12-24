from pathlib import Path
D=Path(__file__).parent
s=(D/'viewer.mjs').read_text()
# Native packed position/index compression; exact indices and subpixel positions.
s=s.replace("const R=new THREE.WebGLRenderer", """async function packedPosition(m){if(!m.pq)return unpack(m.p,Float32Array);let a=await unpack(m.p,Uint16Array),n=m.pq.n,b=new Float32Array(n*3);for(let k=0;k<3;k++){let q=0;for(let j=0;j<n;j++){q=(q+a[k*n+j])&65535;b[j*3+k]=m.pq.lo[k]+q*m.pq.step[k]}}return b}
async function packedIndex(m){if(!m.i16)return unpack(m.i,Uint32Array);let a=await unpack(m.i,Uint16Array),q=0;return Uint32Array.from(a,v=>(q=(q+v)&65535))}
const R=new THREE.WebGLRenderer""")
s=s.replace("unpack(a.p,Float32Array),unpack(a.c,Uint8Array),unpack(a.i,Uint32Array)","packedPosition(a),unpack(a.c,Uint8Array),packedIndex(a)")

# replace previous rig section, retain all native feature functions and controls.
a=s.index('// Native articulation');b=s.index("let mode='paint'",a)
s=s[:a]+(D/'rig.js').read_text().replace('unpack(b.ids,Uint32Array)','unpack(b.ids,b.i16?Uint16Array:Uint32Array)')+'\n'+s[b:]
s=s.replace('head:0,walk:0','head:0,walk:0,crouch:0,grip:0')
s=s.replace("const q=toWorld(x*.97*data.headScale*data.headScaleX,270+(mapHeadY(y)-270)*data.headScale,z*.985*data.headScale);","let Y0=270+(mapHeadY(y)-270)*data.headScale;Y0+=13*sm((335-Y0)/62)+14*sm((214-Y0)/110);const q=toWorld(x*.97*data.headScale*data.headScaleX,Y0,z*.985*data.headScale);")
# Conform lip/nose paint and relief to the corrected Sora surface.
s=s.replace("function updateFeatures(){", """const lipSurface=data.lipSurface,LS=lipSurface?await unpack(lipSurface.z,Float32Array):null;
function faceSurfaceZ(x,y){let a=Math.max(0,Math.min(lipSurface.w-1.001,(x-lipSurface.x0)/lipSurface.dx)),b=Math.max(0,Math.min(lipSurface.h-1.001,(y-lipSurface.y0)/lipSurface.dy)),i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,k=j*lipSurface.w+i;return (1-v)*((1-u)*LS[k]+u*LS[k+1])+v*((1-u)*LS[k+lipSurface.w]+u*LS[k+lipSurface.w+1])}
function updateFeatures(){""")
s=s.replace("p[at]=q.x;p[at+1]=q.y;p[at+2]=q.z;", """if(LS&&(/^(mouth|lip|teeth|tongue|nose-)/.test(o.name))){let E=FLOOR-q.y/S,X=q.x/S;if(E>210&&E<292&&Math.abs(X)<30){let off=o.name.startsWith('lip')?.38+.22*Math.sin(Math.PI*j/o.patchM):o.name==='teeth'||o.name==='tongue'?.42:.16;q.z=(faceSurfaceZ(X,E)+off)*S}}
p[at]=q.x;p[at+1]=q.y;p[at+2]=q.z;""")
# Improve eye aperture, warm crisp iris and local face pigment.
s=s.replace("const center=(top+bot)/2,bl=", "const center=(top+bot)/2,bl=")
s=s.replace("return {x,center,top,bot,up:top+(close-top)*bl,low:bot-(bot-close)*bl,h}","let t2=center+(top-center)*1.075,b2=center+(bot-center)*1.075;return {x,center,top:t2,bot:b2,up:t2+(close-t2)*bl,low:b2-(b2-close)*bl,h}")
s=s.replace("c=irisPixel(.5+.5*dx,.5+.5*dy);",'''let ang=Math.atan2(dy,dx),ray=.5+.5*Math.cos(ang*26+3*Math.sin(ang*7));let gold=mix([121,79,25],[226,178,68],sm((dy+.60)/1.2));gold=mix(gold,[247,218,117],ray*.17);gold=mix(gold,[75,45,19],sm((r-.86)/.16)*.86);gold=mix(gold,[47,29,15],1-sm((r-.40)/.075));let h1=Math.hypot(dx+.29,dy+.37),h2=Math.hypot(dx-.23,dy-.40);c=mix(gold,[255,250,222],Math.max(1-sm((h1-.095)/.045),.75*(1-sm((h2-.055)/.035))));''')
s=s.replace("const skin=[249,221,201]","const skin=[246,217,198]")
s=s.replace("[54,33,26]","[66,38,32]").replace("upper?curve([0,4.0,3.8,3.2,3.0,3.5,4.2,3.6,.15],u)","upper?curve([0,2.9,3.0,2.7,2.4,2.7,3.4,3.0,.12],u)")
s=s.replace("g=(.45+state.open*6.9","g=(.50+state.open*6.9")
# Native lighting with real world normals and pigment detail; avoid baked bright stripes.
s=s.replace("varying vec3 nPaint;","varying vec3 nPaint; varying vec3 pigmentP;")
s=s.replace("nPaint=normalize(normalMatrix*normal);","nPaint=normalize(mat3(modelMatrix)*normal);pigmentP=position;")
s=s.replace("outgoingLight*=0.90+0.14*max(0.0,dot(pn,normalize(vec3(-0.35,0.48,0.80))));","float dif=max(0.,dot(pn,normalize(vec3(-.35,.65,.80))));float back=max(0.,dot(pn,normalize(vec3(.68,.34,-.77))));float tex=sin(pigmentP.x*1450.+pigmentP.y*180.)*cos(pigmentP.z*1690.);float aa=1.-smoothstep(.4,1.5,max(length(dFdx(pigmentP*1450.)),length(dFdy(pigmentP*1450.))));outgoingLight*= (.88+.15*dif+.07*back)*(1.+.009*tex*aa);")
# UI improvements / metrics / controls.
s=s.replace("raise:'raise',head:'head'","raise:'raise',head:'head',grip:'grip',crouch:'crouch'")
s=s.replace("let mode='paint',viewMode='body',auto=false,playing=false,last=0,frame=0,yaw=0;","let mode='paint',viewMode='body',auto=false,playing=false,squatting=false,expressing=false,cycleStart=0,last=0,frame=0,yaw=0;")
s=s.replace("$('reset').onclick=()=>{playing=false;","$('reset').onclick=()=>{playing=false;squatting=false;expressing=false;")
s=s.replace("$('walk').onclick=()=>{playing=!playing;","$('walk').onclick=()=>{squatting=false;state.crouch=0;playing=!playing;")
s=s.replace("function paintMode(m)","$('squatCycle').onclick=()=>{playing=false;state.walk=0;squatting=!squatting;cycleStart=performance.now();if(!squatting){state.crouch=0;apply()}};\n$('express').onclick=()=>{expressing=!expressing;cycleStart=performance.now()};\n$('isolated').onclick=()=>{let on=$('isolated').dataset.on!=='yes';$('isolated').dataset.on=on?'yes':'no';for(let o of items)o.m.visible=on?o.kind==='cloth':o.kind==='hair'?$('hair').checked:o.kind==='cloth'?$('cloth').checked:true;draw()};\nfunction paintMode(m)")
s=s.replace("viewMode==='face'?.24","viewMode==='face'?.245").replace("v==='face'?1.5","v==='face'?1.485")
s=s.replace("$(id).onchange=()=>{for(let o of items)if(o.kind===id)o.m.visible=$(id).checked;draw()};","$(id).onchange=()=>{for(let o of items)if(o.kind===id)o.m.visible=$(id).checked;draw()};")
s=s.replace("$('status').textContent=data.meta.gaussians.toLocaleString('pt-BR')+' gaussianas → '+items.slice(0,data.meshes.length).reduce((a,o)=>a+o.rest.length/3,0).toLocaleString('pt-BR')+' vértices • nenhuma malha prévia';",'''const tris=items.reduce((a,o)=>a+o.g.index.count/3,0),verts=items.reduce((a,o)=>a+o.rest.length/3,0);
$('status').textContent=tris.toLocaleString('pt-BR')+' triângulos · '+verts.toLocaleString('pt-BR')+' vértices · CPU rig / WebGL2 · '+(window.__SORA_BYTES__?((window.__SORA_BYTES__/1e6).toFixed(2)+' MB'):'arquivo local');
''')
s=s.replace("walk(t){state.walk=t;apply()},info:", "walk(t){state.walk=t;state.crouch=0;apply()},squat(t){state.crouch=t;state.walk=0;apply()},exportMesh(name){let o=items.find(o=>o.name===name);let p=o.g.attributes.position.array,idx=o.g.index.array,b=new ArrayBuffer(4+idx.length*12),dv=new DataView(b);dv.setUint32(0,idx.length/3,true);for(let i=0;i<idx.length;i++)for(let j=0;j<3;j++)dv.setFloat32(4+i*12+j*4,p[idx[i]*3+j]*1000,true);let a=new Uint8Array(b),parts=[];for(let k=0;k<a.length;k+=32768)parts.push(String.fromCharCode(...a.subarray(k,k+32768)));return btoa(parts.join(''))},info:")
s=s.replace("if(playing){state.walk=(frame++/24)%1;apply()}","if(playing){state.walk=(frame++/24)%1+1e-6;apply()}if(squatting){let p=(t-cycleStart)%4200/4200;state.crouch=p<.38?sm(p/.38):p<.55?1:p<.93?1-sm((p-.55)/.38):0;apply()}if(expressing){let keys=['surprise','smile','blinkL','blinkR','pucker','wrinkle','sad'],k=(t-cycleStart)%10500/1500,j=Math.floor(k);for(let a of keys)state[a]=0;state[keys[j]]=Math.sin(Math.PI*(k-j))**2;updateFeatures();apply()}")
(D/'viewer-revisado.mjs').write_text(s)
t=(D/'template.html').read_text().replace('Sora · construída do zero','Sora · revisão espacial').replace('<button id="reset">','<button id="squatCycle">Agachar</button><button id="express">7 expressões</button><button id="isolated">Só roupa</button><button id="reset">').replace('</aside>','<label>Agachar<input id="crouch" type="range" min="0" max="100" value="0"></label><label>Fechar mãos<input id="grip" type="range" min="0" max="100" value="0"></label></aside>').replace('Gaussian → volume espacial → malha e pigmentos RBF. Estudo independente de quatro folhas.','Spatial Paint · camadas, pigmentos e rig da própria Sora.').replace('aside{position:absolute','aside{position:absolute')
(D/'template-revisado.html').write_text(t)
