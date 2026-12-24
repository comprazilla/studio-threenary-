/* Eliana — vestido de veludo, reconstrução espacial independente.
 * Todas as superfícies são 3D e recebem pigmento em XYZ; nenhum recorte raster.
 * A folha frontal/lateral define as alturas, largura, profundidade e camadas.
 * Integração: addAccessory(name, Float32 WORLD, Uint8 SRGB, Uint32 indices, opts).
 */
function buildElianaDress(){
 const PI=Math.PI,TAU=2*PI,cl=(a,l,h)=>Math.max(l,Math.min(h,a)),sm=t=>{t=cl(t,0,1);return t*t*(3-2*t)};
 function mix(a,b,t){return a+(b-a)*t;}
 // Hermite slopes prevent the sharp rings of simple linear lofts.
 function profile(xs,ys,x){let j=0;while(j<xs.length-2&&x>xs[j+1])j++;let x0=xs[j],x1=xs[j+1],h=x1-x0,t=cl((x-x0)/h,0,1),s=(ys[j+1]-ys[j])/h;
  let a=j?(ys[j+1]-ys[j-1])/(xs[j+1]-xs[j-1]):s,b=j+2<xs.length?(ys[j+2]-ys[j])/(xs[j+2]-xs[j]):s;
  if(j&&s*(ys[j]-ys[j-1])<=0)a=0;if(j+2<xs.length&&s*(ys[j+2]-ys[j+1])<=0)b=0;
  return (2*t*t*t-3*t*t+1)*ys[j]+(t*t*t-2*t*t+t)*h*a+(-2*t*t*t+3*t*t)*ys[j+1]+(t*t*t-t*t)*h*b;
 }
 const red=[135,8,18],dark=[105,4,12],gold=[215,157,53];
 const Y=[430,445,465,480,500,520,540,560,580,600,640,680,710,733,760,790,810];
 const RX=[85,110,122,118,110,104,101,100,99,97,93,89,95,103,118,132,138];
 const ZB=[-57,-67,-74,-77,-78,-77,-72,-70,-65,-61,-57,-56,-53,-56,-65,-76,-80];
 const ZF=[42,51,68,79,83,87,96,116,127,129,117,114,113,118,122,124,123];
 const neckA=[0,.24,.48,.65,.80,.98,1.13,1.31,1.57,1.80,2.0,2.18,2.40,PI];
 const neckY=[526,512,502,504,471,437,443,521,557,516,465,445,463,480];
 function topY(t){let a=Math.abs((t+PI)%TAU-PI);return profile(neckA,neckY,a);}
 function bottomY(t){let front=Math.max(0,Math.cos(t)),back=Math.max(0,-Math.cos(t));return 733+(front>0?74*(1-Math.abs(Math.sin(t))):0)+17*back**2;}
 function corsetRawAt(y,t,off=0){
  let extra=9.4*sm((y-722)/65)*Math.max(0,Math.cos(t))**1.8;let rx=profile(Y,RX,y)+off,zb=profile(Y,ZB,y),zf=profile(Y,ZF,y)+extra;
  // Gentle corset side seams and gathered velvet under bust/waist, not inflated armor.
  let tuck=(.9*Math.sin(t*8+.019*y)+.7*Math.sin(t*13-.024*y))*Math.exp(-((y-662)**2)/5300);
  let x=(rx+tuck)*Math.sin(t),z=(zb+zf)*.5+((zf-zb)*.5+off+tuck)*Math.cos(t);
  return [x,y,z];
 }
 function bodice(u,v,off=0){let t=TAU*u,lo=topY(t),hi=bottomY(t);return corsetAt(mix(lo,hi,v),t,off);}
 // Calibrated front & side skirt width, with long low-frequency velvet folds.
 const SY=[730,760,810,900,1050,1200,1350,1490,1595];
 const SR=[101,122,142,154,169,188,205,222,239];
 const SB=[-61,-72,-91,-112,-139,-163,-183,-202,-214];
 const SF=[120,123,125,128,141,159,177,190,200];
 function skirtRawAt(y,t,off=0){
  let q=cl((y-730)/865,0,1),rx=profile(SY,SR,y),zb=profile(SY,SB,y),zf=profile(SY,SF,y);
  const folds=(3.5+17.0*q**.73)*(.82*Math.cos(13*t+.20*Math.sin(q*4)+.35*Math.sin(3*t))+.20*Math.cos(26*t+.60*Math.sin(2*t+q*2.6)));
  const safe=4.5*sm((y-774)/46)*(1-sm((y-1040)/135));const drape=(1.8+3.4*q)*Math.sin(t*4+q*3.2),radius=rx+off+folds+drape+safe;
  return [radius*Math.sin(t),y,(zf+zb)*.5+((zf-zb)*.5+off+folds*.69+drape*.5+safe*.85)*Math.cos(t)];
 }
 function skirt(u,v,off=0){let t=TAU*u,hem=1595+5*Math.cos(13*t+.23*Math.sin(3*t))+3*Math.sin(t*3);return skirtAt(mix(722,hem,v),t,off);}
 // Each panel is an actual surface above the skirt, cut into a curved, golden opening.
 function panel(s,u,v,off=0){
  let ti=.43+.12*v,tt=mix(ti,PI+.022,u)*s;
  let a=Math.abs(tt),hem=profile([.43,.65,1.0,1.4,1.8,2.4,PI],[765,823,875,911,928,947,955],a);
  let y=mix(733+12*Math.max(0,Math.cos(tt)),hem,v);
  let lift=5.8+2.8*Math.sin(PI*v)+1.8*Math.sin(v*18+tt*6)*v;
  return skirtAt(y,tt,off+lift);
 }
 function puffRaw(s,u,v,off=0){let t=TAU*u,y=mix(433,588,v);
  const ys=[433,441,456,475,498,520,540,559,575,588],rx=[3,18,32,43,48,49,45,40,33,30],rz=[3,21,36,47,51,53,50,46,42,40];
  let cx=s*profile(ys,[126,127,133,138,142,143,143,144,143,142],y),cz=profile(ys,[-22,-22,-23,-22,-22,-22,-22,-21,-21,-20],y);
  const gather=(1.9+1.7*Math.sin(PI*v))*Math.cos(9*t+.28*Math.sin(v*7));
  return [cx+(profile(ys,rx,y)+off+gather)*Math.sin(t),y,cz+(profile(ys,rz,y)+off+gather)*Math.cos(t)];
 }
 // Closed cuff sleeve band, with actual hem and trim separate from puff.
 function cuffRaw(s,u,v,off=0){let t=TAU*u,y=mix(575,593,v),cx=s*(143-.8*v),cz=-20;
  return [cx+(32+off+1.2*Math.sin(t*9))*Math.sin(t),y,cz+(42+off+1.2*Math.sin(t*9))*Math.cos(t)];}

 // Neutral fitting from actual mannequin surface, real angular/y sections.
 // Sampling starts from the approved skin rather than an assumed generic torso.
 const body=Ti.find(a=>a.name==='skin').rest,bodyPts=[];
 for(let k=0;k<body.length;k+=3){let x=body[k]/zt,y=Un-body[k+1]/zt,z=body[k+2]/zt;if(y>=410&&y<=1630)bodyPts.push([x,y,z,Gs[k/3]||0]);}
 function buildFit(raw,lo,hi,filter,margin=4,limit=30){
  const dy=3,nt=144,ny=Math.ceil((hi-lo)/dy)+1,field=new Float32Array(nt*ny),TAU=2*PI;
  function section(y){let a=raw(y,0),b=raw(y,PI),c=raw(y,PI/2),d=raw(y,3*PI/2);return [(c[0]+d[0])*.5,(a[2]+b[2])*.5,Math.max(1,Math.abs(c[0]-d[0])*.5),Math.max(1,Math.abs(a[2]-b[2])*.5)];}
  for(const p of bodyPts){if(p[1]<lo-3||p[1]>hi+3||!filter(p))continue;
   let [cx,cz,rx,rz]=section(p[1]),ax=(p[0]-cx)/rx,az=(p[2]-cz)/rz,t=(Math.atan2(ax,az)+TAU)%TAU,r=Math.hypot(ax,az);let f=raw(p[1],t),base=Math.hypot(f[0]-cx,f[2]-cz),real=Math.hypot(p[0]-cx,p[2]-cz),extra=cl(real-base+margin,0,limit);
   if(extra<=0)continue;
   let j=Math.round((p[1]-lo)/dy),i=Math.round(t/TAU*nt)%nt;
   // Dilation covers triangles between sparse vertices, taper outside the local contact patch.
   for(let a=-3;a<=3;a++){let jj=j+a;if(jj<0||jj>=ny)continue;for(let b=-4;b<=4;b++){let ii=(i+b+nt)%nt,w=1-.24*(Math.abs(a)/3)**2-.22*(Math.abs(b)/4)**2;let id=jj*nt+ii;field[id]=Math.max(field[id],extra*w);}}
  }
  // Local low-frequency blend keeps the drape smooth and preserves neutral clearance.
  for(let pass=0;pass<2;pass++){let buf=field.slice();for(let j=0;j<ny;j++)for(let i=0;i<nt;i++){let k=j*nt+i,a=field[j*nt+(i+nt-1)%nt],b=field[j*nt+(i+1)%nt],c=field[Math.max(0,j-1)*nt+i],d=field[Math.min(ny-1,j+1)*nt+i];buf[k]=Math.max(field[k],.56*field[k]+.11*(a+b+c+d));}field.set(buf);}
  return function(y,t){let f=raw(y,t),[cx,cz,rx,rz]=section(y),j=cl((y-lo)/dy,0,ny-1.0001),i=((t%TAU+TAU)%TAU)/TAU*nt,j0=Math.floor(j),i0=Math.floor(i),i1=(i0+1)%nt,u=i-i0,v=j-j0;
   let extra=mix(mix(field[j0*nt+i0],field[j0*nt+i1],u),mix(field[(j0+1)*nt+i0],field[(j0+1)*nt+i1],u),v);
   let dx=f[0]-cx,dz=f[2]-cz,l=Math.hypot(dx,dz)||1;return [f[0]+extra*dx/l,y,f[2]+extra*dz/l];
  }
 }
 const fitCorset=buildFit(corsetRawAt,429,810,p=>p[3]<70,4.0,24);
 const fitSkirt=buildFit(skirtRawAt,726,1050,p=>p[3]<70,5.8,25);
 const sleeveFit={},cuffFit={};for(const s of [-1,1]){
  sleeveFit[s]=buildFit((y,t)=>puffRaw(s,t/TAU,(y-433)/155,0),431,589,p=>Math.sign(p[0])===s&&p[3]>70&&Math.abs(p[0])>100,3.5,22);
  cuffFit[s]=buildFit((y,t)=>cuffRaw(s,t/TAU,(y-575)/18,0),575,595,p=>Math.sign(p[0])===s&&p[3]>80&&Math.abs(p[0])>96,4.4,20);
 }
 function fitWithOffset(raw,fit,y,t,off){let p=fit(y,t),a=raw(y,t,0),b=raw(y,t,off);return [p[0]+b[0]-a[0],p[1]+b[1]-a[1],p[2]+b[2]-a[2]];}
 function corsetAt(y,t,o=0){return fitWithOffset(corsetRawAt,fitCorset,y,t,o);}
 function skirtAt(y,t,o=0){let p=skirtRawAt(y,t,o);if(y>1120)return p;let a=fitWithOffset(skirtRawAt,fitSkirt,y,t,o),f=1-sm((y-1000)/120);return [mix(p[0],a[0],f),y,mix(p[2],a[2],f)];}
 function puff(s,u,v,o=0){let t=TAU*u,inside=Math.max(0,-s*Math.sin(t)),armhole=434+111*inside**1.65+12*(1-Math.abs(Math.sin(t)));let y=mix(armhole,588,v);return fitWithOffset((y,t,x)=>puffRaw(s,t/TAU,(y-433)/155,x),sleeveFit[s],y,t,o);}
 function cuff(s,u,v,o=0){let y=mix(575,593,v),t=TAU*u;return fitWithOffset((y,t,x)=>cuffRaw(s,t/TAU,(y-575)/18,x),cuffFit[s],y,t,o);}

 // Actual posed skin contact for upper pieces. Shared spatial broad phase avoids
 // the cuff/armhole cutting into the torso when the arm is raised.
 let poseSig=null,poseGrid=null;
 function dressSkinGrid(ctx){
  let sig=[ctx.st.raise,ctx.st.crouch,ctx.st.walk,ctx.st.head].join('/');
  if(sig===poseSig&&poseGrid)return poseGrid;
  const P=ctx.skin.g.attributes.position.array,N=ctx.skin.g.attributes.normal.array,cell=.012,map=new Map();
  for(let j=0;j<body.length;j+=3){let y=Un-body[j+1]/zt;if(y<410||y>900)continue;
   let x=Math.floor(P[j]/cell),yy=Math.floor(P[j+1]/cell),z=Math.floor(P[j+2]/cell),key=((x+80)*192+(yy+30))*192+(z+80);
   if(!map.has(key))map.set(key,[]);map.get(key).push(j);
  }
  poseSig=sig;return poseGrid={P,N,cell,map};
 }
 function dressUpperContact(obj,ctx,isGold,scope,paired){
  let {P,N,cell,map}=dressSkinGrid(ctx),p=obj.g.attributes.position.array,rest=obj.rest,n=p.length/3,margin=isGold?.0031:.0019;
  if(!obj.dressAdj){let adj=Array.from({length:n},()=>new Set()),ix=obj.g.index.array;
   for(let k=0;k<ix.length;k+=3){let a=ix[k],b=ix[k+1],c=ix[k+2];adj[a].add(b);adj[a].add(c);adj[b].add(a);adj[b].add(c);adj[c].add(a);adj[c].add(b);}
   obj.dressAdj=adj.map(s=>[...s]);obj.dressDis=new Float32Array(p.length);obj.dressNext=new Float32Array(p.length);
  }
  let C=obj.dressDis,D=obj.dressNext;
  function unify(A){for(let k=0;k<paired.length;k+=2){let i=paired[k]*3,j=paired[k+1]*3,a=A[i]*A[i]+A[i+1]*A[i+1]+A[i+2]*A[i+2],b=A[j]*A[j]+A[j+1]*A[j+1]+A[j+2]*A[j+2],src=a>b?i:j,dst=a>b?j:i;A[dst]=A[src];A[dst+1]=A[src+1];A[dst+2]=A[src+2];}}
  for(let pass=0;pass<3;pass++){let hits=0;C.fill(0);
   for(let j=0;j<n;j++){let k=j*3,E=Un-rest[k+1]/zt;if(scope==='bodice'&&E>620&&E<710)continue;
    let x=p[k],y=p[k+1],z=p[k+2],ix=Math.floor(x/cell),iy=Math.floor(y/cell),iz=Math.floor(z/cell),best=.020*.020,id=-1;
    for(let a=ix-1;a<=ix+1;a++)for(let b=iy-1;b<=iy+1;b++)for(let c=iz-1;c<=iz+1;c++){let list=map.get(((a+80)*192+(b+30))*192+(c+80));if(!list)continue;for(let q of list){let dx=x-P[q],dy=y-P[q+1],dz=z-P[q+2],d=dx*dx+dy*dy+dz*dz;if(d<best){best=d;id=q;}}}
    if(id<0)continue;let nx=N[id],ny=N[id+1],nz=N[id+2],gap=(x-P[id])*nx+(y-P[id+1])*ny+(z-P[id+2])*nz;
    if(gap>=margin)continue;let push=cl(margin-gap,0,.014);if(push<.00005)continue;C[k]=nx*push;C[k+1]=ny*push;C[k+2]=nz*push;hits++;
   }
   if(!hits)break;unify(C);
   // Diffuse contact a little through nearby fabric, then project remaining contacts.
   if(pass<2){let A=obj.dressAdj;for(let j=0;j<n;j++){let k=j*3,x=0,y=0,z=0,nn=A[j];for(let q of nn){x+=C[q*3];y+=C[q*3+1];z+=C[q*3+2];}let f=.24/Math.max(1,nn.length);D[k]=.83*C[k]+f*x;D[k+1]=.83*C[k+1]+f*y;D[k+2]=.83*C[k+2]+f*z;}unify(D);for(let k=0;k<p.length;k++)p[k]+=D[k];}
   else for(let k=0;k<p.length;k++)p[k]+=C[k];
  }
 }
 function toWorld(p){return [p[0]*zt,(Un-p[1])*zt,p[2]*zt];}
 // Vertex painting: ruby velvet has dark pile and warm/lighter grazed nap on crests.
 function velvet(p,n,base){
  let x=p[0],y=p[1],z=p[2],side=Math.max(0,.30*n[0]+.25*n[1]+.92*n[2]),rim=Math.pow(Math.max(0,1-Math.abs(n[2])),1.6);
  const broad=.78+.27*side+.19*rim;
  const mottled=.047*Math.sin(x*.103+y*.047+z*.031)*Math.sin(z*.24-y*.19)+.031*Math.sin(x*.72+y*.36)*Math.sin(z*.47-y*.11);
  const streak=.045*Math.sin(x*.49+z*.39+y*.016)+.022*Math.sin(x*1.25-z*.7+y*.008);
  const f=broad+mottled+streak,hi=Math.max(0,side-.66)*42+rim*10;
  return [cl(base[0]*f+hi,0,255),cl(base[1]*f+hi*.20,0,255),cl(base[2]*f+hi*.19,0,255)];
 }
 function normal(p,q,r){let a=[q[0]-p[0],p[1]-q[1],q[2]-p[2]],b=[r[0]-p[0],p[1]-r[1],r[2]-p[2]],n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];let l=Math.hypot(...n)||1;return n.map(q=>q/l);}
 function meshBuilder(name,motion,kind='velvet',base=red,side=0){
  const xyz=[],rgb=[],idx=[],paired=[];function add(p,c){let q=toWorld(p),i=xyz.length/3;xyz.push(...q);rgb.push(...c.map(a=>Math.round(cl(a,0,255))));return i;}
  function grid(f,nu,nv,opts={}){
   const start=xyz.length/3,eps=.0004;
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){let u=i/nu,v=j/nv,p=f(u,v),q=f(u+eps,v),r=f(u,v+eps),n=normal(p,q,r);
    let radial=[p[0]-(motion==='sleeve'?side*142:0),0,p[2]-(motion==='sleeve'?-20:22)];if(n[0]*radial[0]+n[2]*radial[2]<0)n=n.map(x=>-x);if(opts.reverse)n=n.map(x=>-x);
    let c=kind==='gold'?gold:velvet(p,n,base);add(p,c);
   }
   for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){let a=start+j*(nu+1)+i,b=a+nu+1;idx.push(a,b,a+1,b,b+1,a+1);}
   return start;
  }
  function pairGrid(a,b,nu,nv){for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)paired.push(a+j*(nu+1)+i,b+j*(nu+1)+(nu-i));}
  function tube(path,radius=1.4,c0=gold,segments=5){
   const start=xyz.length/3;
   for(let j=0;j<path.length;j++){let p=path[j],p0=path[Math.max(0,j-1)],p1=path[Math.min(path.length-1,j+1)],d=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]],l=Math.hypot(...d)||1;d=d.map(x=>x/l);
    let ref=Math.abs(d[2])>.89?[0,1,0]:[0,0,1],a=[d[1]*ref[2]-d[2]*ref[1],d[2]*ref[0]-d[0]*ref[2],d[0]*ref[1]-d[1]*ref[0]],la=Math.hypot(...a)||1;a=a.map(x=>x/la);let b=[d[1]*a[2]-d[2]*a[1],d[2]*a[0]-d[0]*a[2],d[0]*a[1]-d[1]*a[0]];
    for(let i=0;i<segments;i++){let t=TAU*i/segments,n=a.map((x,k)=>x*Math.cos(t)+b[k]*Math.sin(t)),rr=typeof radius==='function'?radius(j/(path.length-1)):radius,pp=p.map((q,k)=>q+rr*n[k]),light=.68+.45*Math.max(0,-n[0]*.39-n[1]*.24+n[2]*.9);let grain=1+.045*Math.sin(j*.71+i*2.4);add(pp,c0.map((x,k)=>x*light*grain+(k===0?7:2)*Math.max(0,n[2])));}
   }
   for(let j=0;j<path.length-1;j++)for(let i=0;i<segments;i++){let a=start+j*segments+i,b=a+segments,c=start+j*segments+(i+1)%segments,e=c+segments;idx.push(a,b,c,c,b,e);}
  }
  function finish(){if(!idx.length)return;let m=new Cs({vertexColors:true,side:Je,roughness:kind==='gold'?.37:.84,metalness:kind==='gold'?.22:0});
   if(kind==='velvet'){m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 pigmentCoord;varying vec3 VelvetPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nVelvetPos=pigmentCoord;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 VelvetPos;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 q=VelvetPos*2300.;float aa=1.-smoothstep(.6,2.1,max(length(dFdx(q)),length(dFdy(q))));float nap=sin(q.x*.72+q.z)*sin(q.y*.74+q.x*.37);diffuseColor.rgb*=1.+aa*.055*nap;');};m.customProgramCacheKey=()=> 'eliana-ruby-velvet-v1';}
   let opts={category:'dress',motion,side,kind,material:m};
   if(motion==='sleeve'||motion==='bodice'){
    const cuffPart=name.includes('punho');
    opts.pose=(obj,ctx)=>{
     let p=me(),q=me(),v=obj.g.attributes.position.array,e=ctx.st.walk,c=ctx.st.crouch;
     for(let j=0;j<v.length;j+=3){p.fromArray(obj.rest,j);let x=p.x/ctx.zt,E=ctx.Un-p.y/ctx.zt,s=x<0?-1:1;
      let w=motion==='sleeve'?(cuffPart?1:Math.max(sm((E-444)/98),.78*sm((Math.abs(x)-98)/42))):.34*sm((Math.abs(x)-81)/38)*sm((572-E)/74);
      if(w>0){const A=ctx.$e(s*126,481,-15);q.copy(p).sub(A).applyAxisAngle(Vg,(ctx.st.raise*1.48+.12*c)*s*w).applyAxisAngle(yl,((e?Math.sin(e)*.29*s:0)-1.02*c)*w).add(A);p.copy(q);}
      ctx.torso(p,1);p.toArray(v,j);
     }
     if(ctx.st.raise||ctx.st.crouch||ctx.st.walk)dressUpperContact(obj,ctx,kind==='gold',motion,paired);
    }
   }addAccessory(name,new Float32Array(xyz),new Uint8Array(rgb),new Uint32Array(idx),opts);}
  return {grid,tube,finish,pairGrid};
 }
 function curve(f,n=150){return Array.from({length:n+1},(_,i)=>f(i/n));}
 function closedGrid(builder,f,nu,nv,th=1.3){
  // Two parallel shells share cut edges. Physical thickness avoids a paper cut-out.
  let outer=builder.grid((u,v)=>f(u,v,0),nu,nv);
  let inner=builder.grid((u,v)=>f(1-u,v,-th),nu,nv);builder.pairGrid(outer,inner,nu,nv);
  builder.grid((u,v)=>f(u,0,-th*(1-v)),nu,2);
  builder.grid((u,v)=>f(u,1,-th*v),nu,2);
  builder.grid((u,v)=>f(0,v,-th*u),2,nv);builder.grid((u,v)=>f(1,v,-th*(1-u)),2,nv);
 }
 // Base pieces. Order is internal skirt, bodice, side overdress and sleeves.
 let bd=meshBuilder('Vestido · corpete de veludo','bodice','velvet',[157,6,17]);closedGrid(bd,bodice,92,34,1.25);bd.finish();
 let sk=meshBuilder('Vestido · saia inteira com pregas','skirt','velvet',[166,6,19]);closedGrid(sk,skirt,117,40,1.7);sk.finish();
 for(const s of [-1,1]){
  let pe=meshBuilder('Vestido · sobre-saia '+(s<0?'esquerda':'direita'),'skirt','velvet',[150,5,15],s);
  closedGrid(pe,(u,v,o)=>panel(s,u,v,o),58,23,1.4);pe.finish();
  let sl=meshBuilder('Vestido · manga bufante '+(s<0?'esquerda':'direita'),'sleeve','velvet',[165,6,17],s);
  closedGrid(sl,(u,v,o)=>puff(s,u,v,o),56,27,1.25);sl.finish();
  let cf=meshBuilder('Vestido · punho bordado '+(s<0?'esquerdo':'direito'),'sleeve','velvet',[119,5,12],s);
  closedGrid(cf,(u,v,o)=>cuff(s,u,v,o),52,7,1.0);cf.finish();
 }
 // Metallic thread piping and relief embroidery are also meshes, not raster texture.
 let trim=meshBuilder('Vestido · debrum e bordado do corpete','bodice','gold',gold);
 trim.tube(curve(u=>bodice(u,0,4.8),132),2.2,gold);
 trim.tube(curve(u=>bodice(u,1,5.4),132),2.8,gold);
 for(const s of [-1,1]){
  // Princess seams move from the upper outer sweetheart to the tapered waist.
  function princess(v,offset=0){let theta=s*(.70-.31*v+offset),y=mix(topY(s*.70)+3,bottomY(s*.39)-8,v);return corsetAt(y,theta,5.0);}
  trim.tube(curve(v=>princess(v),68),1.85,gold);
  // Repeating curls of gold thread inside the princess cut, with alternating leaves.
  for(let j=0;j<8;j++){
   let v=.07+j*.109,t0=s*(.70-.31*v-.057),yy=mix(topY(s*.70)+5,bottomY(s*.39)-8,v);
   let scroll=curve(q=>{let ang=2.1*PI*q-1.3,r=(1-q)*.071;return corsetAt(yy+(1-q)*8.0*Math.sin(ang),t0+s*r*Math.cos(ang),5.4);},22);
   trim.tube(scroll,.75,[218,160,60],5);
   trim.tube(curve(q=>corsetAt(yy+3+q*7,t0+s*(.018*Math.sin(PI*q)-.042*q),5.5),12),q=>.45+.6*Math.sin(PI*q),[218,164,64],5);
  }
  // Embroidery flanking neckline: leaves and spirals follow its curvature.
  for(let j=0;j<4;j++){
   let t0=s*(.10+j*.14),yy=topY(t0)+12+2*Math.sin(j);
   trim.tube(curve(q=>{let a=TAU*q,r=(1-q)*.062;return corsetAt(yy+6.5*(1-q)*Math.sin(a),t0+s*r*Math.cos(a),5.0)},26),.69,gold,5);
   trim.tube(curve(q=>corsetAt(yy+4*Math.sin(PI*q),t0+s*.10*q,5.1),13),q=>.4+.53*Math.sin(PI*q),gold,5);
  }
  // Central floral pendant and mirrored filigree at the sweetheart.
  trim.tube(curve(q=>{let a=TAU*q,r=(1-q)*.102;return corsetAt(545+8*(1-q)*Math.sin(a),s*(.09+r*Math.cos(a)),5.4);},26),.84,gold,6);
  trim.tube(curve(q=>corsetAt(539+28*q,s*(.115*Math.sin(PI*q)-.015*q),5.5),35),.81,gold,6);
  trim.tube(curve(q=>corsetAt(566+14*q,s*(.024*Math.sin(PI*q)),5.7),16),q=>.7+1.1*Math.sin(PI*q),gold,6);
 }
 trim.finish();
 for(const s of [-1,1]){
  let pe=meshBuilder('Vestido · arabescos da sobre-saia '+(s<0?'E':'D'),'skirt','gold',gold,s);
  pe.tube(curve(u=>panel(s,u,1,5.2),116),2.3,gold);
  pe.tube(curve(v=>panel(s,0,v,5.2),62),2.1,gold);
  for(let j=0;j<9;j++){
   let u0=.041+j*.105,v0=.90;
   pe.tube(curve(q=>{let a=TAU*q-1.1,r=(1-q)*.047;return panel(s,cl(u0+r*Math.cos(a),.002,.999),cl(v0+(1-q)*.065*Math.sin(a),.65,.988),5.3);},24),.84,gold,5);
   pe.tube(curve(q=>panel(s,cl(u0+q*.064,0,.994),v0-.039*Math.sin(PI*q),5.3),18),q=>.52+.74*Math.sin(PI*q),gold,6);
   pe.tube(curve(q=>panel(s,cl(u0+.023*Math.sin(PI*q),0,.994),v0-.10*q,5.3),14),q=>.43+.55*Math.sin(PI*q),gold,5);
  }
  pe.finish();
  let cu=meshBuilder('Vestido · fio dourado do punho '+(s<0?'E':'D'),'sleeve','gold',gold,s);
  cu.tube(curve(u=>cuff(s,u,0,2.5),100),1.8,gold);
  cu.tube(curve(u=>cuff(s,u,1,2.5),100),1.8,gold);
  cu.tube(curve(u=>cuff(s,u,.52+.25*Math.sin(TAU*u*12),3.0),120),.72,gold,5);
  cu.finish();
 }
 // Rounded hem below the folded drape, deliberately ruby on ruby (reference has no gold stripe).
 let hem=meshBuilder('Vestido · acabamento da barra','skirt','velvet',[118,7,17]);
 hem.grid((u,v)=>skirt(u,.985+.015*v,1.5),156,4);hem.finish();
}
