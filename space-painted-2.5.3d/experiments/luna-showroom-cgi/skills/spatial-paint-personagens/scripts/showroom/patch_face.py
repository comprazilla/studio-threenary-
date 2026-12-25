from pathlib import Path
import sys
R=Path(__file__).resolve().parent.parent
src=Path(sys.argv[1])if len(sys.argv)>1 else R/'viewer.mjs';dst=Path(sys.argv[2])if len(sys.argv)>2 else Path(__file__).resolve().parent/'viewer.mjs';s=src.read_text()
def rep(a,b):
 global s
 assert a in s,a;s=s.replace(a,b,1)
rep('function interp(a,u){','''// Blue iris pigments: preserve the measured original iris colors and add native radial pigment detail.
function liveIris(side,x,y){
 const r=Math.hypot(x,y),a=Math.atan2(y,x),auth=irisSample(side,x,y);
 const lit=sm((y+.70)/1.58),radial=Math.sin(a*37.+r*8.)*.50+Math.sin(a*61.-r*16.)*.26+Math.cos(a*19.+r*12.)*.24;
 const spokes=(radial*.5+.5)*(1-sm((r-.84)/.13))*sm((r-.32)/.2);
 let pigment=mix([12,55,112],[37,158,219],lit);
 pigment=mix(pigment,[92,204,239],.35*spokes+.17*sm((r-.42)/.40));
 // Retain source variation, but replace blurred/pale white reflection with the independently positioned catchlight below.
 if(auth){let source=auth.map((c,i)=>c*.92);const white=sm((Math.min(...source)-125)/80);source=mix(source,pigment,.80*white);pigment=mix(source,pigment,.50);}
 const collarette=Math.exp(-Math.pow((r-.40)/.065,2))*(.55+.45*Math.sin(a*21.+r*17.)**2);pigment=mix(pigment,[9,63,114],.42*collarette);
 pigment=mix(pigment,[8,34,72],.85*sm((r-.80)/.18));
 pigment=mix(pigment,[4,15,32],1-sm((r-.27)/.09));
 // Reflections follow the frontal/key light direction; never alter the iris shape or eye aperture.
 const lx=.13+.13*lightDir.value.x,ly=-.36-.07*lightDir.value.y;
 const gl=1-sm((Math.hypot((x-lx)/.115,(y-ly)/.14)-.50)/.65);
 const second=(1-sm((Math.hypot((x+.31)/.055,(y-.24)/.075)-.35)/.75))*.22;
 pigment=mix(pigment,[246,251,255],Math.max(gl,second)*(.36+.64*lightMix.value));
 return pigment;
}
function interp(a,u){''')
a=s.index('  if(r<1.035){',s.index("patch('eye-'"));b=s.index('  }return [x,y,z,c]',a)
s=s[:a]+'''  if(r<1.035){
   c=mix(c,liveIris(side,dx,dy),1-sm((r-.97)/.065));
'''+s[b:]
# Higher pigment tessellation for radial markings and spec highlights; geometry unchanged.
rep("patch('eye-'+side,76,44,", "patch('eye-'+side,116,76,")
# Existing iris highlight is recomputed with key rotation without altering any profile geometry.
rep("key.position.copy(lightDir.value).multiplyScalar(5);draw()","key.position.copy(lightDir.value).multiplyScalar(5);updateFeatures();draw()")
rep("lightMix.value=$('lighting').checked?1:0;draw()","lightMix.value=$('lighting').checked?1:0;updateFeatures();draw()")
# Lips: soft merge to skin at outer boundary, native vermilion volume and highlight, original placement retained.
rep('g=(.65+state.open*11+state.surprise*7+state.pucker*2.2)*h','g=(.47+state.open*11+state.surprise*7+state.pucker*2.2)*h')
rep('return [p.x,y,fz(p.x,y)+1.0+1.0*Math.min(1,state.open+state.surprise),[72,25,26]]','return [p.x,y,fz(p.x,y)+.58+1.0*Math.min(1,state.open+state.surprise),mix([132,57,49],[72,25,26],sm((state.open+state.surprise)/.20))]')
rep('''let p=lips(u),k=(u-.5)*2,edge=up?p.top:p.bot,y=edge+(up?-1:1)*(up?3.4:4.8)*p.h*v;
 const origY=mx-2.3*Math.abs(k)**2+(up?-1:1)*(up?3.4:4.8)*p.h*v;
 let col=mix(lipPigment(k*21,origY),facePigment(p.x,y),sm((v-.63)/.37)*.8);
 return [p.x,y,fz(p.x,y)+.78+1.2*p.h*(1-v)+.65*Math.min(1,state.open+state.surprise),col]''','''let p=lips(u),k=(u-.5)*2,edge=up?p.top:p.bot;
 const cupid=up?(.82+.22*Math.exp(-Math.pow((Math.abs(k)-.30)/.20,2))):1.;
 const height=(up?3.7:4.9)*p.h*cupid,y=edge+(up?-1:1)*height*v;
 const origY=mx-2.3*Math.abs(k)**2+(up?-1:1)*(up?3.4:4.8)*p.h*v;
 const src=lipPigment(k*21,origY),face=facePigment(p.x,y);
 const tone=up?mix([150,52,55],[214,104,103],sm(v/.72)):mix([166,62,64],[234,132,123],sm(v/.52));
 let lip=mix(src,tone,.66);let fullness=Math.pow(Math.max(0,1-k*k),.68);
 const sheen=(up?.10:.80)*Math.exp(-Math.pow(k/.43,2)-Math.pow((v-.44)/.15,2));
 lip=mix(lip,[250,178,155],sheen*.44);
 // Fade lipstick imperceptibly into the original surrounding skin in both the pigment and the geometry.
 const alpha=(1-sm((v-.70)/.30))*sm(fullness/.15);
 const col=mix(face,lip,alpha),relief=(up?1.50:1.68)*fullness*Math.pow(Math.max(0,Math.sin(Math.PI*(.24+.76*v))),.9);
 return [p.x,y,fz(p.x,y)+.10+relief+.50*Math.min(1,state.open+state.surprise)*(1-v),col]''')
dst.write_text(s);print('wrote',dst)
