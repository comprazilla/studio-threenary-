from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
def patch(a,b):
 global s
 assert s.count(a)==1,(a[:110],s.count(a))
 s=s.replace(a,b,1)
def region(a,b,c):
 global s
 x=s.index(a); y=s.index(b,x+len(a));s=s[:x]+c+s[y:]
# Erase all embedded raster assets, fallback images, and original 2D projection controls.
s,n=re.subn(r'<(?:img|image)\b[^>]*>', '',s); assert n==2,n
s,n=re.subn(r'const __url(?:Fundo|Rosto)="data:image/[^"]+";?','',s);assert n==2,n
patch('<button data-space="2d">Prancha 2D</button>','')
s=s.replace("img-src data: blob:","img-src 'none'")
region('async function __pigmentosLuna()', 'const __offsetLuna','')
# Procedural pigment atlas built from brush strokes anchored on the sculpted anatomy.
# Stores premultiplied pigment and alpha, then deposits it on the 3D surface with a common skin underpaint.
patch('for(let u=0;u<n.length;u+=4)n[u]=255,n[u+1]=218,n[u+2]=193,n[u+3]=255;', '')
patch('n[_+M]=Math.round(n[_+M]*(1-T)+p[M]*T)}}','n[_+M]=Math.round(n[_+M]*(1-T)+p[M]*T);n[_+3]=Math.round(n[_+3]*(1-T)+255*T)}}')
patch('a(x.map(s),[0,.012,.021,.023,.009],[83,44,45])',r"""a(x.map(s),[0,.016,.030,.029,.010],[113,65,48]),
a(x.map((v,j)=>m(s(v),0,.008+.004*j)),[0,.007,.015,.012,.004],[75,37,31]),
a(x.map((v,j)=>m(s(v),-.007*j,-.008)),[0,.004,.009,.008,.002],[143,89,65])""")
patch('let o=[46,25,37]','let o=[35,22,27]')
patch('a(S.slice(1,7).map(b=>m(b,0,.046)),[0,.004,.006,.005,.003,0],[161,78,69])','a(S.slice(1,7).map(b=>m(b,0,.046)),[0,.003,.005,.004,.002,0],[171,105,88])')
patch('r(s(13),.24,.105,[234,117,105],.58,1)','r(s(13),.217,.087,[228,124,112],.50,1)')
patch('[[h,[240,139,123]],[c,[201,93,94]]]','[[h,[233,137,119]],[c,[197,83,78]]]')
patch('a(l,[.004,.007,.005,.007,.004],[94,30,46]),r(s(14).lerp(s(17),.56),.044,.008,[255,219,185],.9,.7)','a(l,[.003,.007,.007,.007,.003],[99,36,38]),r(s(14).lerp(s(17),.57),.050,.010,[251,195,158],.57,1)')
patch('vec2(.221,.25)','vec2(.226,.251)')
patch('S.z+=.42*Math.abs(d.y-g.y)*m*(1-m)',r"S.z+=Math.abs(d.y-g.y)*m*(1-m)*(.21-.42*gsL((u-4)/2.0))")
patch('jade=mix(jade,ink,.66*(1.-smoothstep(.03,.46,vEye.z)));','jade=mix(jade,ink,.52*(1.-smoothstep(.03,.46,vEye.z)));')

patch('vec3(.39,.33,.43),vec3(1.,.95,.89)','vec3(.39,.32,.34),vec3(.97,.91,.86)')
patch('vec3(.008,.065,.095),vec3(.055,.69,.49)','vec3(.009,.071,.084),vec3(.046,.54,.47)')
patch('jade+=vec3(.23,.21,.05)','jade+=vec3(.14,.22,.14)')
patch('color:5774897','color:5847084')
patch('q.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();',r'''
  // Raise the vermilion gently around the depressions above and below the lip seam.
  const lo=q.getX(61),hi=q.getX(291),x0=(lo+hi)*.5,y0=q.getY(13),mid=q.getZ(13);
  for(let k=0;k<q.count;k++){
      const x=q.getX(k),y=q.getY(k),z=q.getZ(k);
      const t=(x-x0)/Math.max(.05,(hi-lo)*.5);
      const envelope=gsL(t/.83)*wi((z-mid+.17)/.13);
      const peaks=.019*gsL((y-y0-.031)/.024)+.037*gsL((y-y0+.037)/.034)-.009*gsL((y-y0)/.010);
      if(Math.abs(t)<1.28&&Math.abs(y-y0)<.14)q.setZ(k,z+envelope*peaks);
  }
  q.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();''')

patch('side:Ge});for(let[n,s]of c2)','side:Ge,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});for(let[n,s]of c2)')
region('if(p){\n  // No centro,','}else if(ear){',r"""if(p){
  const pix=4*(Math.max(0,Math.min(c-1,Math.floor((h.y+1)*c/2)))*c+Math.max(0,Math.min(c-1,Math.floor((h.x+1)*c/2))));
  const d=lunaRimDistance(h,rim), rimFade=wi((d-.010)/.12), warp=rimFade*wi((h.z+.13)/.21);
  const paintA=o[pix+3]/255*warp;
  C0=j*(1-paintA)+o[pix]*warp;
  C1=k*(1-paintA)+o[pix+1]*warp;
  C2=v*(1-paintA)+o[pix+2]*warp;
  const xx=76*h.x,yy=240-76*h.y, zz=31+69*h.z;
  const nose=gsL((xx+1)/9.1)*gsL((yy-244)/30)*wi((zz-23)/52);
  const shadows=-(1-paintA)*rimFade*wi((zz+26)/73)*(.044+.151*(1-W));
  C0+=shadows*103+8.5*nose;C1+=shadows*172+10*nose;C2+=shadows*159+10*nose;
""")
patch('function lunaPele(x,y,z){',r"""const gsL=(u)=>Math.exp(-u*u);
function lunaPele(x,y,z){""")
# Head/neck/body share a single continuous region palette; body accents apply locally.
patch('const light=6*rim-11*jaw-9*nape;\n  return [249+light+1*cheek,195+1.5*light-15*cheek-5*temple-3*side,169+1.47*light-16*cheek-4*temple-2*side];','''const light=6*rim-11*jaw-9*nape;
  const low=wi((y-279)/70), temper=(1-low)*side;
  return [246+light+1*cheek,188+1.5*light-12*cheek-5*temple-2.5*temper,161+1.47*light-13*cheek-4*temple-2*temper];''')
region(' const p=4*(Math.round(o)+1024*Math.round(c));',' const clothLight=',r""" const gs=gsL;
""")
region('   r=Be(246+diffuse','   const w=wi((c-748)',r"""   r=nape[0]+diffuse*(1-.58*neck)-11*neck*gs((c-293)/24)*frontZ;
   g=nape[1]+1.16*diffuse*(1-.58*neck)-6*crease-15*neck*gs((c-293)/24)*frontZ;
   b=nape[2]+1.28*diffuse*(1-.58*neck)-6*crease-17*neck*gs((c-293)/24)*frontZ;
""")
region('   // The wrap neckline', '\n }\n i(o,c,l,r,g,b,1.06);',r"""   // Braided edging follows the cut of the neckline in 3D; overwrap lands on the right.
   if(top&&side<117&&front>.37&&c<595){
      const S=Math.abs(o-503);
      const collar=360+116*(1-S/98)*front+12*gs(S/65)*(1-front);
      const hem=gs((c-Math.max(355,collar)-2.5)/2.15)*wi((front-.44)/.37)*wi((S-4)/18);
      const crossX=503+.88*(c-472)-.00124*(c-472)**2;
      const bind=c>461? gs((o-crossX)/2.4)*wi((c-465)/13)*(1-wi((c-561)/14))*wi((front-.68)/.23):0;
      const stitch=Math.min(.93,Math.max(hem,bind)*(.85+.13*Math.sin(c*2.5)));
      const cut=1.1*gs((o-crossX-4.5)/4.8)*wi((c-469)/20)*(1-wi((c-574)/15))*wi((front-.58)/.29);
      r=Be(r-2.6*cut,198+9*weave,stitch);
      g=Be(g-4.0*cut,148+8*weave,stitch);
      b=Be(b-3.9*cut,101+5*weave,stitch);
   }
""")
# Switch back to the procedural eye/buccal meshes. Only computed pigment is read by Wc.
region('async function b2(){','let c=o.geometry.attributes.diameter;',r"""async function b2(){let n=new le().setFromPoints(kc.Luna.front.points.slice(0,468).map(([h,f,u])=>new N(h,-f,-u)));n.setIndex(zc.flat()),n.center();
 let s=1.62/Math.max(...n.boundingBox.getSize(new N).toArray());n.scale(s,s,s),Nc(n),__rostoLuna(n),Ha=jc(n),Vs.add(Ha);
 let r=Hc(n),a=Vc(n,new Kn),pintura=r.material.uniforms.paint.value;
 let o=Wc(n,a,pintura,Ga);
 S0+=o.geometry.attributes.position.count;""")
patch('y0(h=>nh(h,e))','y0(nh)')
patch('   const diffuse=(u-.82)*78+9*collar+5*forearm-9*crease-4*wrist;',r"""
   const sternum=gs((side-3)/13)*gs((c-412)/48)*frontZ;
   const collarLine=365+.035*side+.0009*(side-71)**2;
   const collarInk=gs((c-collarLine)/5.8)*gs((side-53)/52)*frontZ;
   const collarDrop=gs((c-collarLine-8)/8.8)*gs((side-59)/49)*frontZ;
   const tendon=gs((side-15-.25*Math.max(0,c-308))/7.1)*gs((c-327)/33)*frontZ;
   const delt=gs((c-416)/39)*gs((side-136)/25)*gs((l-8)/38);
   const diffuse=(u-.82)*78+9*collar+9*collarInk-5*collarDrop+2.9*tendon-4.9*sternum+7*delt+5*forearm-9*crease-4*wrist;
""")
patch('   const edge=1.35*weave+7.8*stretch-waistSeam-backSeam;',r"""
   const wing=gs((side-58)/43), atChest=gs((c-447)/48), cutChest=gs((c-505)/20);
   const diag=(dv)=>gs((c-(481+.55*side+dv))/5.1);
   const overlap=top ? (-7*diag(37)+4*diag(30)-4*diag(65)+3*diag(58)-3*diag(95)+2*diag(89))*front*wing:0;
   const shaped=top?(7*wing*atChest-5.7*wing*cutChest)*front:2.1*gs((c-810)/90)*wing*front;
   const edge=1.03*weave+7.4*stretch-waistSeam-backSeam+overlap+shaped;
""")
patch('col=mix(col,vec3(1.,.95,.90),.065*max(ridge,0.));','float skin=smoothstep(.08,.19,col.r-col.g)*smoothstep(.26,.61,col.r);col=mix(col,vec3(1.,.95,.90),mix(.065,.022,skin)*max(ridge,0.));')
patch('function nh(i,t){let n=[255,194,164],s=[29,65,58],r=[36,56,64];','function nh(i){')
s=s.replace('Repintura completa em 360°.','Pintura 3D sem imagens.').replace('<title>Repintura completa ·','<title>Pintura sem PNG ·')
assert not re.search('data:image/|<image |<img |__urlRosto|__urlFundo|__pigmentosLuna',s)
Path(sys.argv[2]).write_text(s)
source=re.findall(r'<script[^>]*>(.*?)</script>',s,re.S)
assert len(source)==1
