from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
def P(a,b):
 global s
 assert s.count(a)==1,(a[:90],s.count(a))
 s=s.replace(a,b,1)
def R(a,b,r):
 global s
 x=s.index(a); y=s.index(b,x+len(a));s=s[:x]+r+s[y:]
P('</style>', '''#expressao{background:#1b2d3a;border:1px solid #415b69;border-radius:10px;padding:8px 12px;margin:10px 0;color:#eaf3f0}
#expressao summary{cursor:pointer;font-weight:700;color:#aee5da}
#expressao label{display:inline-flex;align-items:center;gap:8px;margin:3px 10px 3px 0;font-size:.86rem}
#expressao input{width:min(112px,23vw);accent-color:#92dbc8}
#expressao nav{margin-top:7px;gap:5px;flex-wrap:wrap}
#expressao output{color:#c8e5e5;font-size:.84rem;margin-left:6px}
</style>''')
P('<p id="note"></p>', '''<details id="expressao" open><summary>Expressões da Luna</summary>
<nav>
<button data-rig="blink">Piscar</button><button data-rig="left">Só olho esquerdo</button><button data-rig="right">Só olho direito</button>
<button data-rig="talk">Articular frase</button><button data-rig="stop">Neutro</button><output id="falaLuna" aria-live="off"></output>
</nav>
<div class="luna-sliders">
<label>Olhar ↔ <input data-knob="gx" aria-label="Olhar horizontal" type="range" min="-1" max="1" step=".02" value="0"></label>
<label>Olhar ↕ <input data-knob="gy" aria-label="Olhar vertical" type="range" min="-1" max="1" step=".02" value="0"></label>
<label>Boca <input data-knob="jaw" aria-label="Abre e fecha a boca" type="range" min="0" max="1" step=".02" value="0"></label>
</div>
<nav aria-label="Formas da boca"><button data-rig="A">A</button><button data-rig="E">E</button><button data-rig="I">I</button><button data-rig="O">O</button><button data-rig="U">U</button><button data-rig="M">M</button></nav></details>
<p id="note"></p>''')
s=s.replace('document.querySelectorAll("button")','document.querySelectorAll("button:not([data-rig])")')
lib=r"""
const lunaEyes={value:new It(0,0)}, lunaGaze={value:new It(0,0)},
      lunaMouth={value:new N(0,0,0)}, lunaMouthOrigin={value:new It(0,0)};
const lunaUpper=[78,191,80,81,82,13,312,311,310,415,308],
      lunaLower=[78,95,88,178,87,14,317,402,318,324,308];
const lunaVowels={A:[.90,.09,.06],E:[.43,.28,0],I:[.23,.39,0],O:[.65,-.31,.11],U:[.36,-.47,.14],M:[0,0,0]};
const lunaRigGLSL=`
uniform vec2 lunaEyes;
uniform vec3 lunaMouth;
uniform vec2 lunaMouthOrigin;
vec3 lunaDeform(vec3 p,vec4 k){
   float eyelid = p.x>0. ? lunaEyes.x : lunaEyes.y;
   p.y+=eyelid*k.x;
   p.z+=eyelid*k.y;
   p.x+=k.w*(p.x-lunaMouthOrigin.x)*lunaMouth.y;
   p.y+=k.z*lunaMouth.x;
   p.z+=k.w*lunaMouth.z + min(k.z,0.)*lunaMouth.x*.105;
   return p;
}
`;
function lunaV(geo,i){return new N().fromBufferAttribute(geo.attributes.position,i)}
function lunaEval(rows,x,y){
 let best=0,d=1e9;
 for(let i=0;i<rows.length;i++){
    const q=rows[i],t=(x-q[0])**2+(y-q[1])**2*.065;
    if(t<d){d=t;best=i;}
 }
 return best;
}
function lunaWeights(geo){
  const field=[];
  const eyes=c2.map(([up,low])=>up.map((j,k)=>{
    const u=lunaV(geo,j),l=lunaV(geo,low[k]), seam=u.clone().lerp(l,.77);
    return [seam.x,seam.y,seam,u,l];
  }));
  const upper=lunaUpper.map(i=>lunaV(geo,i)),lower=lunaLower.map(i=>lunaV(geo,i));
  const seam=upper.map((u,i)=>u.clone().lerp(lower[i],.50)),
      mid=seam[5], width=Math.max(.10,Math.abs(seam[0].x-seam.at(-1).x)*.5);
  lunaMouthOrigin.value.set(mid.x,mid.y);
  const zMid=mid.z;
  for(let i=0;i<geo.attributes.position.count;i++){
    const p=lunaV(geo,i);
    let dy=0,dz=0,my=0,mix=0;
    const rows=(Math.sign(p.x)===Math.sign(eyes[0][4][0]))?eyes[0]:eyes[1];
    const ep=lunaEval(rows,p.x,p.y),[ex,ey,ref,up,dn]=rows[ep];
    const lid=p.y>ey?up:dn;
    if(Math.abs(p.x-ex)<.095&&Math.abs(p.y-lid.y)<.19){
      const influence=gsL((p.x-ex)/.056)*gsL((p.y-lid.y)/(p.y>ey?.15:.085));
      dy=(ey-lid.y)*influence;dz=(ref.z-lid.z)*influence;
    }
    const mrow=seam.map(v=>[v.x,v.y]), mp=lunaEval(mrow,p.x,p.y), refM=seam[mp];
    const tx=Math.abs(p.x-mid.x)/width;
    const jmask=wi((p.z-(zMid-.35))/.29)*gsL((p.x-mid.x)/.40);
    const mouthF=Math.pow(Math.max(0,1-tx*tx),.55);
    const delta=p.y-refM.y, inner=(delta>0?upper:lower)[mp];
    const lipW=gsL((p.y-inner.y)/(delta>0?.095:.135))*gsL((p.x-inner.x)/.072);
    my=(delta>0?.045:-.151)*mouthF*lipW*jmask;
    if(delta<0)my-=.074*gsL((delta+.18)/.16)*jmask;
    mix=gsL(delta/.165)*gsL((p.x-mid.x)/(width*1.31))*jmask;
    field.push([dy,dz,my,mix]);
  }
  for(let eye=0;eye<2;eye++){
    const [u,l]=c2[eye];
    for(let j=0;j<u.length;j++){
      const [,,r,a,b]=eyes[eye][j];
      field[u[j]][0]=r.y-a.y;field[u[j]][1]=r.z-a.z;
      field[l[j]][0]=r.y-b.y;field[l[j]][1]=r.z-b.z;
    }
  }
  for(let j=0;j<upper.length;j++){
    const t=(j-5)/5, f=Math.pow(Math.max(0,1-t*t),.68);
    const up=lunaUpper[j],dn=lunaLower[j];
    field[up][2]=.047*f;
    field[dn][2]=-.178*f;
    field[up][3]=field[dn][3]=.90;
    if(j===0||j===upper.length-1)field[up][2]=0;
  }
  return field;
}

function lunaInterior(geo, weights) {
  const p=[],uv=[],morph=[],indices=[],cols=10;
  for(let i=0;i<lunaUpper.length;i++){
    const u=lunaV(geo,lunaUpper[i]), l=lunaV(geo,lunaLower[i]), wU=weights[lunaUpper[i]],wL=weights[lunaLower[i]];
    for(let j=0;j<=cols;j++){
      const v=j/cols, mid=Math.sin(Math.PI*v), t=i/(lunaUpper.length-1);
      const a=u.clone().lerp(l,v);
      a.z-=.004+.087*mid*Math.sin(Math.PI*t);
      p.push(a);uv.push(t,v);
      morph.push(0,0,m2(v)*wL[2]+(1-m2(v))*wU[2],wU[3]);
      if(i&&j){const k=p.length-1, x=k-cols-1;indices.push(x-1,x,k,x-1,k,k-1);}
    }
  }
  const g=new le().setFromPoints(p);
  g.setIndex(indices);g.setAttribute('inMouth',new he(uv,2));g.setAttribute('lunaFlex',new he(morph,4));
  const mat=new Ae({side:Ge,uniforms:{lunaEyes,lunaMouth,lunaMouthOrigin},
   vertexShader:`attribute vec2 inMouth;attribute vec4 lunaFlex;varying vec2 r; ${lunaRigGLSL}
    void main(){r=inMouth;gl_Position=projectionMatrix*modelViewMatrix*vec4(lunaDeform(position,lunaFlex),1.);}`,
   fragmentShader:`varying vec2 r;uniform vec3 lunaMouth;
    void main(){float side=abs(r.x-.5);float vv=r.y;
      vec3 c=mix(vec3(.15,.040,.039),vec3(.29,.055,.055),smoothstep(.30,.96,vv));
      float teeth=(1.-smoothstep(.31,.41,side))*smoothstep(.020,.095,vv)*(1.-smoothstep(.23,.31+side*.18,vv))*smoothstep(.07,.25,lunaMouth.x);
      float tongue=(1.-smoothstep(.26,.37,side))*smoothstep(.60+side*.28,.77+side*.16,vv)*(1.-smoothstep(.94,.995,vv))*smoothstep(.26,.59,lunaMouth.x);
      c=mix(c,vec3(.78,.67,.60)+vec3(.11,.10,.093)*(1.-smoothstep(.0,.41,side)),teeth);
      c=mix(c,vec3(.59,.23,.24)+.036*sin(r.x*5.),tongue);
      gl_FragColor=vec4(c,1.);
    }`});
  let m=new _e(g,mat);m.name='Cavidade da boca';return m;
}
"""
P('function h2(i,t,e){',lib+'\nfunction h2(i,t,e){')
P('a=[],o=[],c=[],l=6,h;for(let u=0;u<=8;', 'a=[],o=[],c=[],blink=[],l=6,h;for(let u=0;u<=8;')
P('a.push(S),o.push((S.x-s.x)/r,(S.y-s.y)/r,m)','a.push(S),o.push((S.x-s.x)/r,(S.y-s.y)/r,m),blink.push(d.y*.23+g.y*.77-S.y,d.z*.23+g.z*.77-S.z)')
P('f.setAttribute("eyeCoord",new he(o,3)),f.setIndex(c)','f.setAttribute("eyeCoord",new he(o,3)),f.setAttribute("eyeLid",new he(blink,2)),f.setIndex(c)')
P('attribute vec3 eyeCoord;\nvarying vec3 vEye;','attribute vec3 eyeCoord;attribute vec2 eyeLid;uniform vec2 lunaEyes;\nvarying vec3 vEye;')
P('vEye=eyeCoord;\n  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);','vEye=eyeCoord;vec3 p=position;p.yz+=(p.x>0.?lunaEyes.x:lunaEyes.y)*eyeLid;\n  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);')
P('varying vec3 vEye;\nfloat spot','varying vec3 vEye;uniform vec2 lunaGaze;\nfloat spot')
P('vEye.xy-vec2(0.,.009)','vEye.xy-vec2(.172*lunaGaze.x,.009+.117*lunaGaze.y)')
P('vertexShader:u2,fragmentShader:d2,side:Ge','vertexShader:u2,fragmentShader:d2,uniforms:{lunaEyes,lunaGaze},side:Ge')
R('let r=Gc(i),a=new Ae({side:Ge','\nfunction lunaPele(','''let r=Gc(i),a=f2(i),k=lunaWeights(i);r.add(lunaInterior(i,k));return {material:a,group:r,rig:k};}
const gsL=(u)=>Math.exp(-u*u);''')
P('function Wc(i,t,e,n){let rim=lunaRim(i);let s=[],r=[],a=[],','function Wc(i,t,e,n,rig){let rim=lunaRim(i);let s=[],r=[],a=[],flex=[],')
P('s.push(h.x,h.y,h.z),(()=>{','''s.push(h.x,h.y,h.z);
 if(p){for(let k=0;k<4;k++)flex.push(rig[_][k]*(1-C)+rig[M][k]*(C-V)+rig[L][k]*V);}else flex.push(0,0,0,0);
 (()=>{''')
P('g.setAttribute("diameter",new he(a,1)),new gi(g,n)','g.setAttribute("diameter",new he(a,1)),g.setAttribute("lunaFlex",new he(flex,4)),new gi(g,n)')
P('pintura=r.material.uniforms.paint.value','pintura=r.material')
P('let o=Wc(n,a,pintura,Ga);','''let faceInk=Ga.clone();
 faceInk.uniforms={...Ga.uniforms,lunaEyes,lunaMouth,lunaMouthOrigin};
 faceInk.vertexShader=lunaRigGLSL+'\\nattribute vec4 lunaFlex;\\n'+Ga.vertexShader.replace('vec4(position,1.)','vec4(lunaDeform(position,lunaFlex),1.)');
 let o=Wc(n,a,pintura,faceInk,r.rig);o.frustumCulled=false;''')
P('r.material.uniforms.paint.value.dispose(),r.material.dispose()','r.material.dispose()')
ui=r"""
function poseLuna({left=0,right=0,gx=0,gy=0,jaw=0,wide=0,pucker=0}={}){
  lunaEyes.value.set(left,right);lunaGaze.value.set(gx,gy);lunaMouth.value.set(jaw,wide,pucker);
  T0();
}
function expressionsLuna(){
 let anim=0;
 const stage=document.querySelector('#expressao'),knobs=[...stage.querySelectorAll('[data-knob]')],caption=stage.querySelector('output');
 const get=()=>Object.fromEntries(knobs.map(k=>[k.dataset.knob,Number(k.value)]));
 const live=(extra)=>poseLuna({...get(),...extra});
 const stop=()=>{cancelAnimationFrame(anim);anim=0;caption.textContent='';};
 const focus=()=>{if(ce.dataset.view!=='face')E0('view','face');if(!['paint','dots'].includes(ce.dataset.mode))E0('mode','paint');};
 const run=(ms,step,end)=>{
  const t0=performance.now();
  const tick=(t)=>{let v=Math.min(1,(t-t0)/ms);step(v,t-t0);if(v<1)anim=requestAnimationFrame(tick);else{stop();end?.();}};
  anim=requestAnimationFrame(tick);
 };
 for(const k of knobs)k.addEventListener('input',()=>{stop();focus();live({});});
 stage.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-rig]');if(!b||!b0)return;stop();focus();
   const id=b.dataset.rig;
   if(id==='stop'){for(const k of knobs)k.value=0;live({});return;}
   if(lunaVowels[id]){const [jaw,wide,pucker]=lunaVowels[id];
     knobs.find(k=>k.dataset.knob==='jaw').value=jaw;
     live({jaw,wide,pucker});caption.textContent='Posição '+id;return;}
   if(id==='talk'){
     const seq=[[0,'M'],[.10,'O'],[.245,'I'],[.375,'M'],[.51,'E'],[.64,'U'],[.78,'M'],[.94,'O'],[1.08,'U'],[1.20,'M'],[1.36,'A'],[1.46,'M'],[1.60,'U'],[1.76,'M'],[1.91,'A'],[2.10,'M']];
     caption.textContent='“Oi, eu sou a Luna.” · teste sem áudio';
     run(2100,(_,ms)=>{
       const t=ms*.001;
       let k=0;while(k<seq.length-2&&t>seq[k+1][0])k++;
       const [ta,v]=seq[k],[tb,w]=seq[k+1],p=wi((t-ta)/(tb-ta));
       const [jaw,wide,pucker]=lunaVowels[v].map((x,i)=>Be(x,lunaVowels[w][i],p));
       const blink=Math.max(0,1-Math.abs(t-.375)/.125);
       live({jaw,wide,pucker,left:wi(blink),right:wi(blink)});
     },()=>{knobs.find(k=>k.dataset.knob==='jaw').value=0;live({});});
   }else{
     run(id==='blink'?285:430,(v)=>{
       const closed=wi(v<.34?v/.34:v<.53?1:(1-v)/.47);
       live({left:id==='right'?0:closed,right:id==='left'?0:closed});
     },()=>live({}));
   }
 });
}
expressionsLuna();
window.lunaPosar=poseLuna;
"""
P('window.__orbit=[ah,E0,ce,ai]', 'window.__orbit=[ah,E0,ce,ai]')
P('b2().catch(i=>{console.error(i),sh.textContent=i.message});',ui+'\nb2().catch(i=>{console.error(i),sh.textContent=i.message});')
P('<title>Pintura sem PNG · ','<title>Luna expressiva · ')
Path(sys.argv[2]).write_text(s)
