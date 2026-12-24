from pathlib import Path
D=Path(__file__).parent
s=(D/'viewer-revisado.mjs').read_text()
# Body's original compact coordinates retained; apply delta only on head-local vertex IDs.
s=s.replace("build(a.name,a.kind,p,c,i)}","if(a.headPatch){let q=await unpack(a.headPatch.ids,Uint16Array),d=await unpack(a.headPatch.d,Int16Array),v=a.headPatch.scale;for(let j=0;j<q.length;j++)for(let k=0;k<3;k++)p[q[j]*3+k]+=d[j*3+k]*v}build(a.name,a.kind,p,c,i)}",1)
a=s.index('function eyeShape(');b=s.index('function irisPixel',a)
s=s[:a]+'''function eyeShape(side,u){
 // Traced from the actual two visible eye silhouettes, not a reflected generic aperture.
 const L=side<0, Xs=L?[220,212,203,194,184,173,162,151,142]:[292,301,310,319,329,340,350,361,373];
 const T=L?[383,375,370,367,366,368,371,375,377]:[385,376,370,367,366,367,370,374,378];
 const B=L?[383,396,403,408,410,407,402,392,377]:[385,396,403,408,410,409,404,394,378];
 const x=HX(curve(Xs,u)),h=Math.sin(Math.PI*u)**.65;
 const top=HY(curve(T,u))-1.6*state.surprise*h,bot=HY(curve(B,u))+.70*state.surprise*h-1.30*state.smile*h;
 const center=(top+bot)/2,bl=L?state.blinkL:state.blinkR,close=top+(bot-top)*.76;
 return {x,center,top,bot,up:top+(close-top)*bl,low:bot-(bot-close)*bl,h}
}
''' +s[b:]
s=s.replace("const skin=[246,217,198]","const skin=[253,225,203]")
# Eye depth derived from exact side row; blend measured local skin surface only when necessary.
s=s.replace("let q=256+Math.abs(x)/.424,mid=HY", "let q=256+Math.abs(x)/.424,mid=HY")
s=s.replace("const dx=(x-side*HX(324.5)-state.gaze*3.6)/8.65,dy=(y-HY(389.1)) /9.25,r=Math.hypot(dx,dy);","const dx=(x-HX(side<0?190.0:324.5)-state.gaze*3.25)/8.55,dy=(y-HY(389.0))/9.9,r=Math.hypot(dx,dy);")
a=s.index('   let ang=Math.atan2(dy,dx)');b=s.index('\n   c=mix(c,[246,240,230]',a)
s=s[:a]+'''   // Native pigments matched to the source's upper ochre shadow, honey lower half,
   // long brown pupil and off-axis white highlight. No generic circular black pupil.
   let ang=Math.atan2(dy,dx),petal=.5+.5*Math.cos(ang*11+1.1*Math.sin(ang*5));
   let band=sm((dy+.20+.27*Math.abs(dx))/.15);let gold=mix([139,95,54],[239,197,96],band);let glow=1-sm((Math.hypot(dx/.92,(dy-.53)/.49)-.75)/.22);gold=mix(gold,[254,225,137],glow*.76);
   gold=mix(gold,[249,222,139],petal*.14*sm((dy+.05)/.9));
   gold=mix(gold,[66,42,25],sm((r-.88)/.09)*.94);
   let pupil=Math.sqrt((dx/.32)**2+((dy+.10)/.48)**2);
   gold=mix(gold,[108,72,38],1-sm((pupil-.82)/.17));
   gold=mix(gold,[62,43,27],sm((pupil-.83)/.16)*(1-sm((pupil-1.0)/.1))*.6);
   let h1=Math.hypot(dx+.43,dy+.43),h2=Math.hypot(dx-.33,dy-.31);
   c=mix(gold,[255,250,234],Math.max(1-sm((h1-.145)/.065),.50*(1-sm((h2-.045)/.035))));
''' +s[b:]
s=s.replace("upper?curve([0,2.9,3.0,2.7,2.4,2.7,3.4,3.0,.12],u):.43","upper?curve([0,2.5,3.2,3.4,3.3,3.6,4.3,3.9,.14],u):.36")
s=s.replace("upper?[66,38,32]:mix([118,74,50],skin,.28)","upper?[51,32,29]:mix([117,78,56],skin,.32)")
s=s.replace('sm((r-.98)/.055)','sm((r-.992)/.035)')
# Dark blue-brown eyebrows, more like the illustration. Right/left independent trace.
s=s.replace("const x=side*HX(curve([292,301,312,324,336,348,358],u)),y=HY(curve([343,337,334,331,331,333,336],u))","const x=HX(curve(side<0?[225,211,199,185,172,156,143]:[290,301,312,324,336,348,358],u)),y=HY(curve(side<0?[344,340,334,332,331,335,339]:[341,337,334,331,331,333,336],u))")
s=s.replace("return [x,y+w*(v-.5),fz(x,y)+.8,[66,44,42]]","return [x,y+w*(v-.5),fz(x,y)+.8,[61,49,56]]")
# Subtle smile curve, fuller illustrated lip edge and actual source mouth width.
s=s.replace("const mx=HY(476);","const mx=HY(478);")
s=s.replace("width=11.5*(1+.26*state.smile-.38*state.pucker)","width=11.25*(1+.23*state.smile-.34*state.pucker)")
s=s.replace("mid=mx-1.15*Math.abs(k)**2-1.4*state.smile*Math.abs(k)","mid=mx-2.0*Math.abs(k)**2-1.55*state.smile*Math.abs(k)")
s=s.replace("g=(.50+state.open*6.9","g=(.66+state.open*6.9")
s=s.replace("fz(p.x,y)+.3,[49,24,31]","fz(p.x,y)+.3,mix([101,56,47],[49,24,31],Math.max(state.open,state.surprise))")
s=s.replace("let col=mix(up?[188,116,98]:[218,149,126],skin,v*.88)","let col=mix(up?[219,160,133]:[243,191,165],skin,v*.96)")
# Dedicated neutral curved smile, avoiding overlapping coplanar surfaces.
s=s.replace("for(const up of [true,false]){", """patch('mouth-stroke',72,5,(u,v)=>{let p=lips(u),k=(u-.5)*2,y=(p.top+p.bot)/2+(v-.5)*.55*Math.pow(Math.max(0,1-k*k),.40);return [p.x,y,fz(p.x,y),mix([91,49,43],skin,Math.abs(v-.5)*.18)]});
for(const up of [true,false]){""",1)
s=s.replace("if(o.name==='teeth'||o.name==='tongue')o.m.visible=state.open+state.surprise>.16;", "if(o.name==='teeth'||o.name==='tongue')o.m.visible=state.open+state.surprise>.16; if(o.name==='mouth-stroke')o.m.visible=state.open+state.surprise<.12; if(o.name==='mouth-cavity')o.m.visible=state.open+state.surprise>=.12;")
s=s.replace("HY(416+13*u),x=-1.15+1.15", "HY(414+17*u),x=-1.6+1.75")
# Actual face-surface alignment at the original portrait scale. Eyes independent, lids pass over.
a=s.index("let Y0=270+(mapHeadY(y)-270)*data.headScale;");b=s.index('\np[at]=q.x;',a)
s=s[:a]+'''const q=toWorld(x*.985,y,z*.985);
if(LS){
 let E=FLOOR-q.y/S,X=q.x/S;
 if(E>175&&E<289&&Math.abs(X)<60){
  const dep=faceSurfaceZ(X,E);
  if(/^(mouth|lip|teeth|tongue|nose-|eyebrow|eyelid-crease)/.test(o.name)){
   let off=o.name.startsWith('lip')?.28+.16*Math.sin(Math.PI*j/o.patchM):o.name==='mouth-stroke'?.84:o.name==='mouth-cavity'?.46:o.name==='teeth'||o.name==='tongue'?.57:o.name.startsWith('eyebrow')?.34:o.name.startsWith('eyelid-crease')?.23:.15;
   q.z=(dep+off)*S;
  }else if(/^(eye-|lid-|lash)/.test(o.name)){
   // Keep the actual curved ocular patch where it is in front; only correct occlusion by skull.
   let baseline=eyeDepth(x,y, o.name.includes('-1')?-1:1)*.985;
   let off=o.name.startsWith('eye-')?.18:o.name.startsWith('lid-')?.45:.78;
   if(o.name.startsWith('eye-'))q.z=Math.max(q.z,(dep+.11)*S);
   else q.z=Math.max(q.z,(dep+off)*S,(baseline+off)*S);
  }
 }
}''' +s[b:]
# use current head pivot near jaw, not old recalibration. 
s=s.replace("v==='face'?1.485","v==='face'?1.516").replace("viewMode==='face'?.245","viewMode==='face'?.265")
(D/'viewer-rosto.mjs').write_text(s)
