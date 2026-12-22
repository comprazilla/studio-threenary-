from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text()
def patch(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b,1)
# Each pass reevaluates every pigment in rest space, including underneath the shoe.
# Piping and folds are painted; neither silhouette nor object placement is changed.
patch('function nh(i,t){',r"""function lunaPunho(x,y,z){
 const center=y<801?30+(y-790)*.21:32.3+(y-801)*.12;
 const soft= Math.exp(-(((z-center-9)/28)**2));
 return [232+14*soft,175+16*soft,151+15*soft];
}
function nh(i,t){""")
start=s.index('function a(o,c,l,h,f,u){',s.index('function nh('))
end=s.index('for(let o=262',start)
s=s[:start]+r"""
function a(o,c,l,h,f,u){
 const side=Math.abs(o-504), front=h;
 const p=4*(Math.round(o)+1024*Math.round(c));
 const R=t[p]||0,G=t[p+1]||0,B=t[p+2]||0;
 const gs=(x)=>Math.exp(-x*x), warm=wi((R-G-11)/20);
 const white=wi((R-124)/55);
 const clothLight=.89+(u-.78)*1.02;
 let r,g,b;
 if(f===0){
   // Anatomical tones: clavicle, elbow, forearm and nape. Use the original
   // frontal drawing for the local strokes only; it is not a side texture.
   const neck=wi((355-c)/55)*(1-wi((side-36)/47));
   const frontZ=wi((l+37)/80);
   const collar=gs((c-(355+.16*side))/13)*gs((side-58)/43)*frontZ;
   const arm=wi((c-451)/100)*wi((side-107)/60);
   const crease=gs((c-(571+.13*(side-138)))/21)*arm;
   const forearm=gs((c-677)/55)*arm*gs((l-12)/28);
   const wrist=gs((c-786)/25)*arm;
   const diffuse=(u-.82)*78+9*collar+5*forearm-9*crease-4*wrist;
   const nape=lunaPele(o,c,l);
   r=Be(246+diffuse,nape[0]-10*gs((c-282)/22)*frontZ,.93*neck);
   g=Be(187+1.16*diffuse-6*crease,nape[1]-18*gs((c-282)/22)*frontZ,.93*neck);
   b=Be(157+1.28*diffuse-6*crease,nape[2]-21*gs((c-282)/22)*frontZ,.93*neck);
   const art=.81*front*white*warm;
   r=Be(r,1.015*R,art); g=Be(g,G+1,art); b=Be(b,B+2,art);
   const w=wi((c-748)/41)*wi((side-185)/39), q=lunaPunho(o,c,l);
   r=Be(r,q[0],w);g=Be(g,q[1],w);b=Be(b,q[2],w);
 }else{
   const top=f===1, ph=side*.055+.026*c+.016*l;
   const weave=(Math.sin(ph*7.30)*Math.sin(c*.244+l*.092)+.38*Math.sin(ph*12.21-c*.122));
   const waist=gs((c-642)/12), center=gs((side-1)/2.3), back=1-front;
   const fold=top?gs((c-(546+.30*side))/13)-.67*gs((c-(556+.30*side))/10):
                 gs((c-(1064-0.16*side))/10)-.7*gs((c-(1080-.16*side))/11);
   const stretch=.87*fold*(.48+.52*front)*(top?gs((side-57)/86):gs((side-79)/85));
   const waistSeam=(top?2.7:4.0)*waist*(.23+.77*back);
   const backSeam=(top?.65:3.7)*center*back*wi((786-c)/66);
   const edge=1.35*weave+7.8*stretch-waistSeam-backSeam;
   r=(top?31:36)*clothLight+.71*edge;
   g=(top?64:59)*clothLight+edge;
   b=(top?54:71)*clothLight+.94*edge;
   // The wrap neckline and highlights are kept from the painted original.
   const trim=top?white*wi((G-B-9)/24):0;
   const chroma=top?wi((G-R-4)/12):wi((B-R-4)/13);
   const coverage=front*Math.max(trim,chroma*(1-.94*warm));
   const art=coverage*(.83+.17*trim);
   r=Be(r,R*.99+1,art);g=Be(g,G*.99+2,art);b=Be(b,B*.98+2,art);
 }
 i(o,c,l,r,g,b,1.06);
}
"""+s[end:]
# Face glaze travels over the painted reference and the existing dimensional forms.
patch('r.push(C0,C1,C2);',r"""const ys=240-76*h.y, xs=76*h.x, zs=31+69*h.z;
const ge=(u)=>Math.exp(-u*u);
const browLight=ge((ys-185)/29)*ge((xs+18)/61)*wi((zs+12)/44);
const cheekGlaze=ge((ys-239)/19)*ge((Math.abs(xs)-49)/19)*wi((zs-10)/50);
const noseLight=ge((ys-244)/28)*ge((xs+2)/10)*wi((zs-49)/43);
const under=ge((ys-291)/19)*wi((18-zs)/59);
const tinge=.4+3.7*browLight+2.9*noseLight-2.1*under;
r.push(C0+tinge+2.2*cheekGlaze,C1+tinge-4.9*cheekGlaze,C2+1.15*tinge-3.6*cheekGlaze);""")
patch("gl_FragColor=texture2D(source,vP);","vec4 c=texture2D(source,vP); vec3 ink=c.rgb; float lift=smoothstep(.12,.81,max(max(ink.r,ink.g),ink.b)); ink=ink*vec3(1.014,1.017,1.022)+vec3(.005,.004,.008)*lift; gl_FragColor=vec4(ink,c.a);")
# Hair: keep every stroke and strand in place, repaint highlights along comb directions.
patch('i(508+_,M,L,34+z,17+.61*z,18+.48*z,.78)',r"""(()=>{
 const broad=Ei((T-(n?1.70:2.90)-.12*Math.sin(1.3*c))/(n?.88:1.40));
 const grain=Math.sin(116*c+11*T+.5*Math.sin(4*T))*Math.sin(31*c+3*T);
 const stitch=.78*z+11*broad+2.7*grain;
 const low=n?5:8;
 i(508+_,M,L,35+low+stitch,18+.57*stitch+4*broad,18+.37*stitch+4*(1-broad),.78)
})()""")
# Hands, individual nail pigments, ankles, upper and sole of both shoes.
patch('s(L,S,R,C?[255,219,192]:r?[255,176,142]:[255,194,157],z,o)',r"""{
 const tip=a.at(-1)[0], nail=r>0&&l>0 ? Ti((S-(tip-5.2))/(r===1?4:3.5))*Ti((u-.07*t)/.69)*m2((d-.43)/.28):0;
 const knuckle=r>0 ? .65*Ti((S-(tip-23))/7)+.45*Ti((S-(tip-12))/4) : .22*Ti((S-841)/10);
 const palm=(l<0?1:.10)*Ti((S-854)/18)*Ti((f+.12)/.67);
 const base=Be(.86,.99,I)-.041*(1-d)-F-.04*knuckle;
 const q0=Be(248*base+9*palm,250,nail*.79),
       q1=Be(193*base-11*knuckle-4*palm,200,nail*.79),
       q2=Be(169*base-11*knuckle-5*palm,184,nail*.79);
 const blend=wi((S-800)/51), q=lunaPunho(L,S,R);
 i(L,S,R,Be(q[0],q0,blend),Be(q[1],q1,blend),Be(q[2],q2,blend),o)
}""")
patch('s(_,L,T,F,z,1.05)',r"""{
 const heel=Ti((T+28)/29), vamp=Ti((T-65)/44), reflect=Ti((o+.26*t)/.57);
 let rr,gg,bb;
 if(L<1381){let u=.83+.13*reflect;rr=36*u;gg=59*u;bb=71*u}
 else if(L<R){
   const v=.88+.115*reflect- .065*heel+.025*Ti((L-1404)/15)*reflect;
   rr=247*v;gg=189*v-3*heel;bb=164*v-4*heel
 }else if(L>1503-M){const v=.84+.09*reflect;rr=24*v;gg=34*v;bb=34*v}
 else {
   const edge=Ti((L-R-1.1)/1.6),
         welt=Ti((L-(1501-M))/1.7),
         v=.69+.27*reflect+.18*vamp*reflect-.12*heel;
   rr=32*v+20*edge-3*welt;gg=67*v+20*edge-3*welt;bb=58*v+17*edge-2*welt
 }
 i(_,L,T,rr,gg,bb,1.05)
}""")
# Do not let the former projection recolor the new finger paint.
a=s.index('y0(h=>Zc((f,u,d,g,x,p,m)=>')
b=s.index(',window.__orbit=',a)
s=s[:a]+'y0(Zc)'+s[b:]
patch('Acabamento em toda a volta.','Repintura completa em 360°.');patch('<title>Pintura integral · ','<title>Repintura completa · ')
Path(sys.argv[2]).write_text(s)
