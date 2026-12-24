// Eliana: two distinct procedural spatial hair arrangements; all coordinates are world cm.
function buildElianaHair(){
 const out=[],groups={},pi=Math.PI, tau=2*pi, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,t)=>a.map(x=>x*t),dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
 const scalpRows=[[140,4,9.0,-3.5],[144,6.6,12.4,-4.0],[146,8.0,12.8,-6.2],[148,8.8,12,-8.1],[150,9.25,11.9,-9.3],[152,9.3,12.3,-9.9],[154,9.4,12.55,-10.1],[156,9.4,12.5,-9.95],[158,9.2,12.2,-9.5],[160,8.5,11.5,-8.65],[162,7.3,10.07,-7.1],[163,6.3,8.93,-6],[164,4.95,7.3,-4.4],[165,2.0,3.9,-1.2],[165.2,.2,1.7,1.4]];
 function row(y){let j=0;while(j<scalpRows.length-2&&y>scalpRows[j+1][0])j++;const a=scalpRows[j],b=scalpRows[j+1],t=clamp((y-a[0])/(b[0]-a[0]));return a.slice(1).map((x,k)=>mix(x,b[k+1],t))}
 function scalp(y,theta,extra=0){
  let [r,f,b]=row(y-1.0);r+=1.0;f+=1.0;b-=1.0;
  if(y>152){const q=Math.sqrt(Math.max(0,1-Math.pow((y-154.9)/11.6,2))),v=clamp((y-152)/5),m=v*v*(3-2*v);r=mix(r,10.15*q,m);f=mix(f,1.45+12*q,m);b=mix(b,1.45-12.5*q,m);}
  const c=Math.cos(theta),sn=Math.sin(theta),margin=extra*Math.sqrt(clamp((166.5-y)/2.8));
  return [(r+margin)*sn,y,1.45+(c>=0?f-1.45:1.45-b)*Math.sign(c)*Math.pow(Math.abs(c),.84)+margin*c];
 }
 function hairColor(t,phase,seed,depth=1,baseShift=0){const c=clamp(t),base=[116,31,12],hi=[230,80,27],varn=1+.05*Math.sin(seed*9.17)+.022*Math.sin(phase*1.31);return base.map((x,i)=>Math.round(clamp((mix(x,hi[i],c)*varn)*depth+baseShift,0,255)))}
 function payload(name,P,C,I,style){let g=groups[style];if(!g)g=groups[style]={P:[],C:[],I:[]};let offset=g.P.length/3;for(const x of P)g.P.push(x*.01);for(const x of C)g.C.push(x);for(const i of I)g.I.push(i+offset)}
 function put(p,c,P,C){P.push(...p);C.push(...c)}
 // Curved continuous scalp cover. Pigment bands follow the styled flow while preserving a narrow centre/side part.
 function scalpCover(style){
  const P=[],C=[],I=[],M=66,N=148,prin=style==='princess';
  const rows=prin?[[149,10.2,-10.45,1.45],[142,10.8,-13.1,-2],[132,14,-16,-7.5],[121,16.6,-19.4,-10.5],[110,17.8,-20.8,-11.2],[100,18,-23,-14.5],[89,14.8,-22.7,-16],[84,10,-20,-18]]
    :[[149,10.2,-10.45,1.45],[142,10.5,-14,-3.5],[132,12.5,-17.8,-8.2],[121,15.1,-22.2,-13],[110,17,-25.2,-16],[100,16.3,-26.2,-18.5],[90,13.1,-24,-19],[82,9.6,-19.6,-17.5]];
  const endAt=theta=>{const ab=Math.abs(theta),f=clamp(ab/1.44);
   const fringe=prin?161.1-9.1*Math.pow(Math.sin(f*pi/2),1.8)
     :158-5.1*Math.pow(Math.sin(f*pi/2),1.15)-2.3*Math.exp(-Math.pow((theta-.36)/.32,2))+1.3*Math.exp(-Math.pow((theta+.40)/.28,2));
   const ear=clamp((ab-1.89)/.39); const b=ear*ear*(3-2*ear);
   const tips=(prin?89.0:85.1)+3.8*Math.cos(theta*6.8+1.3)+2.0*Math.sin(theta*11.3);
   const fringePoints=prin?.11*Math.sin(theta*11):-.7*Math.exp(-Math.pow((theta-.27)/.075,2))-.49*Math.exp(-Math.pow((theta-.53)/.08,2))+.28*Math.sin(theta*9)*Math.exp(-Math.pow(theta/.95,4));
   return mix(fringe+fringePoints+1.85*Math.exp(-Math.pow((ab-1.67)/.40,2)),tips+(prin?5:4),b);
  };
  function rear(y,theta){let j=0;while(j<rows.length-2&&y<rows[j+1][0])j++;const A=rows[j],B=rows[j+1],t=clamp((A[0]-y)/(A[0]-B[0])),r=mix(A[1],B[1],t),back=mix(A[2],B[2],t),edge=mix(A[3],B[3],t),u=Math.sin(theta),ab=Math.abs(u),g=clamp((149-y)/12);
   const wave=prin?Math.sin((149-y)*.27+theta*2.7)*g:Math.sin((149-y)*.105+theta*1.5)*g;
   const swell=prin?2.15*wave:.55*wave;
   let px=(r+swell)*u,pz=mix(back,edge,Math.pow(ab,1.52))+(prin?1.85:.4)*wave*Math.pow(ab,.6);
   const angle=Math.abs(theta),front=clamp((1.60-angle)/.22);
   if(front>0){const t=clamp((149-y)/(prin?44:35)),s=Math.sign(theta),path=prin?[[149,9.7,5.1],[141,10.3,6.1],[133,12.2,7.6],[124,11.2,13.2],[116,10.8,14.8],[108,12.1,12.0],[104,11.7,10.8]]:[[149,9.7,5.1],[141,10.1,5.8],[133,10.6,6.7],[124,11.6,12.7],[117,11.3,14.6],[113,9.9,14.2]];
    let i=0;while(i<path.length-2&&y<path[i+1][0])i++;const a=path[i],b=path[i+1],q=clamp((a[0]-y)/(a[0]-b[0]));
    const x=s*(mix(a[1],b[1],q)+(angle-1.11)*8.5),z=mix(a[2],b[2],q)+.8*Math.cos((angle-1.11)*10);
    px=mix(px,x,front);pz=mix(pz,z,front);
   }
   return [px,y,pz];
  }
  for(let layer=0;layer<2;layer++)for(let j=0;j<=M;j++){const t=j/M;for(let k=0;k<=N;k++){const a=-pi+tau*k/N;
   // Streamlines flow away from their root; rear ones straighten as they fall.
   const theta=prin?a+.58*Math.sin(a)*Math.sin(pi*.86*t):a+.61*(.5+.5*Math.cos(a))*Math.sin(pi*.8*t);
   const end=endAt(theta),y=mix(166.5,end,t),ab=Math.abs(theta),wave=prin?Math.sin((166.5-y)*.19+a*3):Math.sin((166.5-y)*.09+a*2);
   const phase=a*23+(prin?wave*1.2:wave*.47),broad=.5+.5*Math.cos(phase*.47),ridge=.5+.5*Math.cos(phase),fine=.5+.5*Math.cos(phase*2.2);
   const part=Math.exp(-Math.pow((theta-(prin?0:-.34))/.048,2))*Math.exp(-Math.pow((t-.42)/.45,2));
   let p,amount=(.32*Math.pow(broad,2)+.14*Math.pow(ridge,3)+.07*fine-.28*part)*Math.sin(pi*clamp(t*1.2));
   if(y>=149.0)p=scalp(y,theta,amount);
   else{let v=rear(y,theta);const dv=clamp((149-y)/4),d=dv*dv*(3-2*dv),head=scalp(149,theta,0);p=[mix(head[0],v[0],d),y,mix(head[2],v[2],d)];const g=clamp((149-y)/7);let rr=(prin?1.42:.72)*Math.pow(broad,2)+.38*ridge+.11*fine;p[0]+=Math.sin(theta)*rr*g;p[2]-=rr*g*Math.abs(Math.cos(theta));}
   // Local ear-side clearance closes the tiny scalp poke-through without covering the pinna.
   p[0]+=.35*Math.sign(theta)*Math.exp(-Math.pow((ab-2.11)/.19,2)-Math.pow((y-149.2)/4.9,2));
   // Rounded hem/root contact. Inner shell lies just beneath the painted surface.
   if(layer){const q=y>149?norm([p[0],Math.max(0,y-154),p[2]-1.45]):norm([p[0]*.04,0,-1]);p=sub(p,mul(q,y>149?.62:1.12));}
   else if(y>=149&&t>.96){const h=(t-.96)/.04,q=norm([p[0],0,p[2]-1.45]);p=sub(p,mul(q,.16*h));}
   if(!j){p[0]=0;p[2]=1.45}
   const shine=.35+.18*broad+.16*ridge+.07*fine+.14*Math.exp(-Math.pow((t-.38)/.29,2))-.23*part;
   put(p,hairColor(shine,phase,1,layer?.80:1),P,C)
  }}
  const L=(M+1)*(N+1);for(let layer=0;layer<2;layer++)for(let j=0;j<M;j++)for(let k=0;k<N;k++){let a=layer*L+j*(N+1)+k,b=a+N+1;if(!layer)I.push(a,a+1,b,a+1,b+1,b);else I.push(a,b,a+1,a+1,b,b+1)}
  for(let k=0;k<N;k++){let a=M*(N+1)+k,b=a+1;I.push(a,b,b+L,a,b+L,a+L)}
  payload(style+'-integral-groom',P,C,I,style)
 }
 function guide(points,t){let n=points.length-1,s=t*n,i=Math.min(n-1,Math.floor(s)),u=s-i;let p=j=>points[Math.min(n,Math.max(0,j))],a=p(i-1),b=p(i),c=p(i+1),d=p(i+2);return b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u*u+(-a[k]+3*v-3*c[k]+d[k])*u*u*u))}
 // Sculpted, closed ribbons; flattened lens surfaces plus directional lobes, narrow at free tips.
 function lock(style,name,points,seed,kind='back',shift=0){const P=[],C=[],I=[],M=32,N=14;
  for(let j=0;j<=M;j++){const t=j/M,p=guide(points,t),a=guide(points,Math.max(0,t-.003)),b=guide(points,Math.min(1,t+.003)),T=norm(sub(b.slice(0,3),a.slice(0,3)));
   let V=kind==='front'?norm([p[0]*.028,0,1]):kind==='scalp'?norm([p[0],Math.max(0,(p[1]-153)*.8),p[2]-1.5]):norm([p[0]*.032,0,-1]);
   V=norm(sub(V,mul(T,dot(V,T))));if(Math.hypot(...V)<.1)V=[0,0,1];
   const U=norm(cross(V,T)),wide=Math.max(.035,p[3]),deep=Math.max(.025,p[4]);
   for(let k=0;k<N;k++){let a=k*tau/N,u=Math.cos(a),v=Math.sin(a),h=clamp(v),band= u*13+seed*.82+Math.sin(t*6+seed)*.6;
    const sculpt=1+(kind==='front'?.19:.07)*Math.cos(band)*Math.pow(h,1.5),q=add(add(p.slice(0,3),mul(U,u*wide)),mul(V,v*deep*sculpt));
    const sheen=Math.exp(-Math.pow((u-.15-.18*Math.sin(t*8+seed))/.47,2)),detail=.5+.5*Math.cos(band*1.4);
    put(q,hairColor(.11+.35*h+.30*sheen*h+.22*detail*h+shift,band,seed,1-.19*Math.max(0,-v)),P,C)
   }
  }
  for(let j=0;j<M;j++)for(let k=0;k<N;k++){const a=j*N+k,b=j*N+(k+1)%N,c=a+N,d=b+N;I.push(a,b,c,b,d,c)}
  for(let k=1;k<N-1;k++)I.push(0,k+1,k,M*N,M*N+k,M*N+k+1)
  payload(style+'-'+name,P,C,I,style)
 }
 // Broad continuous posterior mass under raised ribbons. This closes the silhouette between ribbons in oblique views.
 function curtain(style){const prin=style==='princess', P=[],C=[],I=[],M=40,N=36;
  let rows=prin?[[158,9,-10,1],[150,10,-11,-1],[140,12,-13,-5],[130,15.4,-16,-9],[118,16.8,-19.5,-11],[108,18,-20,-10],[98,17.5,-21.5,-11],[98,12.2,-20,-16]]:[[158,8.8,-11,0],[150,10,-12,-3],[140,11,-14,-7],[130,13,-17,-10],[118,15.3,-22,-14],[108,16.6,-24.5,-17],[98,15,-25,-18],[96,11.4,-22,-17]];
  for(let side=0;side<2;side++)for(let j=0;j<=M;j++){const t=j/M,[y,w,back,edge]=guide(rows,t);for(let k=0;k<=N;k++){let u=2*k/N-1,phase=u*19+3*t,fade=clamp((1-t)*5),wave=prin?1.6*Math.sin(t*19+u*3.4)*Math.pow(t,.7):.55*Math.sin(t*11+u*2);
    const tip=-3*Math.cos(u*6.7+1.4)*Math.pow(t,6),x=u*(w+wave),z=mix(back,edge,Math.pow(Math.abs(u),1.85))+.45*Math.cos(phase)*fade+side*1.15;
    put([x,y+tip,z],hairColor(.22+.14*Math.cos(phase)+.08*Math.sin(t*11+u*3),phase,k,.91),P,C)
  }}
  let L=(M+1)*(N+1);for(let side=0;side<2;side++)for(let j=0;j<M;j++)for(let k=0;k<N;k++){let a=side*L+j*(N+1)+k,b=a+N+1;if(!side)I.push(a,b,a+1,a+1,b,b+1);else I.push(a,a+1,b,a+1,b+1,b)}
  const bridge=(a,b)=>I.push(a,b,b+L,a,b+L,a+L);for(let k=0;k<N;k++){bridge(k,k+1);bridge(M*(N+1)+k,M*(N+1)+k+1)}for(let j=0;j<M;j++){bridge(j*(N+1),(j+1)*(N+1));bridge(j*(N+1)+N,(j+1)*(N+1)+N)}
  payload(style+'-back-volume',P,C,I,style)
 }
 function rearLocks(style){const prin=style==='princess';
  for(let i=0;i<14;i++){const u=(i-6.5)/6.5,ab=Math.abs(u),wave=Math.sin(i*1.49),end=(prin?86:82)+5*ab+2*wave,w=1.75+.24*Math.cos(i*2.3);
   const rows=prin?[[u*2.1,164.5-1.4*ab,-3.2,.25,.23],[u*6,159,-10.6+2.2*ab,w*.81,.65],[u*10.1,148,-12.7+3*ab,w,.93],[u*11.4+1.1*wave,136,-15.1+3.2*ab,w*1.2,1.35],[u*16.4+1.8*wave,123,-18.7+3.3*ab,w*1.1,1.52],[u*15.3-2.1*wave,111,-23.2+4.2*ab,w*1.2,1.65],[u*18+1.8*wave,100,-22.1+3.4*ab,w*1.06,1.32],[u*15.7-2.3*wave,92,-24.4+3*ab,w*.79,1],[u*16.8+2.3*wave,end,-23+2.4*ab,.05,.05]]:
    [[u*2.2,164.3,-3.4,.18,.17],[u*6.3,159,-10.6+2.2*ab,w*.66,.57],[u*9.9,148,-13+2.8*ab,w,.9],[u*11.1,137,-15.9+3.6*ab,w*1.12,1.25],[u*14.1+.8*wave,125,-20.3+4.8*ab,w*1.22,1.2],[u*16.2+1.2*wave,113,-25+5*ab,w*1.22,1.25],[u*15.6+.75*wave,99,-27+4.5*ab,w*1.15,1.15],[u*13.1+wave,90,-25+4.5*ab,w*.8,.8],[u*9.5+1.8*wave,end,-19.7+2.9*ab,.05,.05]];
   const theta=pi-u*1.38;
   rows[0]=[...scalp(158.7,theta,-.8),.20,.10];
   rows[1]=[...scalp(154.8,theta,-.30),w*.8,.37];
   rows[2]=[...scalp(149.5,theta,.55),w,.59];
   lock(style,'rear-ribbon-'+i,rows,30+i,'back',-.03);
  }
 }
 function lowerEnds(style){const prin=style==='princess';
 for(let j=0;j<8;j++){const u=(j-3.5)/3.5,ab=Math.abs(u),w=1.55+.26*Math.cos(j*2),c=Math.sin(j*2.2);
  let x=u*15.3,z=-23.8+4.2*ab;
  let pts=prin?[[x*.90,121,z+5.5,.12,.09],[x+1.1*c,113,z+1.8,w*.72,.8],[x-1.7*c,103,z-1.65,w,1.18],[x+1.7*c,95,z-1.3,w*1.1,1],[x-1.3*c,88,z-.2,w*.75,.6],[x*.84+2.1*c,84+ab*2.8,z+1.1,.025,.02]]:
  [[x*.92,115,z+3.85,.1,.1],[x*1.02,105,z+.5,w*.8,.65],[x+.9*c,96,z-1.25,w,1.05],[x*.88+.8*c,89,z+.1,w*.84,.65],[x*.67+1.3*c,83+ab*2.2+1.6*c,z+4.2,.025,.02]];
  lock(style,'lower-taper-'+j,pts,200+j,'back',.04)
 }
 }
 // Separate front side locks, free ends curve and taper rather than straight cylinders.
 function sideLocks(style){const prin=style==='princess';
  for(const s of [-1,1]){
   const q=prin?[[s*4.6,163,7.8,.5,.4],[s*8.9,156.4,5.2,2.25,1.38],[s*10.2,148,3.2,2.85,1.65],[s*10.9,139,2.7,3.15,1.7],[s*12.7,131,5.3,2.95,1.5],[s*11.1,122.5,13.7,2.65,1.1],[s*10.6,115,14.4,2.1,1.0],[s*13.2,109,10.6,1.1,.7],[s*12.2,105.4,10.5,.06,.05]]:
      [[s*4.6,163,7.8,.4,.32],[s*8.6,156.8,6.4,1.9,1.1],[s*10.2,148,5,2.0,1.05],[s*10.5,139.5,5.6,2.02,1.0],[s*10.8,130.8,7.4,1.85,.93],[s*11.8,122.5,14.2,1.67,.88],[s*11.4,116.8,14.6,1.24,.6],[s*9.9,114.6,14.7,.04,.04]];
   q[0]=[...scalp(159.3,s*1.16,-1.20),.36,.08];q[1]=[...scalp(153.0,s*1.15,-.27),1.14,.25];q[2][0]*=.98;
   for(let i=2;i<q.length-1;i++){q[i][3]*=.7;q[i][4]*=.33}
   lock(style,'face-frame-'+s,q,50+s,'front',.06);
   for(let j=0;j<0;j++){let p=q.map(([x,y,z,w,d],k)=>[x+s*.48*Math.sin(pi*k/(q.length-1)),y-.30*Math.sin(pi*k/(q.length-1)),z+(d*.72+.12)*Math.sin(pi*k/(q.length-1)),w*.38,d*.22]);lock(style,'face-ridge-'+s+'-'+j,p,60+j+s,'front',.07)}
   const wave=prin?[[s*8,157,-2,1.5,.7],[s*10.5,148,-4,2.5,1.3],[s*11.9,140,-5.6,2.7,1.3],[s*14.3,131,-10,3.05,1.65],[s*16.7,122,-12,2.75,1.15],[s*16.4,113,-13.5,2.8,1.5],[s*18.2,103,-15.7,2.55,1.1],[s*16.7,96,-16.5,1.5,.8],[s*18.5,93.2,-16,.05,.05]]:
    [[s*8,157,-2,1.3,.7],[s*10.2,148,-5,2.25,1.2],[s*11.2,139,-7.5,2.5,1.3],[s*13.9,129,-12,2.55,1.3],[s*16.5,118,-18,2.5,1.3],[s*17.3,107,-20,2.2,1.1],[s*15.3,96,-22,1.3,.7],[s*12.5,87,-20,.05,.05]];


  }
 }
 function swept(style,side,j,n){let t=j/(n-1),prin=style==='princess', start=prin?0:-.30;
  const rootY=166.3-4.3*t,rootA=start+side*(.055+.045*t);
  let vals=prin?[[rootY,rootA,-.18],[164-3.8*t,side*(.22+.19*t),.06],[161-5.2*t,side*(.55+.16*t),.18],[156.6-4.9*t,side*(.94+.13*t),.20],[153.2-3.3*t,side*(1.28+.15*t),.10],[151.6-3.7*t,side*(1.60+.13*t),-.14],[150.1-3.0*t,side*(1.89+.10*t),-.4]]:
     side===1?[[rootY,rootA,-.13],[164-2.3*t,.03+.21*t,.09],[161.5-3.9*t,.30+.19*t,.16],[158.8-3.6*t,.54+.22*t,.25],[155.4-1.5*t,.71+.21*t,.35],[153.8+1.2*t,.91+.16*t,.05]]:
     [[rootY,rootA,-.14],[164.0-3.6*t,-.50-.12*t,.14],[160.0-4*t,-.79-.13*t,.20],[156.5-3.8*t,-1.08-.14*t,.23],[152.8-2.9*t,-1.31-.13*t,.16],[149.9-2.5*t,-1.55-.08*t,-.09]];
  let points=vals.map(([y,a,e],i)=>{let f=i/(vals.length-1),w=Math.sin(pi*f)**.65*(1.1+.38*t),d=Math.sin(pi*f)*.35;return [...scalp(y,a,e),Math.max(.04,w),Math.max(.04,d)]});
  lock(style,'crown-swept-'+side+'-'+j,points,100+j+side*8,'scalp',.045);
 }
 function princessFringe(){for(const side of [-1,1])for(let j=0;j<5;j++)swept('princess',side,j,5)}
 function casualFringe(){for(let j=0;j<6;j++)swept('casual',1,j,6);for(let j=0;j<5;j++)swept('casual',-1,j,5)}
 // Generate casual first; princess is separately switchable geometry, no skin or existing clothing altered.
 for(const style of ['casual','princess']){scalpCover(style);lowerEnds(style);sideLocks(style);}
 for(const [style,g] of Object.entries(groups)){out.push(addAccessory(style==='casual'?'Cabelo casual':'Cabelo princesa',new Float32Array(g.P),new Uint8Array(g.C),new Uint32Array(g.I),{category:'hair-'+style,motion:'hair',roughness:.66}));}
 return out;
}
