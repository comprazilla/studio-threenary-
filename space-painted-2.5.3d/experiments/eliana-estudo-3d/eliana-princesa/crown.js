function buildElianaCrown(){
 const gold={p:[],c:[],i:[]},ruby={p:[],c:[],i:[]};
 const col=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
 const V=(x,y,z)=>{const shrink=.86;return $e(x,173+(y-173)*shrink,z-Math.max(0,173-y)*.33)};
 const cGold=[205,130,34], cHi=[255,231,143], cDark=[151,76,9];
 function vert(mesh,v,c){let k=mesh.p.length/3;mesh.p.push(v.x,v.y,v.z);mesh.c.push(...c);return k}
 // Crown is built as curved jewelry, not an image or a plane.
 function wire(points,r=2.3,seg=8,mesh=gold){
   let off=mesh.p.length/3;
   for(let i=0;i<points.length;i++){
     let a=points[i],t=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
     let u=me(0,0,1);if(Math.abs(t.dot(u))>.94)u=me(0,1,0);
     u.cross(t).normalize();let v=t.clone().cross(u).normalize();
     for(let j=0;j<seg;j++){let th=j*Math.PI*2/seg,normal=u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v,Math.sin(th)),p=a.clone().addScaledVector(normal,r*zt);let light=.45+.4*normal.y+.14*normal.z;vert(mesh,p,col(cDark,cHi,Math.max(0,Math.min(1,light))))}
     if(i)for(let j=0;j<seg;j++){let k=off+(i-1)*seg+j,l=off+(i-1)*seg+(j+1)%seg,m=k+seg,n=l+seg;mesh.i.push(k,l,m,l,n,m)}
   }
 }
 const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 // Base band: open-ended tiara seated around frontal crown, subtly inclined.
 const A=(x,h,offset=0)=>V(x*1.035,173+0.0009*x*x-h,124*Math.sqrt(Math.max(.07,1-(x/110)**2))+20+offset);
 for(let dh of [0,5,9])wire(line(72,t=>{let ang=(-1.66+3.32*t),x=110*Math.sin(ang),z=20+124*Math.cos(ang);return V(x,173+10*Math.sin(ang)**2-dh,z)}),dh===0?3.1:1.6);
 // Embossed scallop over the band.
 for(let s of [-1,1]){
  for(let k=0;k<3;k++){let lo=14+k*24,hi=lo+24,amp=[30,22,15][k];wire(line(28,t=>A(s*(lo+(hi-lo)*t),8+amp*Math.sin(Math.PI*t),3)),2.2);}
  for(let k=0;k<3;k++){let x=26+k*22,h=22-k*5;wire(line(38,t=>{let p=t*2.1*Math.PI,r=11*(1-t)+1.5;return A(s*(x+r*Math.cos(p)),h+r*.85*Math.sin(p),5)}),1.55)}
  wire(line(30,t=>A(s*(8+25*t),24+23*Math.sin(Math.PI*t),4)),2.25)
 }
 // Central pointed arch and scrolls, with a large bezel-set ruby.
 wire(line(64,t=>{let a=t*2*Math.PI;return A(17*Math.sin(a),43+24*Math.cos(a),8)}),3.1);
 wire(line(64,t=>{let a=t*2*Math.PI;return A(22*Math.sin(a),43+29*Math.cos(a),3)}),1.6);
 for(let s of [-1,1])wire(line(44,t=>{let th=t*2.1*Math.PI,r=14*(1-t)+2;return A(s*(20+r*Math.sin(th)),56+r*Math.cos(th),2)}),1.8)
 function gem(x,h,rx,ry,depth){
  let base=A(x,h,10),start=ruby.p.length/3,seg=14, ring=[];
  // oval cabochon cut in rings with color and real specular from geometry.
  for(let [rr,d] of [[1,0],[.77,depth*.60],[.35,depth*.91]])for(let j=0;j<seg;j++){
    let th=j*2*Math.PI/seg,ch=.5+.4*Math.sin(th)+.1*Math.cos(th);
    vert(ruby,base.clone().add(me(rx*zt*rr*Math.cos(th),ry*zt*rr*Math.sin(th),d*zt)),col([64,0,11],[237,25,49],ch));
  }
  let tip=vert(ruby,base.clone().add(me(0,0,depth*zt)),[224,32,51]);
  for(let k=0;k<2;k++)for(let j=0;j<seg;j++){let a=start+k*seg+j,b=start+k*seg+(j+1)%seg;ruby.i.push(a,b,a+seg,b,b+seg,a+seg)}
  for(let j=0;j<seg;j++)ruby.i.push(start+2*seg+j,start+2*seg+(j+1)%seg,tip);
  wire(line(36,t=>{let a=t*2*Math.PI;return base.clone().add(me((rx+1.25)*zt*Math.cos(a),(ry+1.25)*zt*Math.sin(a),.2*zt))}),1.5)
 }
 gem(0,43,12,19,8);gem(0,77,4.2,7.7,3.8);for(let s of [-1,1]){gem(s*47,31,4.1,7,3.5);gem(s*75,22,3.2,5.2,2.8)}
 addAccessory('Coroa · filigrana dourada',gold.p,gold.c,gold.i,{category:'crown',motion:'head',material:new Cs({vertexColors:true,side:Je,roughness:.23,metalness:.16})});
 addAccessory('Coroa · rubis',ruby.p,ruby.c,ruby.i,{category:'crown',motion:'head',material:new Cs({vertexColors:true,side:Je,roughness:.15,metalness:.08})});
}
